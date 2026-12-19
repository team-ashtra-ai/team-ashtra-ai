do $tests$
declare lead uuid; member uuid:=gen_random_uuid(); learner uuid:=gen_random_uuid(); c uuid; e uuid; o uuid; trial uuid:=gen_random_uuid(); result jsonb;
begin
 begin
  insert into public.ashtra_leads(external_submission_id,source,email,consent_privacy,data)
   values(gen_random_uuid(),'contact','billing-test@example.invalid',true,'{"programme":"english_with_ashlyn/help"}') returning id into lead;
  insert into ashtra_private.members(uid,role,learner,since_epoch) values(member,'staff',null,0),(learner,'learner',lead,0);
  insert into ashtra_private.ownership values(lead,member);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',member,'iat',100)::text,true);
  update ashtra_private.stripe_config set enabled=true;
  o:=ashtra_private.offer('QA',lead,10,'Test offer for ten hours',now()+interval '1 day');
  perform ashtra_private.decide('QA',o,'admitted');
  insert into public.ashtra_courses(title,status) values('QA','active') returning id into c;
  insert into public.ashtra_enrollments(lead_id,course_id,status) values(lead,c,'active') returning id into e;
  insert into ashtra_private.studies values(o,e);
  perform public.ashtra_billing(lead,'create',e,5000,trial);
  perform public.ashtra_billing(lead,'cancel',trial);
  trial:=gen_random_uuid();
  perform public.ashtra_billing(lead,'create',e,10000,trial);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',learner,'iat',100)::text,true);
  begin perform public.ashtra_billing(lead,'create',e,100,gen_random_uuid());raise exception 'Learner created amount';exception when insufficient_privilege then null;end;
  result:=public.ashtra_billing(lead,'checkout',trial);
  if result->>'cents' is distinct from '10000' then raise exception 'Amount';end if;
  perform public.ashtra_stripe_event(trial,'qa1','linked','cs_test_x',null,'usd',10000,0,0);
  perform public.ashtra_stripe_event(trial,'qa2','failed','cs_test_x',null,'usd',10000,0,0);
  perform public.ashtra_stripe_event(trial,'qa3','paid','cs_test_x','pi_x','usd',10000,10000,0);
  if public.ashtra_stripe_event(trial,'qa3','paid','cs_test_x','pi_x','usd',10000,10000,0)<>'duplicate' then raise exception 'Duplicate';end if;
  perform public.ashtra_stripe_event(trial,'qa4','refund','cs_test_x','pi_x','usd',10000,10000,4000);
  perform public.ashtra_stripe_event(trial,'qa5','paid','cs_test_x','pi_x','usd',10000,10000,0);
  if not exists(select from ashtra_private.reconcile_test where id=trial and net_usd_cents=6000 and consistent) then raise exception 'Partial refund';end if;
  perform public.ashtra_stripe_event(trial,'qa6','refund','cs_test_x','pi_x','usd',10000,10000,10000);
  if not exists(select from ashtra_private.reconcile_test where id=trial and net_usd_cents=0 and consistent) or (select count(*) from ashtra_private.test_receipts t where t.trial=(select id from ashtra_private.stripe_trials where session_id='cs_test_x'))<>3 then raise exception 'Refund';end if;
  raise exception using errcode='Z0005',message='rollback';
 exception when sqlstate 'Z0005' then null;end;
 if exists(select from public.ashtra_leads where id=lead) then raise exception 'Rollback';end if;
end $tests$;
