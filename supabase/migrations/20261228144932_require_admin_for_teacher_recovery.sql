-- Password recovery verifies the identity but does not complete enrolment.
-- An approved administrator can finish an outstanding invitation without
-- reissuing credentials, reassigning anyone or publishing the timetable.
begin;
create or replace function public.ashtra_link_invited_teacher(p_teacher_id uuid,p_email text)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  mailbox text:=lower(btrim(p_email));
  account_id uuid;
  invitation ashtra_school.teacher_invites;
begin
  if auth.uid() is null or public.ashtra_school_is_admin() is not true then raise insufficient_privilege; end if;
  if mailbox is null or p_teacher_id is null then return false; end if;
  select u.id into account_id from auth.users u
   where u.email=mailbox and u.email_confirmed_at is not null
     and u.last_sign_in_at>=u.email_confirmed_at and u.deleted_at is null
     and coalesce(u.banned_until,now())<=now() and not coalesce(u.is_sso_user,false)
   for update;
  if account_id is null or account_id=auth.uid() or
    exists(select from ashtra_school.school_admins a where a.user_id=account_id) or
    exists(select from ashtra_private.members m where m.uid=account_id)
  then return false; end if;
  select * into invitation from ashtra_school.teacher_invites
   where teacher_id=p_teacher_id and email=mailbox and expires_at>clock_timestamp() for update;
  if not found or exists(select from ashtra_school.teacher_accounts a
    where a.teacher_id=p_teacher_id or a.account=account_id)
  then return false; end if;
  -- An approval is effective only for a new session. Never reactivate a
  -- suspended member or convert a learner into a staff member.
  insert into ashtra_private.members(uid,role,since_epoch)
   values(account_id,'staff',ceil(extract(epoch from clock_timestamp()))::bigint);
  insert into ashtra_school.teacher_accounts(teacher_id,account) values(p_teacher_id,account_id);
  delete from ashtra_school.teacher_invites where teacher_id=p_teacher_id and email=mailbox;
  update public.ashtra_messages set status='cancelled'
    where id=invitation.message_id and template_key='enrollment_invite'
      and status in ('approved','draft','failed');
  insert into public.ashtra_audit_events(actor_type,actor_ref,event_type,record_type,record_id,metadata)
   values('staff',auth.uid()::text,'teacher_invitation_linked','teacher',p_teacher_id,
     jsonb_build_object('account',account_id));
  insert into ashtra_school.desk_events(actor,action,subject) values(auth.uid(),'link_invited_teacher',p_teacher_id);
  return true;
end $$;
-- Keep a single authenticated entry point, including for operators.
drop function ashtra_school.link_verified_teacher_invite(uuid,text);
revoke all on function public.ashtra_link_invited_teacher(uuid,text) from public,anon,service_role;
grant execute on function public.ashtra_link_invited_teacher(uuid,text) to authenticated;
notify pgrst,'reload schema';
commit;
