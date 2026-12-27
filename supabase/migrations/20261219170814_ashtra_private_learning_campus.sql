-- Operator-only provisioning. No self-assignment, email lookup or role in client metadata.
create table ashtra_private.members (
 uid uuid primary key, role text not null check(role in ('staff','learner')),
 learner uuid unique references public.ashtra_leads(id) on delete cascade,
 enabled boolean not null default true,
 since_epoch bigint not null default floor(extract(epoch from clock_timestamp()))::bigint,
 check((role='learner')=(learner is not null))
);
create table ashtra_private.ownership(
 lead uuid primary key references public.ashtra_leads(id) on delete cascade,
 owner_id uuid not null references ashtra_private.members(uid)
);
create table ashtra_private.studies(
 offer uuid primary key references ashtra_private.offers(id),
 enrollment uuid unique not null references public.ashtra_enrollments(id)
);
create table ashtra_private.tasks(
 id uuid primary key default gen_random_uuid(),
 enrollment uuid not null references public.ashtra_enrollments(id) on delete cascade,
 prompt text not null, due date not null, answer text, submitted timestamptz, feedback text,
 unique(enrollment,prompt,due)
);
create table ashtra_private.help(
 id uuid primary key default gen_random_uuid(), lead uuid not null references public.ashtra_leads(id) on delete cascade,
 question text not null, reply text, created timestamptz default now()
);
create table ashtra_private.campus_actions(
 id uuid primary key, actor uuid not null, lead uuid not null references public.ashtra_leads(id) on delete cascade,
 action text not null, created timestamptz default now()
);
alter table ashtra_private.members enable row level security;
alter table ashtra_private.ownership enable row level security;
alter table ashtra_private.studies enable row level security;
alter table ashtra_private.tasks enable row level security;
alter table ashtra_private.help enable row level security;
alter table ashtra_private.campus_actions enable row level security;
revoke all on all tables in schema ashtra_private from public,anon,authenticated,service_role;

create function ashtra_private.authorised(p_lead uuid) returns text
language plpgsql set search_path='' as $$
declare m ashtra_private.members;
begin
 select * into m from ashtra_private.members where uid=auth.uid() and enabled
  and since_epoch<=coalesce((auth.jwt()->>'iat')::bigint,0) for share;
 if not found then raise insufficient_privilege; end if;
 if p_lead is not null then
   if m.role='staff' then
     perform 1 from ashtra_private.ownership where lead=p_lead and owner_id=m.uid for share;
     if not found then raise insufficient_privilege; end if;
   elsif m.learner is distinct from p_lead then raise insufficient_privilege;
   end if;
 end if;
 return m.role;
end $$;

create function public.ashtra_campus(p_action text default 'read', p_lead uuid default null,
 p_input jsonb default '{}'::jsonb,p_request uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); r text:=ashtra_private.authorised(p_lead); staff boolean:=r='staff';
 ref uuid:=(p_input->>'id')::uuid; words text:=nullif(btrim(p_input->>'text'),'');
 owned uuid; course uuid; enroll uuid; offer ashtra_private.offers; lesson public.ashtra_sessions;
 event_id uuid; started timestamptz; finished timestamptz; mins int; result jsonb;
