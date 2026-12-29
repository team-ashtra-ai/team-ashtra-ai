begin;
-- Never use actual accounts. Run the installed progress query over temporary rows.
create temp table fake_members(uid uuid,role text,learner int,enabled boolean,since_epoch bigint);
create temp table fake_leads(id int,full_name text,data jsonb);
create temp table fake_lessons(student_id int,teacher_id int,lesson_id int,starts_at timestamptz,ends_at timestamptz,programme_key text,status text,cancelled_at timestamptz,test_only boolean);
create temp table fake_reports(lesson int,published_at timestamptz,shared_feedback text,homework text,submitted text,assessment text,recommendation text,outcome text);
create temp table fake_answers(lesson int,version int,reviewed_at timestamptz);
insert into fake_members values('00000000-0000-4000-8000-000000000001','staff',null,true,0);
insert into fake_leads values(1,'Sample','{}'),(2,'Other','{}');
insert into fake_lessons select case when i=3 then 2 else 1 end,i,i,now()-interval '2 hours',now()-interval '1 hour','example','confirmed',null,false from generate_series(1,3) i;
insert into fake_reports select i,now(),'public-'||i,'question','answer','private-'||i,'notes','completed' from generate_series(1,3) i;
insert into fake_answers values(1,1,now()),(1,2,null),(2,1,now());
do $$
declare s text:=(select prosrc from pg_proc where oid='ashtra_rpc_private.ashtra_campus_progress(jsonb)'::regprocedure);
 result jsonb;
begin
 s:=replace(s,'auth.uid()','''00000000-0000-4000-8000-000000000001''::uuid');
 s:=replace(s,'auth.jwt()','''{"iat":1}''::jsonb');
 s:=replace(s,'ashtra_private.members','pg_temp.fake_members');
 s:=replace(s,'public.ashtra_leads','pg_temp.fake_leads');
 s:=replace(s,'ashtra_school.lesson_reservations','pg_temp.fake_lessons');
 s:=replace(s,'ashtra_school.lesson_reports','pg_temp.fake_reports');
 s:=replace(s,'ashtra_school.homework_versions','pg_temp.fake_answers');
 s:=replace(s,'ashtra_school.teaches(reservation.teacher_id)','(reservation.teacher_id=1)');
 s:=replace(s,'ashtra_school.owns_lead(reservation.student_id)','(reservation.student_id=1)');
 if position('ashtra_' in s)>0 then raise exception 'Unexpected dependency'; end if;
 execute 'create function pg_temp.progress_test(p_input jsonb) returns jsonb language plpgsql as '||quote_literal(s);
 result:=pg_temp.progress_test('{}');
 if jsonb_array_length(result->'students')<>1 or result#>>'{students,0,completedLessons}' is distinct from '1'
   or result#>>'{students,0,homeworkReviewed}' is distinct from '0'
   or result::text like '%private-2%' or result::text not like '%private-1%' then raise exception 'Teacher scope or version'; end if;
 update fake_members set role='learner',learner=1;
 result:=pg_temp.progress_test('{}');
 if jsonb_array_length(result->'students')<>1 or result#>>'{students,0,completedLessons}' is distinct from '2'
   or result#>>'{students,0,homeworkReviewed}' is distinct from '1'
   or result::text like '%private-%' or result::text like '%public-3%' then raise exception 'Learner scope'; end if;
end $$;
rollback;
