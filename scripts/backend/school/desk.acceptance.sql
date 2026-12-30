-- Disposable database only. After production-model.acceptance.sql.
-- Synthetic identities have no connection to the hosted Auth service.
-- A teacher must have current, verified staff access and sign in after linking.
begin;
select set_config('request.jwt.claims',
  jsonb_build_object('sub','90000000-0000-4000-8000-000000000001','iat',1000)::text,true);
set local role authenticated;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000001';
do $teacher_activation$
declare
 teacher constant uuid:='10000000-0000-4000-8000-000000000003';
 teacher_account constant uuid:='92000000-0000-4000-8000-000000000003';
 profile jsonb:=jsonb_build_object(
   'id',teacher,'school','portuguese','slug','portuguese-1',
   'display_name','Synthetic Portuguese Record','active',true,
   'rate_currency','USD','rate_cents',2500,
   'programmes',jsonb_build_array('everyday','professional','study','celpe'),
   'weekly',(select jsonb_agg(jsonb_build_object('weekday',day.weekday,'opens','07:00','closes','17:00') order by day.weekday)
               from generate_series(1,5) as day(weekday))
 );
 caught boolean;
begin
 caught:=false;
 begin
   perform public.ashtra_school_admin('save_teacher',profile);
 exception when sqlstate '22023' then caught:=true;
 end;
 if not caught or (select active from ashtra_school.teachers where id=teacher) then
   raise exception 'An unlinked teacher was published';
 end if;
 caught:=false;
 begin
   perform public.ashtra_school_admin(
     'save_teacher',
     (profile-'id')||jsonb_build_object('slug','synthetic-unlinked-active','display_name','Synthetic Unlinked Teacher')
   );
 exception when sqlstate '22023' then caught:=true;
 end;
 if not caught or exists(select from ashtra_school.teachers where slug='synthetic-unlinked-active') then
   raise exception 'A new unlinked teacher was published';
 end if;
end $teacher_activation$;
reset role;
insert into auth.users(id,email,email_confirmed_at,last_sign_in_at)
 values('92000000-0000-4000-8000-000000000003','synthetic-activation@example.invalid',
        clock_timestamp()-interval '2 days',clock_timestamp()-interval '1 day');
insert into ashtra_private.members(uid,role) values('92000000-0000-4000-8000-000000000003','staff');
insert into ashtra_school.teacher_accounts(teacher_id,account)
 values('10000000-0000-4000-8000-000000000003','92000000-0000-4000-8000-000000000003');
set local role authenticated;
do $stale_teacher_activation$
declare caught boolean:=false;
begin
 begin
   perform public.ashtra_school_admin('save_teacher',jsonb_build_object(
     'id','10000000-0000-4000-8000-000000000003','school','portuguese','slug','portuguese-1',
     'display_name','Synthetic Portuguese Record','active',true,'rate_currency','USD','rate_cents',2500,
     'programmes',jsonb_build_array('everyday','professional','study','celpe'),
     'weekly',(select jsonb_agg(jsonb_build_object('weekday',day.weekday,'opens','07:00','closes','17:00') order by day.weekday)
                 from generate_series(1,5) as day(weekday))
   ));
 exception when sqlstate '22023' then caught:=true;
 end;
 if not caught then raise exception 'A teacher with only a pre-link sign-in was published'; end if;
end $stale_teacher_activation$;
reset role;
update auth.users set last_sign_in_at=clock_timestamp()
 where id='92000000-0000-4000-8000-000000000003';
update ashtra_private.members set enabled=false
 where uid='92000000-0000-4000-8000-000000000003';
set local role authenticated;
do $disabled_teacher_activation$
declare caught boolean:=false;
begin
 begin
   perform public.ashtra_school_admin('save_teacher',jsonb_build_object(
     'id','10000000-0000-4000-8000-000000000003','school','portuguese','slug','portuguese-1',
     'display_name','Synthetic Portuguese Record','active',true,'rate_currency','USD','rate_cents',2500,
     'programmes',jsonb_build_array('everyday','professional','study','celpe'),
     'weekly',(select jsonb_agg(jsonb_build_object('weekday',day.weekday,'opens','07:00','closes','17:00') order by day.weekday)
                 from generate_series(1,5) as day(weekday))
   ));
 exception when sqlstate '22023' then caught:=true;
 end;
 if not caught then raise exception 'A teacher without enabled staff access was published'; end if;
end $disabled_teacher_activation$;
reset role;
update ashtra_private.members set enabled=true
 where uid='92000000-0000-4000-8000-000000000003';
update auth.users set last_sign_in_at=clock_timestamp()
 where id='92000000-0000-4000-8000-000000000003';
set local role authenticated;
do $ready_teacher_activation$
begin
 perform public.ashtra_school_admin('save_teacher',jsonb_build_object(
   'id','10000000-0000-4000-8000-000000000003','school','portuguese','slug','portuguese-1',
   'display_name','Synthetic Portuguese Record','active',true,'rate_currency','USD','rate_cents',2500,
   'programmes',jsonb_build_array('everyday','professional','study','celpe'),
   'weekly',(select jsonb_agg(jsonb_build_object('weekday',day.weekday,'opens','07:00','closes','17:00') order by day.weekday)
               from generate_series(1,5) as day(weekday))
 ));
 if not (select active from ashtra_school.teachers where id='10000000-0000-4000-8000-000000000003') then
   raise exception 'A verified teacher with a post-link sign-in could not be published';
 end if;
end $ready_teacher_activation$;
reset role;
rollback;
-- A password reset alone does not grant teaching access. Admin recovery must
-- consume exactly one matching invitation and preserve the unpublished state.
begin;
insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values
 ('90000000-0000-4000-8000-000000000081','reset-teacher@example.invalid',now(),now()),
 ('90000000-0000-4000-8000-000000000082','another@example.invalid',now(),now());
select set_config('request.jwt.claims',jsonb_build_object('iat',floor(extract(epoch from now())))::text,true);
set local role authenticated;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000001';
select public.ashtra_invite_teacher('10000000-0000-4000-8000-000000000003','reset-teacher@example.invalid','pt-BR');
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000081';
do $$
begin
 if has_function_privilege('anon','public.ashtra_link_invited_teacher(uuid,text)','execute') or
    has_function_privilege('service_role','public.ashtra_link_invited_teacher(uuid,text)','execute') or
    to_regprocedure('ashtra_school.link_verified_teacher_invite(uuid,text)') is not null
 then raise exception 'Invitation recovery exposed'; end if;
 begin
   perform public.ashtra_link_invited_teacher('10000000-0000-4000-8000-000000000003','reset-teacher@example.invalid');
   raise exception 'Self promotion after recovery';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000001';
do $$
declare
 teacher constant uuid:='10000000-0000-4000-8000-000000000003';
 candidate constant uuid:='90000000-0000-4000-8000-000000000081';
 email_address constant text:='reset-teacher@example.invalid';
 scenario text;
begin
 foreach scenario in array array['wrong','expired','unverified','banned','suspended','learner'] loop
   begin
     if scenario='expired' then update ashtra_school.teacher_invites set expires_at=now()-interval '1 hour' where teacher_id=teacher;
     elsif scenario='unverified' then update auth.users set email_confirmed_at=null where id=candidate;
     elsif scenario='banned' then update auth.users set banned_until=now()+interval '1 day' where id=candidate;
     elsif scenario='suspended' then insert into ashtra_private.members(uid,role,enabled) values(candidate,'staff',false);
     elsif scenario='learner' then insert into ashtra_private.members(uid,role,learner) values(candidate,'learner','20000000-0000-4000-8000-000000000011');
     end if;
     if public.ashtra_link_invited_teacher(teacher,case when scenario='wrong' then 'another@example.invalid' else email_address end) is not false
        then raise exception 'Incorrect recovery accepted: %',scenario; end if;
     raise sqlstate 'X0001';
   exception when sqlstate 'X0001' then null; end;
 end loop;
end $$;
set local role authenticated;
select public.ashtra_link_invited_teacher('10000000-0000-4000-8000-000000000003',' Reset-Teacher@Example.invalid ');
do $$ begin
 if public.ashtra_link_invited_teacher('10000000-0000-4000-8000-000000000003','reset-teacher@example.invalid') is not false
 then raise exception 'Invitation replayed'; end if;
end $$;
reset role;
do $$ begin
 if exists(select from ashtra_school.teacher_invites where email='reset-teacher@example.invalid')
    or exists(select from ashtra_school.teachers where id='10000000-0000-4000-8000-000000000003' and active)
    or not exists(select from public.ashtra_audit_events where event_type='teacher_invitation_linked'
                   and record_id='10000000-0000-4000-8000-000000000003')
 then raise exception 'Recovery changed publication or did not consume the invitation'; end if;
