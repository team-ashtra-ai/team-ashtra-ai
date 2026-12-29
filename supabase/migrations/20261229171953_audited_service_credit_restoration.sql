-- Restore a credit after an investigated school/teacher failure without rewriting attendance or payment.
begin;
set local lock_timeout='4s';
create table ashtra_school.service_credit_restorations(
 request_key uuid primary key,
 lesson uuid not null unique references ashtra_school.lesson_reservations(lesson_id),
 purchase uuid not null references ashtra_school.package_orders(id),
 actor uuid not null,
 cause text not null check(cause in ('teacher_absence','school_failure','wider_outage')),
 reason text not null check(length(btrim(reason)) between 5 and 500),
 recorded_at timestamptz not null default now()
);
alter table ashtra_school.service_credit_restorations enable row level security;
revoke all on ashtra_school.service_credit_restorations from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION ashtra_rpc_private.school_desk(p_action text, p_input jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 actor uuid:=auth.uid(); admin boolean:=public.ashtra_school_is_admin();
 target uuid:=(p_input->>'id')::uuid; who uuid; aid uuid;
 row_data ashtra_school.lesson_reservations; pack ashtra_school.package_orders;
 amount integer; qty integer; name text; member_role text; assigned boolean; mine boolean;
 result jsonb; summary jsonb; detail jsonb; start_time timestamptz;
 v_request uuid:=(p_input->>'key')::uuid; page_no int:=coalesce((p_input->>'page')::int,0);
begin
 if actor is null or jsonb_typeof(p_input) is distinct from 'object' or length(p_input::text)>32000
    or page_no not between 0 and 10000 then raise insufficient_privilege; end if;
 select role into member_role from ashtra_private.members
   where uid=actor and enabled and since_epoch<=coalesce((auth.jwt()->>'iat')::bigint,0);
 if not admin and member_role is null and p_action is distinct from 'claim' then raise insufficient_privilege; end if;

 if p_action='overview' then
   -- Only the assigned teacher may read the assessment. Avoid serialising the
   -- teacher-only fields at all when a learner or administrator opens the desk.
   select coalesce(jsonb_agg(v.item order by v.priority, v.distance),'[]') into detail from (
     select jsonb_build_object('id',r.lesson_id,'teacherId',r.teacher_id,'teacher',t.display_name,
         'school',t.school,'subject',r.programme_key,'start',r.starts_at,'end',r.ends_at,
         'status',case when r.cancelled_at is not null then 'cancelled'
            when r.status='held' and r.expires_at<=now() then 'expired' else r.status end,
         'test',r.test_only,'calendarState',(select state from ashtra_school.calendar_jobs j where j.lesson=r.lesson_id),
         'name',l.full_name,'student',r.student_id,'revision',r.revision,
         'amount',r.checkout_amount_cents,'currency',upper(r.checkout_currency),'paid',coalesce(r.confirmed_at,(select c.paid_at from ashtra_school.cancellations c where c.lesson=r.lesson_id)),
         'outcome',case when admin or a.tutor then f.outcome end,
         'teaching',a.tutor,'own',a.learner,'reported', f.lesson is not null,
         'feedback',case when a.tutor or f.published_at is not null then f.shared_feedback end,
         'homework',case when a.tutor or f.published_at is not null then f.homework end,
         'answer',case when a.tutor or a.learner then f.submitted end,'published',f.published_at,
         -- Retain the old scalar for cached Campus clients during rollout.
         'packRate',case when r.test_only and a.learner and ashtra_school.pack_allowed(r.student_id,r.teacher_id) then t.rate_cents end,
         'packPrices',case when r.test_only and a.learner and ashtra_school.pack_allowed(r.student_id,r.teacher_id) then
           (select jsonb_agg(jsonb_build_object('quantity',n,'total',n*ashtra_school.package_unit(t.rate_cents,n)) order by n)
              from unnest(array[5,10,15,20]) n) end,
         'testRefundClosed',r.test_only and r.stripe_session_id is null and exists(
      select from ashtra_school.credit_events cr where cr.lesson=r.lesson_id and cr.kind='reserve'
        and ashtra_school.finished_test_refund(cr.purchase)),
     'paymentReview',ashtra_school.payment_review(r.stripe_session_id) or exists(
           select from ashtra_school.credit_events ce join ashtra_school.package_orders po on po.id=ce.purchase
            where ce.lesson=r.lesson_id and ce.kind='reserve' and ashtra_school.payment_review(po.session_id)),
         'pack',exists(select from ashtra_school.credit_events ce where ce.lesson=r.lesson_id),
         'serviceCreditRestored',exists(select from ashtra_school.service_credit_restorations e where e.lesson=r.lesson_id),
         'open',coalesce(not i.closed and r.status='confirmed' and now() between r.starts_at-interval '10 minutes' and r.ends_at+interval '15 minutes',false))
       || case when a.tutor then jsonb_build_object('assessment',f.assessment,'decision',f.recommendation)
               else '{}'::jsonb end as item,
       case when r.starts_at>=now()-interval '1 hour' and r.status='confirmed' then 0 else 1 end priority,
       abs(extract(epoch from r.starts_at-now())) distance
     from ashtra_school.lesson_reservations r join ashtra_school.teachers t on t.id=r.teacher_id
     join public.ashtra_leads l on l.id=r.student_id
     left join ashtra_school.lesson_reports f on f.lesson=r.lesson_id
     left join ashtra_school.invitations i on i.lesson=r.lesson_id
     cross join lateral (select ashtra_school.teaches(r.teacher_id) tutor, ashtra_school.owns_lead(r.student_id) learner) a
     where (admin or a.tutor or a.learner) and (admin or r.status='confirmed' or r.cancelled_at is not null)
     order by priority,distance,r.lesson_id limit 80 offset page_no*80
   ) v;
   select coalesce(jsonb_agg(jsonb_build_object('purchase',o.id,'teacher',t.display_name,
     'teacherId',o.teacher,'school',t.school,'name',l.full_name,'quantity',o.quantity,'paid',o.paid_at,
     'currency',o.currency,'total',o.quantity*o.unit_cents,'test',o.test_only,
     'testRefundClosed',case when o.test_only then ashtra_school.finished_test_refund(o.id) else false end,
     'paymentReview',ashtra_school.payment_review(o.session_id),
     'withdrawal',(select jsonb_build_object('id',w.request_key,'requestedAt',w.requested_at,'handledAt',w.handled_at)
       from ashtra_school.package_withdrawal_requests w where w.purchase=o.id order by w.requested_at desc limit 1),
     'expiresAt',case when not o.test_only then ashtra_school.package_effective_expiry(o.id,o.paid_at) end,
     'expiredCredits',case when not o.test_only and now()>=ashtra_school.package_effective_expiry(o.id,o.paid_at)
       then greatest(0,coalesce((select sum(delta) from ashtra_school.credit_events where purchase=o.id),0)) else 0 end,
     'balance',case when not o.test_only and now()>=ashtra_school.package_effective_expiry(o.id,o.paid_at) then 0
       else (select sum(delta) from ashtra_school.credit_events where purchase=o.id) end,
     'reserved',(select count(*) from ashtra_school.credit_events e join ashtra_school.lesson_reservations r on r.lesson_id=e.lesson
                 where e.purchase=o.id and e.kind='reserve' and r.status='confirmed'
                   and not exists(select from ashtra_school.lesson_reports f where f.lesson=r.lesson_id)
                   and not exists(select from ashtra_school.credit_events c where c.lesson=e.lesson and c.purchase=e.purchase and c.kind='restore'))
    ) order by o.paid_at desc),'[]') into summary
   from ashtra_school.package_orders o join public.ashtra_leads l on l.id=o.student
    join ashtra_school.teachers t on t.id=o.teacher
    where o.paid_at is not null and (admin or ashtra_school.owns_lead(o.student));
   result:=jsonb_build_object('role',case when admin then 'admin' else member_role end,
     'lessons',detail,'packages',summary,'now',now());
   if admin then
     result:=result||jsonb_build_object(
       'leads',(select count(*) from public.ashtra_leads where status<>'archived'),
       'unassigned',(select count(*) from ashtra_school.teachers t where t.active
         and not exists(select from ashtra_school.teacher_accounts ta join ashtra_private.members m on m.uid=ta.account
          where ta.teacher_id=t.id and m.enabled and m.role='staff')),
       'teachers',(select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'name',t.display_name,'active',t.active,
         'assigned',ta.account is not null)),'[]') from ashtra_school.teachers t left join ashtra_school.teacher_accounts ta on ta.teacher_id=t.id),
       'messages',(select coalesce(jsonb_object_agg(state,n),'{}') from (select status state,count(*) n from public.ashtra_messages group by status) x),
       'jobs',(select coalesce(jsonb_object_agg(state,n),'{}') from (select state,count(*) n from ashtra_school.lesson_jobs group by state) x),
       'money',(select coalesce(jsonb_agg(to_jsonb(v)),'[]') from
         (select test_only,unit,sum(cents) cents,count(*) payments from (
          select test_only,upper(checkout_currency) unit,checkout_amount_cents cents from ashtra_school.lesson_reservations
           where (confirmed_at is not null or cancelled_at is not null) and checkout_amount_cents is not null
          union all select test_only,currency,unit_cents*quantity from ashtra_school.package_orders where paid_at is not null) q
          group by test_only,unit) v),
       'audit',(select coalesce(jsonb_agg(to_jsonb(v)),'[]') from
         (select action,occurred,subject from ashtra_school.desk_events order by occurred desc limit 30) v));
   end if;
   return result;
 elsif p_action='restore_service_credit' then
   if not admin then raise insufficient_privilege; end if;
   if target is null or v_request is null
     or coalesce(p_input->>'cause','') not in ('teacher_absence','school_failure','wider_outage')
     or coalesce(length(btrim(p_input->>'reason')),0) not between 5 and 500
     or p_input-array['id','key','cause','reason']::text[]<>'{}'::jsonb
   then raise invalid_parameter_value; end if;
   perform pg_advisory_xact_lock(82002003);
   select * into strict row_data from ashtra_school.lesson_reservations where lesson_id=target
     and not test_only and status='confirmed' and ends_at<=now() for update;
   if exists(select from ashtra_school.service_credit_restorations where request_key=v_request and lesson=target
       and actor=auth.uid() and cause=p_input->>'cause' and reason=btrim(p_input->>'reason'))
   then return '{"ok":true}'::jsonb; end if;
   select o.* into strict pack from ashtra_school.credit_events c join ashtra_school.package_orders o on o.id=c.purchase
      where c.lesson=target and c.kind='reserve' and not o.test_only and o.paid_at is not null
        and not ashtra_school.payment_review(o.session_id)
        and not exists(select from ashtra_school.credit_events e where e.lesson=target and e.purchase=o.id and e.kind='restore')
      for update of o;
   insert into ashtra_school.service_credit_restorations(request_key,lesson,purchase,actor,cause,reason)
      values(v_request,target,pack.id,auth.uid(),p_input->>'cause',btrim(p_input->>'reason'));
   insert into ashtra_school.credit_events(purchase,lesson,kind,delta) values(pack.id,target,'restore',1);
   insert into ashtra_school.desk_events(id,actor,action,subject) values(v_request,auth.uid(),p_action,target);
   return '{"ok":true}'::jsonb;
 elsif p_action='request_withdrawal' then
   if target is null or v_request is null or p_input-array['id','key']::text[]<>'{}'::jsonb then raise invalid_parameter_value; end if;
   select * into pack from ashtra_school.package_orders where id=target and not test_only and paid_at is not null
     and ashtra_school.owns_lead(student) for update;
   if not found then raise insufficient_privilege; end if;
   if exists(select from ashtra_school.package_withdrawal_requests where request_key=v_request and (purchase<>target or requester<>actor))
     then raise invalid_parameter_value; end if;
   insert into ashtra_school.package_withdrawal_requests(request_key,purchase,requester)
     values(v_request,target,actor) on conflict do nothing;
   if found then insert into ashtra_school.desk_events(id,actor,action,subject)
     values(v_request,actor,p_action,target); end if;
   return (select jsonb_build_object('id',request_key,'requestedAt',requested_at,'handledAt',handled_at)
     from ashtra_school.package_withdrawal_requests where purchase=target
     order by (request_key=v_request) desc,requested_at desc limit 1);
 elsif p_action='handle_withdrawal' then
   if not admin then raise insufficient_privilege; end if;
   if target is null or coalesce(length(btrim(p_input->>'note')),0) not between 5 and 500
      or p_input-array['id','note']::text[]<>'{}'::jsonb then raise invalid_parameter_value; end if;
   update ashtra_school.package_withdrawal_requests set handled_at=now(),handled_by=actor,handling_note=btrim(p_input->>'note')
     where request_key=target and handled_at is null returning purchase into who;
   if not found then raise invalid_parameter_value; end if;
   insert into ashtra_school.desk_events(id,actor,action,subject) values(gen_random_uuid(),actor,p_action,who);
   return '{"ok":true}'::jsonb;
 elsif p_action='package_contract' then
   if target is null or p_input-array['id']::text[]<>'{}'::jsonb then raise invalid_parameter_value; end if;
   select * into pack from ashtra_school.package_orders
      where id=target and not test_only and policy_snapshot is not null
         and (admin or ashtra_school.owns_lead(student));
   if not found then raise insufficient_privilege; end if;
   return pack.policy_snapshot;
 elsif p_action='extend_package' and admin then
   -- The original accepted contract stays untouched; a documented exception is append-only.
   if v_request is null or target is null
     or p_input-array['id','key','until','reason']::text[]<>'{}'::jsonb
     or coalesce(p_input->>'until','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}$'
     or coalesce(length(btrim(p_input->>'reason')),0) not between 5 and 500
   then raise invalid_parameter_value; end if;
   start_time:=(p_input->>'until')::timestamp at time zone 'America/Sao_Paulo';
   select * into strict pack from ashtra_school.package_orders where id=target and not test_only and paid_at is not null for update;
   if exists(select 1 from ashtra_school.package_extensions where request_key=v_request) then
     if not exists(select 1 from ashtra_school.package_extensions where request_key=v_request and purchase=target
        and actor=auth.uid() and extended_until=start_time and reason=btrim(p_input->>'reason'))
     then raise invalid_parameter_value; end if;
     return '{"ok":true}'::jsonb;
   end if;
   if start_time<=now() or start_time<=ashtra_school.package_effective_expiry(pack.id,pack.paid_at)
   then raise invalid_parameter_value; end if;
   insert into ashtra_school.package_extensions(request_key,purchase,actor,extended_until,reason)
     values(v_request,target,auth.uid(),start_time,btrim(p_input->>'reason'));
   insert into ashtra_school.desk_events(id,actor,action,subject) values(v_request,auth.uid(),p_action,target);
   return '{"ok":true}'::jsonb;
 elsif p_action='extend_package' then
   raise insufficient_privilege;
 elsif p_action='contacts' and admin then
   name:=left(lower(btrim(coalesce(p_input->>'query',''))),120);
   return (select coalesce(jsonb_agg(to_jsonb(v)),'[]') from (
     select l.id,l.full_name as name,l.email,l.created_at as created,l.source,l.data->>'programme' as programme,
            l.data->>'message' as message, coalesce(d.stage,'new') stage, coalesce(d.memo,'') memo,
            l.consent_marketing as requested, l.data->>'topic'='lesson' as test_request
       from public.ashtra_leads l left join ashtra_school.follow_up d on d.lead=l.id
       where l.status<>'archived' and position(name in lower(coalesce(l.full_name,'')||' '||l.email))>0
         and (coalesce(p_input->>'stage','')='' or coalesce(d.stage,'new')=p_input->>'stage')
       order by l.created_at desc,l.id limit 30 offset page_no*30) v);
 elsif p_action='follow' and admin then
   insert into ashtra_school.follow_up(lead,stage,memo) values(target,p_input->>'stage',btrim(p_input->>'memo'))
    on conflict(lead) do update set stage=excluded.stage,memo=excluded.memo,changed=now();
 elsif p_action='assign' and admin then
   aid:=(p_input->>'account')::uuid;
   if aid is null then
     delete from ashtra_school.teacher_accounts where teacher_id=target;
   else
     if not exists(select from ashtra_private.members where uid=aid and role='staff' and enabled)
       then raise exception 'Enabled staff account required'; end if;
     insert into ashtra_school.teacher_accounts(teacher_id,account) values(target,aid)
      on conflict(teacher_id) do update set account=excluded.account,granted_at=now();
   end if;
 elsif p_action='staff' and admin then
   -- Provision only a confirmed Auth account. Never promote a learner or
   -- trust role claims entered in a registration form.
   if target=actor or not exists(select from auth.users where id=target and email_confirmed_at is not null
      and lower(email)=lower(btrim(p_input->>'email'))) then raise insufficient_privilege; end if;
   insert into ashtra_private.members(uid,role,enabled) values(target,'staff',true)
    on conflict(uid) do update set enabled=true,since_epoch=extract(epoch from clock_timestamp())::bigint
      where ashtra_private.members.role='staff';
   if not found then raise insufficient_privilege; end if;
 elsif p_action='claim' and coalesce(member_role,'learner')='learner' then
   select r.student_id into strict who from ashtra_school.invitations i
     join ashtra_school.lesson_reservations r on r.lesson_id=i.lesson
     join public.ashtra_leads l on l.id=r.student_id join auth.users u on u.id=actor
     where i.claim=target and i.claim_until>now() and r.status='confirmed' and r.revision=i.revision
       and lower(btrim(l.email))=lower(btrim(u.email)) and u.email_confirmed_at is not null
       and not exists(select from ashtra_private.members where learner=r.student_id and uid<>actor)
     for update of i;
   if member_role is null then
     insert into ashtra_private.members(uid,role,learner,since_epoch) values(actor,'learner',who,
       (auth.jwt()->>'iat')::bigint);
   end if;
   insert into ashtra_school.campus_claims(account,lead) values(actor,who);
   update ashtra_school.invitations set claim=null where claim=target;
   target:=who;
 elsif p_action='redeem' then
   -- Serialise balance changes and hold inventory in the same transaction.
   perform pg_advisory_xact_lock(82002003);
   select * into strict pack from ashtra_school.package_orders where id=target and paid_at is not null for update;
   if not ashtra_school.owns_lead(pack.student) or v_request is null then raise insufficient_privilege; end if;
   start_time:=(p_input->>'start')::timestamptz;
   if exists(select from ashtra_school.desk_events ev where id=v_request and ev.actor=auth.uid() and subject=target and action='redeem')
    then return '{"ok":true}'; end if;
   if ashtra_school.payment_review(pack.session_id) then raise exception 'Payment under review'; end if;
   if (select coalesce(sum(delta),0) from ashtra_school.credit_events where purchase=target)<=0
    then raise exception 'No balance'; end if;
   if not pack.test_only then
     if not ashtra_school.package_order_can_cover(pack.id,pack.paid_at,start_time,now()) then
       raise exception 'Package expired or lesson ends after package validity' using errcode='22023'; end if;
     perform ashtra_school.consume_slot(p_input->>'proof',pack.teacher,p_input->>'programme',start_time);
   end if;
   row_data:=ashtra_school.reserve_lesson(gen_random_uuid(),pack.student,pack.teacher,p_input->>'programme',start_time);
   update ashtra_school.lesson_reservations set test_only=pack.test_only,status='confirmed',confirmed_at=now(),
     payment_event_id='credit/'||v_request::text where request_id=row_data.request_id;
   insert into ashtra_school.credit_events(purchase,lesson,kind,delta) values(target,row_data.lesson_id,'reserve',-1);
 else
   if p_action in ('move','cancel') then perform pg_advisory_xact_lock(82002003); end if;
   select * into strict row_data from ashtra_school.lesson_reservations where lesson_id=target and status='confirmed' for update;
   mine:=ashtra_school.owns_lead(row_data.student_id);
   assigned:=ashtra_school.teaches(row_data.teacher_id);
   if not (mine or assigned or admin) then raise insufficient_privilege; end if;
   if p_action='report' and assigned and row_data.ends_at<=now() then
     insert into ashtra_school.lesson_reports(lesson,author,outcome,recommendation,assessment)
      values(target,actor,p_input->>'outcome',p_input->>'decision',btrim(p_input->>'assessment'))
      on conflict(lesson) do update set assessment=excluded.assessment,recommendation=excluded.recommendation,
        outcome=excluded.outcome,author=excluded.author,saved_at=now();
   elsif p_action='publish' and assigned and length(btrim(p_input->>'feedback')) between 1 and 4000 then
     update ashtra_school.lesson_reports set shared_feedback=btrim(p_input->>'feedback'),
       homework=left(btrim(coalesce(p_input->>'homework','')),4000),published_at=now() where lesson=target and outcome='completed';
     if not found then raise exception 'Complete the assessment first'; end if;
     insert into ashtra_school.lesson_jobs(lesson,revision,kind,due) values(target,row_data.revision,'feedback',now())
      on conflict(lesson,revision,kind) do nothing;
   elsif p_action='answer' and mine and length(btrim(p_input->>'answer')) between 1 and 8000 then
     update ashtra_school.lesson_reports set submitted=btrim(p_input->>'answer')
       where lesson=target and published_at is not null and homework<>'';
     if not found then raise exception 'No assignment'; end if;
   elsif p_action='order' and row_data.test_only and mine and ashtra_school.pack_allowed(row_data.student_id,row_data.teacher_id) then
     qty:=(p_input->>'quantity')::int;
     select ashtra_school.package_unit(rate_cents,qty) into strict amount from ashtra_school.teachers
       where id=row_data.teacher_id and active and rate_currency='USD' for share;
     insert into ashtra_school.package_orders(student,teacher,quantity,unit_cents,currency,request_key)
       values(row_data.student_id,row_data.teacher_id,qty,amount,'USD',v_request)
       on conflict(request_key) do nothing;
     select * into strict pack from ashtra_school.package_orders where request_key=v_request
       and student=row_data.student_id and teacher=row_data.teacher_id and quantity=qty;
     return jsonb_build_object('order',pack.id,'total',pack.unit_cents*qty);
   elsif p_action in ('move','cancel') and (mine or admin or (assigned and p_action='cancel' and not row_data.test_only))
     and (row_data.test_only or exists(select from ashtra_school.credit_events ce join ashtra_school.package_orders po
      on po.id=ce.purchase where ce.lesson=target and ce.kind='reserve' and not po.test_only and po.paid_at is not null
      and not ashtra_school.payment_review(po.session_id)))
     and (case when admin or (assigned and p_action='cancel' and not row_data.test_only)
       then row_data.starts_at>now() else row_data.starts_at>=now()+interval '24 hours' end)
     and row_data.revision=(p_input->>'revision')::int then
     if p_action='move' then
       start_time:=(p_input->>'start')::timestamptz;
       if not row_data.test_only then
         if exists(select from ashtra_school.credit_events ce join ashtra_school.package_orders po on po.id=ce.purchase
           where ce.lesson=target and ce.kind='reserve' and not po.test_only
           and not ashtra_school.package_order_can_cover(po.id,po.paid_at,start_time,now())) then
           raise exception 'Package expired or lesson ends after package validity' using errcode='22023'; end if;
         perform ashtra_school.consume_slot(p_input->>'proof',row_data.teacher_id,row_data.programme_key,start_time);
       end if;
       if start_time is null or start_time=row_data.starts_at or start_time<=now()+interval '30 minutes'
          or start_time>now()+interval '60 days' or not exists(
            select from public.ashtra_lesson_availability(null,(start_time at time zone 'America/Sao_Paulo')::date,1) s
             where s.teacher_id=row_data.teacher_id and s.programme_key=row_data.programme_key and s.starts_at=start_time)
         then raise exception 'Choose another opening'; end if;
       update ashtra_school.lesson_reservations set starts_at=start_time,ends_at=start_time+interval '1 hour',
         revision=revision+1 where lesson_id=target;
     else
       if coalesce(length(btrim(p_input->>'reason')),0) not between 1 and 500 then raise invalid_parameter_value; end if;
       -- Expire the reservation, retaining the immutable recorded payment in
       -- the cancellation journal. Never automatically mark a refund paid.
       insert into ashtra_school.cancellations(lesson,payment,paid_at,reason)
        values(target,row_data.payment_event_id,row_data.confirmed_at,left(btrim(p_input->>'reason'),500));
       update ashtra_school.lesson_reservations set cancelled_at=now(),status='expired',revision=revision+1,
         confirmed_at=null,payment_event_id=null where lesson_id=target;
       insert into ashtra_school.credit_events(purchase,lesson,kind,delta)
        select purchase,lesson,'restore',1 from ashtra_school.credit_events where lesson=target and kind='reserve';
     end if;
   else raise insufficient_privilege;
   end if;
 end if;
 insert into ashtra_school.desk_events(id,actor,action,subject) values(coalesce(v_request,gen_random_uuid()),actor,p_action,target);
 return '{"ok":true}';
end $function$;
do $test$ begin
 if has_table_privilege('authenticated','ashtra_school.service_credit_restorations','INSERT')
 or has_table_privilege('anon','ashtra_school.service_credit_restorations','SELECT')
 then raise exception 'Service credit restoration privilege check failed'; end if;
end $test$;
commit;
