-- Isolated branch test against temporary tables only. Run after the migration.
begin;
create temp table fake_orders(id uuid,created timestamptz,paid_at timestamptz,test_only boolean);
insert into fake_orders values('00000000-0000-4000-8000-000000000001',now()-interval '1 day',now(),false);
create temp table fake_events(actor uuid,action text,subject uuid);
create temp table fake_evidence (like ashtra_school.order_evidence including all);
do $$
declare
 src text:=(select prosrc from pg_proc where oid='ashtra_rpc_private.school_desk(text,jsonb)'::regprocedure);
begin
 src:=split_part(split_part(src,'if p_action=''record_order_evidence'' then',2),'if p_action=''pause_live_offers'' then',1);
 src:=replace(replace(replace(replace(src,'ashtra_school.package_orders','pg_temp.fake_orders'),'ashtra_school.order_evidence','pg_temp.fake_evidence'),'ashtra_school.desk_events','pg_temp.fake_events'),'auth.uid()','v_user');
 execute 'create function pg_temp.record_test(p_input jsonb, admin boolean) returns jsonb language plpgsql as $body$
 declare v_user uuid:= ''00000000-0000-4000-8000-000000000002''; actor uuid:=v_user; target uuid:=(p_input->>''id'')::uuid; v_request uuid:=(p_input->>''key'')::uuid; pack pg_temp.fake_orders;
 begin if true then '||src||' end $body$';
end $$;
do $$
declare x jsonb:=jsonb_build_object('id','00000000-0000-4000-8000-000000000001','key',gen_random_uuid(),
 'effective',(now() at time zone 'America/Sao_Paulo')::date,'kind','nfse','confirmed',true,'currency','BRL','minor',12000,'reference','TEST-01');
begin
 begin perform pg_temp.record_test(x,false);raise exception 'role'; exception when insufficient_privilege then null;end;
 begin perform pg_temp.record_test(x||'{"currency":"USD"}',true);raise exception 'currency';exception when invalid_parameter_value then null;end;
 perform pg_temp.record_test(x,true);
 perform pg_temp.record_test(x,true);
 begin perform pg_temp.record_test(x||'{"minor":34}',true);raise exception 'mismatch';exception when invalid_parameter_value then null;end;
 if (select count(*) from fake_events)<>1 or (select count(*) from fake_evidence)<>1 then raise exception 'duplicate';end if;
 update fake_orders set test_only=true;
 begin perform pg_temp.record_test(x,true);raise exception 'sandbox';exception when invalid_parameter_value then null;end;
end $$;
rollback;
