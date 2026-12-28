-- Nothing is offered until an authorised release supplies a reviewed price,
-- a published policy version and dedicated provider configuration.
begin;
set local lock_timeout='4s';
create table ashtra_school.live_offers(
 teacher uuid not null references ashtra_school.teachers,
 quantity int not null check(quantity in (1,5,10,15,20)),
 unit_cents int not null check(unit_cents=2500),
 terms_version text not null check(terms_version ~ '^[a-z0-9][a-z0-9-]{2,59}$'),
 enabled boolean not null default false,
 primary key(teacher,quantity)
);
create table ashtra_school.slot_checks(
 digest text primary key check(digest ~ '^[0-9a-f]{64}$'), account uuid not null references auth.users on delete cascade,
 teacher uuid not null references ashtra_school.teachers, programme text not null, starts timestamptz not null,
 expires timestamptz not null
);
alter table ashtra_school.live_offers enable row level security;
alter table ashtra_school.slot_checks enable row level security;
revoke all on ashtra_school.live_offers,ashtra_school.slot_checks from public,anon,authenticated,service_role;
alter table ashtra_school.package_orders
 drop constraint package_orders_session_id_check,drop constraint package_orders_test_only_check,
 add column terms_version text, add column accepted_at timestamptz,
 add constraint package_order_mode check(
 (test_only and terms_version is null and accepted_at is null and (session_id is null or session_id ~ '^cs_test_[A-Za-z0-9]+$'))
 or (not test_only and campus_order and terms_version is not null and accepted_at is not null
       and (session_id is null or session_id ~ '^cs_live_[A-Za-z0-9]+$')));
alter table ashtra_school.checkout_exceptions drop constraint checkout_exceptions_session_id_check,
 add constraint checkout_exception_mode check(session_id ~ '^cs_(test|live)_[A-Za-z0-9]+$');

-- A browser cannot mint the fresh Google availability check needed to spend a live credit.
create function public.ashtra_checked_slot(p_account uuid,p_teacher uuid,p_programme text,p_starts timestamptz)
returns text language plpgsql security definer set search_path='' as $$
declare token text:=encode(extensions.gen_random_bytes(32),'hex');
begin
 if auth.role() is distinct from 'service_role' then raise insufficient_privilege; end if;
 if not exists(select from auth.users u where u.id=p_account and u.email_confirmed_at is not null
      and u.deleted_at is null and coalesce(u.banned_until,now())<=now())
 then raise insufficient_privilege; end if;
 delete from ashtra_school.slot_checks where expires<=now();
 if (select count(*) from ashtra_school.slot_checks where account=p_account)>=8 then raise insufficient_privilege; end if;
 insert into ashtra_school.slot_checks values(encode(sha256(convert_to(token,'UTF8')),'hex'),
   p_account,p_teacher,p_programme,p_starts,clock_timestamp()+interval '45 seconds');
 return token;
end $$;
revoke all on function public.ashtra_checked_slot(uuid,uuid,text,timestamptz) from public,anon,authenticated;
grant execute on function public.ashtra_checked_slot(uuid,uuid,text,timestamptz) to service_role;
create function ashtra_school.consume_slot(p_token text,p_teacher uuid,p_programme text,p_starts timestamptz)
returns void language plpgsql set search_path='' as $$
begin
 delete from ashtra_school.slot_checks where account=auth.uid() and expires>clock_timestamp()
   and digest=encode(sha256(convert_to(p_token,'UTF8')),'hex')
   and teacher=p_teacher and programme=p_programme and starts=p_starts;
 if not found then raise insufficient_privilege; end if;
