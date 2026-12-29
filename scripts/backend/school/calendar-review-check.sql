-- Isolated synthetic branch check, no outbound calls.
begin;
create temp table fake_lessons(lesson_id uuid,revision int,test_only boolean,cancelled_at timestamptz,status text,starts_at timestamptz);
create temp table fake_jobs(lesson uuid,revision int,state text,attempts int,issued timestamptz,finished timestamptz,ticket_digest text,due timestamptz);
create temp table fake_events(actor uuid,action text,subject uuid);
do $$
declare src text:=(select prosrc from pg_proc where oid='ashtra_rpc_private.school_desk(text,jsonb)'::regprocedure);
begin
 src:=split_part(split_part(src,'if p_action=''retry_calendar'' then',2),'if p_action=''pause_live_offers'' then',1);
 src:=replace(replace(replace(src,'ashtra_school.lesson_reservations','pg_temp.fake_lessons'),'ashtra_school.calendar_jobs','pg_temp.fake_jobs'),'ashtra_school.desk_events','pg_temp.fake_events');
 execute 'create function pg_temp.retry_test(p_input jsonb,admin boolean) returns jsonb language plpgsql as $body$
 declare actor uuid:=gen_random_uuid(); target uuid:=(p_input->>''id'')::uuid;
 begin if true then '||src||' end $body$';
end $$;
do $$
declare k uuid:=gen_random_uuid(); x jsonb:=jsonb_build_object('id',k,'revision',2,'confirmed',true,'operation','sync');
begin
 insert into fake_lessons values(k,2,false,null,'confirmed',now()+interval '1 day');
 insert into fake_jobs values(k,2,'review',6,now()-interval '1 hour',null,null,now());
 begin perform pg_temp.retry_test(x,false);raise exception 'role';exception when insufficient_privilege then null;end;
 begin perform pg_temp.retry_test(x||'{"revision":1}',true);raise exception 'stale';exception when invalid_parameter_value then null;end;
 begin perform pg_temp.retry_test(x||'{"operation":"cancel"}',true);raise exception 'wrong operation';exception when invalid_parameter_value then null;end;
 perform pg_temp.retry_test(x,true);
 begin perform pg_temp.retry_test(x,true);raise exception 'replay';exception when invalid_parameter_value then null;end;
 if (select count(*) from fake_events)<>1 or (select count(*) from fake_jobs where state='pending' and attempts=0)<>1 then raise exception 'retry'; end if;
 update fake_jobs set state='review',attempts=6;
 update fake_lessons set test_only=true;
 begin perform pg_temp.retry_test(x,true);raise exception 'sandbox';exception when invalid_parameter_value then null;end;
 update fake_lessons set test_only=false,cancelled_at=now(),status='expired';
 perform pg_temp.retry_test(x||'{"operation":"cancel"}',true);
end $$;
rollback;