end $$;
set local role authenticated;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000081';
select set_config('request.jwt.claims',jsonb_build_object('iat',ceil(extract(epoch from clock_timestamp()))+1)::text,true);
do $$ begin
 if public.ashtra_campus('list')->>'role' is distinct from 'staff'
   or public.ashtra_teacher_hours('list')->0->>'id' is distinct from '10000000-0000-4000-8000-000000000003'
   or public.ashtra_school_is_admin() then raise exception 'Incorrect restored access'; end if;
end $$;
rollback;

-- Enter through the same join RPC as the PKCE callback, before seeding any members.
begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('90000000-0000-4000-8000-000000000071','inbox+teacher@example.invalid',now()),
 ('90000000-0000-4000-8000-000000000072','inbox+student@example.invalid',now()),
 ('90000000-0000-4000-8000-000000000073','inbox+english-teacher@example.invalid',now());
insert into ashtra_private.members(uid,role,since_epoch)
 values('90000000-0000-4000-8000-000000000073','staff',0);
insert into ashtra_school.teacher_accounts(teacher_id,account)
 values('10000000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000073');
set local role authenticated;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000001';
select set_config('request.jwt.claims',jsonb_build_object('iat',floor(extract(epoch from now())))::text,true);
select public.ashtra_invite_teacher('10000000-0000-4000-8000-000000000003','inbox+teacher@example.invalid','en');
do $$
begin
 if (select active from ashtra_school.teachers
      where id='10000000-0000-4000-8000-000000000003') then
   raise exception 'Inviting an inactive teacher published availability';
 end if;
end $$;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000071';
do $$
begin
 begin
  perform public.ashtra_join_campus('Invited teacher','en','UTC',true,true);
  raise exception 'Teacher invitation consumed without OTP proof';
 exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claims',jsonb_build_object('iat',floor(extract(epoch from now())),
   'amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',floor(extract(epoch from now())))))::text,true);
 if public.ashtra_join_campus('Invited teacher','en','UTC',true,true) is distinct from 'staff'
 then raise exception 'Teacher link failed'; end if;
 if public.ashtra_campus('list')->>'role' is distinct from 'staff'
   or public.ashtra_teacher_hours('list')->0->>'id' is distinct from '10000000-0000-4000-8000-000000000003'
   or public.ashtra_school_is_admin() then raise exception 'Incorrect teacher access'; end if;
 begin
  perform public.ashtra_campus_profile('save','{}');
  raise exception 'Teacher wrote a learner profile';
 exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000072';
do $$
begin
 begin
  perform public.ashtra_join_campus('New learner','pt-BR','America/Sao_Paulo',true,false);
  raise exception 'Registration accepted without adult eligibility';
 exception when insufficient_privilege then null; end;
 if public.ashtra_join_campus('New learner','pt-BR','America/Sao_Paulo',true,true) is distinct from 'learner'
 then raise exception 'Learner link failed'; end if;
 if public.ashtra_campus('list')->>'role' is distinct from 'learner'
    or jsonb_array_length(public.ashtra_campus('list')->'people') is distinct from 1
    or public.ashtra_school_is_admin() then raise exception 'Incorrect learner access'; end if;
 perform public.ashtra_campus_profile('save','{"goals":"Prepare for study","level":"intermediate","exam":"IELTS","exam_goal":"Academic","language":"pt-BR","timezone":"America/Sao_Paulo"}');
 if public.ashtra_campus_profile('read')->>'language' is distinct from 'pt-BR'
 then raise exception 'Profile not persisted after registration'; end if;
 begin
  perform public.ashtra_teacher_hours('list');
  raise exception 'Learner accessed teacher tools';
 exception when insufficient_privilege then null; end;
 begin
  perform public.ashtra_join_campus('Duplicate','en','UTC',true,true);
  raise exception 'A repeated registration produced a second membership';
 exception when insufficient_privilege then null; end;
end $$;
do $$ begin
 begin
   perform public.ashtra_notice_settings('welcome',true);
   raise exception 'Learner enabled school email';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$
declare mid uuid; proof text; r text;
begin
 foreach r in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(r,'ashtra_school.dispatch_notices()','execute')
      or has_function_privilege(r,'ashtra_school.issue_notice(uuid)','execute')
      or has_function_privilege(r,'ashtra_school.approve_notice(uuid,boolean)','execute')
      or has_function_privilege(r,'public.ashtra_redeem_notice(text)','execute')<>(r='service_role')
   then raise exception 'Scheduled email grants'; end if;
 end loop;
 select id into strict mid from public.ashtra_messages where template_key='campus_welcome'
   and status='draft' and recipient='inbox+student@example.invalid' and payload->>'locale'='pt-BR'
   and payload->>'text' like '%/campus/?lang=pt' and payload::text not like '%IELTS%';
 if ashtra_school.welcome_draft((select lead_id from public.ashtra_messages where id=mid)) is not null
  or ashtra_school.approve_notice(mid,true) or ashtra_school.issue_notice(mid) is not null
  or not ashtra_school.approve_notice(mid) then raise exception 'Welcome approval'; end if;
 proof:=encode(sha256(convert_to(ashtra_school.issue_notice(mid),'UTF8')),'hex');
 if ashtra_school.issue_notice(mid) is not null or public.ashtra_redeem_notice('0') is not null
   or public.ashtra_redeem_notice(proof) is distinct from mid or public.ashtra_redeem_notice(proof) is not null
 then raise exception 'Invalid dispatch proof handling'; end if;
 update ashtra_private.members set enabled=false where uid='90000000-0000-4000-8000-000000000072';
 begin
   update public.ashtra_messages set status='sending' where id=mid;
   raise exception 'Revoked account received mail' using errcode='22023';
 exception when raise_exception then if sqlerrm<>'Inactive Campus notice' then raise; end if; end;
 update ashtra_private.members set enabled=true where uid='90000000-0000-4000-8000-000000000072';
 update ashtra_school.mail_dispatch set next_at=now(),attempts=3 where message=mid;
 perform ashtra_school.issue_notice(mid);
 if not exists(select from public.ashtra_messages where id=mid and status='failed') then raise exception 'Retry limit'; end if;
end $$;
set local role authenticated;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000001';
do $$ begin
 if public.ashtra_notice_settings('day',true)#>>'{rules,day}' is distinct from 'true'
  or public.ashtra_notice_settings('day',false)#>>'{rules,day}' is distinct from 'false'
 then raise exception 'Invalid admin notice rules'; end if;
end $$;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000072';
do $$ begin
 if public.ashtra_checkout_rehearsal()<>'{}'::jsonb then raise exception 'Unapproved learner'; end if;
 begin
  insert into ashtra_school.checkout_rehearsals(account,teacher,expires_at) values(auth.uid(),'10000000-0000-4000-8000-000000000001',now()+interval '5 minutes');
  raise exception 'Learner issued a checkout grant';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into ashtra_school.checkout_rehearsals(account,teacher,expires_at)
 values ('90000000-0000-4000-8000-000000000072','10000000-0000-4000-8000-000000000001',now()+interval '10 minutes');
set local role authenticated;
-- First-ever purchase, without requiring an already purchased lesson.
do $$
declare
 offers jsonb:=public.ashtra_school_desk('catalogue');
 tutor uuid:='10000000-0000-4000-8000-000000000001'; direct jsonb; response jsonb;
begin
 if offers#>>'{teachers,0,teacherId}' is distinct from tutor::text or
    offers#>>'{teachers,0,prices,0,total}' is distinct from '2500'
 then raise exception 'No first purchase available for an onboarded learner: %',offers; end if;
 direct:=jsonb_build_object('key',gen_random_uuid(),'teacher',tutor,'quantity',1,'total',2500);
 begin
   perform public.ashtra_school_desk('campus_order',direct||'{"total":1}'::jsonb);
   raise exception 'Accepted browser price';
 exception when invalid_parameter_value then null; end;
 begin
   perform public.ashtra_school_desk('campus_order',direct||'{"student":"another"}'::jsonb);
   raise exception 'Accepted browser owner';
 exception when invalid_parameter_value then null; end;
 response:=public.ashtra_school_desk('campus_order',direct);
 if public.ashtra_school_desk('campus_order',direct) is distinct from response
    or public.ashtra_school_desk('campus_order',direct||jsonb_build_object('key',gen_random_uuid())) is distinct from response
    or public.ashtra_school_desk('order_status',jsonb_build_object('id',response->>'order'))->>'state'<>'pending'
    or public.ashtra_school_desk('overview')->'packages'<>'[]'::jsonb
 then raise exception 'Repeated first order or premature credits'; end if;
 perform set_config('desk.first',response->>'order',true);
 response:=public.ashtra_school_desk('campus_order',jsonb_build_object('key',gen_random_uuid(),
   'teacher',tutor,'quantity',5,'total',12500));
 perform set_config('desk.abandoned',response->>'order',true);
 if public.ashtra_checkout_rehearsal(current_setting('desk.first')::uuid)->>'teacher' is distinct from tutor::text
    or public.ashtra_checkout_rehearsal((response->>'order')::uuid)<>'{}'::jsonb
 then raise exception 'Wrong test grant scope'; end if;
