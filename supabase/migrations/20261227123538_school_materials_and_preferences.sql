-- Private lesson files, opt-in history and the school operations queue.
begin;
set local lock_timeout='4s';

-- Create no public URL, listing policy or overwrite permission. A file is visible
-- only once the teacher publishes it. Recheck assignment on every download.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('school-materials','school-materials',false,8388608,
 array['application/pdf','image/png','image/jpeg','text/plain']);
create table ashtra_school.materials(
 id uuid primary key default gen_random_uuid(),
 lesson uuid not null references ashtra_school.lesson_reservations(lesson_id),
 author uuid not null references auth.users,
 title text not null check(length(title) between 1 and 140),
 ext text not null check(ext in ('pdf','png','jpg','txt')),
 created_at timestamptz not null default now(), published_at timestamptz, retired_at timestamptz
);
alter table ashtra_school.materials enable row level security;
revoke all on ashtra_school.materials from public,anon,authenticated,service_role;
create index materials_lesson on ashtra_school.materials(lesson,created_at);
create index materials_author on ashtra_school.materials(author);

create function ashtra_rpc_private.can_access_material(object_name text,writing boolean)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(
  select from ashtra_school.materials m join ashtra_school.lesson_reservations r on r.lesson_id=m.lesson
  where r.status='confirmed' and m.id::text||'.'||m.ext=object_name and m.retired_at is null
   and case when writing then m.author=auth.uid() and m.published_at is null and
        m.created_at>now()-interval '20 minutes' and ashtra_school.teaches(r.teacher_id)
       else m.published_at is not null and (ashtra_school.owns_lead(r.student_id) or ashtra_school.teaches(r.teacher_id)) end)
$$;
revoke all on function ashtra_rpc_private.can_access_material(text,boolean) from public,anon,service_role;
grant execute on function ashtra_rpc_private.can_access_material(text,boolean) to authenticated;
create policy school_material_download on storage.objects for select to authenticated using
 (bucket_id='school-materials' and ashtra_rpc_private.can_access_material(name,false));
create policy school_material_upload on storage.objects for insert to authenticated with check
 (bucket_id='school-materials' and ashtra_rpc_private.can_access_material(name,true));

create function ashtra_rpc_private.school_material(p_action text,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 r ashtra_school.lesson_reservations; m ashtra_school.materials; tutor boolean;
begin
 if auth.uid() is null or length(p_input::text)>1600 then raise insufficient_privilege; end if;
 select * into strict r from ashtra_school.lesson_reservations where lesson_id=(p_input->>'lesson')::uuid and status='confirmed';
 tutor:=ashtra_school.teaches(r.teacher_id);
 if p_action='list' and (tutor or ashtra_school.owns_lead(r.student_id)) then
   return (select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'title',a.title,'file',a.id::text||'.'||a.ext,
        'published',a.published_at) order by a.published_at desc),'[]') from ashtra_school.materials a
        where a.lesson=r.lesson_id and a.published_at is not null and a.retired_at is null);
 end if;
 if not tutor then raise insufficient_privilege; end if;
 if p_action='prepare' then
    if (select count(*) from ashtra_school.materials where author=auth.uid() and created_at>now()-interval '1 hour')>=40
      then raise exception 'File limit'; end if;
    insert into ashtra_school.materials(lesson,author,title,ext) values
      (r.lesson_id,auth.uid(),btrim(p_input->>'title'),p_input->>'ext') returning * into m;
    return jsonb_build_object('file',m.id::text||'.'||m.ext,'id',m.id);
 end if;
 select * into strict m from ashtra_school.materials where id=(p_input->>'id')::uuid and lesson=r.lesson_id for update;
 if p_action='publish' and m.author=auth.uid() and m.retired_at is null and
     exists(select from storage.objects where bucket_id='school-materials' and name=m.id::text||'.'||m.ext) then
    update ashtra_school.materials set published_at=coalesce(published_at,now()) where id=m.id;
 elsif p_action='withdraw' then
    update ashtra_school.materials set retired_at=now() where id=m.id;
 else raise insufficient_privilege; end if;
 return '{"ok":true}';
end $$;
create function public.ashtra_material(p_action text,p_input jsonb) returns jsonb language sql security invoker
 set search_path='' as $$select ashtra_rpc_private.school_material($1,$2)$$;
revoke all on function public.ashtra_material(text,jsonb),ashtra_rpc_private.school_material(text,jsonb) from public,anon,service_role;
grant execute on function public.ashtra_material(text,jsonb),ashtra_rpc_private.school_material(text,jsonb) to authenticated;