begin
 if length(p_input::text)>16000 or length(words)>4000 then raise exception 'Check length'; end if;
 if p_action='list' then
   return jsonb_build_object('role',r,'people',coalesce((select jsonb_agg(jsonb_build_object(
    'id',l.id,'name',coalesce(l.full_name,'ASH-TRA'),'programme',l.data->>'programme','status',l.status) order by l.created_at desc)
    from public.ashtra_leads l where l.status<>'archived' and
    ((staff and exists(select 1 from ashtra_private.ownership where owner_id=actor and lead=l.id)) or
     (not staff and l.id=(select learner from ashtra_private.members where uid=actor)))),'[]'));
 end if;
 if p_lead is null then raise insufficient_privilege;end if;
 select id into owned from public.ashtra_leads where id=p_lead and status<>'archived' for update;
 if not found then raise insufficient_privilege;end if;
 if p_action<>'read' then
   if not staff and p_action not in ('submit','support') then raise insufficient_privilege;end if;
   if staff and p_action in ('submit','support') then raise insufficient_privilege;end if;
   insert into ashtra_private.campus_actions(id,actor,lead,action) values(p_request,actor,p_lead,p_action)
     on conflict do nothing;
   if not found then
     if not exists(select from ashtra_private.campus_actions where id=p_request and campus_actions.actor=auth.uid() and lead=p_lead and action=p_action)
       then raise insufficient_privilege; end if;
   else
    if p_action in ('enrol','plan','assign','submit','feedback','support','reply','offer') and words is null then raise exception 'Text required';end if;
    case p_action
    when 'review' then
      update public.ashtra_leads set status='reviewing',updated_at=now() where id=p_lead and status='new';
      if not found then raise exception 'Already reviewed';end if;
    when 'offer' then
      perform ashtra_private.offer(actor::text,p_lead,(p_input->>'units')::integer,words,(p_input->>'expires')::timestamptz);
    when 'decision' then
      if not exists(select from ashtra_private.offers where id=ref and lead_id=p_lead) then raise insufficient_privilege;end if;
      perform ashtra_private.decide(actor::text,ref,p_input->>'decision');
    when 'enrol' then
      select * into offer from ashtra_private.offers where id=ref and lead_id=p_lead and decision='admitted' and expires_at>now() for update;
      if not found or (p_input->>'contract') is distinct from 'yes' then raise exception 'Check admission and agreement';end if;
      insert into public.ashtra_courses(title,planned_minutes,status) values(left(words,180),offer.hours*60,'active') returning id into course;
      insert into public.ashtra_enrollments(lead_id,course_id,status,enrollment_approved_by,enrollment_approved_at,contracted_at)
      values(p_lead,course,'active',actor::text,now(),now()) returning id into enroll;
      insert into ashtra_private.studies values(ref,enroll);
      update public.ashtra_leads set status='enrolled',updated_at=now() where id=p_lead;
    when 'plan','assign','document' then
      select course_id into course from public.ashtra_enrollments where id=ref and lead_id=p_lead and status='active' for update;
      if not found then raise insufficient_privilege;end if;
      if p_action='plan' then
        started:=(p_input->>'start')::timestamptz; mins:=(p_input->>'minutes')::integer;
        finished:=started+make_interval(mins=>mins);
        perform pg_advisory_xact_lock(82002003);
        if mins not between 15 and 180 or started<=now() or extract(isodow from started at time zone 'America/Sao_Paulo')>5
         or (started at time zone 'America/Sao_Paulo')::time<time '07:00' or (finished at time zone 'America/Sao_Paulo')::time>time '17:00'
         or (finished at time zone 'America/Sao_Paulo')::date<>(started at time zone 'America/Sao_Paulo')::date
         or exists(select from public.ashtra_sessions where status<>'cancelled' and starts_at<finished and ends_at>started)
         then raise exception 'Check teaching hours and availability';end if;
        insert into public.ashtra_sessions(course_id,session_number,starts_at,ends_at,title)
         select course,coalesce(max(session_number),0)+1,started,finished,left(words,180) from public.ashtra_sessions where course_id=course;
      elsif p_action='assign' then
        insert into ashtra_private.tasks(enrollment,prompt,due) values(ref,words,(p_input->>'due')::date);
      else
        if exists(select from public.ashtra_documents where enrollment_id=ref and kind=p_input->>'kind' and status in ('draft','reviewed','approved'))
          then raise exception 'Draft exists';end if;
        insert into public.ashtra_documents(enrollment_id,kind,template_version) values(ref,p_input->>'kind','002.2');
      end if;
    when 'attendance','cancel' then
      select s.* into lesson from public.ashtra_sessions s join public.ashtra_enrollments e using(course_id)
       where e.lead_id=p_lead and e.status='active' and s.id=ref and s.status='planned'
       and exists(select from ashtra_private.studies where enrollment=e.id) for update of s;
      if not found then raise insufficient_privilege;end if;
      if p_action='cancel' then
       update public.ashtra_sessions set status='cancelled' where id=ref;
      else
       mins:=(p_input->>'minutes')::int;
       if lesson.ends_at>now() or mins<0 or mins*60>extract(epoch from lesson.ends_at-lesson.starts_at) then raise exception 'Check attendance';end if;
       insert into public.ashtra_attendance(enrollment_id,session_id,outcome,attended_minutes,recorded_by)
       select id,ref,case when mins=0 then 'absent' when mins*60=extract(epoch from lesson.ends_at-lesson.starts_at) then 'present' else 'partial' end,mins,actor::text
        from public.ashtra_enrollments where course_id=lesson.course_id and lead_id=p_lead;
       update public.ashtra_sessions set status='completed' where id=ref;
      end if;
    when 'submit','feedback' then
      update ashtra_private.tasks t set answer=case when staff then answer else words end,
        submitted=case when staff then submitted else now() end,feedback=case when staff then words end
      from public.ashtra_enrollments e where e.id=t.enrollment and e.lead_id=p_lead and e.status='active'
        and t.id=ref and t.feedback is null and ((staff and t.answer is not null) or (not staff and t.answer is null));
      if not found then raise insufficient_privilege; end if;
    when 'support' then
      insert into ashtra_private.help(lead,question) values(p_lead,words);
    when 'reply' then
      update ashtra_private.help set reply=words where id=ref and lead=p_lead and reply is null;
      if not found then raise insufficient_privilege; end if;
    else raise exception 'Unknown action';end case;
    insert into public.ashtra_audit_events(actor_type,actor_ref,event_type,record_type,record_id)
      values(case when staff then 'staff' else 'student' end,actor::text,'campus.'||p_action,'lead',p_lead);
   end if;
 end if;
 select jsonb_build_object(
 'staff',staff,
 'contact',case when staff then jsonb_build_object('email',l.email,'goal',l.data->>'goals','topic',l.data->>'topic','status',l.status,'preference',l.data->>'preferred-start') end,
 'offers',case when staff then (select jsonb_agg(jsonb_build_object('id',o.id,'hours',hours,'amount',tuition_usd,'terms',terms,'expires',expires_at,'decision',decision,'enrolled',st.offer is not null) order by created_at desc) from ashtra_private.offers o left join ashtra_private.studies st on st.offer=o.id where o.lead_id=l.id) end,
 'appointments',(select jsonb_agg(jsonb_build_object('title',kind,'start',starts_at,'end',ends_at) order by starts_at) from ashtra_private.calendar where lead_id=l.id and cancelled_at is null),
 'courses',(select jsonb_agg(jsonb_build_object('id',e.id,'name',c.title,'status',e.status,'minutes',c.planned_minutes,
 'tasks',(select jsonb_agg(jsonb_build_object('id',id,'prompt',prompt,'due',due,'answer',answer,'feedback',feedback) order by due desc) from ashtra_private.tasks where enrollment=e.id),
 'lessons',(select jsonb_agg(jsonb_build_object('id',s.id,'title',s.title,'start',s.starts_at,'end',s.ends_at,'status',s.status,'attended',a.attended_minutes) order by s.starts_at desc) from public.ashtra_sessions s left join public.ashtra_attendance a on a.session_id=s.id and a.enrollment_id=e.id where s.course_id=e.course_id),
 'documents',(select jsonb_agg(jsonb_build_object('kind',kind,'status',status,'issued',issued_at)) from public.ashtra_documents where enrollment_id=e.id and (staff or status='issued'))))
 from public.ashtra_enrollments e join public.ashtra_courses c on c.id=e.course_id where e.lead_id=l.id and (staff or e.status in ('active','completed'))),
 'help',(select jsonb_agg(jsonb_build_object('id',id,'question',question,'reply',reply) order by created desc) from ashtra_private.help where lead=l.id)
 ) into result from public.ashtra_leads l where l.id=p_lead;
 return result;
end $$;
revoke all on function ashtra_private.authorised(uuid) from public,anon,authenticated,service_role;
revoke all on function public.ashtra_campus(text,uuid,jsonb,uuid) from public,anon,service_role;
grant execute on function public.ashtra_campus(text,uuid,jsonb,uuid) to authenticated;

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