end $$;
revoke all on function ashtra_school.consume_slot(text,uuid,text,timestamptz) from public,anon,authenticated,service_role;
create function ashtra_school.purchase_allowed_in_mode(p_student uuid, p_teacher uuid,p_test boolean)
returns boolean language sql stable set search_path='' as $$
 select exists(
   select from public.ashtra_leads l
   join ashtra_private.members m on m.learner=l.id and m.enabled and m.role='learner'
   join auth.users u on u.id=m.uid and lower(u.email)=lower(btrim(l.email))
   join ashtra_school.teachers t on t.id=p_teacher
   join ashtra_school.teacher_accounts a on a.teacher_id=t.id
   join ashtra_private.members staff on staff.uid=a.account and staff.enabled and staff.role='staff'
   join auth.users v on v.id=staff.uid
   where l.id=p_student and l.consent_privacy is true and u.email_confirmed_at is not null
    and u.deleted_at is null and coalesce(u.banned_until,now())<=now()
    and (p_test or v.last_sign_in_at>a.granted_at) and v.email_confirmed_at is not null and v.deleted_at is null and coalesce(v.banned_until,now())<=now()
    and l.data->'campus_profile'->>'updated_at' is not null
    and t.active and t.rate_currency='USD' and t.rate_cents=2500
    and exists(select from ashtra_school.teacher_weekly_availability w where w.teacher_id=t.id)
    and exists(select from ashtra_school.teacher_programmes p where p.teacher_id=t.id)
    and not exists(select from ashtra_school.package_orders prior where prior.student=l.id and
       prior.teacher=t.id and prior.test_only=p_test and ashtra_school.payment_review(prior.session_id))
    and not exists(select from ashtra_school.lesson_reservations r where r.student_id=l.id
       and r.teacher_id=t.id and r.test_only=p_test and ashtra_school.payment_review(r.stripe_session_id))
    and coalesce((select coalesce(f.recommendation='continue' and f.outcome='completed',false)
      from ashtra_school.lesson_reservations r left join ashtra_school.lesson_reports f on f.lesson=r.lesson_id
      where r.student_id=l.id and r.teacher_id=t.id and r.test_only=p_test and r.status='confirmed' and r.ends_at<=now()
      order by r.ends_at desc limit 1),true)
 )
$$;
revoke all on function ashtra_school.purchase_allowed_in_mode(uuid,uuid,boolean) from public,anon,authenticated,service_role;

create or replace function ashtra_school.campus_purchase_allowed(p_student uuid,p_teacher uuid)
returns boolean language sql stable set search_path='' as $$
 select ashtra_school.purchase_allowed_in_mode(p_student,p_teacher,true)
$$;
create or replace function ashtra_rpc_private.campus_orders(p_action text,p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); student_id uuid; teacher_id uuid; amount integer; qty integer;
 request_id uuid; purchase ashtra_school.package_orders; result jsonb;