-- Only the activation service may verify a proof delivered to the booking
-- address. Never authorise registration with a room invitation, or by email alone.
create function public.ashtra_invitation_valid(p_claim uuid,p_email text) returns boolean language sql
 security definer set search_path='' as $$
 select auth.role()='service_role' and exists(
   select from ashtra_school.invitations i
     join ashtra_school.lesson_reservations r on r.lesson_id=i.lesson and i.revision=r.revision
     join public.ashtra_leads l on l.id=r.student_id
     where i.claim=p_claim and i.claim_until>now() and r.status='confirmed'
       and lower(btrim(l.email))=lower(btrim(p_email))
       and not exists(select from ashtra_private.members where learner=r.student_id))
$$;
revoke all on function public.ashtra_invitation_valid(uuid,text) from public,anon,authenticated;
grant execute on function public.ashtra_invitation_valid(uuid,text) to service_role;

-- New requests only. No grandfathering of old email addresses. Keep the intake
-- response unchanged for an existing subscriber or a suppressed address.
create table ashtra_school.subscriptions(
 email text primary key,
 lead uuid not null references public.ashtra_leads,
 state text not null check(state in ('pending','confirmed','withdrawn','suppressed')),
 locale text not null, confirmation uuid unique, until_at timestamptz,
 unsubscribe uuid not null unique default gen_random_uuid(), changed_at timestamptz not null default now()
);
create index subscription_lead on ashtra_school.subscriptions(lead);
create table ashtra_school.consent_history(
 id uuid primary key default gen_random_uuid(),
 lead uuid not null references public.ashtra_leads, event text not null,
 notice text not null, occurred timestamptz not null default now()
);
create index consent_lead on ashtra_school.consent_history(lead,occurred);
alter table ashtra_school.subscriptions enable row level security;
alter table ashtra_school.consent_history enable row level security;
revoke all on ashtra_school.subscriptions,ashtra_school.consent_history from public,anon,authenticated,service_role;
create function ashtra_school.request_consent() returns trigger language plpgsql security definer set search_path='' as $$
declare s ashtra_school.subscriptions; pt boolean:=coalesce(new.data->>'meeting-language'='pt-BR',false); link text;
begin
 if not new.consent_marketing then return new; end if;
 -- Public lesson intake is currently a synthetic test path. Do not send or
 -- enrol these requests in a real newsletter, even when the box is checked.
 if new.data->>'topic'='lesson' then return new; end if;
 insert into ashtra_school.subscriptions(email,lead,state,locale,confirmation,until_at)
  values(lower(btrim(new.email)),new.id,'pending',case when pt then 'pt-BR' else 'en' end,gen_random_uuid(),now()+interval '48 hours')
 on conflict(email) do update set lead=excluded.lead,locale=excluded.locale,state='pending',changed_at=now(),
   confirmation=excluded.confirmation,until_at=excluded.until_at
  where subscriptions.state='withdrawn' or (subscriptions.state='pending' and subscriptions.until_at<=now())
 returning * into s;
 if not found then return new; end if;
 insert into ashtra_school.consent_history(lead,event,notice) values(s.lead,'requested',new.privacy_notice_version);
 link:='https://ash-tra.com/campus/preferences/'||case when pt then '?lang=pt' else '' end||'#confirm='||s.confirmation;
 insert into public.ashtra_messages(id,lead_id,channel,category,recipient,template_key,status,idempotency_key,payload)
 values(gen_random_uuid(),s.lead,'email','transactional',s.email,'confirm_subscription','draft','opt-in/'||s.lead,
  jsonb_build_object('locale',s.locale,'test_only',false,
   'subject',case when pt then 'Confirme sua inscrição' else 'Confirm your subscription' end,
   'text',case when pt then 'Confirme em até 48 horas para receber novidades da escola. Se não foi você, ignore este e-mail.'
       else 'Confirm within 48 hours to receive school news. If you did not request it, you can ignore this email.' end||E'\n\n'||link));
 return new;
end $$;
revoke all on function ashtra_school.request_consent() from public,anon,authenticated,service_role;
create trigger school_news_request after insert on public.ashtra_leads for each row
 when (new.consent_marketing is true) execute function ashtra_school.request_consent();

create function ashtra_rpc_private.change_preference(p_action text,p_token uuid) returns boolean
 language plpgsql security definer set search_path='' as $$
