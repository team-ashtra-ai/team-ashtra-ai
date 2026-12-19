-- Isolated synthetic test. The exception handler always undoes the test writes.
do $test$
declare
 learner uuid; slot uuid; proposal uuid; d timestamptz:=(date_trunc('week',now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')+interval '28 days 8 hours';
begin
 begin
  insert into public.ashtra_leads(external_submission_id,full_name,email,source,consent_privacy,consent_marketing,data)
  values(gen_random_uuid(),'Sample Learner','test-phase3@example.invalid','contact',true,false,
    '{"privacy-consent":"Yes","programme":"ashtra_portuguese/study","meeting-language":"pt-BR","topic":"lesson"}') returning id into learner;
  if (select count(*) from public.ashtra_messages where lead_id=learner and status='draft')<>2 then raise exception 'Draft count'; end if;
  slot:=ashtra_private.book('QA',learner,'lesson',d,d+interval '1 hour');
  begin
   perform ashtra_private.book('QA',null,'block',d,d+interval '20 minutes');
   raise exception 'Overlap accepted';
  exception when exclusion_violation then null; end;
  perform ashtra_private.change_booking('QA',slot,d,d+interval '1 hour',d+interval '2 hours');
  perform ashtra_private.change_booking('QA',slot,d+interval '1 hour');
  if exists(select 1 from ashtra_private.diary where id=slot) then raise exception 'Cancellation'; end if;
  begin
   perform ashtra_private.book('QA',learner,'consultation',d+interval '6 days',d+interval '6 days 30 minutes');
   raise exception 'Sunday accepted';
  exception when raise_exception then if sqlerrm<>'Outside weekday teaching hours' then raise; end if; end;
  proposal:=ashtra_private.offer('QA',learner,12,'Document fee excluded',now()+interval '24 hours');
  if (select tuition_usd from ashtra_private.offers where id=proposal)<>4500 then raise exception 'Fee'; end if;
  perform ashtra_private.decide('QA',proposal,'admitted');
  begin
   perform ashtra_private.decide('QA',proposal,'declined');
   raise exception 'Repeated decision';
  exception when raise_exception then if sqlerrm<>'Offer inactive or decision invalid' then raise; end if;end;
  update ashtra_private.offers set created_at=now()-interval '2 days',expires_at=now()-interval '1 day' where id=proposal;
  proposal:=ashtra_private.offer('QA',learner,20,'Tuition only, no other fees included',now()+interval '1 day');
  update ashtra_private.offers set created_at=now()-interval '2 days',expires_at=now()-interval '1 day' where id=proposal;
  begin
   perform ashtra_private.decide('QA',proposal,'admitted');
   raise exception 'Expired decision';
  exception when raise_exception then if sqlerrm<>'Offer inactive or decision invalid' then raise; end if;end;
  insert into ashtra_private.suppressed values ('test-phase3@example.invalid','QA',now());
  begin
   update public.ashtra_messages set status='approved',approved_at=now(),approved_by='QA' where lead_id=learner and status='draft' and recipient='test-phase3@example.invalid';
   raise exception 'Suppression failed';
  exception when raise_exception then if sqlerrm<>'Suppressed recipient' then raise; end if;end;
  raise exception using errcode='Z0001',message='Roll back synthetic case';
 exception when sqlstate 'Z0001' then null;
 end;
 if exists(select 1 from public.ashtra_leads where id=learner) then raise exception 'Rollback failed'; end if;
end $test$;
