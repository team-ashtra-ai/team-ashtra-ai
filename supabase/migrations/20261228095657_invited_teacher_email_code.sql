-- Operator-assisted delivery for invited teachers, separate from public signup.
-- The one-time delivery token is not an Auth login credential. Enrollment still
-- requires a fresh OTP, an active invitation and the matching verified inbox.
begin;
create function ashtra_school.pending_teacher(p_mailbox text)
returns uuid language sql stable security invoker set search_path='' as $$
 select u.id from auth.users u join ashtra_school.teacher_invites i on i.email=u.email
 join ashtra_school.teachers t on t.id=i.teacher_id
 where u.email=p_mailbox and t.active and i.expires_at>now() and u.email_confirmed_at is null
   and u.deleted_at is null and u.last_sign_in_at is null and not coalesce(u.is_sso_user,false)
   and (u.banned_until is null or u.banned_until<=now())
   and not exists(select from ashtra_school.school_admins a where a.user_id=u.id)
   and not exists(select from ashtra_private.members m where m.uid=u.id)
   and not exists(select from ashtra_school.teacher_accounts a where a.account=u.id or a.teacher_id=t.id)
$$;
revoke all on function ashtra_school.pending_teacher(text) from public,anon,authenticated,service_role;

create function ashtra_school.approve_teacher_setup(p_mailbox text,p_locale text)
returns text language plpgsql security invoker set search_path='' as $$
declare
 address text:=lower(btrim(p_mailbox));
 account_id uuid;
 ticket text;
begin
 if p_locale is null or p_locale not in ('en','pt-BR') then raise invalid_parameter_value; end if;
 perform pg_advisory_xact_lock(hashtextextended('teacher_setup:'||address,0));
 account_id:=ashtra_school.pending_teacher(address);
 if account_id is null then raise exception 'No pending teacher registration'; end if;
 if exists (select from public.ashtra_messages where template_key='teacher_setup'
           and recipient=address and created_at>now()-interval '2 minutes')
 then raise exception 'Recent setup request'; end if;
 update public.ashtra_messages set status='cancelled'
  where template_key='teacher_setup' and recipient=address and status='approved';
 ticket:=encode(extensions.gen_random_bytes(32),'hex');
 insert into public.ashtra_messages(channel,category,recipient,template_key,status,approved_by,approved_at,payload,idempotency_key)
 values('email','transactional',address,'teacher_setup','approved',current_user,now(),
        jsonb_build_object('locale',p_locale,'account',account_id,'teacher',
          (select teacher_id from ashtra_school.teacher_invites where email=address)),
        'teacher_setup:'||encode(sha256(convert_to(ticket,'UTF8')),'hex'));
 return ticket;
end $$;
revoke all on function ashtra_school.approve_teacher_setup(text,text) from public,anon,authenticated,service_role;

-- Keep the deployed sender contract. Neither teacher nor learner tickets
-- can select another account, change roles or survive an invitation change.
create or replace function public.ashtra_claim_learner_setup(p_digest text) returns jsonb
language sql security definer set search_path='' as $$
 update public.ashtra_messages m set status='sending'
 where p_digest ~ '^[a-f0-9]{64}$' and m.status='approved' and m.provider_message_id is null
   and m.channel='email' and m.category='transactional'
   and m.approved_at between now()-interval '2 minutes' and now()
   and m.created_at between now()-interval '2 minutes' and now()
   and m.payload->>'locale' in ('en','pt-BR')
   and ((m.template_key='learner_setup' and m.idempotency_key='learner_setup:'||p_digest
          and m.payload->>'account'=ashtra_school.pending_learner(m.recipient)::text)
     or (m.template_key='teacher_setup' and m.idempotency_key='teacher_setup:'||p_digest
          and m.payload->>'account'=ashtra_school.pending_teacher(m.recipient)::text
          and exists(select from ashtra_school.teacher_invites i where i.email=m.recipient
                     and i.teacher_id::text=m.payload->>'teacher')))
 returning jsonb_build_object('id',m.id,'recipient',m.recipient,'account',m.payload->>'account',
                              'locale',m.payload->>'locale')
$$;
commit;
