begin;
set local lock_timeout='3s';
-- Recognise terminal sandbox refunds only for future order eligibility.
-- The original payment stays under payment_review for all redemption paths.
create function ashtra_school.finished_test_refund(p_order uuid) returns boolean
language sql stable set search_path='' as $$
 select exists(
  select from ashtra_school.package_orders po
  where po.id=p_order and po.test_only and po.session_id like 'cs\_test\_%'
    and po.paid_at is not null and po.closed_reason is null
    and exists(select from ashtra_school.checkout_exceptions x where x.session_id=po.session_id
      and x.kind='refunded' and x.amount=po.unit_cents*po.quantity and x.refunded=x.amount)
    and not exists(select from ashtra_school.checkout_exceptions x where x.session_id=po.session_id
      and x.kind not in ('partial_refund','refunded'))
    and (select sum(delta) from ashtra_school.credit_events where purchase=po.id)=0
    and (select sum(delta) from ashtra_school.credit_events where purchase=po.id and kind='grant')=po.quantity
    and not exists(select from ashtra_school.credit_events c join ashtra_school.lesson_reservations r
      on r.lesson_id=c.lesson where c.purchase=po.id and c.kind='reserve'
      and (not r.test_only or r.ends_at+interval '15 minutes'>now()))
 )
$$;
revoke all on function ashtra_school.finished_test_refund(uuid) from public,anon,authenticated;

CREATE OR REPLACE FUNCTION ashtra_school.purchase_allowed_in_mode(p_student uuid, p_teacher uuid, p_test boolean)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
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
       prior.teacher=t.id and prior.test_only=p_test and ashtra_school.payment_review(prior.session_id)
       and not (p_test and prior.test_only and ashtra_school.finished_test_refund(prior.id)))
    and not exists(select from ashtra_school.lesson_reservations r where r.student_id=l.id
       and r.teacher_id=t.id and r.test_only=p_test and ashtra_school.payment_review(r.stripe_session_id))
 )
$function$
;
create or replace function ashtra_rpc_private.package_ledger(p_input jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare page_no int:=coalesce((p_input->>'page')::int,0);
begin
 if public.ashtra_school_is_admin() is not true or page_no not between 0 and 10000 then raise insufficient_privilege; end if;
 return jsonb_build_object(
  'offers',(select coalesce(jsonb_agg(jsonb_build_object('teacher',t.display_name,'school',t.school,
   'quantity',f.quantity,'total',f.quantity*f.unit_cents,'terms',f.terms_version,'enabled',f.enabled)
   order by t.school,t.display_name,f.quantity),'[]')
   from ashtra_school.live_offers f join ashtra_school.teachers t on t.id=f.teacher),
  'orders',(select coalesce(jsonb_agg(to_jsonb(v) order by v.created desc,v.id desc),'[]') from (
    select o.id,o.created,o.test_only,t.school,t.display_name,o.quantity,o.quantity*o.unit_cents total,
     o.paid_at,o.closed_reason,o.session_id is not null checkout,
     c.granted,c.balance,x.refunded,x.disputed,x.late_capture,ashtra_school.finished_test_refund(o.id) as reconciled,
     ((x.needs_review and not ashtra_school.finished_test_refund(o.id)) or c.granted<>case when o.paid_at is null then 0 else o.quantity end
       or c.balance<0 or c.balance>c.granted or (o.paid_at is not null and o.closed_reason is not null)) as review
    from (select * from ashtra_school.package_orders order by created desc,id desc limit 25 offset page_no*25) o
    join ashtra_school.teachers t on t.id=o.teacher
    cross join lateral (select coalesce(sum(delta) filter(where kind='grant'),0) granted,coalesce(sum(delta),0) balance
      from ashtra_school.credit_events where purchase=o.id) c
    cross join lateral (select coalesce(max(refunded),0) refunded,
      coalesce(bool_or(kind='disputed'),false) disputed,coalesce(bool_or(kind='late_capture'),false) late_capture,
      coalesce(bool_or(kind<>'failed'),false) needs_review
      from ashtra_school.checkout_exceptions where session_id=o.session_id) x
  ) v)
 );
end $$;
revoke all on function ashtra_rpc_private.package_ledger(jsonb) from public,anon,authenticated;
grant execute on function ashtra_rpc_private.package_ledger(jsonb) to authenticated;

commit;
