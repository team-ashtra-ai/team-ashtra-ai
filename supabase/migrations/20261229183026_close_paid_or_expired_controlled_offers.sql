set local lock_timeout='4s';
-- Stop new access at the first paid order, independent of scheduler lag.
-- Existing Stripe events and settlement never depend on the cleanup job.
do $migration$
declare
 gate text:=pg_get_functiondef('ashtra_school.offer_access(ashtra_school.live_offers,uuid,uuid)'::regprocedure);
begin
 gate:=replace(gate,'f.controlled_student=learner',$body$f.controlled_student=learner
    and not exists(select from ashtra_school.package_orders paid
      where paid.controlled_open=f.opens_at and not paid.test_only and paid.paid_at is not null)$body$);
 if position('paid.controlled_open' in gate)=0 then raise exception 'Review offer eligibility'; end if;
 execute gate;
end $migration$;

create table ashtra_school.controlled_closures(
 opened timestamptz primary key, teacher uuid not null,
 closed timestamptz not null default clock_timestamp(),
 cause text not null check(cause in ('paid','expired'))
);
alter table ashtra_school.controlled_closures enable row level security;
revoke all on ashtra_school.controlled_closures from public,anon,authenticated;
create function ashtra_school.close_controlled_sales()
returns integer language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
 with finished as (
  update ashtra_school.live_offers f set enabled=false
   where f.enabled and f.audience='controlled' and
     (f.closes_at<=statement_timestamp() or exists(
       select from ashtra_school.package_orders o where o.controlled_open=f.opens_at
         and not o.test_only and o.paid_at is not null))
   returning f.opens_at,f.teacher
 )
 insert into ashtra_school.controlled_closures(opened,teacher,cause)
 select x.opens_at,x.teacher,case when exists(select from ashtra_school.package_orders o
    where o.controlled_open=x.opens_at and not o.test_only and o.paid_at is not null)
    then 'paid' else 'expired' end
 from finished x on conflict(opened) do nothing;
 get diagnostics n=row_count;
 return n;
end $$;
revoke all on function ashtra_school.close_controlled_sales() from public,anon,authenticated,service_role;
do $install$
begin
 if exists(select from pg_extension where extname='pg_cron') then
   perform cron.schedule('ashtra-close-controlled-sales','* * * * *','select ashtra_school.close_controlled_sales()');
 end if;
end $install$;
