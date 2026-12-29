-- Provider evidence for original charge only. Refunds, disputes and bank payout remain separate.
alter table ashtra_school.purchase_checks add column finance jsonb;
create function public.ashtra_record_purchase_finance(p_attempt uuid,p_facts jsonb)
returns boolean language plpgsql security definer set search_path to '' as $$
begin
 if auth.role() is distinct from 'service_role' then raise insufficient_privilege; end if;
 if jsonb_typeof(p_facts) is distinct from 'object'
 or not (p_facts ?& array['charge','balance_transaction','gross','fee','net','currency','status','available_on','refunded','disputed','exchange_rate'])
 or exists (select 1 from unnest(array['charge','balance_transaction','currency','status','gross','fee','net','available_on','refunded','disputed']) k where p_facts->>k is null)
 or (p_facts->>'charge') !~ '^ch_[A-Za-z0-9]+$'
 or (p_facts->>'balance_transaction') !~ '^txn_[A-Za-z0-9]+$'
 or (p_facts->>'currency') !~ '^[a-z]{3}$'
 or (p_facts->>'status') not in ('pending','available')
 or jsonb_typeof(p_facts->'disputed') is distinct from 'boolean'
 or (p_facts->>'gross')::bigint <= 0
 or (p_facts->>'fee')::bigint < 0
 or (p_facts->>'gross')::bigint-(p_facts->>'fee')::bigint is distinct from (p_facts->>'net')::bigint
 or (p_facts->>'refunded')::bigint < 0
 or (p_facts->>'available_on')::bigint <= 0
 or ((p_facts->>'exchange_rate') is not null and (p_facts->>'exchange_rate')::numeric <= 0)
 then return false; end if;
 update ashtra_school.purchase_checks c
 set finance=jsonb_build_object('checked_at',now(),'charge',p_facts->'charge',
 'balance_transaction',p_facts->'balance_transaction','gross',p_facts->'gross',
 'fee',p_facts->'fee','net',p_facts->'net','currency',p_facts->'currency',
 'status',p_facts->'status','available_on',p_facts->'available_on',
 'refunded',p_facts->'refunded','disputed',p_facts->'disputed','exchange_rate',p_facts->'exchange_rate')
 from ashtra_school.package_orders o
 where c.purchase=o.id and c.attempt=p_attempt and c.claimed>now()-interval '90 seconds'
 and c.checked is null and o.paid_at is not null
 and (p_facts->>'refunded')::bigint between 0 and o.quantity*o.unit_cents;
 return found;
end $$;
revoke all on function public.ashtra_record_purchase_finance(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.ashtra_record_purchase_finance(uuid,jsonb) to service_role;
CREATE OR REPLACE FUNCTION ashtra_rpc_private.package_ledger(p_input jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
     o.paid_at,o.closed_reason,o.session_id is not null checkout,o.currency, f.finance,
     c.granted,c.balance,x.refunded,x.disputed,x.late_capture,ashtra_school.finished_test_refund(o.id) as reconciled,
     ((x.needs_review and not ashtra_school.finished_test_refund(o.id)) or c.granted<>case when o.paid_at is null then 0 else o.quantity end
       or c.balance<0 or c.balance>c.granted or (o.paid_at is not null and o.closed_reason is not null)) as review
    from (select * from ashtra_school.package_orders order by created desc,id desc limit 25 offset page_no*25) o
    join ashtra_school.teachers t on t.id=o.teacher
    left join ashtra_school.purchase_checks f on f.purchase=o.id
    cross join lateral (select coalesce(sum(delta) filter(where kind='grant'),0) granted,coalesce(sum(delta),0) balance
      from ashtra_school.credit_events where purchase=o.id) c
    cross join lateral (select coalesce(max(refunded),0) refunded,
      coalesce(bool_or(kind='disputed'),false) disputed,coalesce(bool_or(kind='late_capture'),false) late_capture,
      coalesce(bool_or(kind<>'failed'),false) needs_review
      from ashtra_school.checkout_exceptions where session_id=o.session_id) x
  ) v)
 );
end $function$;
CREATE OR REPLACE FUNCTION public.ashtra_purchase_check(p_order uuid, p_refresh boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
 if auth.uid() is null or public.ashtra_school_is_admin() is not true then raise insufficient_privilege; end if;
 if p_refresh then perform ashtra_school.issue_purchase_check(p_order); end if;
 select jsonb_build_object('checked',checked,'payment',payment,'calendar',calendar,'finance',finance,
  'state',case when checked is not null then 'done' when requested>now()-interval '90 seconds' then 'pending' else 'retry' end)
 into result from ashtra_school.purchase_checks where purchase=p_order;
 return coalesce(result,'{}'::jsonb);
end $function$;
