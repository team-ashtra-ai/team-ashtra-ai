-- Approved Campus notices. Controls start off. The scheduler has no API key,
-- recipient or message text in its HTTP request. Only the existing sender
-- can redeem a short-lived ticket and resolve the approved message.
begin;
create table ashtra_school.mail_rules (
 kind text primary key, enabled boolean not null default false,
 changed_by uuid, changed_at timestamptz not null default now()
);
insert into ashtra_school.mail_rules(kind) values
 ('welcome'),('booking'),('day'),('hour'),('ten'),('feedback');
create table ashtra_school.mail_dispatch (
 message uuid primary key references public.ashtra_messages(id) on delete cascade,
 kind text not null references ashtra_school.mail_rules,
 automatic boolean not null, attempts int not null default 0,
 digest text unique, issued timestamptz, next_at timestamptz not null default now()
);
alter table ashtra_school.mail_rules enable row level security;
alter table ashtra_school.mail_dispatch enable row level security;
revoke all on ashtra_school.mail_rules,ashtra_school.mail_dispatch from public,anon,authenticated,service_role;

-- Generated only on completion of an authenticated learner profile. Never
-- include the learner's private goals, exam, name or an account access token.
create function ashtra_school.welcome_draft(p_lead uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare
 a text; pt boolean; mid uuid; title text; body text;
begin
 select l.email,l.data#>>'{campus_profile,language}'='pt-BR' into a,pt
 from public.ashtra_leads l join ashtra_private.members m on m.learner=l.id
 join auth.users u on u.id=m.uid
 where l.id=p_lead and m.enabled and m.role='learner' and u.email_confirmed_at is not null
   and u.deleted_at is null and coalesce(u.banned_until,now())<=now() and l.email=lower(u.email)
   and l.consent_privacy and l.status<>'archived' and l.data#>>'{campus_profile,updated_at}' is not null;
 if not found then return null; end if;
 if pt then
   title:='Boas-vindas ao Campus da ASH-TRA';
   body:=E'Seu perfil de aprendizagem foi salvo.\n\nEntre no Campus para revisar seus objetivos e o fuso horário. Na área de créditos você pode consultar as opções de aula. Se não houver horários confirmados, envie uma solicitação à escola. Só considere a aula marcada depois de receber a confirmação.\n\nhttps://ash-tra.com/campus/?lang=pt';
 else
   title:='Welcome to ASH-TRA Campus';
   body:=E'Your learning profile has been saved.\n\nSign in to Campus to review your goals and time zone. Open Credits to see your lesson options. If no confirmed times are available, you can request a time from the school. Wait for confirmation before adding the lesson to your calendar.\n\nhttps://ash-tra.com/campus/';
 end if;
 insert into public.ashtra_messages(lead_id,idempotency_key,channel,category,recipient,template_key,status,payload)
 values(p_lead,'campus-welcome:'||p_lead,'email','transactional',a,'campus_welcome','draft',
  jsonb_build_object('subject',title,'text',body,'locale',case when pt then 'pt-BR' else 'en' end,
    'school','parent','test_only',false,'notice','welcome'))
 on conflict(idempotency_key) do nothing returning id into mid;
 return mid;
end $$;
create function ashtra_school.profile_welcome() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform ashtra_school.welcome_draft(new.id);
 return new;
end $$;
create trigger campus_profile_welcome after update of data on public.ashtra_leads
 for each row when (old.data#>>'{campus_profile,updated_at}' is null and new.data#>>'{campus_profile,updated_at}' is not null)
 execute function ashtra_school.profile_welcome();

-- Match the confirmed administrative assignment again at dispatch. Deleting a
-- teacher link, revoking membership or changing email invalidates a queued job.
create function ashtra_school.teacher_mailbox(p_teacher uuid) returns text
language sql stable security definer set search_path='' as $$
 select lower(u.email) from ashtra_school.teacher_accounts a
 join auth.users u on u.id=a.account join ashtra_private.members m on m.uid=u.id
 join ashtra_school.teachers t on t.id=a.teacher_id
 where a.teacher_id=p_teacher and t.active and m.enabled and m.role='staff'
   and u.email_confirmed_at is not null and u.deleted_at is null and coalesce(u.banned_until,now())<=now()
$$;
create or replace function ashtra_school.prepare_notices() returns integer language plpgsql
security definer set search_path='' as $$
declare
 j ashtra_school.lesson_jobs; r ashtra_school.lesson_reservations; i ashtra_school.invitations;
 l public.ashtra_leads; t ashtra_school.teachers; pt boolean; subject text; body text;
 zone text; n integer:=0; row_key text; local_start text; join_url text; teacher_email text; rule text;
begin
 delete from ashtra_school.room_peers where live_at<now()-interval '60 seconds';
 for j in select * from ashtra_school.lesson_jobs where state='scheduled' and due<=now()
  order by due limit 75 for update skip locked loop
  begin
    select * into strict r from ashtra_school.lesson_reservations where lesson_id=j.lesson;
    select * into strict i from ashtra_school.invitations where lesson=j.lesson;
    if j.revision<>r.revision or (j.kind<>'cancelled' and r.status<>'confirmed') or
       (j.kind not in ('cancelled','feedback') and (r.starts_at<=now() or i.closed)) or
       (j.kind in ('hour','day','ten') and j.due<now()-interval '5 minutes') then
      update ashtra_school.lesson_jobs set state='cancelled' where id=j.id;
      continue;
    end if;
    select * into strict l from public.ashtra_leads where id=r.student_id;
    select * into strict t from ashtra_school.teachers where id=r.teacher_id;
    pt:=coalesce(l.data#>>'{campus_profile,language}',l.data->>'language',l.data->>'meeting-language','en')='pt-BR';
    rule:=case when j.kind in ('invitation','moved','cancelled') then 'booking' else j.kind end;
    zone:=coalesce(l.data#>>'{campus_profile,timezone}',l.data->>'timezone',(regexp_match(coalesce(l.data->>'preferred-start',''),'\| tz=([^|]+)$'))[1]);
    if not exists(select from pg_timezone_names z where z.name=zone) then zone:='America/Sao_Paulo'; end if;
    local_start:=to_char(r.starts_at at time zone zone,'DD/MM/YYYY HH24:MI')||' · '||zone;
    subject:=case
      when j.kind='cancelled' then case when pt then 'Sua aula foi cancelada' else 'Your lesson has been cancelled' end
      when j.kind='moved' then case when pt then 'Novo horário da sua aula' else 'Your new lesson time' end
      when j.kind='feedback' then case when pt then 'Seu feedback está no Campus' else 'Your feedback is ready in Campus' end
      when j.kind='invitation' then case when pt then 'Sua aula está marcada' else 'Your lesson is confirmed' end
      else case when pt then 'Lembrete da sua aula' else 'Your upcoming lesson' end end;
    body:=case when pt then 'Olá, ' else 'Hello ' end||coalesce(l.full_name,'')||E',\n\n'||subject||'.'||E'\n\n'||t.display_name||E'\n'||local_start;
    join_url:=null;
    if j.kind not in ('cancelled','feedback') then
      join_url:='https://ash-tra.com/campus/room/'||case when pt then '?lang=pt' else '' end||'#join='||i.invitation;
      body:=body||E'\n\n'||case when pt then 'Entre na sala dez minutos antes da aula. Mantenha o link em sigilo.'
        else 'Your classroom opens ten minutes before the lesson. Please keep this link private.' end||E'\n'||join_url;
    end if;
    if j.kind in ('moved','invitation') and i.claim is not null and i.claim_until>now() then
      body:=body||E'\n\n'||case when pt then 'Vincule a aula à sua conta verificada em até 48 horas.' else 'Link this lesson to your verified account within 48 hours.' end
        ||E'\nhttps://ash-tra.com/campus/'||case when pt then '?lang=pt' else '' end||'#claim='||i.claim;
    elsif j.kind='feedback' then
      body:=body||E'\n\nhttps://ash-tra.com/campus/'||case when pt then '?lang=pt' else '' end;
    end if;
    if r.test_only then subject:='[TEST] '||subject; end if;
    row_key:=case when j.kind='invitation' and r.stripe_session_id is not null
      then 'lesson-confirmation:'||r.request_id else 'school/'||j.id end;
    insert into public.ashtra_messages(id,lead_id,idempotency_key,channel,category,recipient,template_key,status,payload)
    values(gen_random_uuid(),r.student_id,row_key,'email','transactional',l.email,'lesson_confirmation','draft',
      jsonb_build_object('subject',subject,'text',body,'locale',case when pt then 'pt-BR' else 'en' end,
        'notice',rule,'audience','learner','test_only',r.test_only,'school',t.school,'school_lesson',r.lesson_id,'revision',j.revision,'kind',j.kind,
        'starts_at',r.starts_at,'ends_at',r.ends_at,'join_url',join_url,
        'checkout_amount_cents',r.checkout_amount_cents,'checkout_currency',r.checkout_currency))
     on conflict(idempotency_key) do update set payload=excluded.payload
        where ashtra_messages.status='draft' and ashtra_messages.lead_id=excluded.lead_id;
    if not found then raise exception 'Cannot replace approved message'; end if;
    -- The teacher enters through their own authenticated diary. Neither the
    -- student invitation, account claim nor student contact details travel here.
    teacher_email:=ashtra_school.teacher_mailbox(t.id);
    if teacher_email is not null and teacher_email<>lower(l.email) and j.kind<>'feedback' then
      pt:=t.school='portuguese';
      local_start:=to_char(r.starts_at at time zone t.timezone,'DD/MM/YYYY HH24:MI')||' · '||t.timezone;
      subject:=case j.kind
        when 'cancelled' then case when pt then 'Aula cancelada' else 'Lesson cancelled' end
        when 'moved' then case when pt then 'Aula remarcada' else 'Lesson rescheduled' end
        when 'invitation' then case when pt then 'Nova aula na sua agenda' else 'New lesson in your teaching diary' end
        else case when pt then 'Lembrete de aula' else 'Teaching reminder' end end;
      body:=subject||E'\n'||local_start||E'\n\n'||case when pt then
        E'Entre no Campus para consultar sua agenda docente.\nhttps://ash-tra.com/campus/?lang=pt'
        else E'Sign in to Campus to review your teaching diary.\nhttps://ash-tra.com/campus/' end;
      insert into public.ashtra_messages(idempotency_key,channel,category,recipient,template_key,status,payload)
      values('teacher/'||j.id,'email','transactional',teacher_email,'lesson_confirmation','draft',
       jsonb_build_object('subject',case when r.test_only then '[TEST] ' else '' end||subject,
        'text',body,'locale',case when pt then 'pt-BR' else 'en' end,'notice',rule,'audience','teacher',
        'test_only',r.test_only,'school',t.school,'school_lesson',r.lesson_id,'revision',j.revision,
        'kind',j.kind,'starts_at',r.starts_at,'ends_at',r.ends_at))
      on conflict(idempotency_key) do nothing;
    end if;
    update ashtra_school.lesson_jobs set state='draft',attempts=attempts+1 where id=j.id;
    n:=n+1;
  exception when others then
    update ashtra_school.lesson_jobs set attempts=attempts+1,state=case when attempts>=2 then 'failed' else 'scheduled' end where id=j.id;
  end;
 end loop;
 return n;
end $$;

-- Validate every recipient, revision and scheduled window at claim time.
create function ashtra_school.current_notice(m public.ashtra_messages)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare
 r ashtra_school.lesson_reservations; k text:=m.payload->>'kind'; audience text:=m.payload->>'audience';
begin
 if m.channel<>'email' or m.category<>'transactional' or m.payload->'test_only' is distinct from 'false'::jsonb
    or m.provider_message_id is not null or m.created_at<now()-interval '12 hours'
    or exists(select from ashtra_private.suppressed s where s.address=lower(btrim(m.recipient)))
 then return false; end if;
 if m.template_key='lesson_confirmation' then
   select * into r from ashtra_school.lesson_reservations where lesson_id=(m.payload->>'school_lesson')::uuid;
   if not found or r.test_only is not false or r.revision is distinct from (m.payload->>'revision')::int
      or not exists(select from ashtra_school.lesson_jobs j where j.lesson=r.lesson_id and j.revision=r.revision
             and j.kind=k and j.state='draft' and j.due<=now()
             and (j.kind not in ('day','hour','ten') or j.due>=now()-interval '5 minutes'))
   then return false; end if;
   if k='cancelled' then
     if r.cancelled_at is null then return false; end if;
   elsif r.status<>'confirmed' then return false;
   elsif k='feedback' then
     if not exists(select from ashtra_school.lesson_reports f where f.lesson=r.lesson_id and f.published_at is not null)
     then return false; end if;
   elsif r.starts_at<=now() or not exists(select from ashtra_school.invitations i
            where i.lesson=r.lesson_id and i.revision=r.revision and not i.closed)
   then return false;
   end if;
   if audience='teacher' then
     return k<>'feedback' and m.lead_id is null and m.recipient is not distinct from ashtra_school.teacher_mailbox(r.teacher_id);
   end if;
   if audience is distinct from 'learner' or r.student_id is distinct from m.lead_id then return false; end if;
 elsif m.template_key='campus_welcome' then
   if m.payload->>'notice' is distinct from 'welcome' then return false; end if;
 else return false;
 end if;
 return exists(select from public.ashtra_leads l join ashtra_private.members a on a.learner=l.id
   join auth.users u on u.id=a.uid where l.id=m.lead_id and l.consent_privacy and l.status<>'archived'
   and m.recipient=l.email and m.recipient=lower(u.email) and a.enabled and a.role='learner'
   and u.email_confirmed_at is not null and u.deleted_at is null and coalesce(u.banned_until,now())<=now()
   and (m.template_key<>'campus_welcome' or l.data#>>'{campus_profile,updated_at}' is not null));
end $$;

-- Manual approval is only callable by a database operator. Rule-based approval
-- is limited to future drafts created while an administrator's rule is on.
create function ashtra_school.approve_notice(p_id uuid,p_automatic boolean default false)
returns boolean language plpgsql security invoker set search_path='' as $$
declare m public.ashtra_messages; rule ashtra_school.mail_rules;
begin
 select * into m from public.ashtra_messages where id=p_id and status='draft' for update;
 if not found or not ashtra_school.current_notice(m) then return false; end if;
 select * into rule from ashtra_school.mail_rules where kind=m.payload->>'notice';
 if not found or (p_automatic and (not rule.enabled or rule.changed_by is null or m.created_at<rule.changed_at))
 then return false; end if;
 update public.ashtra_messages set status='approved',approved_at=now(),
   approved_by=case when p_automatic then rule.changed_by::text else current_user end
   where id=m.id;
 insert into ashtra_school.mail_dispatch(message,kind,automatic) values(m.id,rule.kind,p_automatic);
 return true;
end $$;

create function ashtra_school.notice_guard() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.status='sending' and new.payload ? 'notice' and new.template_key in ('campus_welcome','lesson_confirmation') then
   if not ashtra_school.current_notice(new) or not exists(select from ashtra_school.mail_dispatch d
     join ashtra_school.mail_rules r on d.kind=r.kind where d.message=new.id and
     (not d.automatic or (r.enabled and r.changed_at<=new.created_at)))
   then raise exception 'Inactive Campus notice'; end if;
 end if;
 return new;
end $$;
create trigger campus_notice_guard before update of status on public.ashtra_messages
for each row execute function ashtra_school.notice_guard();

-- The private queue can only post to the project sender. No user data travels
-- in pg_net. A lost request can be retried while still approved. Once claimed,
-- an uncertain provider response stays in sending for operator reconciliation.
create function ashtra_school.issue_notice(p_id uuid) returns text
language plpgsql security invoker set search_path='' as $$
declare d ashtra_school.mail_dispatch; m public.ashtra_messages; ticket text;
begin
 select * into m from public.ashtra_messages where id=p_id and status='approved' for update skip locked;
 if not found then return null; end if;
 select * into d from ashtra_school.mail_dispatch where message=p_id and next_at<=now() for update skip locked;
 if not found then return null; end if;
 if not ashtra_school.current_notice(m) or (d.automatic and not exists(
       select from ashtra_school.mail_rules where kind=d.kind and enabled and changed_at<=m.created_at)) then
   update public.ashtra_messages set status='cancelled' where id=p_id;
   return null;
 end if;
 if d.attempts>=3 then
   update public.ashtra_messages set status='failed' where id=p_id;
   return null;
 end if;
 ticket:=encode(extensions.gen_random_bytes(32),'hex');
 update ashtra_school.mail_dispatch set digest=encode(sha256(convert_to(ticket,'UTF8')),'hex'),
   attempts=attempts+1,issued=now(),next_at=now()+interval '2 minutes' where message=p_id;
 return ticket;
end $$;
create function public.ashtra_redeem_notice(p_digest text) returns uuid
language sql security definer set search_path='' as $$
 update ashtra_school.mail_dispatch d set digest=null
 from public.ashtra_messages m,ashtra_school.mail_rules r
 where p_digest ~ '^[a-f0-9]{64}$' and d.digest=p_digest and d.issued between now()-interval '90 seconds' and now()
   and m.id=d.message and r.kind=d.kind and m.status='approved' and ashtra_school.current_notice(m)
   and (not d.automatic or (r.enabled and r.changed_at<=m.created_at))
 returning d.message
$$;
revoke all on function public.ashtra_redeem_notice(text) from public,anon,authenticated;
grant execute on function public.ashtra_redeem_notice(text) to service_role;

create function ashtra_school.dispatch_notices() returns int
language plpgsql security definer set search_path='' as $$
declare mid uuid; ticket text; n int:=0;
begin
 if not pg_try_advisory_xact_lock(hashtextextended('campus-dispatch',0)) then return 0; end if;
 for mid in select m.id from public.ashtra_messages m join ashtra_school.mail_rules r on r.kind=m.payload->>'notice'
   where r.enabled and m.created_at>=r.changed_at and m.created_at>now()-interval '12 hours'
    and m.template_key in ('campus_welcome','lesson_confirmation') and m.status='draft' and m.payload->'test_only'='false'::jsonb
    and ashtra_school.current_notice(m)
   order by m.created_at limit 75 for update of m skip locked
 loop
    perform ashtra_school.approve_notice(mid,true);
 end loop;
 for mid in select m.id from public.ashtra_messages m join ashtra_school.mail_dispatch d on m.id=d.message
   where m.status='approved' and d.next_at<=now()
   order by (d.kind in ('day','hour','ten')) desc,d.next_at limit 10
 loop
   ticket:=ashtra_school.issue_notice(mid);
   if ticket is not null then
     perform net.http_post(url:='https://girhytnjqizlklfpynkk.supabase.co/functions/v1/send-approved-email/scheduled',
       headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer notice_'||ticket),
       body:='{}'::jsonb,timeout_milliseconds:=30000);
     n:=n+1;
     if n=2 then exit; end if;
   end if;
 end loop;
 return n;
end $$;

create function public.ashtra_notice_settings(p_kind text default null,p_enabled boolean default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or public.ashtra_school_is_admin() is not true then raise insufficient_privilege; end if;
 if p_kind is not null or p_enabled is not null then
   if p_enabled is null or p_kind is null then raise invalid_parameter_value; end if;
   update ashtra_school.mail_rules set enabled=p_enabled,changed_at=now(),changed_by=auth.uid() where kind=p_kind;
   if not found then raise invalid_parameter_value; end if;
   insert into ashtra_school.desk_events(actor,action,subject)
     values(auth.uid(),'mail_'||p_kind||case when p_enabled then '_on' else '_off' end,auth.uid());
 end if;
 return jsonb_build_object(
   'rules',(select jsonb_object_agg(kind,enabled) from ashtra_school.mail_rules),
   'recent',(select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) from
      (select m.id,d.kind,m.created_at,m.status,d.attempts from ashtra_school.mail_dispatch d
        join public.ashtra_messages m on m.id=d.message order by m.created_at desc limit 15) q));
end $$;
revoke all on function public.ashtra_notice_settings(text,boolean) from public,anon,service_role;
grant execute on function public.ashtra_notice_settings(text,boolean) to authenticated;
revoke all on function ashtra_school.welcome_draft(uuid),ashtra_school.profile_welcome(),
 ashtra_school.teacher_mailbox(uuid),ashtra_school.current_notice(public.ashtra_messages),
 ashtra_school.approve_notice(uuid,boolean),ashtra_school.notice_guard(),
 ashtra_school.issue_notice(uuid),ashtra_school.dispatch_notices()
 from public,anon,authenticated,service_role;

-- Local disposable PostgreSQL has neither hosted extension. Install networking
-- only with cron. Restrict the newly installed extension to backend use.
do $$
begin
 if exists(select from pg_extension where extname='pg_cron') then
   if not exists(select from pg_extension where extname='pg_net') then
      create extension pg_net with schema extensions;
      revoke all on schema net from public,anon,authenticated,service_role;
      revoke all on all functions in schema net from public,anon,authenticated,service_role;
      revoke all on all tables in schema net from public,anon,authenticated,service_role;
   end if;
   perform cron.schedule('ashtra-dispatch-notices','* * * * *','select ashtra_school.dispatch_notices()');
 end if;
end $$;
notify pgrst,'reload schema';
commit;
