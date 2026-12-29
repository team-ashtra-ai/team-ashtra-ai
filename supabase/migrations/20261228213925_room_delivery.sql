-- Ephemeral access for restrictive networks. No media, addresses, SDP or
-- TURN credentials are copied into attendance records.
begin;
set local lock_timeout='4s';
create table ashtra_school.room_activity(
 lesson uuid not null references ashtra_school.lesson_reservations(lesson_id) on delete cascade,
 revision int not null,teacher boolean not null,peer uuid not null,
 first_seen timestamptz not null default clock_timestamp(),last_seen timestamptz not null default clock_timestamp(),
 received_audio boolean not null default false,received_video boolean not null default false,relayed boolean not null default false,
 relay_digest text unique,issued timestamptz not null,primary key(lesson,revision,teacher)
);
alter table ashtra_school.room_activity enable row level security;
revoke all on ashtra_school.room_activity from public,anon,authenticated,service_role;

create or replace function ashtra_rpc_private.room_session(p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 r ashtra_school.lesson_reservations; invite ashtra_school.invitations;
 other ashtra_school.room_peers; own ashtra_school.room_peers;
 ticket text;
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
 if action='start' then
   ticket:=encode(extensions.gen_random_bytes(32),'hex');
   insert into ashtra_school.room_activity as a(lesson,revision,teacher,peer,relay_digest,issued)
   values(r.lesson_id,r.revision,staff,ident,encode(sha256(convert_to(ticket,'UTF8')),'hex'),clock_timestamp())
   on conflict(lesson,revision,teacher) do update set
     peer=excluded.peer,last_seen=clock_timestamp(),relay_digest=excluded.relay_digest,issued=excluded.issued
     where a.issued<clock_timestamp()-interval '30 seconds';
   if not found then ticket:=null; end if;
   update ashtra_school.room_activity set peer=ident,last_seen=clock_timestamp()
     where lesson=r.lesson_id and revision=r.revision and teacher=staff and peer<>ident;
 elsif action='poll' then
   -- Device reports are advisory only. They never complete lessons, generate
   -- teaching outcomes, or change the learner's credit balance.
   update ashtra_school.room_activity set last_seen=clock_timestamp(),
     received_audio=received_audio or coalesce(p_input#>'{media,audio}'='true'::jsonb,false),
     received_video=received_video or coalesce(p_input#>'{media,video}'='true'::jsonb,false),
     relayed=relayed or coalesce(p_input#>'{media,relay}'='true'::jsonb,false)
   where lesson=r.lesson_id and revision=r.revision and teacher=staff and peer=ident;
 end if;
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
 return jsonb_build_object('relayTicket',ticket,'teacher',staff,'remote',other.peer,'ends',r.ends_at,
    'sdp',case when other.addressed_to=ident then other.description end);
end $$;

-- Only a random ticket returned on authenticated or invited room entry can be
-- consumed. Guest access uses the same one-use check as signed-in students.
create function public.ashtra_room_relay(p_ticket text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if length(p_ticket) is distinct from 64 or p_ticket !~ '^[a-f0-9]{64}$' then return '{}'::jsonb; end if;
 update ashtra_school.room_activity a set relay_digest=null from ashtra_school.lesson_reservations r
 where a.lesson=r.lesson_id and a.revision=r.revision and r.status='confirmed'
 and a.relay_digest=encode(sha256(convert_to(p_ticket,'UTF8')),'hex')
 and a.issued>clock_timestamp()-interval '30 seconds'
 and clock_timestamp() between r.starts_at-interval '10 minutes' and r.ends_at+interval '14 minutes'
 and exists(select from ashtra_school.invitations i where i.lesson=a.lesson and i.revision=a.revision and not i.closed)
 and exists(select from ashtra_school.room_peers p where p.lesson=a.lesson and p.revision=a.revision and p.peer=a.peer and p.teacher=a.teacher)
 returning jsonb_build_object('test',r.test_only,'ttl',least(5100,floor(extract(epoch from
   r.ends_at+interval '15 minutes'-clock_timestamp()))::int)) into result;
 return coalesce(result,'{}'::jsonb);
end $$;
revoke all on function public.ashtra_room_relay(text) from public,anon,authenticated,service_role;
grant execute on function public.ashtra_room_relay(text) to anon;

create function public.ashtra_room_activity(p_lesson uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r ashtra_school.lesson_reservations;
begin
 select * into r from ashtra_school.lesson_reservations where lesson_id=p_lesson and status='confirmed';
 if not found or auth.uid() is null or (public.ashtra_school_is_admin() is not true and
   ashtra_school.teaches(r.teacher_id) is not true) then raise insufficient_privilege; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('teacher',a.teacher,'first',a.first_seen,'last',a.last_seen,
    'audio',a.received_audio,'video',a.received_video,'relay',a.relayed) order by a.teacher desc)
   from ashtra_school.room_activity a where a.lesson=p_lesson and a.revision=r.revision),'[]'::jsonb);
end $$;
revoke all on function public.ashtra_room_activity(uuid) from public,anon,authenticated,service_role;
grant execute on function public.ashtra_room_activity(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