declare s ashtra_school.subscriptions;
begin
 if p_action='confirm' then
   update ashtra_school.subscriptions set state='confirmed',confirmation=null,until_at=null,changed_at=now()
    where confirmation=p_token and state='pending' and until_at>now() returning * into s;
 elsif p_action='unsubscribe' then
   update ashtra_school.subscriptions set state='withdrawn',confirmation=null,until_at=null,changed_at=now()
    where unsubscribe=p_token and state in ('confirmed','pending') returning * into s;
 else return false; end if;
 if not found then return false; end if;
 insert into ashtra_school.consent_history(lead,event,notice)
   select s.lead,s.state,privacy_notice_version from public.ashtra_leads where id=s.lead;
 if p_action='unsubscribe' then
    update public.ashtra_messages set status='cancelled' where lower(btrim(recipient))=s.email and category='marketing'
       and status in ('draft','approved','failed');
 end if;
 return true;
end $$;
create function public.ashtra_preference(p_action text,p_token uuid) returns boolean language sql security invoker
 set search_path='' as $$select ashtra_rpc_private.change_preference($1,$2)$$;
revoke all on function public.ashtra_preference(text,uuid),ashtra_rpc_private.change_preference(text,uuid) from public,service_role;
grant execute on function public.ashtra_preference(text,uuid),ashtra_rpc_private.change_preference(text,uuid) to anon,authenticated;

-- Operator-only aggregate counts and queues. Never join marketing criteria to
-- assessment notes, homework, document titles or classroom traffic.
create function ashtra_rpc_private.school_metrics(p_action text,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 segment text:=p_input->>'segment'; audience integer; owner_id uuid:=auth.uid(); target uuid;
begin
 if owner_id is null or not public.ashtra_school_is_admin() or length(p_input::text)>16000 then raise insufficient_privilege; end if;
 if p_action='summary' then
    return jsonb_build_object(
      'subscriptions',(select coalesce(jsonb_object_agg(state,n),'{}') from
         (select state,count(*) n from ashtra_school.subscriptions group by state) s),
      'schedules',(select coalesce(jsonb_agg(to_jsonb(a)),'[]') from (
         select t.display_name teacher,t.school,r.test_only as test,
          count(*) filter(where r.status='held' and r.expires_at>now()) as held,
          count(*) filter(where r.status='confirmed') as booked,
          count(*) filter(where f.outcome='completed') as completed,
          count(*) filter(where f.outcome='absent') as absent,
          count(*) filter(where r.status='confirmed' and r.ends_at<=now() and f.lesson is null) as overdue,
          count(*) filter(where r.cancelled_at is not null) as cancelled
         from ashtra_school.lesson_reservations r join ashtra_school.teachers t on t.id=r.teacher_id
           left join ashtra_school.lesson_reports f on f.lesson=r.lesson_id
         where r.starts_at between now()-interval '30 days' and now()+interval '30 days'
         group by t.id,r.test_only) a),
      'delivery',(select coalesce(jsonb_agg(to_jsonb(v)),'[]') from
        (select id,template_key,status,created_at,coalesce(payload->>'test_only'='true',false) as test
           from public.ashtra_messages where status in ('draft','failed') or (status='sending' and created_at<now()-interval '15 minutes')
           order by created_at desc limit 40) v),
      'lateJobs',(select count(*) from ashtra_school.lesson_jobs where state='scheduled' and due<now()-interval '5 minutes'),
      'unspent',(select coalesce(sum(delta),0) from ashtra_school.credit_events));
 elsif p_action='audience' and segment in ('all','english','portuguese','ielts','celpe') then
    select count(*) into audience from ashtra_school.subscriptions s join public.ashtra_leads l on l.id=s.lead
     where s.state='confirmed' and l.status<>'archived' and
       (segment='all' or lower(coalesce(l.data->>'programme','')||' '||coalesce(l.data->>'programme-key','')||' '||
         coalesce(l.data->>'school','')||' '||coalesce(l.data->>'interest','')) like '%'||segment||'%');
    return jsonb_build_object('eligible',audience);
 elsif p_action='retry' then
    target:=(p_input->>'lesson')::uuid;
    update ashtra_school.lesson_jobs set state='scheduled',attempts=0
      where lesson=target and state='failed';
    if not found then raise insufficient_privilege; end if;
    return '{"ok":true}';
 end if;
 raise insufficient_privilege;
end $$;
create function public.ashtra_school_metrics(p_action text,p_input jsonb) returns jsonb language sql security invoker
 set search_path='' as $$select ashtra_rpc_private.school_metrics($1,$2)$$;
revoke all on function public.ashtra_school_metrics(text,jsonb),ashtra_rpc_private.school_metrics(text,jsonb) from public,anon,service_role;
grant execute on function public.ashtra_school_metrics(text,jsonb),ashtra_rpc_private.school_metrics(text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
