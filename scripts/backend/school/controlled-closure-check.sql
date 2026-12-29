begin;
create temp table fake_offers(enabled boolean,audience text,opens_at timestamptz,closes_at timestamptz,teacher uuid default gen_random_uuid());
create temp table fake_orders(controlled_open timestamptz,test_only boolean,paid_at timestamptz);
create temp table fake_closures (like ashtra_school.controlled_closures including all);
insert into fake_offers(enabled,audience,opens_at,closes_at) values
 (true,'public',null,null),
 (true,'controlled',now()-interval '40 minutes',now()-interval '10 minutes'),
 (true,'controlled',now()-interval '5 minutes',now()+interval '5 minutes'),
 (true,'controlled',now()-interval '2 minutes',now()+interval '6 minutes');
insert into fake_orders values(now()-interval '5 minutes',false,now()),(now()-interval '2 minutes',true,now());
do $$
declare src text:=(select prosrc from pg_proc where oid='ashtra_school.close_controlled_sales()'::regprocedure);
begin
 src:=replace(replace(replace(src,'ashtra_school.live_offers','pg_temp.fake_offers'),'ashtra_school.package_orders','pg_temp.fake_orders'),'ashtra_school.controlled_closures','pg_temp.fake_closures');
 execute 'create function pg_temp.close_test() returns integer language plpgsql as '||quote_literal(src);
 if pg_temp.close_test()<>2 then raise exception 'Expected two closures';end if;
 if pg_temp.close_test()<>0 or (select count(distinct cause) from fake_closures)<>2
  or (select count(*) from fake_offers where enabled)<>2 or exists(select from fake_offers where audience='public' and not enabled)
 then raise exception 'Unexpected cleanup';end if;
end $$;
rollback;
