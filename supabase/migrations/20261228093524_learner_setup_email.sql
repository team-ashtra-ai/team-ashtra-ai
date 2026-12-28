-- Operator-assisted setup for an existing, unverified Campus learner.
-- A dispatch ticket can request ONE approved email for two minutes. It is
-- not an Auth credential. Only Supabase Auth issues and verifies email codes.
begin;
create function ashtra_school.pending_learner(p_mailbox text)
returns uuid language sql stable security invoker set search_path='' as $$
 select u.id from auth.users u where u.email=p_mailbox
   and u.email_confirmed_at is null and u.deleted_at is null and u.last_sign_in_at is null
   and (u.banned_until is null or u.banned_until<=now()) and not coalesce(u.is_sso_user,false)
   and not exists(select from ashtra_school.school_admins a where a.user_id=u.id)
   and not exists(select from ashtra_private.members m where m.uid=u.id)
   and not exists(select from ashtra_school.teacher_accounts t where t.account=u.id)
   and not exists(select from ashtra_school.teacher_invites i where i.email=p_mailbox)
$$;
revoke all on function ashtra_school.pending_learner(text) from public,anon,authenticated,service_role;

create function ashtra_school.approve_learner_setup(p_mailbox text,p_locale text)
returns text language plpgsql security invoker set search_path='' as $$
declare
 address text:=lower(btrim(p_mailbox));
 account_id uuid;
 ticket text;
begin
 if p_locale is null or p_locale not in ('en','pt-BR') then raise invalid_parameter_value; end if;
 perform pg_advisory_xact_lock(hashtextextended('learner_setup:'||address,0));
 account_id:=ashtra_school.pending_learner(address);
 if account_id is null then raise exception 'No pending learner registration'; end if;
 if exists (select from public.ashtra_messages where template_key='learner_setup'
           and recipient=address and created_at>now()-interval '2 minutes')
 then raise exception 'Recent setup request'; end if;
 update public.ashtra_messages set status='cancelled'
  where template_key='learner_setup' and recipient=address and status='approved';
 ticket:=encode(extensions.gen_random_bytes(32),'hex');
 insert into public.ashtra_messages(channel,category,recipient,template_key,status,approved_by,approved_at,payload,idempotency_key)
 values('email','transactional',address,'learner_setup','approved',current_user,now(),
        jsonb_build_object('locale',p_locale,'account',account_id),
        'learner_setup:'||encode(sha256(convert_to(ticket,'UTF8')),'hex'));
 return ticket;
end $$;
revoke all on function ashtra_school.approve_learner_setup(text,text) from public,anon,authenticated,service_role;

-- The sender supplies the digest, never a caller-selected email or identity.
-- The existing suppression trigger also runs on the approved -> sending change.
create function public.ashtra_claim_learner_setup(p_digest text) returns jsonb
language sql security definer set search_path='' as $$
 update public.ashtra_messages m set status='sending'
 where p_digest ~ '^[a-f0-9]{64}$' and m.idempotency_key='learner_setup:'||p_digest
   and m.template_key='learner_setup' and m.status='approved' and m.provider_message_id is null
   and m.channel='email' and m.category='transactional'
   and m.approved_at between now()-interval '2 minutes' and now()
   and m.created_at between now()-interval '2 minutes' and now()
   and m.payload->>'locale' in ('en','pt-BR')
   and m.payload->>'account'=ashtra_school.pending_learner(m.recipient)::text
 returning jsonb_build_object('id',m.id,'recipient',m.recipient,'account',m.payload->>'account',
                              'locale',m.payload->>'locale')
$$;
revoke all on function public.ashtra_claim_learner_setup(text) from public,anon,authenticated;
grant execute on function public.ashtra_claim_learner_setup(text) to service_role;
commit;
