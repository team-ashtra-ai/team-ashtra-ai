set local lock_timeout='4s';
-- Manual supporting references only. Never settle, adjust credits or issue an invoice here.
create table ashtra_school.order_evidence (
 request_id uuid primary key,
 purchase uuid not null references ashtra_school.package_orders(id),
 actor uuid not null,
 kind text not null check(kind in ('payout','bank','refund','dispute','nfse','nfse_cancel','adjustment')),
 reference text not null check(reference ~ '^[A-Za-z0-9][A-Za-z0-9._/-]{1,79}$'),
 currency text not null check(currency in ('USD','BRL')),
 minor bigint not null check(minor between 1 and 99999999999),
 effective date not null check(isfinite(effective)),
 recorded timestamptz not null default clock_timestamp(),
 unique(purchase,kind,reference)
);
alter table ashtra_school.order_evidence enable row level security;
revoke all on ashtra_school.order_evidence from public,anon,authenticated;
do $migration$
declare
 desk text:=pg_get_functiondef('ashtra_rpc_private.school_desk(text,jsonb)'::regprocedure);
 ledger text:=pg_get_functiondef('ashtra_rpc_private.package_ledger(jsonb)'::regprocedure);
begin
 desk:=replace(desk,'if p_action=''pause_live_offers'' then',$body$
 if p_action='record_order_evidence' then
   if admin is not true then raise insufficient_privilege; end if;
   if p_input->'confirmed' is distinct from 'true'::jsonb or v_request is null
     or coalesce(p_input->>'minor','') !~ '^[1-9][0-9]{0,10}$'
     or coalesce(p_input->>'effective','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
     or (p_input->>'effective')::date>(now() at time zone 'America/Sao_Paulo')::date
     or (p_input->>'kind' in ('nfse','nfse_cancel') and p_input->>'currency'<>'BRL')
     then raise invalid_parameter_value; end if;
   select * into pack from ashtra_school.package_orders where id=target and not test_only
     and paid_at is not null for update;
   if not found or (p_input->>'effective')::date < (pack.created at time zone 'America/Sao_Paulo')::date
     then raise invalid_parameter_value; end if;
   insert into ashtra_school.order_evidence(request_id,purchase,actor,kind,reference,currency,minor,effective)
    values(v_request,target,actor,p_input->>'kind',p_input->>'reference',p_input->>'currency',
      (p_input->>'minor')::bigint,(p_input->>'effective')::date) on conflict do nothing;
   if found then
     insert into ashtra_school.desk_events(actor,action,subject) values(actor,'order_evidence',target);
   elsif not exists(select from ashtra_school.order_evidence e where e.request_id=v_request
     and e.actor=auth.uid() and e.purchase=target and e.reference=p_input->>'reference'
     and e.kind=p_input->>'kind' and e.currency=p_input->>'currency'
     and e.minor=(p_input->>'minor')::bigint and e.effective=(p_input->>'effective')::date)
     then raise invalid_parameter_value; end if;
   return jsonb_build_object('recorded',true);
 end if;
 if p_action='pause_live_offers' then$body$);
 ledger:=replace(ledger,'o.currency, f.finance,',$body$o.currency, f.finance,
     coalesce((select jsonb_agg(jsonb_build_object('kind',e.kind,'reference',e.reference,
       'currency',e.currency,'minor',e.minor,'effective',e.effective,'recorded',e.recorded)
       order by e.recorded,e.request_id) from ashtra_school.order_evidence e where e.purchase=o.id),'[]') evidence,$body$);
 if position('record_order_evidence' in desk)=0 or position('order_evidence' in ledger)=0
 then raise exception 'Review desk and ledger definitions'; end if;
 execute desk;
 execute ledger;
 if has_table_privilege('authenticated','ashtra_school.order_evidence','SELECT,INSERT,UPDATE,DELETE')
 or has_table_privilege('anon','ashtra_school.order_evidence','SELECT,INSERT,UPDATE,DELETE')
 then raise exception 'Direct access not allowed'; end if;
 begin
   perform public.ashtra_school_desk('record_order_evidence','{"confirmed":true}');
   raise exception 'Unexpected anonymous evidence write';
 exception when insufficient_privilege then null; end;
end $migration$;
