-- Authenticated first purchases and renewals in the isolated Stripe sandbox.
-- Never infer a paid order from the return URL. Keep live ledgers separate.
begin;
alter table ashtra_school.package_orders
 add column campus_order boolean not null default false,
 add column closed_reason text check(closed_reason in ('expired','failed')),
 add column close_event text unique check(close_event ~ '^evt_[A-Za-z0-9]+$'),
 add constraint package_closed_state check((close_event is null)=(closed_reason is null)
    and (closed_reason is null or (session_id is not null and paid_at is null))),
 drop constraint package_orders_quantity_check,
 add constraint package_orders_quantity_check check(quantity in (5,10,15,20) or (campus_order and quantity=1));
alter table ashtra_school.credit_events drop constraint credit_events_check,
 add constraint credit_events_check check(
     (kind='grant' and lesson is null and delta in (1,5,10,15,20))
     or (kind='reserve' and lesson is not null and delta=-1)
     or (kind='restore' and lesson is not null and delta=1));

-- Only the verified learner's own primary record, with consent and completed
-- onboarding, and a teacher who can actually access the school and offer hours.
create function ashtra_school.campus_purchase_allowed(p_student uuid, p_teacher uuid)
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
    and v.email_confirmed_at is not null and v.deleted_at is null and coalesce(v.banned_until,now())<=now()
    and l.data->'campus_profile'->>'updated_at' is not null
    and t.active and t.rate_currency='USD' and t.rate_cents=2500
    and exists(select from ashtra_school.teacher_weekly_availability w where w.teacher_id=t.id)
    and exists(select from ashtra_school.teacher_programmes p where p.teacher_id=t.id)
    and not exists(select from ashtra_school.package_orders prior where prior.student=l.id and
       prior.teacher=t.id and ashtra_school.payment_review(prior.session_id))
    and not exists(select from ashtra_school.lesson_reservations r where r.student_id=l.id
       and r.teacher_id=t.id and ashtra_school.payment_review(r.stripe_session_id))
    and coalesce((select coalesce(f.recommendation='continue' and f.outcome='completed',false)
      from ashtra_school.lesson_reservations r left join ashtra_school.lesson_reports f on f.lesson=r.lesson_id
      where r.student_id=l.id and r.teacher_id=t.id and r.status='confirmed' and r.ends_at<=now()
      order by r.ends_at desc limit 1),true)
 )
$$;
revoke all on function ashtra_school.campus_purchase_allowed(uuid,uuid) from public,anon,authenticated,service_role;

create function ashtra_rpc_private.campus_orders(p_action text,p_input jsonb)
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
     and o.test_only and ashtra_school.owns_lead(o.student);
   if not found then return '{"state":"unknown"}'::jsonb; end if;
   return jsonb_build_object('test',true,'order',purchase.id,'total',purchase.unit_cents*purchase.quantity,
     'state',case when ashtra_school.payment_review(purchase.session_id) then 'review'
       when purchase.closed_reason is not null then purchase.closed_reason
       when purchase.paid_at is not null and exists(select from ashtra_school.credit_events ce
        where ce.purchase=purchase.id and ce.kind='grant' and ce.delta=purchase.quantity) then 'credited'
       when purchase.created<=clock_timestamp()-interval '60 minutes' then 'expired'
       else 'pending' end);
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
        or not purchase.campus_order or purchase.unit_cents<>amount
     then raise insufficient_privilege; end if;
   else
     -- Refreshes and duplicate tabs resume the same still-open quote.
     select * into purchase from ashtra_school.package_orders o where o.student=student_id and o.teacher=teacher_id
       and o.quantity=qty and o.campus_order and o.paid_at is null and o.closed_reason is null and o.unit_cents=amount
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
 select case when $1 in ('catalogue','campus_order','order_status') then ashtra_rpc_private.campus_orders($1,$2)
   else ashtra_rpc_private.school_desk($1,$2) end
$$;
revoke all on function public.ashtra_school_desk(text,jsonb) from public,anon,service_role;
grant execute on function public.ashtra_school_desk(text,jsonb) to authenticated;

create or replace function public.ashtra_pack_checkout(p_action text,p_order uuid,p_session text default null,
  p_amount integer default null,p_event text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o ashtra_school.package_orders; eligible boolean;
begin
 if auth.role() is distinct from 'service_role' then raise insufficient_privilege; end if;
 select * into strict o from ashtra_school.package_orders where id=p_order for update;
 if not o.test_only then raise insufficient_privilege; end if;
 eligible:=case when o.campus_order then ashtra_school.campus_purchase_allowed(o.student,o.teacher)
                else ashtra_school.pack_allowed(o.student,o.teacher) end;
 if p_action='details' then
   if o.paid_at is not null or o.closed_reason is not null or o.created<=clock_timestamp()-interval '60 minutes'
      or (o.session_id is null and o.created<=clock_timestamp()-interval '27 minutes') or not eligible
     then raise exception 'Order unavailable'; end if;
   return jsonb_build_object('quantity',o.quantity,'total',o.unit_cents*o.quantity,'session',o.session_id,
     'expires',extract(epoch from o.created+interval '60 minutes')::bigint,
     'teacher',o.teacher,'school',(select t.school from ashtra_school.teachers t where t.id=o.teacher),
     'email',(select email from public.ashtra_leads where id=o.student));
 end if;
 if p_session is null or p_session !~ '^cs_test_[A-Za-z0-9]+$' or p_amount is distinct from o.unit_cents*o.quantity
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
   if o.closed_reason is not null or o.created<=clock_timestamp()-interval '60 minutes' or not eligible then return '"expired"'; end if;
   update ashtra_school.package_orders set paid_at=now(),payment_event=p_event where id=o.id;
   insert into ashtra_school.credit_events(purchase,kind,delta) values(o.id,'grant',o.quantity);
   return '"confirmed"';
 end if;
 raise exception 'Unbound or expired order';
end $$;
revoke all on function public.ashtra_pack_checkout(text,uuid,text,integer,text) from public,anon,authenticated;
grant execute on function public.ashtra_pack_checkout(text,uuid,text,integer,text) to service_role;

commit;
