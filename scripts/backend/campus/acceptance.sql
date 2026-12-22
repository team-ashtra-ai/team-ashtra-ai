-- Entire test runs as a subtransaction and rolls back. No auth accounts, emails or files.
do $test$
declare
 teacher uuid:=gen_random_uuid(); pupil uuid:=gen_random_uuid(); other_user uuid:=gen_random_uuid();
 person uuid; other_case uuid; quote uuid; study uuid; task uuid; lesson uuid; req uuid:=gen_random_uuid(); data jsonb;
 d timestamptz:=(date_trunc('week',now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')+interval '42 days 8 hours';
begin
 begin
 insert into public.ashtra_leads(external_submission_id,source,email,consent_privacy,data)
 values(gen_random_uuid(),'contact','test4@example.invalid',true,'{"programme":"english_with_ashlyn/help"}') returning id into person;
 insert into public.ashtra_leads(external_submission_id,source,email,consent_privacy,data)
 values(gen_random_uuid(),'contact','other4@example.invalid',true,'{}') returning id into other_case;
 insert into ashtra_private.members(uid,role,learner,since_epoch) values(teacher,'staff',null,0),(pupil,'learner',person,0),(other_user,'learner',other_case,0);
 insert into ashtra_private.ownership values(person,teacher);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',teacher,'iat',100)::text,true);
 begin perform public.ashtra_campus('read',other_case);raise exception 'Foreign case exposed';exception when insufficient_privilege then null;end;
 perform public.ashtra_campus('offer',person,jsonb_build_object('text','Twelve hours of English tuition','units',12,'expires',now()+interval '1 day'),req);
 select id into quote from ashtra_private.offers where lead_id=person;
 perform public.ashtra_campus('decision',person,jsonb_build_object('id',quote,'decision','admitted'),gen_random_uuid());
 data:=public.ashtra_campus('enrol',person,jsonb_build_object('id',quote,'contract','yes','text','Mock course'),gen_random_uuid());
 study:=(data#>>'{courses,0,id}')::uuid;
 data:=public.ashtra_campus('plan',person,jsonb_build_object('id',study,'minutes',60,'text','Revision','start',d),gen_random_uuid());
 lesson:=(data#>>'{courses,0,lessons,0,id}')::uuid;
 update public.ashtra_sessions set starts_at=d-interval '84 days',ends_at=d-interval '84 days'+interval '1 hour' where id=lesson;
 perform public.ashtra_campus('attendance',person,jsonb_build_object('id',lesson,'minutes',60),gen_random_uuid());
 req:=gen_random_uuid();
 for i in 1..2 loop
 data:=public.ashtra_campus('assign',person,jsonb_build_object('id',study,'text','Write a paragraph','due',current_date),req);
 end loop;
 if jsonb_array_length(data#>'{courses,0,tasks}')<>1 then raise exception 'Duplicate task';end if;
 task:=(data#>>'{courses,0,tasks,0,id}')::uuid;
 perform public.ashtra_campus('document',person,jsonb_build_object('id',study,'kind','transcript'),gen_random_uuid());
 perform set_config('request.jwt.claims',jsonb_build_object('sub',other_user,'iat',100)::text,true);
 begin perform public.ashtra_campus('read',person);raise exception 'Foreign case exposed';exception when insufficient_privilege then null;end;
 begin perform public.ashtra_campus('submit',other_case,jsonb_build_object('id',task,'text','Invalid'),gen_random_uuid());raise exception 'Foreign task modified';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',pupil,'iat',100)::text,true);
 data:=public.ashtra_campus('submit',person,jsonb_build_object('id',task,'text','A sample'),gen_random_uuid());
 if data#>>'{courses,0,documents}' is not null or data->>'contact' is not null then raise exception 'Staff data exposed'; end if;
 perform public.ashtra_campus('support',person,'{"text":"Test support"}',gen_random_uuid());
 begin perform public.ashtra_campus('review',person,'{}',gen_random_uuid());raise exception 'Privilege error';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',teacher,'iat',100)::text,true);
 data:=public.ashtra_campus('feedback',person,jsonb_build_object('id',task,'text','Good evidence'),gen_random_uuid());
 perform public.ashtra_campus('reply',person,jsonb_build_object('id',data#>>'{help,0,id}','text','Resolved'),gen_random_uuid());
 perform set_config('request.jwt.claims',jsonb_build_object('sub',pupil,'iat',100)::text,true);
 data:=public.ashtra_campus('read',person);
 if data#>>'{courses,0,tasks,0,feedback}' is distinct from 'Good evidence' or data#>>'{courses,0,lessons,0,attended}' is distinct from '60' or data#>>'{help,0,reply}' is distinct from 'Resolved' then raise exception 'Cycle failed'; end if;
 update ashtra_private.members set enabled=false where uid=pupil;
 begin perform public.ashtra_campus('read',person);raise exception 'Revocation failed';exception when insufficient_privilege then null;end;
 update ashtra_private.members set enabled=true,since_epoch=200 where uid=pupil;
 begin perform public.ashtra_campus('read',person);raise exception 'Old login accepted';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',pupil,'iat',201)::text,true);
 perform public.ashtra_campus('read',person);
 raise exception using errcode='Z0004',message='Roll back';
 exception when sqlstate 'Z0004' then null; end;
 if exists(select from public.ashtra_leads where id=person) then raise exception 'Test cleanup failed';end if;
end $test$;
