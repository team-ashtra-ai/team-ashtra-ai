-- Small existing tables, checked before release. Fail quickly on a busy lock.
set local lock_timeout = '4s';
create index calendar_lead on ashtra_private.calendar(lead_id);
create index actions_by_lead on ashtra_private.campus_actions(lead);
create index help_by_lead on ashtra_private.help(lead);
create index offers_by_lead on ashtra_private.offers(lead_id);
create index ownership_by_owner on ashtra_private.ownership(owner_id);
create index stripe_events_by_trial on ashtra_private.stripe_events(trial);
create index test_receipts_by_trial on ashtra_private.test_receipts(trial);
create index reservation_programme on ashtra_school.lesson_reservations(teacher_id,programme_key);
create index orders_by_teacher on ashtra_school.package_orders(teacher);
create index attendance_by_session on public.ashtra_attendance(session_id);
create index messages_by_lead on public.ashtra_messages(lead_id);

-- Publish exactly the same frozen package prices to Campus and the order insert.
-- The existing test discount and quantities are unchanged.
create function ashtra_school.package_unit(rate integer, quantity integer)
returns integer language sql immutable strict set search_path='' as $$
 select case when quantity in (5,10,15,20) and rate>=150
   then rate-case when quantity>=10 then 100 else 0 end end
$$;
revoke all on function ashtra_school.package_unit(integer,integer) from public,anon,authenticated,service_role;

-- Test-only payment exceptions. Never store raw provider payloads or credit
-- a payment via this path. Keep the original settlement immutable.
create table ashtra_school.checkout_exceptions(
 event_id text primary key check(event_id ~ '^evt_[A-Za-z0-9]+$'),
 session_id text not null check(session_id ~ '^cs_test_[A-Za-z0-9]+$'),
 kind text not null check(kind in ('refunded','partial_refund','disputed','failed')),
 amount integer not null check(amount>0), refunded integer not null check(refunded between 0 and amount),
 recorded timestamptz not null default clock_timestamp()
);
create index checkout_exceptions_by_session on ashtra_school.checkout_exceptions(session_id);
alter table ashtra_school.checkout_exceptions enable row level security;
revoke all on ashtra_school.checkout_exceptions from public,anon,authenticated,service_role;

create function public.ashtra_checkout_exception(p_event text,p_session text,p_kind text,p_amount integer,p_refunded integer)
returns text language plpgsql security definer set search_path='' as $$
declare expected integer;
begin
 if auth.role() is distinct from 'service_role' then raise insufficient_privilege; end if;
 select unit_cents*quantity into expected from ashtra_school.package_orders
   where session_id=p_session and test_only for update;
 if not found then
   select checkout_amount_cents into expected from ashtra_school.lesson_reservations
    where stripe_session_id=p_session and test_only for update;
 end if;
 if expected is null or expected is distinct from p_amount then raise exception 'Unmatched payment'; end if;
 if (p_kind='refunded' and p_refunded<>p_amount) or
    (p_kind='partial_refund' and p_refunded not between 1 and p_amount-1) then raise exception 'Invalid refund'; end if;
 insert into ashtra_school.checkout_exceptions(event_id,session_id,kind,amount,refunded)
 values(p_event,p_session,p_kind,p_amount,p_refunded) on conflict(event_id) do nothing;
 if not found then return 'duplicate'; end if;
 return 'recorded';
end $$;
revoke all on function public.ashtra_checkout_exception(text,text,text,integer,integer) from public,anon,authenticated;
grant execute on function public.ashtra_checkout_exception(text,text,text,integer,integer) to service_role;

create function ashtra_school.payment_review(session_key text) returns boolean
language sql stable set search_path='' as $$
 select exists(select from ashtra_school.checkout_exceptions where session_id=session_key and kind<>'failed')
$$;
revoke all on function ashtra_school.payment_review(text) from public,anon,authenticated,service_role;

