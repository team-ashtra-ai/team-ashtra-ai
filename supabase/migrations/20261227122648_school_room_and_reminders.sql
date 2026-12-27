-- Private two-party signalling. Media, chat, the whiteboard and writing never
-- pass through the database. Transient SDP is purged on leave or expiry.
begin;
set local lock_timeout='4s';
create table ashtra_school.room_peers(
 lesson uuid references ashtra_school.invitations on delete cascade,
 revision integer not null, teacher boolean not null, peer uuid not null,
 live_at timestamptz not null default clock_timestamp(), description text, addressed_to uuid,
 primary key(lesson,teacher)
);
alter table ashtra_school.room_peers enable row level security;
revoke all on ashtra_school.room_peers from public,anon,authenticated,service_role;
create index room_expiry on ashtra_school.room_peers(live_at);

create function ashtra_rpc_private.room_session(p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 r ashtra_school.lesson_reservations; invite ashtra_school.invitations;
 other ashtra_school.room_peers; own ashtra_school.room_peers;
 staff boolean:=false; ident uuid:=(p_input->>'peer')::uuid;
 action text:=p_input->>'action'; guest uuid:=(p_input->>'guest')::uuid;
 token uuid:=(p_input->>'lesson')::uuid;
begin
 if ident is null or (guest is null)=(token is null) or length(p_input::text)>65536
     or action is null or action not in ('start','poll','signal','leave','end')
     then raise insufficient_privilege; end if;
 select * into invite from ashtra_school.invitations i
    where (guest is not null and i.invitation=guest) or (guest is null and i.lesson=token)
    for update;
 if not found or invite.closed then raise insufficient_privilege; end if;
 select * into strict r from ashtra_school.lesson_reservations where lesson_id=invite.lesson
   and revision=invite.revision and status='confirmed';
 if guest is null then
   staff:=ashtra_school.teaches(r.teacher_id);
   if auth.uid() is null or not (staff or ashtra_school.owns_lead(r.student_id)) then raise insufficient_privilege; end if;
 end if;
 if now()<r.starts_at-interval '10 minutes' then return jsonb_build_object('waiting',true,'opens',r.starts_at-interval '10 minutes'); end if;
 if now()>=r.ends_at+interval '15 minutes' then raise insufficient_privilege; end if;

 delete from ashtra_school.room_peers where lesson=r.lesson_id and
   (revision<>r.revision or live_at<clock_timestamp()-interval '35 seconds');
 if action='start' then
   insert into ashtra_school.room_peers(lesson,teacher,revision,peer)
    values(r.lesson_id,staff,r.revision,ident) on conflict do nothing;
 end if;
 select * into own from ashtra_school.room_peers where lesson=r.lesson_id and teacher=staff;
 if not found or own.peer<>ident then raise insufficient_privilege; end if;
 if action='end' and staff then
   update ashtra_school.invitations set closed=true where lesson=r.lesson_id;
   delete from ashtra_school.room_peers where lesson=r.lesson_id;
   return '{"closed":true}';
 elsif action='leave' then
   delete from ashtra_school.room_peers where lesson=r.lesson_id and teacher=staff;
   return '{"closed":true}';
 end if;
 select * into other from ashtra_school.room_peers where lesson=r.lesson_id and teacher<>staff;
 update ashtra_school.room_peers set live_at=clock_timestamp() where lesson=r.lesson_id and teacher=staff;
 if action='signal' and other.peer is not null and (p_input->>'to')::uuid=other.peer then
   update ashtra_school.room_peers set description=p_input->>'sdp',addressed_to=other.peer
    where lesson=r.lesson_id and teacher=staff;
 end if;
 return jsonb_build_object('teacher',staff,'remote',other.peer,'ends',r.ends_at,
    'sdp',case when other.addressed_to=ident then other.description end);
end $$;
create function public.ashtra_lesson_room(p_input jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select ashtra_rpc_private.room_session($1) $$;
revoke all on function public.ashtra_lesson_room(jsonb),ashtra_rpc_private.room_session(jsonb)
 from public,anon,authenticated,service_role;
grant execute on function public.ashtra_lesson_room(jsonb),ashtra_rpc_private.room_session(jsonb)
 to anon,authenticated;

-- Lock each due job, check the current booking version and build an approval
-- draft. An approved sender is the only service permitted to deliver messages.
create function ashtra_school.prepare_notices() returns integer language plpgsql
security definer set search_path='' as $$
declare
 j ashtra_school.lesson_jobs; r ashtra_school.lesson_reservations; i ashtra_school.invitations;
 l public.ashtra_leads; t ashtra_school.teachers; pt boolean; subject text; body text;
 zone text; n integer:=0; row_key text; local_start text; join_url text;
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
    pt:=coalesce(l.data->>'meeting-language'='pt-BR',false);
    zone:=(regexp_match(coalesce(l.data->>'preferred-start',''),'\| tz=([^|]+)$'))[1];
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
        'test_only',r.test_only,'school',t.school,'school_lesson',r.lesson_id,'revision',j.revision,'kind',j.kind,
        'starts_at',r.starts_at,'ends_at',r.ends_at,'join_url',join_url,
        'checkout_amount_cents',r.checkout_amount_cents,'checkout_currency',r.checkout_currency))
     on conflict(idempotency_key) do update set payload=excluded.payload
        where ashtra_messages.status='draft' and ashtra_messages.lead_id=excluded.lead_id;
    if not found then raise exception 'Cannot replace approved message'; end if;
    update ashtra_school.lesson_jobs set state='draft',attempts=attempts+1 where id=j.id;
    n:=n+1;
  exception when others then
    update ashtra_school.lesson_jobs set attempts=attempts+1,state=case when attempts>=2 then 'failed' else 'scheduled' end where id=j.id;
  end;
 end loop;
 return n;
end $$;
revoke all on function ashtra_school.prepare_notices() from public,anon,authenticated,service_role;
do $$
begin
 if exists(select from pg_extension where extname='pg_cron') then
   perform cron.schedule('ashtra-prepare-class-notices','* * * * *','select ashtra_school.prepare_notices()');
 end if;
end $$;
notify pgrst,'reload schema';
commit;