end $$;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000071';
do $$ begin
 begin
  perform public.ashtra_school_desk('order_status',jsonb_build_object('id',current_setting('desk.first')));
  raise exception 'Teacher accessed a learner order';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
set local request.jwt.claim.role='service_role';
do $$
declare o uuid:=current_setting('desk.first')::uuid;
begin
 if public.ashtra_pack_checkout('details',o)->>'quantity' is distinct from '1'
 then raise exception 'Initial price missing'; end if;
 perform public.ashtra_pack_checkout('bind',current_setting('desk.abandoned')::uuid,'cs_test_left',12500);
 for i in 1..2 loop
   perform public.ashtra_pack_checkout('expired',current_setting('desk.abandoned')::uuid,'cs_test_left',12500,'evt_left');
 end loop;
 if public.ashtra_pack_checkout('settle',current_setting('desk.abandoned')::uuid,'cs_test_left',12500,'evt_tooLate')
   is distinct from '"expired"'::jsonb then raise exception 'Late capture after expiry'; end if;
 perform public.ashtra_pack_checkout('bind',o,'cs_test_first',2500);
 perform public.ashtra_pack_checkout('settle',o,'cs_test_first',2500,'evt_firstIntro');
 perform public.ashtra_pack_checkout('settle',o,'cs_test_first',2500,'evt_firstReplay');
end $$;
reset role;
set local role authenticated;
set local request.jwt.claim.role='authenticated';
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000072';
do $$
declare o uuid:=current_setting('desk.first')::uuid; n jsonb; id uuid; chosen timestamptz; caught boolean:=false;
 finished boolean; job_state text;
