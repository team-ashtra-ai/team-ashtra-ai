-- Registration eligibility is confirmed explicitly in Campus and checked again
-- by the enrolment RPC. Keep the confirmation with the learner record.
begin;
alter table public.ashtra_leads
 add column adult_eligible boolean,
 add column adult_eligibility_confirmed_at timestamptz;
alter table public.ashtra_leads
 add constraint ashtra_leads_adult_eligibility_pair check (
   (adult_eligible is null and adult_eligibility_confirmed_at is null)
   or (adult_eligible is true and adult_eligibility_confirmed_at is not null)
 );

drop function public.ashtra_join_campus(text,text,text,boolean);
create function public.ashtra_join_campus(
 p_name text,p_language text,p_timezone text,p_consent boolean,p_adult_eligible boolean
) returns text language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 mailbox text;
 teacher uuid;
 lead uuid;
 issued bigint:=(auth.jwt()->>'iat')::bigint;
begin
 if actor is null or issued is null or issued<extract(epoch from now())-900
    or p_consent is not true or p_adult_eligible is not true
    or coalesce(length(btrim(p_name)),0) not between 2 and 100
    or p_language is null or p_language not in ('en','pt-BR')
    or not exists(select from pg_catalog.pg_timezone_names where name=p_timezone)
 then raise insufficient_privilege; end if;
 select lower(email) into strict mailbox from auth.users where id=actor and email_confirmed_at is not null
   and email is not null and deleted_at is null and coalesce(banned_until,now())<=now() for update;
 if exists(select from ashtra_school.school_admins where user_id=actor)
    or exists(select from ashtra_private.members where uid=actor)
 then raise insufficient_privilege; end if;
 select teacher_id into teacher from ashtra_school.teacher_invites
   where email=mailbox and expires_at>now() for update;
 if found then
   if not exists(select from jsonb_array_elements(auth.jwt()->'amr') proof
       where proof->>'method'='otp' and (proof->>'timestamp')::bigint>=extract(epoch from now())-900)
   then raise insufficient_privilege; end if;
   insert into ashtra_private.members(uid,role,since_epoch) values(actor,'staff',issued);
   insert into ashtra_school.teacher_accounts(teacher_id,account) values(teacher,actor);
   delete from ashtra_school.teacher_invites where teacher_id=teacher;
   return 'staff';
 end if;
 if exists(select from ashtra_school.teacher_invites where email=mailbox)
 then raise insufficient_privilege; end if;
 -- Never claim an existing student's records by matching an email address.
 insert into public.ashtra_leads(
   external_submission_id,source,full_name,email,consent_privacy,adult_eligible,adult_eligibility_confirmed_at,data
 ) values(
   gen_random_uuid(),'application',btrim(p_name),mailbox,true,true,clock_timestamp(),
   jsonb_build_object('language',p_language,'timezone',p_timezone,'registered_at',now())
 ) returning id into lead;
 insert into ashtra_private.members(uid,role,learner,since_epoch) values(actor,'learner',lead,issued);
 return 'learner';
end $$;
revoke all on function public.ashtra_join_campus(text,text,text,boolean,boolean) from public,anon,service_role;
grant execute on function public.ashtra_join_campus(text,text,text,boolean,boolean) to authenticated;
notify pgrst,'reload schema';
commit;
