-- Issue a single-use teacher account invitation from the authenticated HQ.
-- The email still travels only through the approved-message sender.
begin;

alter table ashtra_school.teacher_invites
  add column message_id uuid unique references public.ashtra_messages(id);

create function public.ashtra_invite_teacher(p_teacher_id uuid, p_email text, p_locale text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 actor uuid := auth.uid();
 address text := lower(btrim(coalesce(p_email,'')));
 display_name text;
 school_name text;
 message_id_value uuid := gen_random_uuid();
 expiry timestamptz := now() + interval '7 days';
 subject_line text;
 body text;
begin
 if actor is null or not public.ashtra_school_is_admin() then raise insufficient_privilege; end if;
 if p_teacher_id is null or p_locale is null or p_locale not in ('en','pt-BR') or
    address !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
   raise exception 'Valid teacher, email and language required' using errcode='22023';
 end if;
 select t.display_name, t.school into strict display_name, school_name
   from ashtra_school.teachers t where t.id=p_teacher_id and t.active;
 if exists(select from ashtra_school.teacher_accounts where teacher_id=p_teacher_id) then
   raise exception 'Teacher already has a linked account' using errcode='23505';
 end if;

 update public.ashtra_messages set status='cancelled'
   where id=(select i.message_id from ashtra_school.teacher_invites i where i.teacher_id=p_teacher_id)
     and status in ('draft','approved','failed');

 if p_locale='pt-BR' then
   subject_line := 'Convite para ensinar na ASH-TRA';
   body := 'Olá, '||display_name||E'!\n\nA ASH-TRA convidou você para acessar o espaço de professores. Cadastre-se usando este endereço de e-mail e confirme sua caixa de entrada. Depois, escolha uma senha exclusiva.\n\n'||
     'https://ash-tra.com/portal/register/\n\nEste convite é individual e válido por sete dias. Se você não esperava este convite, responda a esta mensagem.';
 else
   subject_line := 'Your ASH-TRA teacher invitation';
   body := 'Hello, '||display_name||E'!\n\nASH-TRA has invited you to access the teacher area. Register using this email address and verify your inbox. You can then choose a unique password.\n\n'||
     'https://ash-tra.com/portal/register/\n\nThis invitation is personal and valid for seven days. If you were not expecting it, reply to this message.';
 end if;

 insert into public.ashtra_messages(id,channel,category,recipient,template_key,status,approved_by,approved_at,payload)
 values(message_id_value,'email','transactional',address,'enrollment_invite','approved',actor::text,now(),
   jsonb_build_object('subject',subject_line,'text',body,'school',school_name,'locale',p_locale));

 insert into ashtra_school.teacher_invites(teacher_id,email,expires_at,message_id)
 values(p_teacher_id,address,expiry,message_id_value)
 on conflict(teacher_id) do update set email=excluded.email,expires_at=excluded.expires_at,message_id=excluded.message_id;

 insert into ashtra_school.desk_events(actor,action,subject) values(actor,'teacher_invite',p_teacher_id);
 return jsonb_build_object('message_id',message_id_value,'expires_at',expiry);
end $$;

revoke all on function public.ashtra_invite_teacher(uuid,text,text) from public,anon,service_role;
grant execute on function public.ashtra_invite_teacher(uuid,text,text) to authenticated;
commit;