begin
 if public.ashtra_school_desk('order_status',jsonb_build_object('id',current_setting('desk.abandoned')))->>'state'
    is distinct from 'expired' then raise exception 'Abandoned order still pending'; end if;
 if public.ashtra_school_desk('order_status',jsonb_build_object('id',o))->>'state' is distinct from 'credited'
  or public.ashtra_school_desk('overview')#>>'{packages,0,balance}' is distinct from '1'
 then raise exception 'First credit missing or duplicated'; end if;
 select min(s.starts_at) into chosen from public.ashtra_lesson_availability('english',current_date+15,7) s
   where s.teacher_id='10000000-0000-4000-8000-000000000001' and s.programme_key='synthetic-general';
 perform public.ashtra_school_desk('redeem',jsonb_build_object('id',o,'key',gen_random_uuid(),
   'programme','synthetic-general','start',chosen,'platform','google_meet'));
 n:=public.ashtra_school_desk('overview');
 if n#>>'{packages,0,balance}' is distinct from '0' or n#>>'{lessons,0,status}' is distinct from 'confirmed'
   or n#>>'{lessons,0,classroomPlatform}' is distinct from 'google_meet'
 then raise exception 'First credit redemption failed'; end if;
 id:=(n#>>'{lessons,0,id}')::uuid;
 perform public.ashtra_school_desk('set_platform',jsonb_build_object('id',id,'revision',1,'platform','ashtra_classroom'));
 n:=public.ashtra_school_desk('overview');
 if n#>>'{lessons,0,classroomPlatform}' is distinct from 'ashtra_classroom'
   or n#>>'{packages,0,balance}' is distinct from '0'
 then raise exception 'Platform update was not shared or changed credit balance'; end if;
 set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000071';
 begin
   perform public.ashtra_school_desk('set_platform',jsonb_build_object(
     'id',id,'revision',1,'platform','google_meet'));
 exception when insufficient_privilege then caught:=true;
 end;
 if not caught then raise exception 'Unassigned teacher changed another teacher''s lesson platform'; end if;
 set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000072';
 if public.ashtra_school_desk('overview')#>>'{lessons,0,classroomPlatform}' is distinct from 'ashtra_classroom'
 then raise exception 'Denied cross-role platform update still changed the lesson'; end if;
 begin
   perform public.ashtra_school_desk('set_platform',jsonb_build_object('id',id,'revision',0,'platform','google_meet'));
   raise exception 'Stale platform revision accepted';
 exception when invalid_parameter_value then null; end;
 begin
   perform public.ashtra_school_desk('set_platform',jsonb_build_object('id',id,'revision',1,'platform','external'));
   raise exception 'Unknown lesson platform accepted';
 exception when invalid_parameter_value then null; end;
 reset role;
 set local request.jwt.claim.role='service_role';
 if (select state from ashtra_school.calendar_jobs where lesson=id) is distinct from 'pending'
 then raise exception 'Changing the platform did not enqueue the calendar update'; end if;
 perform public.ashtra_google_calendar_private('event_save',jsonb_build_object(
   'lesson_id',id,'provider_event_id','t'||replace(id::text,'-',''),'revision',1));
 finished:=public.ashtra_finish_calendar_job(id,1);
 select state into job_state from ashtra_school.calendar_jobs where lesson=id;
 if finished is distinct from true or job_state is distinct from 'synced'
 then raise exception 'Synchronous participant calendar update left a duplicate job queued (finished %, state %)',finished,job_state; end if;
 reset role;
 set local role authenticated;
 set local request.jwt.claim.role='authenticated';
 set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000072';
 perform public.ashtra_school_desk('cancel',jsonb_build_object('id',id,'reason','Synthetic refund to balance','revision',1));
 if public.ashtra_school_desk('overview')#>>'{packages,0,balance}' is distinct from '1'
 then raise exception 'Initial credit not restored'; end if;
 perform set_config('desk.calendar',id::text,true);
end $$;
reset role;
set local request.jwt.claim.role='service_role';
do $$
declare target uuid:=current_setting('desk.calendar')::uuid; ticket text; digest text;
begin
 if has_function_privilege('authenticated','public.ashtra_claim_calendar_job(text)','execute')
   or has_function_privilege('anon','public.ashtra_finish_calendar_job(uuid,int)','execute')
 then raise exception 'Calendar ticket exposed'; end if;
 ticket:=ashtra_school.issue_calendar_job(target);
 digest:=encode(sha256(convert_to(ticket,'UTF8')),'hex');
 if ticket is null or ashtra_school.issue_calendar_job(target) is not null
    or public.ashtra_claim_calendar_job(digest)->>'revision' is distinct from '2'
 then raise exception 'Missing or duplicate calendar job'; end if;
 if public.ashtra_claim_calendar_job(digest)<>'{}'::jsonb then
   raise exception 'Calendar ticket could be replayed'; end if;
 perform public.ashtra_google_calendar_private('event_delete',jsonb_build_object('lesson_id',target));
 if public.ashtra_finish_calendar_job(target,1)
    or not public.ashtra_finish_calendar_job(target,2)
 then raise exception 'Calendar replay or stale finish'; end if;
 insert into ashtra_school.google_calendar_events(lesson_id,provider_event_id,synced_revision)
 values(target,'t'||replace(target::text,'-',''),2);
 begin
   insert into ashtra_school.google_calendar_events(lesson_id,provider_event_id,synced_revision)
   values(target,'a'||replace(target::text,'-',''),2);
   raise exception 'Production event ID accepted for sandbox lesson';
 exception when check_violation then null; end;
end $$;
reset role;
set local request.jwt.claim.role='service_role';
do $$
declare o uuid:=current_setting('desk.first')::uuid; claim jsonb; token text:=repeat('a',64);
begin
 if has_function_privilege('authenticated','ashtra_school.issue_purchase_check(uuid)','execute')
  or has_function_privilege('anon','public.ashtra_purchase_check(uuid,boolean)','execute')
  or has_function_privilege('authenticated','public.ashtra_claim_purchase_check(text,boolean)','execute')
 then raise exception 'Purchase check grant'; end if;
 insert into ashtra_school.purchase_checks(purchase,digest) values(o,token);
 if public.ashtra_claim_purchase_check(token,false)<>'{}'::jsonb then raise exception 'Crossed environments'; end if;
 claim:=public.ashtra_claim_purchase_check(token,true);
 if claim->>'order' is distinct from o::text or claim->>'valid' is distinct from 'true'
   or public.ashtra_claim_purchase_check(token,true)<>'{}'::jsonb
   or not public.ashtra_finish_purchase_check((claim->>'attempt')::uuid,'matched','none')
   or public.ashtra_finish_purchase_check((claim->>'attempt')::uuid,'review','review')
 then raise exception 'Reconciliation replay'; end if;
end $$;
set local request.jwt.claim.role='authenticated';
set local role authenticated;
do $$ begin
 begin
   perform public.ashtra_purchase_check(current_setting('desk.first')::uuid,false);
   raise exception 'Participant queried reconciliation';
 exception when insufficient_privilege then null; end;
end $$;
-- Exercise the gated contract only inside this disposable transaction.
set local request.jwt.claim.role='authenticated';
set local role authenticated;
do $$ begin
 if public.ashtra_school_desk('live_catalogue')->'teachers'<>'[]'::jsonb
  or has_table_privilege('authenticated','ashtra_school.live_offers','insert')
  or has_function_privilege('authenticated','public.ashtra_checked_slot(uuid,uuid,text,timestamptz)','execute')
  or has_function_privilege('authenticated','public.ashtra_live_pack_checkout(text,uuid,text,integer,text)','execute')
 then raise exception 'Open by default'; end if;
end $$;
reset role;
insert into ashtra_school.live_offers(teacher,quantity,unit_cents,terms_version,enabled,audience)
 values('10000000-0000-4000-8000-000000000001',1,2500,'school-20261229',true,'public')
 on conflict(teacher,quantity) do update set unit_cents=excluded.unit_cents,
   terms_version=excluded.terms_version,enabled=excluded.enabled,audience=excluded.audience,
   controlled_student=null,opens_at=null,closes_at=null;
update auth.users set last_sign_in_at=clock_timestamp() where id='90000000-0000-4000-8000-000000000073';
set local request.jwt.claim.role='authenticated';
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000073';
select set_config('request.jwt.claims',jsonb_build_object('iat',floor(extract(epoch from now())))::text,true);
set local role authenticated;
do $teacher_coverage$
declare coverage jsonb; confirmed jsonb;
begin
 coverage:=public.ashtra_teacher_hours('list')->0->'coverage';
 if coverage->>'revision' is null then raise exception 'Teacher coverage snapshot unavailable'; end if;
 confirmed:=public.ashtra_teacher_hours('confirm',jsonb_build_object(
   'teacher','10000000-0000-4000-8000-000000000001',
   'accepted',true,'revision',coverage->>'revision'));
 if confirmed->>'confirmedAt' is null then raise exception 'Teacher schedule confirmation failed'; end if;
end $teacher_coverage$;
reset role;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000072';
select set_config('request.jwt.claims',jsonb_build_object('iat',floor(extract(epoch from now())))::text,true);
set local role authenticated;
do $$
declare tutor uuid:='10000000-0000-4000-8000-000000000001'; req jsonb; answer jsonb; chosen timestamptz;
begin
 if not exists(
   select 1 from jsonb_array_elements(public.ashtra_school_desk('live_catalogue')->'teachers') teacher(item)
   cross join jsonb_array_elements(teacher.item->'prices') price(item)
   where teacher.item->>'teacherId'=tutor::text and price.item->>'terms'='school-20261229'
 ) then raise exception 'Missing approved offer'; end if;
 req:=jsonb_build_object('key',gen_random_uuid(),'teacher',tutor,'quantity',1,'total',2500,'terms','school-20261229');
 begin
   perform public.ashtra_school_desk('live_order',req);
   raise exception 'Missing consent accepted';
 exception when invalid_parameter_value then null; end;
 begin
   perform public.ashtra_school_desk('live_order',req||'{"accepted":false}'::jsonb);
   raise exception 'False consent accepted';
 exception when invalid_parameter_value then null; end;
 req:=req||'{"accepted":true}'::jsonb;
 begin
   perform public.ashtra_school_desk('live_order',req||'{"terms":"draft-20261229"}'::jsonb);
   raise exception 'Stale terms accepted';
 exception when invalid_parameter_value then null; end;
 begin
   perform public.ashtra_school_desk('live_order',req||'{"total":1}'::jsonb);
   raise exception 'Invalid quote accepted';
 exception when invalid_parameter_value then null; end;
 answer:=public.ashtra_school_desk('live_order',req);
 if answer->>'test' is distinct from 'false' or answer is distinct from public.ashtra_school_desk('live_order',req)
 then raise exception 'Order mode or retry'; end if;
 perform set_config('desk.offer',answer->>'order',true);
 select min(s.starts_at) into chosen from public.ashtra_lesson_availability('english',current_date+15,7) s
   where s.teacher_id=tutor and s.programme_key='synthetic-general';
 perform set_config('desk.slot',chosen::text,true);
end $$;
reset role;
do $snapshot$
declare o uuid:=current_setting('desk.offer')::uuid;
begin
 if not exists(select 1 from ashtra_school.package_orders where id=o
   and policy_snapshot->>'version'='school-20261229' and policy_snapshot->>'total_cents'='2500'
   and policy_snapshot->>'order_id'=o::text and accepted_at is not null)
 then raise exception 'Missing frozen commercial contract'; end if;
 begin
   update ashtra_school.package_orders set accepted_at=accepted_at+interval '1 day' where id=o;
   raise exception 'Acceptance mutation allowed';
 exception when invalid_parameter_value then null; end;
end $snapshot$;
set local role service_role;
set local request.jwt.claim.role='service_role';
do $$
declare o uuid:=current_setting('desk.offer')::uuid;
begin
 begin
   perform public.ashtra_pack_checkout('details',o);
   raise exception 'Mixed modes';
 exception when insufficient_privilege then null; end;
 begin
   perform public.ashtra_live_pack_checkout('bind',o,'cs_test_invalid',2500);
   raise exception 'Accepted sandbox';
 exception when raise_exception then if sqlerrm<>'Order mismatch' then raise; end if; end;
 if public.ashtra_live_pack_checkout('details',o)->>'total' is distinct from '2500'
   or public.ashtra_live_pack_checkout('bind',o,'cs_live_fixture',2500)<>'"bound"'::jsonb
   or public.ashtra_live_pack_checkout('settle',o,'cs_live_fixture',2500,'evt_fixture')<>'"confirmed"'::jsonb
   or public.ashtra_live_pack_checkout('settle',o,'cs_live_fixture',2500,'evt_retry')<>'"confirmed"'::jsonb
 then raise exception 'Settlement'; end if;
 perform set_config('desk.proof',public.ashtra_checked_slot('90000000-0000-4000-8000-000000000072',
   '10000000-0000-4000-8000-000000000001','synthetic-general',current_setting('desk.slot')::timestamptz),true);
end $$;
reset role;
set local request.jwt.claim.role='authenticated';
set local role authenticated;
do $$
declare o uuid:=current_setting('desk.offer')::uuid; req jsonb; lesson jsonb;
begin
 req:=jsonb_build_object('id',o,'key',gen_random_uuid(),'programme','synthetic-general','start',current_setting('desk.slot'));
 begin
   perform public.ashtra_school_desk('redeem',req);
   raise exception 'Missing calendar check';
 exception when insufficient_privilege then null; end;
 req:=req||jsonb_build_object('proof',current_setting('desk.proof'));
 perform public.ashtra_school_desk('redeem',req);
 perform public.ashtra_school_desk('redeem',req);
 select l into strict lesson from jsonb_array_elements(public.ashtra_school_desk('overview')->'lessons') l where l->>'test'='false';
 perform public.ashtra_school_desk('cancel',jsonb_build_object('id',lesson->>'id','revision',1,'reason','Synthetic restoration'));
 begin
   perform public.ashtra_school_desk('redeem',req||jsonb_build_object('key',gen_random_uuid()));
   raise exception 'Replayed calendar check';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set local request.jwt.claim.role='service_role';
do $$
declare o uuid:=current_setting('desk.offer')::uuid;
begin
 if ashtra_school.package_drafts()<>1 then raise exception 'Payment draft count'; end if;
 if ashtra_school.package_drafts()<>0 or not exists(select from public.ashtra_messages m
   where m.template_key='package_payment' and m.payload->>'locale'='pt-BR' and m.payload->>'text' like '%USD 25,00%'
   and ashtra_school.current_notice(m) and m.lead_id=(select student from ashtra_school.package_orders where id=o))
 then raise exception 'Receipt language, eligibility or duplication'; end if;
 if exists(select from public.ashtra_messages m where m.template_key='package_payment' and ashtra_school.approve_notice(m.id,true))
 then raise exception 'Disabled receipt rule delivered'; end if;
 if (select sum(delta) from ashtra_school.credit_events where purchase=o)<>1
    or (select count(*) from ashtra_school.credit_events where purchase=o)<>3
    or public.ashtra_live_exception('evt_refundFixture','cs_live_fixture','refunded',2500,2500)<>'recorded'
    or public.ashtra_live_exception('evt_refundFixture','cs_live_fixture','refunded',2500,2500)<>'duplicate'
 then raise exception 'Invalid refund or credit journal'; end if;
 if ashtra_school.package_drafts()<>1 then raise exception 'No refund draft'; end if;
 if exists(select from public.ashtra_messages m where m.template_key='package_payment' and ashtra_school.current_notice(m))
    or not exists(select from public.ashtra_messages m where m.template_key='package_refund' and ashtra_school.current_notice(m))
 then raise exception 'Refund did not supersede the pending receipt'; end if;
 if not ashtra_school.payment_review('cs_live_fixture') then raise exception 'Refund still spendable'; end if;
end $$;
rollback;

begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('90000000-0000-4000-8000-000000000011','student-11@example.invalid',now()),
 ('90000000-0000-4000-8000-000000000012','student-12@example.invalid',now()),
 ('90000000-0000-4000-8000-000000000013','staff@example.invalid',now()),
 ('90000000-0000-4000-8000-000000000014','unmapped@example.invalid',now());
insert into ashtra_private.members(uid,role,learner,since_epoch) values
 ('90000000-0000-4000-8000-000000000011','learner','20000000-0000-4000-8000-000000000011',1),
 ('90000000-0000-4000-8000-000000000012','learner','20000000-0000-4000-8000-000000000012',1),
 ('90000000-0000-4000-8000-000000000013','staff',null,1),
 ('90000000-0000-4000-8000-000000000014','staff',null,1);
insert into ashtra_school.lesson_reservations
 (request_id,lesson_id,student_id,teacher_id,programme_key,starts_at,ends_at,status,confirmed_at,payment_event_id,
  test_only,stripe_session_id,checkout_amount_cents,checkout_currency)
 values(gen_random_uuid(),'50000000-0011-4000-8000-000000000011','20000000-0000-4000-8000-000000000011',
 '10000000-0000-4000-8000-000000000001','synthetic-general',now()-interval '25 hours',now()-interval '24 hours',
 'confirmed',now()-interval '2 days','evt_syntheticFirst',true,'cs_test_deskLesson',2500,'usd');
insert into ashtra_school.lesson_reservations
 (request_id,lesson_id,student_id,teacher_id,programme_key,starts_at,ends_at,status,created_at,confirmed_at,
 payment_event_id,test_only)
 values(gen_random_uuid(),'50000000-0011-4000-8000-000000000015','20000000-0000-4000-8000-000000000011',
 '10000000-0000-4000-8000-000000000001','synthetic-general',now()-interval '50 hours',now()-interval '49 hours',
 'confirmed',now()-interval '61 hours',now()-interval '55 hours','evt_syntheticProgress',false);
do $$
begin
 if has_function_privilege('anon','public.ashtra_email_centre(boolean)','execute')
    or has_function_privilege('authenticated','public.ashtra_redeem_mail_check(text)','execute')
    or has_function_privilege('authenticated','public.ashtra_email_observed(uuid,text,text)','execute')
    or has_table_privilege('authenticated','ashtra_school.mail_observations','select')
    or not exists(select from cron.job where jobname='ashtra-check-accepted-mail'
        and command='select ashtra_school.check_accepted_mail()') then
   raise exception 'Email monitoring permissions or schedule invalid';
 end if;
 if has_function_privilege('anon','public.ashtra_school_desk(text,jsonb)','execute')
   or has_function_privilege('authenticated','public.ashtra_pack_checkout(text,uuid,text,integer,text)','execute')
  or has_table_privilege('authenticated','ashtra_school.lesson_reports','select')
  or has_function_privilege('anon','public.ashtra_campus_progress(jsonb)','execute')
  or has_function_privilege('service_role','public.ashtra_campus_progress(jsonb)','execute')
  or not has_function_privilege('authenticated','public.ashtra_campus_progress(jsonb)','execute') then
   raise exception 'Invalid grants';
 end if;
end $$;
set local role authenticated;
set local request.jwt.claims='{"iat":2000000000}';
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000001';
select public.ashtra_school_desk('assign','{"id":"10000000-0000-4000-8000-000000000001","account":"90000000-0000-4000-8000-000000000013"}');
select public.ashtra_school_desk('follow','{"id":"20000000-0000-4000-8000-000000000011","stage":"contacted","memo":"Desk test"}');
do $$
declare sandbox jsonb; request_key uuid:=gen_random_uuid();
begin
 if not (public.ashtra_email_centre(false) ?& array['rules','pending','recent']) then
  raise exception 'Missing HQ email information';
 end if;
 if not (public.ashtra_school_desk('contacts','{"query":"student-11@","stage":"contacted"}')::text like '%Desk test%')
   or public.ashtra_school_desk('overview')->>'role'<>'admin' then raise exception 'Admin failed'; end if;
 sandbox:=public.ashtra_school_desk('sandbox_lesson',jsonb_build_object('key',request_key,
   'student','20000000-0000-4000-8000-000000000011','teacher','10000000-0000-4000-8000-000000000001',
   'programme','synthetic-general','platform','google_meet'));
 if sandbox->>'test'<>'true' or sandbox->>'classroomPlatform'<>'google_meet'
   or (sandbox->>'start')::timestamptz>now()+interval '5 seconds'
   or public.ashtra_school_desk('sandbox_lesson',jsonb_build_object('key',request_key,
     'student','20000000-0000-4000-8000-000000000011','teacher','10000000-0000-4000-8000-000000000001',
     'programme','synthetic-general','platform','google_meet')) is distinct from sandbox
 then raise exception 'Immediate sandbox lesson changed an entitlement or sent mail'; end if;
 perform set_config('desk.sandbox_lesson',sandbox->>'id',true);
 begin
  perform public.ashtra_campus_progress('{}');
  raise exception 'Admin read learner progress';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
do $sandbox_records$
declare sandbox_id uuid:=current_setting('desk.sandbox_lesson')::uuid;
begin
 if exists(select from ashtra_school.credit_events where lesson=sandbox_id)
   or exists(select from ashtra_school.lesson_reservations where lesson_id=sandbox_id
      and (not test_only or stripe_session_id is not null or checkout_amount_cents is not null))
   or exists(select from public.ashtra_messages where payload->>'school_lesson'=sandbox_id::text and status='sent')
 then raise exception 'Immediate sandbox lesson changed an entitlement or sent mail'; end if;
end $sandbox_records$;
set local role authenticated;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000011';
do $$ begin
 begin
  perform public.ashtra_email_centre(true);
  raise exception 'Learner requested an administrator proof';
 exception when insufficient_privilege then null; end;
 if public.ashtra_campus_profile('read','{}')<>'{}'::jsonb then raise exception 'New learner profile should be empty'; end if;
 perform public.ashtra_campus_profile('save','{"goals":"Prepare for study","level":"intermediate","exam":"IELTS","exam_goal":"Academic IELTS next year","language":"en","timezone":"America/Sao_Paulo"}');
 if public.ashtra_campus_profile('read','{}')->>'exam_goal'<>'Academic IELTS next year'
   or public.ashtra_campus_profile('read','{}')->>'goals'<>'Prepare for study' then raise exception 'Learner profile was not saved'; end if;
 begin
  perform public.ashtra_campus_profile('save','{"goals":"x","level":"admin","exam":"none","exam_goal":"","language":"en","timezone":"UTC"}');
  raise exception 'Invalid profile accepted';
 exception when invalid_parameter_value then null; end;
 begin
  perform public.ashtra_campus_profile('save','{"goals":"Prepare for study","language":"en","timezone":"UTC"}');
  raise exception 'Missing profile choices accepted';
 exception when invalid_parameter_value then null; end;
 -- A completed, settled time slot permits another quote even before the teacher writes.
 -- Roll back the fixture quote to leave the remaining package scenarios independent.
 begin
  if (public.ashtra_school_desk('order',jsonb_build_object('id','50000000-0011-4000-8000-000000000011',
        'key',gen_random_uuid(),'quantity',10))->>'total')::int is distinct from 25000 then
   raise exception 'Missing report blocked a package quote';
  end if;
  raise sqlstate 'ZZ001';
 exception when sqlstate 'ZZ001' then null; end;
end $$;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000013';
do $$ begin
 if public.ashtra_campus_profile('read','{"lesson":"50000000-0011-4000-8000-000000000011"}')->>'goals'<>'Prepare for study'
 then raise exception 'Assigned teacher could not read learner profile'; end if;
end $$;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000014';
do $$ begin
 if jsonb_array_length(public.ashtra_campus_progress('{}')->'students')<>0 then
  raise exception 'Unassigned staff saw learner progress';
 end if;
 begin
  perform public.ashtra_campus_profile('read','{"lesson":"50000000-0011-4000-8000-000000000011"}');
  raise exception 'Unassigned staff read learner profile';
 exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000013';
select public.ashtra_school_desk('report','{"id":"50000000-0011-4000-8000-000000000011","outcome":"completed","assessment":"secret observation","decision":"continue"}');
select public.ashtra_school_desk('publish','{"id":"50000000-0011-4000-8000-000000000011","feedback":"visible correction","homework":"Submit a paragraph"}');
select public.ashtra_school_desk('report','{"id":"50000000-0011-4000-8000-000000000015","outcome":"completed","assessment":"private progress observation","decision":"continue"}');
select public.ashtra_school_desk('publish','{"id":"50000000-0011-4000-8000-000000000015","feedback":"Focused progress correction","homework":"Practice ten questions"}');
do $$
declare progress jsonb:=public.ashtra_campus_progress('{}'); learner jsonb;
begin
 if progress->>'role'<>'staff' then raise exception 'Teacher progress role missing'; end if;
 select item.value into learner
   from jsonb_array_elements(progress->'students') as item(value)
  where item.value->>'id'='20000000-0000-4000-8000-000000000011';
 if learner is null or learner->>'completedLessons'<>'1'
   or jsonb_array_length(learner->'recent')<>1
   or learner#>>'{recent,0,teacherNotes,assessment}'<>'private progress observation'
   or learner#>>'{recent,0,feedback}'<>'Focused progress correction'
   or progress::text like '%secret observation%'
   or progress::text like '%visible correction%' then
  raise exception 'Teacher progress did not isolate real completed work and assigned private notes';
 end if;
end $$;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000012';
do $$ begin
 if public.ashtra_campus_profile('read','{}')<>'{}'::jsonb then raise exception 'Another learner saw a private learning profile'; end if;
 if public.ashtra_school_desk('overview')::text like '%visible correction%' then raise exception 'Wrong student'; end if;
 if public.ashtra_campus_progress('{}')#>>'{students,0,id}'<>'20000000-0000-4000-8000-000000000012'
   or public.ashtra_campus_progress('{}')#>>'{students,0,completedLessons}'<>'0'
   or public.ashtra_campus_progress('{}')::text like '%Focused progress correction%'
   or public.ashtra_campus_progress('{}')::text like '%private progress observation%' then
  raise exception 'Learner progress crossed account boundaries';
 end if;
 begin
   perform public.ashtra_school_desk('answer','{"id":"50000000-0011-4000-8000-000000000011","answer":"Not mine"}');
   raise exception 'Unauthorised homework';
 exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000011';
do $$
declare data jsonb:=public.ashtra_school_desk('overview'); progress jsonb; learner jsonb; n int; quote jsonb;
begin
 if data#>>'{lessons,0,packPrices,1,total}' is distinct from '25000' then raise exception 'Server quotes missing'; end if;
 if data::text like '%secret observation%' or data::text not like '%visible correction%' or data::text like '%request_id%' then
  raise exception 'Wrong projection'; end if;
 progress:=public.ashtra_campus_progress('{}');
 select item.value into learner
   from jsonb_array_elements(progress->'students') as item(value)
  where item.value->>'id'='20000000-0000-4000-8000-000000000011';
 if progress->>'role'<>'learner' or learner is null
   or learner->>'completedLessons'<>'1'
   or learner->>'homeworkAssigned'<>'1'
   or learner->>'homeworkSubmitted'<>'0'
   or jsonb_array_length(learner->'recent')<>1
   or learner#>>'{recent,0,feedback}'<>'Focused progress correction'
   or learner#>>'{recent,0,homework}'<>'Practice ten questions'
   or learner#>>'{achievements,0,earned}'<>'true'
   or learner#>>'{achievements,1,earned}'<>'false'
   or progress::text like '%private progress observation%'
   or progress::text like '%secret observation%'
   or progress::text like '%visible correction%' then
  raise exception 'Learner progress leaked private or test-only data, or missed the real completion';
 end if;
 perform public.ashtra_school_desk('answer','{"id":"50000000-0011-4000-8000-000000000011","answer":"My paragraph"}');
 perform public.ashtra_school_desk('answer','{"id":"50000000-0011-4000-8000-000000000015","answer":"My completed exercise"}');
 progress:=public.ashtra_campus_progress('{}');
 select item.value into learner
   from jsonb_array_elements(progress->'students') as item(value)
  where item.value->>'id'='20000000-0000-4000-8000-000000000011';
 if learner->>'homeworkSubmitted'<>'1'
   or learner#>>'{recent,0,homeworkSubmitted}'<>'true'
   or learner::text like '%teacherNotes%' then
  raise exception 'Learner homework progress is incorrect or exposed teacher-only notes';
 end if;
 foreach n in array array[5,10,15,20] loop
  quote:=public.ashtra_school_desk('order',jsonb_build_object('id','50000000-0011-4000-8000-000000000011','key',gen_random_uuid(),'quantity',n));
  if (quote->>'total')::integer<>n*2500 then raise exception 'Wrong quote'; end if;
  if n=5 then perform set_config('desk.expired_pack',quote->>'order',true); end if;
  if n=10 then perform set_config('desk.test_pack',quote->>'order',true); end if;
 end loop;
end $$;
-- This suite uses synthetic accounts inside the disposable database.
do $prefs$
begin
 if public.ashtra_mail_preferences()->>'balance' is distinct from 'false'
    or public.ashtra_mail_preferences('ten',false)->>'ten' is distinct from 'false'
    or public.ashtra_mail_preferences()->>'ten' is distinct from 'false'
 then raise exception 'Learner preferences did not persist'; end if;
 begin
   perform public.ashtra_mail_preferences('payment',false);
   raise exception 'Receipt preferences were exposed';
 exception when invalid_parameter_value then null; end;
 begin
   perform public.ashtra_mail_preferences('submission',true);
   raise exception 'Teacher settings exposed to learner';
 exception when invalid_parameter_value then null; end;
end $prefs$;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000013';
do $teacher_prefs$
begin
 if public.ashtra_mail_preferences('language_pt',true)->>'language_pt' is distinct from 'true' then
   raise exception 'Teacher could not change email language';
 end if;
 if public.ashtra_mail_preferences()->>'ten' is distinct from 'true'
    or public.ashtra_mail_preferences()->>'submission' is distinct from 'false'
    or public.ashtra_mail_preferences('submission',true)->>'submission' is distinct from 'true'
 then raise exception 'Teacher preferences were shared or enabled by default'; end if;
 begin
   perform public.ashtra_school_desk('publish','{"id":"50000000-0011-4000-8000-000000000015","feedback":"changed","homework":"stale assignment"}');
   raise exception 'Submitted assignment overwritten';
 exception when check_violation then null; end;
 begin
   perform public.ashtra_school_desk('report','{"id":"50000000-0011-4000-8000-000000000015","outcome":"absent","assessment":"late","decision":"review"}');
   raise exception 'Published lesson was changed to absent';
 exception when check_violation then null; end;
end $teacher_prefs$;
reset role;
do $notice_privacy$
begin
 if has_function_privilege('anon','public.ashtra_mail_preferences(text,boolean)','execute')
    or has_table_privilege('authenticated','ashtra_school.mail_preferences','select') then raise exception 'Direct access to mail preferences'; end if;
 if (select count(*) from public.ashtra_messages m where m.idempotency_key='submission/50000000-0011-4000-8000-000000000015'
      and m.lead_id is null and m.recipient='staff@example.invalid' and m.payload->>'audience'='teacher'
      and m.payload::text not like '%My completed exercise%' and m.payload::text not like '%private progress observation%'
      and m.status='draft' and ashtra_school.current_notice(m))<>1
 then raise exception 'Submission notification missing or disclosed private information'; end if;
 if exists(select from public.ashtra_messages m where m.idempotency_key='submission/50000000-0011-4000-8000-000000000011'
         and ashtra_school.current_notice(m)) then raise exception 'Sandbox submission eligible'; end if;
 update ashtra_school.mail_preferences set enabled=false where kind='submission';
 if exists(select from public.ashtra_messages m where m.payload->>'kind'='submission' and ashtra_school.current_notice(m))
 then raise exception 'Withdrawal did not suppress queued submission'; end if;
end $notice_privacy$;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000011';
update ashtra_school.package_orders set created=now()-interval '61 minutes',session_id='cs_test_late'
 where id=current_setting('desk.expired_pack')::uuid;
set local role service_role;
set local request.jwt.claim.role='service_role';
do $$
declare o uuid:=current_setting('desk.test_pack')::uuid;
begin
 if public.ashtra_pack_checkout('settle',current_setting('desk.expired_pack')::uuid,'cs_test_late',12500,'evt_late')
    is distinct from '"expired"'::jsonb then raise exception 'Late package settlement'; end if;
 perform public.ashtra_pack_checkout('details',o);
 perform public.ashtra_pack_checkout('bind',o,'cs_test_deskPack',25000);
 perform public.ashtra_pack_checkout('settle',o,'cs_test_deskPack',25000,'evt_first');
 perform public.ashtra_pack_checkout('settle',o,'cs_test_deskPack',25000,'evt_replay');
end $$;
reset role;
set local role authenticated;
set local request.jwt.claim.role='authenticated';
do $$
declare
 o uuid:=current_setting('desk.test_pack')::uuid; k uuid:=gen_random_uuid(); slots timestamptz[]; lesson uuid; receipt jsonb;
begin
 select array_agg(s.starts_at order by starts_at) into slots from public.ashtra_lesson_availability('english',current_date+15,7) s
  where s.teacher_id='10000000-0000-4000-8000-000000000001' and s.programme_key='synthetic-general';
 for i in 1..2 loop
  perform public.ashtra_school_desk('redeem',jsonb_build_object('id',o,'key',k,'programme','synthetic-general','start',slots[1]));
 end loop;
 receipt:=public.ashtra_school_desk('overview');
 if (receipt#>>'{packages,0,balance}')::int is distinct from 9 then raise exception 'Credit mismatch'; end if;
 select (x->>'id')::uuid into strict lesson from jsonb_array_elements(receipt->'lessons') x where x->>'pack'='true';
 perform public.ashtra_school_desk('move',jsonb_build_object('id',lesson,'start',slots[2],'revision',1));
 perform public.ashtra_school_desk('cancel',jsonb_build_object('id',lesson,'reason','Synthetic change','revision',2));
 if (public.ashtra_school_desk('overview')#>>'{packages,0,balance}')::int is distinct from 10 then raise exception 'Restoration failed'; end if;
 for i in 3..10 loop
  perform public.ashtra_school_desk('redeem',jsonb_build_object('id',o,'key',gen_random_uuid(),
   'programme','synthetic-general','start',slots[i]));
 end loop;
 if (public.ashtra_school_desk('overview')#>>'{packages,0,balance}')::int is distinct from 2 then
  raise exception 'Renewal threshold balance mismatch'; end if;
end $$;
reset role;
do $$
declare o uuid:=current_setting('desk.test_pack')::uuid;
begin
 if (select count(*) from public.ashtra_messages where idempotency_key='package-renewal:'||o::text
      and template_key='package_renewal' and status='draft' and payload->>'test_only'='true'
      and payload->>'remaining_credits'='2')<>1 then raise exception 'Missing or duplicate renewal draft'; end if;
end $$;
do $$
declare p uuid:=gen_random_uuid();
begin
 update public.ashtra_leads set data=jsonb_set(coalesce(data,'{}'::jsonb),'{campus_profile}',
   jsonb_build_object('language','pt-BR'),true) where id='20000000-0000-4000-8000-000000000012';
 insert into ashtra_school.package_orders(id,student,teacher,quantity,unit_cents,currency,request_key,
   paid_at,session_id,payment_event)
 values(p,'20000000-0000-4000-8000-000000000012','10000000-0000-4000-8000-000000000002',5,2500,'USD',gen_random_uuid(),
   now(),'cs_test_deskPortuguese','evt_deskPortuguese');
 insert into ashtra_school.credit_events(purchase,kind,delta) values(p,'grant',5);
 perform set_config('desk.pt_pack',p::text,true);
end $$;
set local role authenticated;
set local request.jwt.claim.role='authenticated';
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000012';
do $$
declare p uuid:=current_setting('desk.pt_pack')::uuid; slots timestamptz[]; i integer;
begin
 select array_agg(s.starts_at order by s.starts_at) into slots from public.ashtra_lesson_availability('english',current_date+15,7) s
  where s.teacher_id='10000000-0000-4000-8000-000000000002' and s.programme_key='synthetic-general';
 for i in 1..3 loop
  perform public.ashtra_school_desk('redeem',jsonb_build_object('id',p,'key',gen_random_uuid(),
   'programme','synthetic-general','start',slots[i]));
 end loop;
end $$;
reset role;
do $$
declare p uuid:=current_setting('desk.pt_pack')::uuid;
begin
 if (select count(*) from public.ashtra_messages where idempotency_key='package-renewal:'||p::text
      and template_key='package_renewal' and status='draft' and payload->>'locale'='pt-BR'
      and payload->>'remaining_credits'='2' and payload->>'test_only'='true'
      and payload->>'text' like '%/pt-br/campus/%')<>1 then
  raise exception 'Missing or incorrect Portuguese renewal draft'; end if;
end $$;
do $$ begin
 if exists(select from ashtra_school.credit_events where purchase=current_setting('desk.expired_pack')::uuid)
  then raise exception 'Expired order granted credit'; end if;
 if has_function_privilege('authenticated','public.ashtra_checkout_exception(text,text,text,integer,integer)','execute')
  then raise exception 'Public exception processing'; end if;
end $$;
set local role service_role;
set local request.jwt.claim.role='service_role';
do $$ begin
 if public.ashtra_checkout_exception('evt_dispute','cs_test_deskPack','disputed',25000,0)<>'recorded'
 or public.ashtra_checkout_exception('evt_dispute','cs_test_deskPack','disputed',25000,0)<>'duplicate'
 then raise exception 'Duplicate dispute'; end if;
 perform public.ashtra_checkout_exception('evt_refund','cs_test_deskLesson','refunded',2500,2500);
end $$;
reset role;
set local role authenticated;
set local request.jwt.claim.role='authenticated';
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000011';
do $$ begin
 if public.ashtra_school_desk('overview')#>>'{packages,0,paymentReview}' is distinct from 'true'
  then raise exception 'Dispute not visible'; end if;
 begin
  perform public.ashtra_school_desk('redeem',jsonb_build_object('id',current_setting('desk.test_pack'),'key',gen_random_uuid()));
  raise exception 'Disputed credits usable';
 exception when raise_exception then if sqlerrm<>'Payment under review' then raise; end if; end;
 begin
  perform public.ashtra_school_desk('order',jsonb_build_object('id','50000000-0011-4000-8000-000000000011','key',gen_random_uuid(),'quantity',10));
  raise exception 'Refunded assessment unlocked a new order';
 exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000001';
do $$ begin
 if jsonb_array_length(public.ashtra_school_metrics('summary','{}')->'paymentExceptions')<>2
  then raise exception 'Admin reconciliation'; end if;
end $$;
reset role;
delete from ashtra_school.teacher_accounts where account='90000000-0000-4000-8000-000000000013';
set local role authenticated;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000013';
do $$ begin
 if public.ashtra_school_desk('overview')::text like '%secret observation%' then raise exception 'Offboarding failed'; end if;
end $$;
rollback;

-- Exercise real signal storage and queue dispatch with synthetic browser peers.
begin;
insert into auth.users(id,email,email_confirmed_at) values ('90000000-0000-4000-8000-000000000013','staff@example.invalid',now());
update public.ashtra_leads set data=data||'{"campus_profile":{"language":"pt-BR","timezone":"Europe/Dublin"}}'::jsonb
 where id='20000000-0000-4000-8000-000000000011';
insert into ashtra_private.members(uid,role,since_epoch) values ('90000000-0000-4000-8000-000000000013','staff',1);
insert into ashtra_school.teacher_accounts(teacher_id,account)
 values ('10000000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000013');
insert into ashtra_school.lesson_reservations
 (request_id,lesson_id,student_id,teacher_id,programme_key,starts_at,ends_at,status,confirmed_at,payment_event_id,test_only)
 values(gen_random_uuid(),'50000000-0011-4000-8000-000000000014','20000000-0000-4000-8000-000000000011',
 '10000000-0000-4000-8000-000000000001','synthetic-general',now()+interval '2 minutes',now()+interval '62 minutes',
 'confirmed',now(),'evt_room_test',true);
select set_config('desk.room',(select invitation::text from ashtra_school.invitations where lesson='50000000-0011-4000-8000-000000000014'),true);
do $$
begin
 perform ashtra_school.prepare_notices();
 perform ashtra_school.prepare_notices();
 if (select count(*) from public.ashtra_messages where payload->>'school_lesson'='50000000-0011-4000-8000-000000000014'
   and payload->>'join_url' like '%'||current_setting('desk.room') and status='draft' and payload->>'test_only'='true')<>1
 then raise exception 'Not exactly one invitation draft'; end if;
 if not exists(select from public.ashtra_messages where payload->>'school_lesson'='50000000-0011-4000-8000-000000000014'
   and payload->>'audience'='learner' and payload->>'locale'='pt-BR' and payload->>'text' like '%Europe/Dublin%')
 then raise exception 'Ignored learner language or time zone'; end if;
 if (select count(*) from public.ashtra_messages where payload->>'school_lesson'='50000000-0011-4000-8000-000000000014'
   and payload->>'audience'='teacher' and recipient='staff@example.invalid' and payload::text not like '%#join=%'
   and payload::text not like '%#claim=%' and lead_id is null and payload->>'text' like '%America/Sao_Paulo%'
   and payload->>'test_only'='true')<>1 then raise exception 'Teacher privacy or duplication'; end if;
 if exists(select from public.ashtra_messages m where payload->>'school_lesson'='50000000-0011-4000-8000-000000000014'
   and ashtra_school.approve_notice(m.id)) then raise exception 'Test emails authorised'; end if;
end $$;
set local role anon;
do $$
declare g jsonb:=jsonb_build_object('guest',current_setting('desk.room'),'peer',gen_random_uuid(),'action','start');
begin
 declare res jsonb:=public.ashtra_lesson_room(g);
 begin
   if (res->>'teacher')::boolean is distinct from false or length(res->>'relayTicket') is distinct from 64
     or public.ashtra_room_relay(res->>'relayTicket')->>'test' is distinct from 'true'
   then raise exception 'Guest role or missing relay'; end if;
   if public.ashtra_room_relay(res->>'relayTicket')<>'{}'::jsonb
     or public.ashtra_room_relay(repeat('f',64))<>'{}'::jsonb
     or public.ashtra_lesson_room(g)->>'relayTicket' is not null
     or has_function_privilege('anon','public.ashtra_room_activity(uuid)','execute')
   then raise exception 'Replayed room grant'; end if;
   perform public.ashtra_lesson_room(g||'{"action":"poll","media":{"audio":true,"video":true,"relay":true}}'::jsonb);
 end;
 begin
   perform public.ashtra_lesson_room(g||jsonb_build_object('peer',gen_random_uuid()));
   raise exception 'Unexpected second guest';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role authenticated;
set local request.jwt.claims='{"iat":2000000000}';
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000013';
do $$
declare t jsonb:=jsonb_build_object('lesson','50000000-0011-4000-8000-000000000014','peer',gen_random_uuid(),'action','start');
begin
 if public.ashtra_lesson_room(t)->>'remote' is null then raise exception 'Teacher could not see peer'; end if;
 if public.ashtra_room_activity((t->>'lesson')::uuid)#>>'{1,video}' is distinct from 'true'
    or public.ashtra_room_activity((t->>'lesson')::uuid)#>>'{0,audio}' is distinct from 'false'
 then raise exception 'Participant evidence'; end if;
 perform public.ashtra_lesson_room(t||'{"action":"end"}'::jsonb);
end $$;
reset role;
set local role anon;
do $$ begin
 begin
  perform public.ashtra_lesson_room(jsonb_build_object('guest',current_setting('desk.room'),'peer',gen_random_uuid(),'action','start'));
  raise exception 'Expired session reopened';
 exception when insufficient_privilege then null; end;
end $$;
rollback;

-- Activation, scoped storage with RLS and independent newsletter preferences.
begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('90000000-0000-4000-8000-000000000011','student-11@example.invalid',now()),
 ('90000000-0000-4000-8000-000000000012','student-12@example.invalid',now()),
 ('90000000-0000-4000-8000-000000000013','staff@example.invalid',now());
insert into ashtra_private.members(uid,role,learner,since_epoch) values
 ('90000000-0000-4000-8000-000000000012','learner','20000000-0000-4000-8000-000000000012',1),
 ('90000000-0000-4000-8000-000000000013','staff',null,1);
insert into ashtra_school.teacher_accounts(teacher_id,account)
 values ('10000000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000013');
insert into ashtra_school.lesson_reservations
 (request_id,lesson_id,student_id,teacher_id,programme_key,starts_at,ends_at,status,confirmed_at,payment_event_id,test_only)
 values(gen_random_uuid(),'50000000-0011-4000-8000-000000000014','20000000-0000-4000-8000-000000000011',
 '10000000-0000-4000-8000-000000000001','synthetic-general',now()+interval '2 minutes',now()+interval '62 minutes',
 'confirmed',now(),'evt_material_test',true);
select set_config('desk.lesson','50000000-0011-4000-8000-000000000014',true);
select set_config('desk.claim',(select claim::text from ashtra_school.invitations where lesson=current_setting('desk.lesson')::uuid),true);
set local role service_role;
set local request.jwt.claim.role='service_role';
do $$ begin
 if not public.ashtra_invitation_valid(current_setting('desk.claim')::uuid,'student-11@example.invalid')
   or public.ashtra_invitation_valid(current_setting('desk.claim')::uuid,'student-12@example.invalid') then
  raise exception 'Invitation check failed'; end if;
end $$;
reset role;
set local request.jwt.claim.role='authenticated';
set local role authenticated;
set local request.jwt.claims='{"iat":2000000000}';
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000011';
select public.ashtra_school_desk('claim',jsonb_build_object('id',current_setting('desk.claim')));
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000013';
select set_config('desk.file',public.ashtra_material('prepare',jsonb_build_object('lesson',current_setting('desk.lesson'),
   'title','Essay corrections','ext','txt'))::text,true);
insert into storage.objects values('school-materials',current_setting('desk.file')::jsonb->>'file');
do $$ begin
 if exists(select from storage.objects) then raise exception 'Premature publication'; end if;
end $$;
select public.ashtra_material('publish',current_setting('desk.file')::jsonb||jsonb_build_object('lesson',current_setting('desk.lesson')));
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000012';
do $$ begin
 if exists(select from storage.objects) then raise exception 'Unexpected read'; end if;
 begin
  insert into storage.objects values('school-materials','wrong.txt');
  raise exception 'Unexpected upload';
 exception when insufficient_privilege then null; end;
 begin
   perform public.ashtra_school_metrics('summary','{}');
   raise exception 'Unexpected metrics';
 exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000011';
do $$ begin
 if (select count(*) from storage.objects)<>1
  or jsonb_array_length(public.ashtra_material('list',jsonb_build_object('lesson',current_setting('desk.lesson'))))<>1
  then raise exception 'Missing material'; end if;
end $$;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000013';
select public.ashtra_material('withdraw',current_setting('desk.file')::jsonb||jsonb_build_object('lesson',current_setting('desk.lesson')));
do $$ begin
 if exists(select from storage.objects) then raise exception 'Withdrawal failed'; end if;
end $$;
reset role;
insert into public.ashtra_leads(external_submission_id,source,email,consent_privacy,consent_marketing,data) values
 (gen_random_uuid(),'interest','news@example.invalid',true,true,'{"interest":"ielts"}'),
 (gen_random_uuid(),'contact','contact@example.invalid',true,false,'{}'),
 (gen_random_uuid(),'contact','lesson@example.invalid',true,true,'{"topic":"lesson"}');
select set_config('desk.confirm',(select confirmation::text from ashtra_school.subscriptions where email='news@example.invalid'),true);
select set_config('desk.withdraw',(select unsubscribe::text from ashtra_school.subscriptions where email='news@example.invalid'),true);
do $$ begin
 if (select count(*) from ashtra_school.subscriptions where email in ('news@example.invalid','contact@example.invalid','lesson@example.invalid'))<>1 then
   raise exception 'Wrong consent';end if;
end $$;
set local role anon;
do $$ begin
 if not public.ashtra_preference('confirm',current_setting('desk.confirm')::uuid) then raise exception 'Confirmation failed';end if;
 if public.ashtra_preference('confirm',current_setting('desk.confirm')::uuid) then raise exception 'Confirmation replay';end if;
end $$;
reset role;
set local role authenticated;
set local request.jwt.claim.sub='90000000-0000-4000-8000-000000000001';
do $$ begin
 if (public.ashtra_school_metrics('audience','{"segment":"ielts"}')->>'eligible')::int<>1 then raise exception 'Missing segment';end if;
 perform public.ashtra_school_metrics('summary','{}');
 if not public.ashtra_preference('unsubscribe',current_setting('desk.withdraw')::uuid) then raise exception 'Failed opt-out';end if;
 if (public.ashtra_school_metrics('audience','{"segment":"ielts"}')->>'eligible')::int<>0 then raise exception 'Still eligible';end if;
end $$;
rollback;

-- Technical payment requests must not generate sendable enquiry receipts.
begin;
do $$
declare request uuid; payload jsonb:='{"meeting-language":"pt-BR","privacy-consent":"Yes","programme":"english_with_ashlyn/general","topic":"lesson","teacher-id":"test"}';
begin
 insert into public.ashtra_leads(external_submission_id,source,email,consent_privacy,data)
 values(gen_random_uuid(),'contact','synthetic@example.invalid',true,payload) returning id into request;
 if exists(select from public.ashtra_messages where lead_id=request) then raise exception 'Test receipt in live queue'; end if;
 insert into public.ashtra_leads(external_submission_id,source,email,consent_privacy,consent_marketing,data)
 values(gen_random_uuid(),'contact','example@example.invalid',true,true,payload-'teacher-id'||'{"topic":"contact"}'::jsonb) returning id into request;
 if (select count(*) from public.ashtra_messages where lead_id=request and status='draft'
    and template_key='lead_received' and ashtra_messages.payload->>'locale'='pt-BR')<>2 then raise exception 'Missing contact drafts';end if;
end $$;
rollback;
