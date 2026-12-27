-- Expose a learner's study goals only to a mapped teacher on a confirmed lesson.
begin;
create or replace function public.ashtra_campus_profile(p_action text,p_input jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); learner uuid; record_data jsonb; profile jsonb;
 goals text; level text; exam text; exam_goal text; language text; timezone text;
begin
 if actor is null or jsonb_typeof(p_input) is distinct from 'object' or length(p_input::text)>2400
 then raise insufficient_privilege; end if;
 if exists(select from ashtra_private.members m where m.uid=actor and m.role='learner' and m.enabled
     and m.since_epoch<=coalesce((auth.jwt()->>'iat')::bigint,0)) then
   select m.learner,l.data into strict learner,record_data
   from ashtra_private.members m join public.ashtra_leads l on l.id=m.learner where m.uid=actor;
 elsif p_action='read' and coalesce(p_input->>'lesson','') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
   -- The lesson id is a narrow proof of teaching assignment, not a lead lookup.
   select r.student_id,l.data into learner,record_data
   from ashtra_school.lesson_reservations r join public.ashtra_leads l on l.id=r.student_id
   where r.lesson_id=(p_input->>'lesson')::uuid and r.status='confirmed'
     and ashtra_school.teaches(r.teacher_id);
   if not found then raise insufficient_privilege; end if;
 else raise insufficient_privilege;
 end if;
 if p_action='read' then
   return coalesce(record_data->'campus_profile','{}'::jsonb);
 end if;
 if not exists(select from ashtra_private.members m where m.uid=actor and m.role='learner' and m.enabled
     and m.since_epoch<=coalesce((auth.jwt()->>'iat')::bigint,0)) then raise insufficient_privilege; end if;
 if p_action is distinct from 'save' then raise invalid_parameter_value; end if;
 goals:=btrim(coalesce(p_input->>'goals',''));
 level:=p_input->>'level'; exam:=p_input->>'exam'; exam_goal:=btrim(coalesce(p_input->>'exam_goal',''));
 language:=p_input->>'language'; timezone:=p_input->>'timezone';
 if length(goals) not between 5 and 1000
   or level not in ('unsure','beginner','elementary','intermediate','advanced')
   or exam not in ('none','IELTS','CELPE-Bras','other')
   or (exam<>'none' and length(exam_goal) not between 2 and 160)
   or language not in ('en','pt-BR')
   or not exists(select from pg_catalog.pg_timezone_names z where z.name=timezone)
 then raise invalid_parameter_value; end if;
 profile:=jsonb_build_object('goals',goals,'level',level,'exam',exam,
   'exam_goal',case when exam='none' then '' else exam_goal end,
   'language',language,'timezone',timezone,'updated_at',now());
 update public.ashtra_leads set data=jsonb_set(coalesce(data,'{}'::jsonb),'{campus_profile}',profile,true)
 where id=learner;
 return profile;
end $$;
commit;