begin
 if actor is null or jsonb_typeof(p_input) is distinct from 'object' or length(p_input::text)>1024
    or public.ashtra_school_is_admin() then raise insufficient_privilege; end if;
 select m.learner into student_id from ashtra_private.members m join auth.users u on u.id=m.uid
  where m.uid=actor and m.enabled and m.role='learner' and u.email_confirmed_at is not null
    and u.deleted_at is null and coalesce(u.banned_until,now())<=now()
    and m.since_epoch<=coalesce((auth.jwt()->>'iat')::bigint,0);
 if student_id is null then raise insufficient_privilege; end if;
 if p_action='order_status' then
   select * into purchase from ashtra_school.package_orders o where o.id=(p_input->>'id')::uuid
     and ashtra_school.owns_lead(o.student);
   if not found then return '{"state":"unknown"}'::jsonb; end if;
   return jsonb_build_object('test',purchase.test_only,'order',purchase.id,'total',purchase.unit_cents*purchase.quantity,
     'state',case when ashtra_school.payment_review(purchase.session_id) then 'review'
       when purchase.closed_reason is not null then purchase.closed_reason
       when purchase.paid_at is not null and exists(select from ashtra_school.credit_events ce
        where ce.purchase=purchase.id and ce.kind='grant' and ce.delta=purchase.quantity) then 'credited'
       when purchase.created<=clock_timestamp()-interval '60 minutes' then 'expired'
       else 'pending' end);
 elsif p_action='live_catalogue' then
   select coalesce(jsonb_agg(jsonb_build_object('teacherId',t.id,'teacher',t.display_name,'school',t.school,
     'programmes',(select jsonb_agg(p.programme_key order by p.programme_key) from ashtra_school.teacher_programmes p where p.teacher_id=t.id),
     'prices',a.prices) order by t.school,t.display_name),'[]') into result
   from ashtra_school.teachers t join lateral (
     select jsonb_agg(jsonb_build_object('quantity',f.quantity,'total',f.unit_cents*f.quantity,
       'terms',f.terms_version) order by f.quantity) prices from ashtra_school.live_offers f
       where f.teacher=t.id and f.enabled and f.unit_cents=t.rate_cents
   ) a on a.prices is not null where ashtra_school.purchase_allowed_in_mode(student_id,t.id,false);
   return jsonb_build_object('test',false,'currency','USD','teachers',result);
 elsif p_action='live_order' then
   if p_input-array['teacher','quantity','key','total','terms','accepted']::text[]<>'{}'::jsonb
       or p_input->'accepted' is distinct from 'true'::jsonb then raise invalid_parameter_value; end if;
   teacher_id:=(p_input->>'teacher')::uuid; request_id:=(p_input->>'key')::uuid; qty:=(p_input->>'quantity')::int;
   perform pg_advisory_xact_lock(hashtextextended('campus_order:'||student_id::text,0));
   select f.unit_cents into amount from ashtra_school.live_offers f join ashtra_school.teachers t on f.teacher=t.id
    where f.teacher=teacher_id and f.quantity=qty and f.enabled and f.terms_version=p_input->>'terms'
     and f.unit_cents=t.rate_cents and ashtra_school.purchase_allowed_in_mode(student_id,t.id,false) for share;
   if amount is null or request_id is null or (p_input->>'total')::int is distinct from qty*amount then raise invalid_parameter_value; end if;
   select * into purchase from ashtra_school.package_orders o where o.request_key=request_id;
   if found then
     if purchase.test_only or purchase.student<>student_id or purchase.teacher<>teacher_id or purchase.quantity<>qty
       or purchase.terms_version<>p_input->>'terms' then raise insufficient_privilege; end if;
   else
     select * into purchase from ashtra_school.package_orders o where o.student=student_id and o.teacher=teacher_id
       and not o.test_only and o.quantity=qty and o.terms_version=p_input->>'terms'
       and o.paid_at is null and o.closed_reason is null and o.created>clock_timestamp()-
       case when o.session_id is null then interval '27 minutes' else interval '60 minutes' end
       order by o.created desc limit 1 for update;
     if not found then
       insert into ashtra_school.package_orders(request_key,student,teacher,quantity,unit_cents,currency,campus_order,test_only,terms_version,accepted_at)
        values(request_id,student_id,teacher_id,qty,amount,'USD',true,false,p_input->>'terms',now()) returning * into purchase;
     end if;
   end if;
   return jsonb_build_object('order',purchase.id,'total',amount*qty,'test',false);
 elsif p_action='catalogue' then
   select coalesce(jsonb_agg(jsonb_build_object('teacherId',t.id,'teacher',t.display_name,'school',t.school,
       'programmes',(select jsonb_agg(tp.programme_key order by tp.programme_key)
          from ashtra_school.teacher_programmes tp where tp.teacher_id=t.id),
       'prices',(select jsonb_agg(jsonb_build_object('quantity',n,'total',n*t.rate_cents) order by n)
          from unnest(array[1,5,10,15,20]) n)) order by t.school,t.display_name),'[]') into result
     from ashtra_school.teachers t where ashtra_school.campus_purchase_allowed(student_id,t.id);
   return jsonb_build_object('test',true,'currency','USD','teachers',result);
 elsif p_action='campus_order' then
   if p_input-array['teacher','quantity','key','total']::text[]<>'{}'::jsonb or
      coalesce(p_input->>'quantity','') not in ('1','5','10','15','20')
   then raise invalid_parameter_value; end if;
   teacher_id:=(p_input->>'teacher')::uuid; request_id:=(p_input->>'key')::uuid;
   qty:=(p_input->>'quantity')::int;
   if request_id is null or teacher_id is null then raise invalid_parameter_value; end if;
   perform pg_advisory_xact_lock(hashtextextended('campus_order:'||student_id::text,0));
   select t.rate_cents into amount from ashtra_school.teachers t
     where t.id=teacher_id and ashtra_school.campus_purchase_allowed(student_id,t.id) for share;
   if amount is null or (p_input->>'total')::int is distinct from amount*qty then raise invalid_parameter_value; end if;
   select * into purchase from ashtra_school.package_orders o where o.request_key=request_id;
   if found then
     if purchase.student<>student_id or purchase.teacher<>teacher_id or purchase.quantity<>qty
        or not purchase.test_only or not purchase.campus_order or purchase.unit_cents<>amount
     then raise insufficient_privilege; end if;
   else
     -- Refreshes and duplicate tabs resume the same still-open quote.
     select * into purchase from ashtra_school.package_orders o where o.student=student_id and o.teacher=teacher_id
       and o.quantity=qty and o.test_only and o.campus_order and o.paid_at is null and o.closed_reason is null and o.unit_cents=amount
       and o.created>clock_timestamp()-case when o.session_id is null then interval '27 minutes' else interval '60 minutes' end
       order by o.created desc limit 1 for update;
     if not found then
       insert into ashtra_school.package_orders(request_key,student,teacher,quantity,unit_cents,currency,campus_order)
       values(request_id,student_id,teacher_id,qty,amount,'USD',true) returning * into purchase;
     end if;
   end if;
   return jsonb_build_object('order',purchase.id,'total',purchase.quantity*purchase.unit_cents,'test',true);
 end if;
 raise invalid_parameter_value;