create or replace function ashtra_school.pack_allowed(lead_id uuid, tutor uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from ashtra_school.lesson_reservations r
 join ashtra_school.lesson_reports f on f.lesson=r.lesson_id join ashtra_school.teachers t on t.id=r.teacher_id
 where r.student_id=$1 and r.teacher_id=$2 and r.status='confirmed' and r.stripe_session_id is not null
   and r.test_only and not ashtra_school.payment_review(r.stripe_session_id) and t.active and t.rate_currency='USD' and t.rate_cents>=150 and r.ends_at<=now()
   and f.outcome='completed' and f.recommendation='continue')
$$;

create or replace function public.ashtra_pack_checkout(p_action text,p_order uuid,p_session text default null,
  p_amount integer default null,p_event text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o ashtra_school.package_orders;
begin
 if auth.role() is distinct from 'service_role' then raise insufficient_privilege; end if;
 select * into strict o from ashtra_school.package_orders where id=p_order for update;
 if p_action='details' then
   if o.paid_at is not null or o.created<=clock_timestamp()-interval '60 minutes'
      or (o.session_id is null and o.created<=clock_timestamp()-interval '27 minutes') or not ashtra_school.pack_allowed(o.student,o.teacher)
     then raise exception 'Order unavailable'; end if;
   return jsonb_build_object('quantity',o.quantity,'total',o.unit_cents*o.quantity,'session',o.session_id,
     'expires',extract(epoch from o.created+interval '60 minutes')::bigint,
     'email',(select email from public.ashtra_leads where id=o.student));
 end if;
 if p_session is null or p_session !~ '^cs_test_[A-Za-z0-9]+$' or p_amount is distinct from o.unit_cents*o.quantity
    or (o.session_id is not null and p_session<>o.session_id) then raise exception 'Order mismatch'; end if;
 if p_action='bind' and o.paid_at is null and o.created>now()-interval '60 minutes' then
   update ashtra_school.package_orders set session_id=p_session where id=o.id;
   return '"bound"';
 elsif p_action='settle' and o.session_id=p_session and p_event ~ '^evt_[A-Za-z0-9]+$' then
   if o.paid_at is not null then return '"confirmed"'; end if;
   if ashtra_school.payment_review(o.session_id) then return '"review"'; end if;
   if o.created<=clock_timestamp()-interval '60 minutes' or not ashtra_school.pack_allowed(o.student,o.teacher) then return '"expired"'; end if;
   update ashtra_school.package_orders set paid_at=now(),payment_event=p_event where id=o.id;
   insert into ashtra_school.credit_events(purchase,kind,delta) values(o.id,'grant',o.quantity);
   return '"confirmed"';
 end if;
 raise exception 'Unbound or expired order';
end $$;
revoke all on function public.ashtra_pack_checkout(text,uuid,text,integer,text) from public,anon,authenticated;
grant execute on function public.ashtra_pack_checkout(text,uuid,text,integer,text) to service_role;

create or replace function ashtra_rpc_private.school_desk(p_action text, p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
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
         'test',r.test_only,'name',l.full_name,'student',r.student_id,'revision',r.revision,
         'amount',r.checkout_amount_cents,'currency',upper(r.checkout_currency),'paid',coalesce(r.confirmed_at,(select c.paid_at from ashtra_school.cancellations c where c.lesson=r.lesson_id)),
         'outcome',case when admin or a.tutor then f.outcome end,
         'teaching',a.tutor,'own',a.learner,'reported', f.lesson is not null,
         'feedback',case when a.tutor or f.published_at is not null then f.shared_feedback end,
         'homework',case when a.tutor or f.published_at is not null then f.homework end,
         'answer',case when a.tutor or a.learner then f.submitted end,'published',f.published_at,
         -- Retain the old scalar for cached Campus clients during rollout.
         'packRate',case when a.learner and ashtra_school.pack_allowed(r.student_id,r.teacher_id) then t.rate_cents end,
         'packPrices',case when a.learner and ashtra_school.pack_allowed(r.student_id,r.teacher_id) then
           (select jsonb_agg(jsonb_build_object('quantity',n,'total',n*ashtra_school.package_unit(t.rate_cents,n)) order by n)
              from unnest(array[5,10,15,20]) n) end,
         'paymentReview',ashtra_school.payment_review(r.stripe_session_id),
         'pack',exists(select from ashtra_school.credit_events ce where ce.lesson=r.lesson_id),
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
     'teacherId',o.teacher,'name',l.full_name,'quantity',o.quantity,'paid',o.paid_at,
     'currency',o.currency,'total',o.quantity*o.unit_cents,'test',o.test_only,
     'paymentReview',ashtra_school.payment_review(o.session_id),
     'balance',(select sum(delta) from ashtra_school.credit_events where purchase=o.id),
     'reserved',(select count(*) from ashtra_school.credit_events e join ashtra_school.lesson_reservations r on r.lesson_id=e.lesson
                 where e.purchase=o.id and e.kind='reserve' and r.status='confirmed'
                   and not exists(select from ashtra_school.lesson_reports f where f.lesson=r.lesson_id))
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
   row_data:=ashtra_school.reserve_lesson(gen_random_uuid(),pack.student,pack.teacher,p_input->>'programme',start_time);
   update ashtra_school.lesson_reservations set test_only=true,status='confirmed',confirmed_at=now(),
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
   elsif p_action='order' and mine and ashtra_school.pack_allowed(row_data.student_id,row_data.teacher_id) then
     qty:=(p_input->>'quantity')::int;
     select ashtra_school.package_unit(rate_cents,qty) into strict amount from ashtra_school.teachers
       where id=row_data.teacher_id and active and rate_currency='USD' for share;
     insert into ashtra_school.package_orders(student,teacher,quantity,unit_cents,currency,request_key)
       values(row_data.student_id,row_data.teacher_id,qty,amount,'USD',v_request)
       on conflict(request_key) do nothing;
     select * into strict pack from ashtra_school.package_orders where request_key=v_request
       and student=row_data.student_id and teacher=row_data.teacher_id and quantity=qty;
     return jsonb_build_object('order',pack.id,'total',pack.unit_cents*qty);
   elsif p_action in ('move','cancel') and (mine or admin) and row_data.test_only
     and row_data.starts_at>now()+(case when admin then interval '0' else interval '24 hours' end)
     and row_data.revision=(p_input->>'revision')::int then
     if p_action='move' then
       start_time:=(p_input->>'start')::timestamptz;
       if start_time is null or start_time=row_data.starts_at or start_time<=now()+interval '30 minutes'
          or start_time>now()+interval '60 days' or not exists(
            select from public.ashtra_lesson_availability(null,(start_time at time zone 'America/Sao_Paulo')::date,1) s
             where s.teacher_id=row_data.teacher_id and s.programme_key=row_data.programme_key and s.starts_at=start_time)
         then raise exception 'Choose another opening'; end if;
       update ashtra_school.lesson_reservations set starts_at=start_time,ends_at=start_time+interval '1 hour',
         revision=revision+1 where lesson_id=target;
     else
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
end $$;

create or replace function ashtra_rpc_private.school_metrics(p_action text,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 segment text:=p_input->>'segment'; audience integer; owner_id uuid:=auth.uid(); target uuid;
begin
 if owner_id is null or not public.ashtra_school_is_admin() or length(p_input::text)>16000 then raise insufficient_privilege; end if;
 if p_action='summary' then
    return jsonb_build_object(
      'paymentExceptions',(select coalesce(jsonb_agg(to_jsonb(e)),'[]') from (
        select event_id,kind,amount,refunded,recorded from ashtra_school.checkout_exceptions order by recorded desc limit 40
      ) e),
      'subscriptions',(select coalesce(jsonb_object_agg(state,n),'{}') from
         (select state,count(*) n from ashtra_school.subscriptions group by state) s),
      'schedules',(select coalesce(jsonb_agg(to_jsonb(a)),'[]') from (
         select t.display_name teacher,t.school,r.test_only as test,
          count(*) filter(where r.status='held' and r.expires_at>now()) as held,
          count(*) filter(where r.status='confirmed') as booked,
          count(*) filter(where f.outcome='completed') as completed,
          count(*) filter(where f.outcome='absent') as absent,
          count(*) filter(where r.status='confirmed' and r.ends_at<=now() and f.lesson is null) as overdue,
          count(*) filter(where r.cancelled_at is not null) as cancelled
         from ashtra_school.lesson_reservations r join ashtra_school.teachers t on t.id=r.teacher_id
           left join ashtra_school.lesson_reports f on f.lesson=r.lesson_id
         where r.starts_at between now()-interval '30 days' and now()+interval '30 days'
         group by t.id,r.test_only) a),
      'delivery',(select coalesce(jsonb_agg(to_jsonb(v)),'[]') from
        (select id,template_key,status,created_at,coalesce(payload->>'test_only'='true',false) as test
           from public.ashtra_messages where status in ('draft','failed') or (status='sending' and created_at<now()-interval '15 minutes')
           order by created_at desc limit 40) v),
      'lateJobs',(select count(*) from ashtra_school.lesson_jobs where state='scheduled' and due<now()-interval '5 minutes'),
      'unspent',(select coalesce(sum(delta),0) from ashtra_school.credit_events c join ashtra_school.package_orders o on o.id=c.purchase where not ashtra_school.payment_review(o.session_id)));
 elsif p_action='audience' and segment in ('all','english','portuguese','ielts','celpe') then
    select count(*) into audience from ashtra_school.subscriptions s join public.ashtra_leads l on l.id=s.lead
     where s.state='confirmed' and l.status<>'archived' and
       (segment='all' or lower(coalesce(l.data->>'programme','')||' '||coalesce(l.data->>'programme-key','')||' '||
         coalesce(l.data->>'school','')||' '||coalesce(l.data->>'interest','')) like '%'||segment||'%');
    return jsonb_build_object('eligible',audience);
 elsif p_action='retry' then
    target:=(p_input->>'lesson')::uuid;
    update ashtra_school.lesson_jobs set state='scheduled',attempts=0
      where lesson=target and state='failed';
    if not found then raise insufficient_privilege; end if;
    return '{"ok":true}';
 end if;
 raise insufficient_privilege;
end $$;

-- A test hold must never create ordinary enquiry receipts for approval.
-- Opting into news independently must not suppress a contact acknowledgement.
create or replace function ashtra_private.receipts() returns trigger
language plpgsql security definer set search_path='' as $$
declare pt boolean:=new.data->>'meeting-language'='pt-BR'; ref text:=new.external_submission_id::text;
 topic text:=new.data->>'topic'; school text;
begin
 if new.consent_privacy is not true or (topic='lesson' and new.data ? 'teacher-id')
    or new.data->>'privacy-consent' is distinct from 'Yes'
    or coalesce(topic,'') not in ('contact','quote','application','support','consultation','lesson','interest')
    or coalesce(new.data->>'meeting-language','') not in ('pt-BR','en')
    or new.source<>(case when topic in ('consultation','application') then topic else 'contact' end)
    or (topic='application' and new.data->>'accurate-information' is distinct from 'Yes')
    then return new; end if;
 school:=case split_part(new.data->>'programme','/',1)
   when 'english_with_ashlyn' then 'ASH-TRA English School'
   when 'ashtra_portuguese' then 'ASH-TRA Portuguese School' end;
 if school is null then return new; end if;
 insert into public.ashtra_messages(id,lead_id,channel,category,recipient,template_key,status,payload) values
 (extensions.uuid_generate_v5(new.id,'project002-receipt-staff'),new.id,'email','transactional','ashtra.hq@gmail.com','lead_received','draft',
 jsonb_build_object('locale',new.data->>'meeting-language','audience','staff','subject',school||' · '||topic,'text','Review request '||ref||' in the private school inbox. No appointment or admission is confirmed.')),
 (extensions.uuid_generate_v5(new.id,'project002-receipt-learner'),new.id,'email','transactional',new.email,'lead_received','draft',
 jsonb_build_object('locale',new.data->>'meeting-language','audience','learner','subject',school||case when pt then ' · Solicitação recebida' else ' · Request received' end,
 'text',case when pt then 'Recebemos sua solicitação. Aguarde a análise da escola. Horários e matrículas dependem de confirmação por escrito. Referência '
 else 'We received your request. The school will review it. Times and enrolment require written confirmation. Reference ' end||ref))
 on conflict(id) do nothing;
 return new;
end $$;
revoke all on function ashtra_private.receipts() from public,anon,authenticated,service_role;
notify pgrst,'reload schema';
