-- Disposable cluster. An operator may approve one email, never confirm a user.
begin;
insert into auth.users(id,email) values
 (gen_random_uuid(),'pending@example.invalid'),(gen_random_uuid(),'changed@example.invalid'),
 (gen_random_uuid(),'stale@example.invalid'),(gen_random_uuid(),'confirmed@example.invalid');
update auth.users set email_confirmed_at=now() where email='confirmed@example.invalid';
do $$
declare ticket text; digest text; response jsonb; r text;
begin
 foreach r in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(r,'ashtra_school.approve_learner_setup(text,text)','execute')
      or has_function_privilege(r,'ashtra_school.pending_learner(text)','execute')
      or has_function_privilege(r,'public.ashtra_claim_learner_setup(text)','execute')<>(r='service_role')
   then raise exception 'Setup permissions wrong for %',r; end if;
 end loop;
 if ashtra_school.pending_learner('confirmed@example.invalid') is not null
    or ashtra_school.pending_learner('synthetic-admin@example.invalid') is not null
    or ashtra_school.pending_learner('missing@example.invalid') is not null
 then raise exception 'Non-pending learner qualified'; end if;
 ticket:=ashtra_school.approve_learner_setup('pending@example.invalid','pt-BR');
 if length(ticket)<>64 or exists(select from public.ashtra_messages m where m::text like '%'||ticket||'%')
 then raise exception 'Ticket persistence'; end if;
 begin
   perform ashtra_school.approve_learner_setup('pending@example.invalid','en');
   raise exception 'Should have throttled' using errcode='22023';
 exception when raise_exception then
   if sqlerrm<>'Recent setup request' then raise; end if;
 end;
 digest:=encode(sha256(convert_to(ticket,'UTF8')),'hex');
 if public.ashtra_claim_learner_setup(ticket) is not null then raise exception 'Wrong digest accepted'; end if;
 response:=public.ashtra_claim_learner_setup(digest);
 if response->>'recipient' is distinct from 'pending@example.invalid' or response->>'locale'<>'pt-BR'
    or public.ashtra_claim_learner_setup(digest) is not null
 then raise exception 'Setup ticket replay or wrong recipient'; end if;
 ticket:=ashtra_school.approve_learner_setup('changed@example.invalid','en');
 update auth.users set email_confirmed_at=now() where email='changed@example.invalid';
 if public.ashtra_claim_learner_setup(encode(sha256(convert_to(ticket,'UTF8')),'hex')) is not null
 then raise exception 'User became verified'; end if;
 ticket:=ashtra_school.approve_learner_setup('stale@example.invalid','en');
 update public.ashtra_messages set approved_at=now()-interval '3 minutes' where recipient='stale@example.invalid';
 if public.ashtra_claim_learner_setup(encode(sha256(convert_to(ticket,'UTF8')),'hex')) is not null
 then raise exception 'Expired ticket'; end if;
 if exists(select from auth.users where email='pending@example.invalid' and email_confirmed_at is not null)
 then raise exception 'Account verified without Auth'; end if;
end $$;
rollback;

begin;
insert into auth.users(id,email) values(gen_random_uuid(),'invited-code@example.invalid');
insert into ashtra_school.teacher_invites(teacher_id,email)
 values('10000000-0000-4000-8000-000000000001','invited-code@example.invalid');
do $$
declare proof text; r text;
begin
 foreach r in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(r,'ashtra_school.approve_teacher_setup(text,text)','execute')
      or has_function_privilege(r,'ashtra_school.pending_teacher(text)','execute')
   then raise exception 'Unexpected teacher approval grant'; end if;
 end loop;
 if ashtra_school.pending_learner('invited-code@example.invalid') is not null
   or ashtra_school.pending_teacher('pending@example.invalid') is not null
 then raise exception 'Mixed learner and staff'; end if;
 proof:=encode(sha256(convert_to(ashtra_school.approve_teacher_setup('invited-code@example.invalid','en'),'UTF8')),'hex');
 update ashtra_school.teacher_invites set expires_at=now()-interval '1 second' where email='invited-code@example.invalid';
 if public.ashtra_claim_learner_setup(proof) is not null then raise exception 'Expired teacher invite'; end if;
 update ashtra_school.teacher_invites set expires_at=now()+interval '1 day' where email='invited-code@example.invalid';
 if public.ashtra_claim_learner_setup(proof)->>'recipient' is distinct from 'invited-code@example.invalid'
    or public.ashtra_claim_learner_setup(proof) is not null
    or exists(select from ashtra_private.members m join auth.users u on u.id=m.uid where u.email='invited-code@example.invalid')
 then raise exception 'Invalid teacher delivery or role grant'; end if;
end $$;
rollback;
