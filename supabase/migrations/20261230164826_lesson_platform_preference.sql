begin;
set local lock_timeout='4s';

alter table ashtra_school.lesson_reservations
  add column classroom_platform text not null default 'ashtra_classroom'
  check (classroom_platform in ('ashtra_classroom','google_meet'));

-- Extend the already-installed, security-reviewed user desk without replacing
-- later operations that may have landed after the source migration.
do $install_desk$
declare
 desk text:=pg_get_functiondef('ashtra_rpc_private.school_desk(text,jsonb)'::regprocedure);
begin
 desk:=replace(desk,
   'amount integer; qty integer; name text; member_role text; assigned boolean; mine boolean;',
   'amount integer; qty integer; name text; member_role text; assigned boolean; mine boolean; lesson_teacher uuid;');
 desk:=replace(desk,
   '''test'',r.test_only,',
   '''test'',r.test_only,''classroomPlatform'',r.classroom_platform,');
 desk:=replace(desk,
   '''name'',t.display_name,''active'',t.active,',
   '''name'',t.display_name,''active'',t.active,''school'',t.school,
         ''programmes'',(select coalesce(jsonb_agg(tp.programme_key order by tp.programme_key),''[]''::jsonb)
           from ashtra_school.teacher_programmes tp where tp.teacher_id=t.id),');
 desk:=replace(desk,
   'select l.id,l.full_name as name,l.email,l.created_at as created,l.source,',
   $replacement$select l.id,l.full_name as name,l.email,l.created_at as created,l.source,
            exists(select from ashtra_private.members m join auth.users u on u.id=m.uid
              where m.learner=l.id and m.role='learner' and m.enabled and u.email_confirmed_at is not null
                and u.deleted_at is null and coalesce(u.banned_until,now())<=now()
                and lower(btrim(u.email))=lower(btrim(l.email))) as "sandboxLearner",$replacement$);
 desk:=replace(desk,
   $old$payment_event_id='credit/'||v_request::text where request_id=row_data.request_id;$old$,
   $new$classroom_platform=coalesce(p_input->>'platform','ashtra_classroom'),payment_event_id='credit/'||v_request::text where request_id=row_data.request_id;$new$);
 desk:=replace(desk,
   $old$if p_action='report' and assigned and row_data.ends_at<=now() then$old$,
   $branch$if p_action='set_platform' and (mine or assigned or admin) then
     if p_input-array['id','revision','platform']::text[]<>'{}'::jsonb
       or row_data.revision<>(p_input->>'revision')::int
       or row_data.ends_at<=now()
       or coalesce(p_input->>'platform','') not in ('ashtra_classroom','google_meet')
     then raise invalid_parameter_value; end if;
     update ashtra_school.lesson_reservations
       set classroom_platform=p_input->>'platform'
       where lesson_id=target and revision=row_data.revision;
     update public.ashtra_messages set payload=payload||jsonb_build_object('classroom_platform',p_input->>'platform')
       where payload->>'school_lesson'=target::text and payload->>'revision'=row_data.revision::text
         and status='draft';
   elsif p_action='report' and assigned and row_data.ends_at<=now() then$branch$);
 desk:=replace(desk,
   $old$elsif p_action='restore_service_credit' then$old$,
   $branch$elsif p_action='sandbox_lesson' and admin then
     lesson_teacher:=(p_input->>'teacher')::uuid;
     who:=(p_input->>'student')::uuid;
     if v_request is null or p_input-array['key','student','teacher','programme','platform']::text[]<>'{}'::jsonb
       or coalesce(p_input->>'programme','') !~ '^[a-z0-9-]{1,80}$'
       or coalesce(p_input->>'platform','ashtra_classroom') not in ('ashtra_classroom','google_meet')
     then raise invalid_parameter_value; end if;
     select * into row_data from ashtra_school.lesson_reservations where request_id=v_request for update;
     if found then
       if not row_data.test_only or row_data.student_id<>who or row_data.teacher_id<>lesson_teacher
         or row_data.programme_key<>p_input->>'programme'
         or row_data.classroom_platform<>coalesce(p_input->>'platform','ashtra_classroom')
         or not exists(select from ashtra_school.desk_events ev where ev.id=v_request and ev.actor=auth.uid()
           and ev.action='sandbox_lesson' and ev.subject=row_data.lesson_id)
       then raise invalid_parameter_value; end if;
       return jsonb_build_object('id',row_data.lesson_id,'revision',row_data.revision,'test',true,
         'classroomPlatform',row_data.classroom_platform,'start',row_data.starts_at,'end',row_data.ends_at);
     end if;
     if not exists(select from public.ashtra_leads l join ashtra_private.members m on m.learner=l.id
        join auth.users u on lower(btrim(u.email))=lower(btrim(l.email))
       where l.id=who and l.status<>'archived' and m.role='learner' and m.enabled
         and u.email_confirmed_at is not null and u.deleted_at is null and coalesce(u.banned_until,now())<=now())
       or not exists(select from ashtra_school.teachers t join ashtra_school.teacher_accounts ta on ta.teacher_id=t.id
        join ashtra_private.members m on m.uid=ta.account join auth.users u on u.id=m.uid
       where t.id=lesson_teacher and t.active and m.role='staff' and m.enabled
         and u.email_confirmed_at is not null and u.deleted_at is null and coalesce(u.banned_until,now())<=now()
         and exists(select from ashtra_school.teacher_programmes tp where tp.teacher_id=t.id
           and tp.programme_key=p_input->>'programme'))
       then raise insufficient_privilege; end if;
     if exists(select from ashtra_school.lesson_reservations r where r.status='confirmed' and r.ends_at>now()
        and r.starts_at<now()+interval '60 minutes' and
          (r.student_id=who or r.teacher_id=lesson_teacher))
       then raise exception 'A participant has another current or imminent lesson' using errcode='23P01'; end if;
     start_time:=clock_timestamp();
     insert into ashtra_school.lesson_reservations(request_id,student_id,teacher_id,programme_key,starts_at,ends_at,
       status,confirmed_at,payment_event_id,test_only,classroom_platform)
       values(v_request,who,lesson_teacher,p_input->>'programme',start_time,start_time+interval '60 minutes',
         'confirmed',start_time,'sandbox/'||v_request::text,true,coalesce(p_input->>'platform','ashtra_classroom'))
       returning * into row_data;
     insert into ashtra_school.desk_events(id,actor,action,subject)
       values(v_request,actor,p_action,row_data.lesson_id);
     return jsonb_build_object('id',row_data.lesson_id,'revision',row_data.revision,'test',true,
       'classroomPlatform',row_data.classroom_platform,'start',row_data.starts_at,'end',row_data.ends_at);
   elsif p_action='restore_service_credit' then$branch$);
 if position('classroomPlatform' in desk)=0
   or position($needle$classroom_platform=coalesce(p_input->>'platform','ashtra_classroom')$needle$ in desk)=0
   or position($needle$p_action='set_platform'$needle$ in desk)=0
   or position($needle$p_action='sandbox_lesson'$needle$ in desk)=0
   or position('lesson_teacher uuid' in desk)=0
   or position('sandboxLearner' in desk)=0
   or position('tp.programme_key' in desk)=0 then
   raise exception 'Review current school_desk definition before installing platform preference';
 end if;
 execute desk;
end $install_desk$;

-- Reopen a completed credit-calendar job when a participant changes platform.
-- A job already pending will read the latest row and needs no duplicate ticket.
do $install_calendar$
declare
 job text:=pg_get_functiondef('ashtra_school.enqueue_credit_calendar()'::regprocedure);
begin
 job:=replace(job,
   $old$where excluded.revision>j.revision;$old$,
   $new$where excluded.revision>j.revision or (excluded.revision=j.revision and j.state<>'pending');$new$);
 if position($needle$excluded.revision=j.revision and j.state<>'pending'$needle$ in job)=0 then
   raise exception 'Review current calendar enqueue function before installing platform updates';
 end if;
 execute job;
 drop trigger if exists credit_calendar_change on ashtra_school.lesson_reservations;
 create trigger credit_calendar_change after update of status,revision,classroom_platform on ashtra_school.lesson_reservations
   for each row execute function ashtra_school.enqueue_credit_calendar();
end $install_calendar$;

-- The service-only calendar reader and scheduled email drafter carry the same
-- enum value. Keep all contact and calendar credentials behind existing roles.
do $install_readers$
declare
 calendar text:=pg_get_functiondef('public.ashtra_google_calendar_private(text,jsonb)'::regprocedure);
 notices text:=pg_get_functiondef('ashtra_school.prepare_notices()'::regprocedure);
begin
 calendar:=replace(calendar,
   '''teacher_timezone'',instructor.timezone,''provider_event_id'',mapping.provider_event_id',
   '''teacher_timezone'',instructor.timezone,''provider_event_id'',mapping.provider_event_id,
      ''classroom_platform'',reservation.classroom_platform');
 notices:=replace(notices,
   'Your classroom opens ten minutes before the lesson.',
   'Your classroom opens fifteen minutes before the lesson.');
 notices:=replace(notices,
   'Entre na sala dez minutos antes da aula.',
   'Entre na sala quinze minutos antes da aula.');
 notices:=replace(notices,
   $old$'starts_at',r.starts_at,'ends_at',r.ends_at,'join_url',join_url,$old$,
   $new$'starts_at',r.starts_at,'ends_at',r.ends_at,'join_url',join_url,'classroom_platform',r.classroom_platform,$new$);
 notices:=replace(notices,
   $old$'kind',j.kind,'starts_at',r.starts_at,'ends_at',r.ends_at))$old$,
   $new$'kind',j.kind,'starts_at',r.starts_at,'ends_at',r.ends_at,'classroom_platform',r.classroom_platform))$new$);
 if position('classroom_platform'',reservation.classroom_platform' in calendar)=0
   or position('classroom_platform'',r.classroom_platform' in notices)=0
   or position('fifteen minutes before the lesson' in notices)=0
   or position('quinze minutos antes da aula' in notices)=0 then
   raise exception 'Review current calendar or notice function before installing platform propagation';
 end if;
 execute calendar;
 execute notices;
end $install_readers$;

-- The native room and its one-use relay ticket become available fifteen
-- minutes before the scheduled start for preparation and device checks.
do $room_window$
declare
 room text:=pg_get_functiondef('ashtra_rpc_private.room_session(jsonb)'::regprocedure);
 relay text:=pg_get_functiondef('ashtra_rpc_private.ashtra_room_relay(text)'::regprocedure);
begin
 room:=replace(room,'r.starts_at-interval ''10 minutes''','r.starts_at-interval ''15 minutes''');
 relay:=replace(relay,'r.starts_at-interval ''10 minutes''','r.starts_at-interval ''15 minutes''');
 if position('r.starts_at-interval ''15 minutes''' in room)=0
   or position('r.starts_at-interval ''15 minutes''' in relay)=0 then
   raise exception 'Review current classroom access window before installing preparation access';
 end if;
 execute room;
 execute relay;
end $room_window$;

notify pgrst,'reload schema';
commit;