end $$;
revoke all on function ashtra_rpc_private.campus_orders(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function ashtra_rpc_private.campus_orders(text,jsonb) to authenticated;

create or replace function public.ashtra_school_desk(p_action text,p_input jsonb default '{}')
returns jsonb language sql security invoker set search_path='' as $$
 select case when $1 in ('catalogue','campus_order','order_status','live_catalogue','live_order') then ashtra_rpc_private.campus_orders($1,$2)
   else ashtra_rpc_private.school_desk($1,$2) end
$$;
revoke all on function public.ashtra_school_desk(text,jsonb) from public,anon,service_role;
grant execute on function public.ashtra_school_desk(text,jsonb) to authenticated;

alter table ashtra_school.checkout_exceptions drop constraint checkout_exceptions_kind_check,
 add constraint checkout_exceptions_kind_check check(kind in ('refunded','partial_refund','disputed','failed','late_capture'));
create or replace function public.ashtra_live_pack_checkout(p_action text,p_order uuid,p_session text default null,
  p_amount integer default null,p_event text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o ashtra_school.package_orders; eligible boolean;
begin
 if auth.role() is distinct from 'service_role' then raise insufficient_privilege; end if;
 select * into strict o from ashtra_school.package_orders where id=p_order for update;
 if o.test_only then raise insufficient_privilege; end if;
 eligible:=exists(select from ashtra_school.live_offers f where f.teacher=o.teacher and f.enabled
  and f.quantity=o.quantity and f.terms_version=o.terms_version and f.unit_cents=o.unit_cents)
  and ashtra_school.purchase_allowed_in_mode(o.student,o.teacher,false);
 if p_action='details' then
   if o.paid_at is not null or o.closed_reason is not null or o.created<=clock_timestamp()-interval '60 minutes'
      or (o.session_id is null and o.created<=clock_timestamp()-interval '27 minutes') or not eligible
     then raise exception 'Order unavailable'; end if;
   return jsonb_build_object('quantity',o.quantity,'total',o.unit_cents*o.quantity,'session',o.session_id,
     'expires',extract(epoch from o.created+interval '60 minutes')::bigint,
     'teacher',o.teacher,'school',(select t.school from ashtra_school.teachers t where t.id=o.teacher),
     'email',(select email from public.ashtra_leads where id=o.student));
 end if;
 if p_session is null or p_session !~ '^cs_live_[A-Za-z0-9]+$' or p_amount is distinct from o.unit_cents*o.quantity
    or (o.session_id is not null and p_session<>o.session_id) then raise exception 'Order mismatch'; end if;
 if p_action in ('expired','failed') and o.session_id=p_session and p_event ~ '^evt_[A-Za-z0-9]+$' then
   if o.paid_at is not null then return '"confirmed"'; end if;
   if o.closed_reason is null then
     update ashtra_school.package_orders set closed_reason=p_action,close_event=p_event where id=o.id;
   end if;
   return to_jsonb(coalesce(o.closed_reason,p_action));
 elsif p_action='bind' and o.closed_reason is null and eligible and o.paid_at is null and o.created>now()-interval '60 minutes' then
   update ashtra_school.package_orders set session_id=p_session where id=o.id;
   return '"bound"';
 elsif p_action='settle' and o.session_id=p_session and p_event ~ '^evt_[A-Za-z0-9]+$' then
   if o.paid_at is not null then return '"confirmed"'; end if;
   if ashtra_school.payment_review(o.session_id) then return '"review"'; end if;
   if o.closed_reason is not null then
     insert into ashtra_school.checkout_exceptions(event_id,session_id,kind,amount,refunded)
       values(p_event,p_session,'late_capture',p_amount,0) on conflict(event_id) do nothing;
     return '"review"';
   end if;
   update ashtra_school.package_orders set paid_at=now(),payment_event=p_event where id=o.id;
   insert into ashtra_school.credit_events(purchase,kind,delta) values(o.id,'grant',o.quantity);
   return '"confirmed"';
 end if;
 raise exception 'Unbound or expired order';
end $$;
revoke all on function public.ashtra_live_pack_checkout(text,uuid,text,integer,text) from public,anon,authenticated;
grant execute on function public.ashtra_live_pack_checkout(text,uuid,text,integer,text) to service_role;

create function public.ashtra_live_exception(p_event text,p_session text,p_kind text,p_amount integer,p_refunded integer)
returns text language plpgsql security definer set search_path='' as $$
declare expected integer;
begin
 if auth.role() is distinct from 'service_role' then raise insufficient_privilege; end if;
 select unit_cents*quantity into expected from ashtra_school.package_orders
   where session_id=p_session and not test_only for update;
 if p_session !~ '^cs_live_[A-Za-z0-9]+$' or p_event !~ '^evt_[A-Za-z0-9]+$'
    or p_kind not in ('refunded','partial_refund','disputed','failed') then raise invalid_parameter_value; end if;
 if expected is null or expected is distinct from p_amount then raise exception 'Unmatched payment'; end if;
 if (p_kind='refunded' and p_refunded<>p_amount) or
    (p_kind='partial_refund' and p_refunded not between 1 and p_amount-1) then raise exception 'Invalid refund'; end if;
 insert into ashtra_school.checkout_exceptions(event_id,session_id,kind,amount,refunded)
 values(p_event,p_session,p_kind,p_amount,p_refunded) on conflict(event_id) do nothing;
 if not found then return 'duplicate'; end if;
 return 'recorded';
end $$;
revoke all on function public.ashtra_live_exception(text,text,text,integer,integer) from public,anon,authenticated;
grant execute on function public.ashtra_live_exception(text,text,text,integer,integer) to service_role;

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
         'paymentReview',ashtra_school.payment_review(r.stripe_session_id) or exists(
           select from ashtra_school.credit_events ce join ashtra_school.package_orders po on po.id=ce.purchase
            where ce.lesson=r.lesson_id and ce.kind='reserve' and ashtra_school.payment_review(po.session_id)),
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
     'teacherId',o.teacher,'school',t.school,'name',l.full_name,'quantity',o.quantity,'paid',o.paid_at,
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
   if not pack.test_only then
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
   elsif p_action in ('move','cancel') and (mine or admin)
     and (row_data.test_only or exists(select from ashtra_school.credit_events ce join ashtra_school.package_orders po
      on po.id=ce.purchase where ce.lesson=target and ce.kind='reserve' and not po.test_only and po.paid_at is not null
      and not ashtra_school.payment_review(po.session_id)))
     and row_data.starts_at>now()+(case when admin then interval '0' else interval '24 hours' end)
     and row_data.revision=(p_input->>'revision')::int then
     if p_action='move' then
       start_time:=(p_input->>'start')::timestamptz;
       if not row_data.test_only then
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

create or replace function ashtra_school.current_notice(m public.ashtra_messages)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare
 r ashtra_school.lesson_reservations; k text:=m.payload->>'kind'; audience text:=m.payload->>'audience';
begin
 if m.channel<>'email' or m.category<>'transactional' or m.payload->'test_only' is distinct from 'false'::jsonb
    or m.provider_message_id is not null or m.created_at<now()-interval '12 hours'
    or exists(select from ashtra_private.suppressed s where s.address=lower(btrim(m.recipient)))
 then return false; end if;
 if m.template_key='lesson_confirmation' then
   select * into r from ashtra_school.lesson_reservations where lesson_id=(m.payload->>'school_lesson')::uuid;
   if not found or r.test_only is not false or r.revision is distinct from (m.payload->>'revision')::int
      or not exists(select from ashtra_school.lesson_jobs j where j.lesson=r.lesson_id and j.revision=r.revision
             and j.kind=k and j.state='draft' and j.due<=now()
             and (j.kind not in ('day','hour','ten') or j.due>=now()-interval '5 minutes'))
   then return false; end if;
   if exists(select from ashtra_school.calendar_jobs c where c.lesson=r.lesson_id
     and (c.revision<>r.revision or c.state<>'synced')) then return false; end if;
   if k='cancelled' then
     if r.cancelled_at is null then return false; end if;
   elsif r.status<>'confirmed' then return false;
   elsif k='feedback' then
     if not exists(select from ashtra_school.lesson_reports f where f.lesson=r.lesson_id and f.published_at is not null)
     then return false; end if;
   elsif r.starts_at<=now() or not exists(select from ashtra_school.invitations i
            where i.lesson=r.lesson_id and i.revision=r.revision and not i.closed)
   then return false;
   end if;
   if audience='teacher' then
     return k<>'feedback' and m.lead_id is null and m.recipient is not distinct from ashtra_school.teacher_mailbox(r.teacher_id);
   end if;
   if audience is distinct from 'learner' or r.student_id is distinct from m.lead_id then return false; end if;
 elsif m.template_key='campus_welcome' then
   if m.payload->>'notice' is distinct from 'welcome' then return false; end if;
 else return false;
 end if;
 return exists(select from public.ashtra_leads l join ashtra_private.members a on a.learner=l.id
   join auth.users u on u.id=a.uid where l.id=m.lead_id and l.consent_privacy and l.status<>'archived'
   and m.recipient=l.email and m.recipient=lower(u.email) and a.enabled and a.role='learner'
   and u.email_confirmed_at is not null and u.deleted_at is null and coalesce(u.banned_until,now())<=now()
   and (m.template_key<>'campus_welcome' or l.data#>>'{campus_profile,updated_at}' is not null));
end $$;


-- This endpoint only reports aggregate readiness for guarded live checkout.
create function public.ashtra_sales_ready() returns boolean language sql stable security definer set search_path='' as $$
 select auth.role()='service_role' and exists(select from ashtra_school.live_offers f
  join ashtra_school.teachers t on t.id=f.teacher where f.enabled and t.active and t.rate_cents=f.unit_cents)
$$;
revoke all on function public.ashtra_sales_ready() from public,anon,authenticated;
grant execute on function public.ashtra_sales_ready() to service_role;
notify pgrst,'reload schema';
commit;
