-- Operational extension to the existing school and Campus records. No enrolments,
-- money movement, external delivery, public teacher activation or historical writes.
begin;
set local lock_timeout='4s';

-- Protect the isolated test inventory too. An intake creates one lead per request,
-- so two submissions with the same email must also contend for one learner slot.
alter table ashtra_school.lesson_reservations add column lesson_id uuid not null default gen_random_uuid() unique,
  add column revision integer not null default 1,
  add column learner_key bytea,
  add column quoted_cents integer, add column quoted_currency text,
  add column cancelled_at timestamptz;
create unique index test_teacher_start on ashtra_school.lesson_reservations(teacher_id, starts_at)
  where test_only and status in ('held','confirmed');
create unique index school_learner_start on ashtra_school.lesson_reservations(test_only,learner_key,starts_at)
  where status in ('held','confirmed');
create index school_diary on ashtra_school.lesson_reservations(student_id, starts_at desc);

create function ashtra_school.freeze_lesson() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='INSERT' then
    select extensions.digest(lower(btrim(email)), 'sha256') into strict new.learner_key
      from public.ashtra_leads where id=new.student_id;
    select rate_cents,rate_currency into strict new.quoted_cents,new.quoted_currency
      from ashtra_school.teachers where id=new.teacher_id;
  elsif new.stripe_session_id is not null and new.quoted_cents is not null and
    (new.checkout_amount_cents is distinct from new.quoted_cents or
     upper(new.checkout_currency) is distinct from new.quoted_currency) then
    raise exception 'Checkout differs from the original quote';
  end if;
  return new;
end $$;
create trigger freeze_lesson before insert or update of stripe_session_id,checkout_currency,checkout_amount_cents
 on ashtra_school.lesson_reservations for each row execute function ashtra_school.freeze_lesson();

-- Keep the price visible at hold time even if staff change future rates.
CREATE OR REPLACE FUNCTION public.ashtra_lesson_checkout_details(p_checkout_handle uuid)
RETURNS TABLE (
  reservation_status text,
  hold_expires_at timestamptz,
  stripe_session_id text,
  student_email text,
  teacher_name text,
  programme_key text,
  price_currency text,
  price_cents integer,
  starts_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'Service role required' USING ERRCODE = '42501';
  END IF;
  IF p_checkout_handle IS NULL THEN
    RAISE EXCEPTION 'Checkout handle required' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT CASE
           WHEN r.status = 'held' AND r.expires_at <= pg_catalog.clock_timestamp() THEN 'expired'
           ELSE r.status
         END,
         r.expires_at,
         r.stripe_session_id,
         l.email,
         t.display_name,
         r.programme_key,
         coalesce(upper(r.checkout_currency),r.quoted_currency,t.rate_currency),
         coalesce(r.checkout_amount_cents,r.quoted_cents,t.rate_cents),
         r.starts_at
    FROM ashtra_school.checkout_handles AS h
    JOIN ashtra_school.lesson_reservations AS r ON r.request_id = h.request_id
    JOIN ashtra_school.teachers AS t ON t.id = r.teacher_id
    JOIN public.ashtra_leads AS l ON l.id = r.student_id
   WHERE h.handle_digest = extensions.digest(p_checkout_handle::text, 'sha256');
END;
$function$;

CREATE OR REPLACE FUNCTION public.ashtra_lesson_availability(p_school text DEFAULT NULL::text, p_from date DEFAULT NULL::date, p_days integer DEFAULT 28)
RETURNS TABLE(teacher_id uuid, teacher_name text, teacher_slug text, school text, programme_key text, price_currency text, price_cents integer, teacher_timezone text, starts_at timestamp with time zone, ends_at timestamp with time zone)
LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $rpc$
  SELECT * FROM ashtra_rpc_private.ashtra_lesson_availability($1,$2,$3) order by starts_at, programme_key, teacher_id;
$rpc$;
create table ashtra_school.cancellations(
 lesson uuid primary key references ashtra_school.lesson_reservations(lesson_id),
 payment text not null, paid_at timestamptz not null, reason text not null check(length(reason)>0)
);
create table ashtra_school.teacher_accounts(
 teacher_id uuid primary key references ashtra_school.teachers,
 account uuid not null references auth.users on delete cascade,
 granted_at timestamptz not null default now()
);
create index teacher_account_lookup on ashtra_school.teacher_accounts(account);
create table ashtra_school.follow_up(
 lead uuid primary key references public.ashtra_leads,
 stage text not null check(stage in ('new','contacted','waiting','resolved')),
 memo text not null check(length(memo)<=1000), changed timestamptz not null default now()
);
create table ashtra_school.lesson_reports(
 lesson uuid primary key references ashtra_school.lesson_reservations(lesson_id),
 author uuid not null, outcome text not null check(outcome in ('completed','absent','incomplete','technical')),
 recommendation text not null check(recommendation in ('continue','review','alternative')),
 assessment text not null check(length(btrim(assessment)) between 1 and 4000),
 shared_feedback text not null default '', homework text not null default '',
 submitted text not null default '', published_at timestamptz, saved_at timestamptz not null default now(),
 check (outcome='completed' or recommendation<>'continue')
);
create table ashtra_school.desk_events(
 id uuid primary key default gen_random_uuid(), actor uuid not null, action text not null,
 subject uuid not null, occurred timestamptz not null default now()
);
create index desk_recent on ashtra_school.desk_events(occurred desc);
create table ashtra_school.lesson_jobs(
 id uuid primary key default gen_random_uuid(), lesson uuid not null references ashtra_school.lesson_reservations(lesson_id),
 revision int not null, kind text not null, due timestamptz not null,
 state text not null default 'scheduled' check(state in ('scheduled','draft','cancelled','failed')),
 attempts integer not null default 0, unique(lesson,revision,kind)
);
create index lesson_jobs_due on ashtra_school.lesson_jobs(due) where state='scheduled';

-- A payment receipt, a guest invitation and an identity claim have different
-- scopes. Never project the original request_id (also a checkout handle).
create table ashtra_school.invitations(
 lesson uuid primary key references ashtra_school.lesson_reservations(lesson_id),
 revision int not null, invitation uuid not null unique default gen_random_uuid(),
 claim uuid unique default gen_random_uuid(), claim_until timestamptz not null default now()+interval '48 hours',
 closed boolean not null default false
);
create table ashtra_school.campus_claims(
 account uuid not null references auth.users on delete cascade,
 lead uuid primary key references public.ashtra_leads, claimed_at timestamptz not null default now()
);
create index claims_owner on ashtra_school.campus_claims(account);
create table ashtra_school.package_orders(
 id uuid primary key default gen_random_uuid(), request_key uuid not null unique,
 student uuid not null references public.ashtra_leads, teacher uuid not null references ashtra_school.teachers,
 quantity int not null check(quantity in (5,10,15,20)), unit_cents int not null check(unit_cents>=50),
 currency text not null check(currency='USD'), test_only boolean not null default true check(test_only),
 created timestamptz not null default now(), paid_at timestamptz, session_id text unique check(session_id ~ '^cs_test_[A-Za-z0-9]+$'),
 payment_event text unique, check ((paid_at is null) = (payment_event is null))
);
create index package_accounts on ashtra_school.package_orders(student,teacher);
create table ashtra_school.credit_events(
 id uuid primary key default gen_random_uuid(), purchase uuid not null references ashtra_school.package_orders,
 lesson uuid references ashtra_school.lesson_reservations(lesson_id), kind text not null,
 delta integer not null, recorded timestamptz not null default now(),
 check((kind='grant' and lesson is null and delta in (5,10,15,20))
    or (kind='reserve' and lesson is not null and delta=-1)
    or (kind='restore' and lesson is not null and delta=1)),
 unique nulls not distinct(lesson,kind,purchase)
);
create index credit_lookup on ashtra_school.credit_events(purchase);
create unique index credit_once_per_lesson on ashtra_school.credit_events(lesson,kind) where lesson is not null;

do $$
declare tab text;
begin
 foreach tab in array array['cancellations','teacher_accounts','follow_up','lesson_reports','lesson_jobs','invitations',
                             'campus_claims','package_orders','credit_events','desk_events'] loop
   execute format('alter table ashtra_school.%I enable row level security',tab);
   execute format('revoke all on ashtra_school.%I from public,anon,authenticated,service_role',tab);
 end loop;
end $$;

-- Approval is a separate operation. This trigger never calls a provider.
create function ashtra_school.lesson_schedule() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and old.status='confirmed' and (new.status<>'confirmed' or new.revision<>old.revision) then
   update ashtra_school.lesson_jobs set state='cancelled' where lesson=new.lesson_id;
   update public.ashtra_messages set status='cancelled'
     where (idempotency_key='lesson-confirmation:'||new.request_id or payload->>'school_lesson'=new.lesson_id::text)
       and status in ('draft','approved','failed');
   update ashtra_school.invitations set closed=true,claim=null where lesson=new.lesson_id;
 end if;
 if new.status='confirmed' and (tg_op='INSERT' or old.status<>'confirmed' or old.revision<>new.revision) then
   insert into ashtra_school.invitations(lesson,revision) values(new.lesson_id,new.revision)
     on conflict(lesson) do update set revision=excluded.revision,invitation=excluded.invitation,
       claim=excluded.claim,claim_until=excluded.claim_until,closed=false;
   insert into ashtra_school.lesson_jobs(lesson,revision,kind,due)
     select new.lesson_id,new.revision,k,d from (values
       (case when new.revision>1 then 'moved' else 'invitation' end, now()),
       ('day',new.starts_at-interval '24 hours'),('hour',new.starts_at-interval '1 hour'),
       ('ten',new.starts_at-interval '10 minutes')) as jobs(k,d) where d>=now()
     on conflict do nothing;
 elsif new.cancelled_at is not null and old.cancelled_at is null then
   insert into ashtra_school.lesson_jobs(lesson,revision,kind,due) values(new.lesson_id,new.revision,'cancelled',now());
 end if;
 return new;
end $$;
create trigger schedule_lessons after insert or update of status,revision on ashtra_school.lesson_reservations
 for each row execute function ashtra_school.lesson_schedule();

-- A learner may own several explicitly claimed orders. A teacher must remain an
-- enabled Campus staff member, current on the roster and assigned to this teacher.
create function ashtra_school.owns_lead(lead_id uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from ashtra_private.members m where m.uid=auth.uid() and m.enabled and m.role='learner'
  and m.since_epoch<=coalesce((auth.jwt()->>'iat')::bigint,0)
  and (m.learner=lead_id or exists(select from ashtra_school.campus_claims c where c.account=m.uid and c.lead=lead_id)))
$$;
create function ashtra_school.teaches(teacher_id uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from ashtra_school.teacher_accounts a join ashtra_private.members m on m.uid=a.account
  join ashtra_school.teachers t on t.id=a.teacher_id
  where a.teacher_id=$1 and t.active and m.uid=auth.uid() and m.enabled and m.role='staff'
  and m.since_epoch<=coalesce((auth.jwt()->>'iat')::bigint,0))
$$;
create function ashtra_school.pack_allowed(lead_id uuid, tutor uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from ashtra_school.lesson_reservations r
 join ashtra_school.lesson_reports f on f.lesson=r.lesson_id join ashtra_school.teachers t on t.id=r.teacher_id
 where r.student_id=$1 and r.teacher_id=$2 and r.status='confirmed' and r.stripe_session_id is not null
   and r.test_only and t.active and t.rate_currency='USD' and t.rate_cents>=150 and r.ends_at<=now()
   and f.outcome='completed' and f.recommendation='continue')
$$;

create function ashtra_school.teacher_safety() returns trigger language plpgsql
 security definer set search_path='' as $$
begin
 if new.active and (new.display_name ~* '^(teacher|professor[a]?) *[123]$' or
   (new.school='portuguese' and (new.slug='ashlyn' or lower(btrim(new.display_name))='ashlyn'))) then
   raise exception 'Use a real teacher for the correct school';
 end if;
 if tg_op='UPDATE' then
   if old.school<>new.school and (exists(select from ashtra_school.lesson_reservations where teacher_id=old.id)
     or exists(select from ashtra_school.teacher_accounts where teacher_id=old.id)) then
     raise exception 'Preserve existing school history';
   end if;
   if not new.active and old.active then
     delete from ashtra_school.teacher_accounts where teacher_id=old.id;
   end if;
 end if;
 return new;
end $$;
revoke all on function ashtra_school.teacher_safety() from public,anon,authenticated,service_role;
create trigger teacher_safety before insert or update on ashtra_school.teachers for each row execute function ashtra_school.teacher_safety();

-- Only the existing Stripe test Edge Function may bind or settle a pack.
-- Lock the order before granting credits. A replay cannot issue a second grant.
create function public.ashtra_pack_checkout(p_action text,p_order uuid,p_session text default null,
  p_amount integer default null,p_event text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o ashtra_school.package_orders;
begin
 if auth.role() is distinct from 'service_role' then raise insufficient_privilege; end if;
 select * into strict o from ashtra_school.package_orders where id=p_order for update;
 if p_action='details' then
   if o.paid_at is not null or o.created < now()-interval '27 minutes' or not ashtra_school.pack_allowed(o.student,o.teacher)
     then raise exception 'Order unavailable'; end if;
   return jsonb_build_object('quantity',o.quantity,'total',o.unit_cents*o.quantity,'session',o.session_id,
     'expires',extract(epoch from o.created+interval '60 minutes')::bigint,
     'email',(select email from public.ashtra_leads where id=o.student));
 end if;
 if p_session is null or p_session !~ '^cs_test_[A-Za-z0-9]+$' or p_amount is distinct from o.unit_cents*o.quantity
    or (o.session_id is not null and p_session<>o.session_id) then raise exception 'Order mismatch'; end if;
 if p_action='bind' and o.paid_at is null and o.created>now()-interval '60 minutes' then
   update ashtra_school.package_orders set session_id=p_session where id=o.id;
   return '"bound"';
 elsif p_action='settle' and o.session_id=p_session and p_event ~ '^evt_[A-Za-z0-9]+$' then
   if o.paid_at is not null then return '"confirmed"'; end if;
   if not ashtra_school.pack_allowed(o.student,o.teacher) then return '"expired"'; end if;
   update ashtra_school.package_orders set paid_at=now(),payment_event=p_event where id=o.id;
   insert into ashtra_school.credit_events(purchase,kind,delta) values(o.id,'grant',o.quantity);
   return '"confirmed"';
 end if;
 raise exception 'Unbound or expired order';
end $$;
revoke all on function public.ashtra_pack_checkout(text,uuid,text,integer,text) from public,anon,authenticated;
grant execute on function public.ashtra_pack_checkout(text,uuid,text,integer,text) to service_role;

-- Share one data contract between HQ and Campus. All decisions derive from
-- auth.uid(), operator-provisioned assignments and the current database rows.
create function ashtra_rpc_private.school_desk(p_action text, p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); admin boolean:=public.ashtra_school_is_admin();
 target uuid:=(p_input->>'id')::uuid; who uuid; aid uuid;
 row_data ashtra_school.lesson_reservations; pack ashtra_school.package_orders;
 amount integer; qty integer; name text; member_role text; assigned boolean; mine boolean;
 result jsonb; summary jsonb; detail jsonb; start_time timestamptz;
 v_request uuid:=(p_input->>'key')::uuid; page_no int:=coalesce((p_input->>'page')::int,0);
begin
 if actor is null or jsonb_typeof(p_input) is distinct from 'object' or length(p_input::text)>32000
    or page_no not between 0 and 10000 then raise insufficient_privilege; end if;
 select role into member_role from ashtra_private.members
   where uid=actor and enabled and since_epoch<=coalesce((auth.jwt()->>'iat')::bigint,0);
 if not admin and member_role is null and p_action is distinct from 'claim' then raise insufficient_privilege; end if;

 if p_action='overview' then
   -- Only the assigned teacher may read the assessment. Avoid serialising the
   -- teacher-only fields at all when a learner or administrator opens the desk.
   select coalesce(jsonb_agg(v.item order by v.priority, v.distance),'[]') into detail from (
     select jsonb_build_object('id',r.lesson_id,'teacherId',r.teacher_id,'teacher',t.display_name,
         'school',t.school,'subject',r.programme_key,'start',r.starts_at,'end',r.ends_at,
         'status',case when r.cancelled_at is not null then 'cancelled'
            when r.status='held' and r.expires_at<=now() then 'expired' else r.status end,
         'test',r.test_only,'name',l.full_name,'student',r.student_id,'revision',r.revision,
         'amount',r.checkout_amount_cents,'currency',upper(r.checkout_currency),'paid',coalesce(r.confirmed_at,(select c.paid_at from ashtra_school.cancellations c where c.lesson=r.lesson_id)),
         'outcome',case when admin or a.tutor then f.outcome end,
         'teaching',a.tutor,'own',a.learner,'reported', f.lesson is not null,
         'feedback',case when a.tutor or f.published_at is not null then f.shared_feedback end,
         'homework',case when a.tutor or f.published_at is not null then f.homework end,
         'answer',case when a.tutor or a.learner then f.submitted end,'published',f.published_at,
         'packRate',case when a.learner and ashtra_school.pack_allowed(r.student_id,r.teacher_id) then t.rate_cents end,
         'pack',exists(select from ashtra_school.credit_events ce where ce.lesson=r.lesson_id),
         'open',coalesce(not i.closed and r.status='confirmed' and now() between r.starts_at-interval '10 minutes' and r.ends_at+interval '15 minutes',false))
       || case when a.tutor then jsonb_build_object('assessment',f.assessment,'decision',f.recommendation)
               else '{}'::jsonb end as item,
       case when r.starts_at>=now()-interval '1 hour' and r.status='confirmed' then 0 else 1 end priority,
       abs(extract(epoch from r.starts_at-now())) distance
     from ashtra_school.lesson_reservations r join ashtra_school.teachers t on t.id=r.teacher_id
     join public.ashtra_leads l on l.id=r.student_id
     left join ashtra_school.lesson_reports f on f.lesson=r.lesson_id
     left join ashtra_school.invitations i on i.lesson=r.lesson_id
     cross join lateral (select ashtra_school.teaches(r.teacher_id) tutor, ashtra_school.owns_lead(r.student_id) learner) a
     where (admin or a.tutor or a.learner) and (admin or r.status='confirmed' or r.cancelled_at is not null)
     order by priority,distance,r.lesson_id limit 80 offset page_no*80
   ) v;
   select coalesce(jsonb_agg(jsonb_build_object('purchase',o.id,'teacher',t.display_name,
     'teacherId',o.teacher,'name',l.full_name,'quantity',o.quantity,'paid',o.paid_at,
     'currency',o.currency,'total',o.quantity*o.unit_cents,'test',o.test_only,
     'balance',(select sum(delta) from ashtra_school.credit_events where purchase=o.id),
     'reserved',(select count(*) from ashtra_school.credit_events e join ashtra_school.lesson_reservations r on r.lesson_id=e.lesson
                 where e.purchase=o.id and e.kind='reserve' and r.status='confirmed'
                   and not exists(select from ashtra_school.lesson_reports f where f.lesson=r.lesson_id))
    ) order by o.paid_at desc),'[]') into summary
   from ashtra_school.package_orders o join public.ashtra_leads l on l.id=o.student
    join ashtra_school.teachers t on t.id=o.teacher
    where o.paid_at is not null and (admin or ashtra_school.owns_lead(o.student));
   result:=jsonb_build_object('role',case when admin then 'admin' else member_role end,
     'lessons',detail,'packages',summary,'now',now());
   if admin then
     result:=result||jsonb_build_object(
       'leads',(select count(*) from public.ashtra_leads where status<>'archived'),
       'unassigned',(select count(*) from ashtra_school.teachers t where t.active
         and not exists(select from ashtra_school.teacher_accounts ta join ashtra_private.members m on m.uid=ta.account
          where ta.teacher_id=t.id and m.enabled and m.role='staff')),
       'teachers',(select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'name',t.display_name,'active',t.active,
         'assigned',ta.account is not null)),'[]') from ashtra_school.teachers t left join ashtra_school.teacher_accounts ta on ta.teacher_id=t.id),
       'messages',(select coalesce(jsonb_object_agg(state,n),'{}') from (select status state,count(*) n from public.ashtra_messages group by status) x),
       'jobs',(select coalesce(jsonb_object_agg(state,n),'{}') from (select state,count(*) n from ashtra_school.lesson_jobs group by state) x),
       'money',(select coalesce(jsonb_agg(to_jsonb(v)),'[]') from
         (select test_only,unit,sum(cents) cents,count(*) payments from (
          select test_only,upper(checkout_currency) unit,checkout_amount_cents cents from ashtra_school.lesson_reservations
           where (confirmed_at is not null or cancelled_at is not null) and checkout_amount_cents is not null
          union all select test_only,currency,unit_cents*quantity from ashtra_school.package_orders where paid_at is not null) q
          group by test_only,unit) v),
       'audit',(select coalesce(jsonb_agg(to_jsonb(v)),'[]') from
         (select action,occurred,subject from ashtra_school.desk_events order by occurred desc limit 30) v));
   end if;
   return result;
 elsif p_action='contacts' and admin then
   name:=left(lower(btrim(coalesce(p_input->>'query',''))),120);
   return (select coalesce(jsonb_agg(to_jsonb(v)),'[]') from (
     select l.id,l.full_name as name,l.email,l.created_at as created,l.source,l.data->>'programme' as programme,
            l.data->>'message' as message, coalesce(d.stage,'new') stage, coalesce(d.memo,'') memo,
            l.consent_marketing as requested, l.data->>'topic'='lesson' as test_request
       from public.ashtra_leads l left join ashtra_school.follow_up d on d.lead=l.id
       where l.status<>'archived' and position(name in lower(coalesce(l.full_name,'')||' '||l.email))>0
         and (coalesce(p_input->>'stage','')='' or coalesce(d.stage,'new')=p_input->>'stage')
       order by l.created_at desc,l.id limit 30 offset page_no*30) v);
 elsif p_action='follow' and admin then
   insert into ashtra_school.follow_up(lead,stage,memo) values(target,p_input->>'stage',btrim(p_input->>'memo'))
    on conflict(lead) do update set stage=excluded.stage,memo=excluded.memo,changed=now();
 elsif p_action='assign' and admin then
   aid:=(p_input->>'account')::uuid;
   if aid is null then
     delete from ashtra_school.teacher_accounts where teacher_id=target;
   else
     if not exists(select from ashtra_private.members where uid=aid and role='staff' and enabled)
       then raise exception 'Enabled staff account required'; end if;
     insert into ashtra_school.teacher_accounts(teacher_id,account) values(target,aid)
      on conflict(teacher_id) do update set account=excluded.account,granted_at=now();
   end if;
 elsif p_action='staff' and admin then
   -- Provision only a confirmed Auth account. Never promote a learner or
   -- trust role claims entered in a registration form.
   if target=actor or not exists(select from auth.users where id=target and email_confirmed_at is not null
      and lower(email)=lower(btrim(p_input->>'email'))) then raise insufficient_privilege; end if;
   insert into ashtra_private.members(uid,role,enabled) values(target,'staff',true)
    on conflict(uid) do update set enabled=true,since_epoch=extract(epoch from clock_timestamp())::bigint
      where ashtra_private.members.role='staff';
   if not found then raise insufficient_privilege; end if;
 elsif p_action='claim' and coalesce(member_role,'learner')='learner' then
   select r.student_id into strict who from ashtra_school.invitations i
     join ashtra_school.lesson_reservations r on r.lesson_id=i.lesson
     join public.ashtra_leads l on l.id=r.student_id join auth.users u on u.id=actor
     where i.claim=target and i.claim_until>now() and r.status='confirmed' and r.revision=i.revision
       and lower(btrim(l.email))=lower(btrim(u.email)) and u.email_confirmed_at is not null
       and not exists(select from ashtra_private.members where learner=r.student_id and uid<>actor)
     for update of i;
   if member_role is null then
     insert into ashtra_private.members(uid,role,learner,since_epoch) values(actor,'learner',who,
       (auth.jwt()->>'iat')::bigint);
   end if;
   insert into ashtra_school.campus_claims(account,lead) values(actor,who);
   update ashtra_school.invitations set claim=null where claim=target;
   target:=who;
 elsif p_action='redeem' then
   -- Serialise balance changes and hold inventory in the same transaction.
   perform pg_advisory_xact_lock(82002003);
   select * into strict pack from ashtra_school.package_orders where id=target and paid_at is not null for update;
   if not ashtra_school.owns_lead(pack.student) or v_request is null then raise insufficient_privilege; end if;
   start_time:=(p_input->>'start')::timestamptz;
   if exists(select from ashtra_school.desk_events ev where id=v_request and ev.actor=auth.uid() and subject=target and action='redeem')
    then return '{"ok":true}'; end if;
   if (select coalesce(sum(delta),0) from ashtra_school.credit_events where purchase=target)<=0
    then raise exception 'No balance'; end if;
   row_data:=ashtra_school.reserve_lesson(gen_random_uuid(),pack.student,pack.teacher,p_input->>'programme',start_time);
   update ashtra_school.lesson_reservations set test_only=true,status='confirmed',confirmed_at=now(),
     payment_event_id='credit/'||v_request::text where request_id=row_data.request_id;
   insert into ashtra_school.credit_events(purchase,lesson,kind,delta) values(target,row_data.lesson_id,'reserve',-1);
 else
   if p_action in ('move','cancel') then perform pg_advisory_xact_lock(82002003); end if;
   select * into strict row_data from ashtra_school.lesson_reservations where lesson_id=target and status='confirmed' for update;
   mine:=ashtra_school.owns_lead(row_data.student_id);
   assigned:=ashtra_school.teaches(row_data.teacher_id);
   if not (mine or assigned or admin) then raise insufficient_privilege; end if;
   if p_action='report' and assigned and row_data.ends_at<=now() then
     insert into ashtra_school.lesson_reports(lesson,author,outcome,recommendation,assessment)
      values(target,actor,p_input->>'outcome',p_input->>'decision',btrim(p_input->>'assessment'))
      on conflict(lesson) do update set assessment=excluded.assessment,recommendation=excluded.recommendation,
        outcome=excluded.outcome,author=excluded.author,saved_at=now();
   elsif p_action='publish' and assigned and length(btrim(p_input->>'feedback')) between 1 and 4000 then
     update ashtra_school.lesson_reports set shared_feedback=btrim(p_input->>'feedback'),
       homework=left(btrim(coalesce(p_input->>'homework','')),4000),published_at=now() where lesson=target and outcome='completed';
     if not found then raise exception 'Complete the assessment first'; end if;
     insert into ashtra_school.lesson_jobs(lesson,revision,kind,due) values(target,row_data.revision,'feedback',now())
      on conflict(lesson,revision,kind) do nothing;
   elsif p_action='answer' and mine and length(btrim(p_input->>'answer')) between 1 and 8000 then
     update ashtra_school.lesson_reports set submitted=btrim(p_input->>'answer')
       where lesson=target and published_at is not null and homework<>'';
     if not found then raise exception 'No assignment'; end if;
   elsif p_action='order' and mine and ashtra_school.pack_allowed(row_data.student_id,row_data.teacher_id) then
     qty:=(p_input->>'quantity')::int;
     select rate_cents-case when qty>=10 then 100 else 0 end into strict amount from ashtra_school.teachers
       where id=row_data.teacher_id and active and rate_currency='USD' for share;
     insert into ashtra_school.package_orders(student,teacher,quantity,unit_cents,currency,request_key)
       values(row_data.student_id,row_data.teacher_id,qty,amount,'USD',v_request)
       on conflict(request_key) do nothing;
     select * into strict pack from ashtra_school.package_orders where request_key=v_request
       and student=row_data.student_id and teacher=row_data.teacher_id and quantity=qty;
     return jsonb_build_object('order',pack.id,'total',pack.unit_cents*qty);
   elsif p_action in ('move','cancel') and (mine or admin) and row_data.test_only
     and row_data.starts_at>now()+(case when admin then interval '0' else interval '24 hours' end)
     and row_data.revision=(p_input->>'revision')::int then
     if p_action='move' then
       start_time:=(p_input->>'start')::timestamptz;
       if start_time is null or start_time=row_data.starts_at or start_time<=now()+interval '30 minutes'
          or start_time>now()+interval '60 days' or not exists(
            select from public.ashtra_lesson_availability(null,(start_time at time zone 'America/Sao_Paulo')::date,1) s
             where s.teacher_id=row_data.teacher_id and s.programme_key=row_data.programme_key and s.starts_at=start_time)
         then raise exception 'Choose another opening'; end if;
       update ashtra_school.lesson_reservations set starts_at=start_time,ends_at=start_time+interval '1 hour',
         revision=revision+1 where lesson_id=target;
     else
       -- Expire the reservation, retaining the immutable recorded payment in
       -- the cancellation journal. Never automatically mark a refund paid.
       insert into ashtra_school.cancellations(lesson,payment,paid_at,reason)
        values(target,row_data.payment_event_id,row_data.confirmed_at,left(btrim(p_input->>'reason'),500));
       update ashtra_school.lesson_reservations set cancelled_at=now(),status='expired',revision=revision+1,
         confirmed_at=null,payment_event_id=null where lesson_id=target;
       insert into ashtra_school.credit_events(purchase,lesson,kind,delta)
        select purchase,lesson,'restore',1 from ashtra_school.credit_events where lesson=target and kind='reserve';
     end if;
   else raise insufficient_privilege;
   end if;
 end if;
 insert into ashtra_school.desk_events(id,actor,action,subject) values(coalesce(v_request,gen_random_uuid()),actor,p_action,target);
 return '{"ok":true}';
end $$;

create function public.ashtra_school_desk(p_action text, p_input jsonb default '{}')
returns jsonb language sql security invoker set search_path='' as $$
 select ashtra_rpc_private.school_desk($1,$2)
$$;
revoke all on function ashtra_school.freeze_lesson(),ashtra_school.lesson_schedule(),
 ashtra_school.owns_lead(uuid),ashtra_school.teaches(uuid),ashtra_school.pack_allowed(uuid,uuid)
 from public,anon,authenticated,service_role;
revoke all on function public.ashtra_school_desk(text,jsonb),ashtra_rpc_private.school_desk(text,jsonb)
 from public,anon,authenticated,service_role;
grant execute on function public.ashtra_school_desk(text,jsonb),ashtra_rpc_private.school_desk(text,jsonb)
 to authenticated;


CREATE OR REPLACE FUNCTION public.ashtra_school_admin(
  p_action text,
  p_input jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_teacher_id uuid;
  exception_id uuid;
  school_name text;
  teacher_slug text;
  teacher_name text;
  currency_code text;
  price_cents integer;
  teacher_active boolean;
  programmes jsonb;
  weekly jsonb;
  interval_row record;
  exception_row ashtra_school.teacher_exceptions;
BEGIN
  IF auth.uid() IS NULL OR NOT public.ashtra_school_is_admin() THEN
    RAISE insufficient_privilege;
  END IF;
  IF p_input IS NULL OR pg_catalog.octet_length(p_input::text) > 32000
     OR pg_catalog.jsonb_typeof(p_input) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Invalid administration request' USING ERRCODE = '22023';
  END IF;

  IF p_action = 'list' THEN
    RETURN pg_catalog.jsonb_build_object(
      'teachers', coalesce((
        SELECT pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'id', teacher.id,
            'school', teacher.school,
            'slug', teacher.slug,
            'display_name', teacher.display_name,
            'active', teacher.active,
            'rate_currency', teacher.rate_currency,
            'rate_cents', teacher.rate_cents,
            'programmes', coalesce((
              SELECT pg_catalog.jsonb_agg(assigned.programme_key ORDER BY assigned.programme_key)
                FROM ashtra_school.teacher_programmes AS assigned
               WHERE assigned.teacher_id = teacher.id
            ), '[]'::jsonb),
            'weekly', coalesce((
              SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                'weekday', availability.weekday,
                'opens', pg_catalog.to_char(availability.opens_at, 'HH24:MI'),
                'closes', pg_catalog.to_char(availability.closes_at, 'HH24:MI')
              ) ORDER BY availability.weekday, availability.opens_at)
                FROM ashtra_school.teacher_weekly_availability AS availability
               WHERE availability.teacher_id = teacher.id
            ), '[]'::jsonb),
            'exceptions', coalesce((
              SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                'id', exception.id,
                'kind', exception.kind,
                'starts_at', exception.starts_at,
                'ends_at', exception.ends_at,
                'reason', exception.reason
              ) ORDER BY exception.starts_at)
                FROM ashtra_school.teacher_exceptions AS exception
               WHERE exception.teacher_id = teacher.id
                 AND exception.ends_at >= pg_catalog.clock_timestamp() - interval '7 days'
            ), '[]'::jsonb)
          ) ORDER BY teacher.school, teacher.display_name, teacher.id
        )
          FROM ashtra_school.teachers AS teacher
      ), '[]'::jsonb)
    );
  END IF;

  IF p_action = 'save_teacher' THEN
    v_teacher_id := nullif(p_input->>'id', '')::uuid;
    school_name := p_input->>'school';
    teacher_slug := pg_catalog.lower(pg_catalog.btrim(p_input->>'slug'));
    teacher_name := pg_catalog.btrim(p_input->>'display_name');
    currency_code := pg_catalog.upper(pg_catalog.btrim(p_input->>'rate_currency'));
    price_cents := (p_input->>'rate_cents')::integer;
    teacher_active := (p_input->>'active')::boolean;
    programmes := p_input->'programmes';
    weekly := p_input->'weekly';

    IF school_name IS NULL OR school_name NOT IN ('english', 'portuguese')
       OR teacher_slug IS NULL OR teacher_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
       OR teacher_name IS NULL OR pg_catalog.length(teacher_name) NOT BETWEEN 2 AND 120
       OR currency_code IS NULL OR currency_code !~ '^[A-Z]{3}$'
       OR price_cents IS NULL OR price_cents NOT BETWEEN 1 AND 100000000
       OR teacher_active IS NULL
       OR pg_catalog.jsonb_typeof(programmes) IS DISTINCT FROM 'array'
       OR pg_catalog.jsonb_typeof(weekly) IS DISTINCT FROM 'array'
       OR pg_catalog.jsonb_array_length(programmes) > 20
       OR pg_catalog.jsonb_array_length(weekly) > 35 THEN
      RAISE EXCEPTION 'Check the teacher profile, price, programmes and weekly hours' USING ERRCODE = '22023';
    END IF;
    IF teacher_active AND pg_catalog.jsonb_array_length(programmes) = 0 THEN
      RAISE EXCEPTION 'An active teacher needs at least one programme' USING ERRCODE = '22023';
    END IF;

    FOR interval_row IN
      SELECT pg_catalog.jsonb_array_elements_text(programmes) AS programme_key
    LOOP
      IF interval_row.programme_key !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' THEN
        RAISE EXCEPTION 'Programme keys must use lowercase letters, numbers and hyphens' USING ERRCODE = '22023';
      END IF;
    END LOOP;

    IF EXISTS (
      SELECT 1
        FROM pg_catalog.jsonb_array_elements(weekly) WITH ORDINALITY AS first_window(value, position)
        JOIN pg_catalog.jsonb_array_elements(weekly) WITH ORDINALITY AS second_window(value, position)
          ON first_window.position < second_window.position
         AND (first_window.value->>'weekday')::smallint = (second_window.value->>'weekday')::smallint
         AND (first_window.value->>'opens')::time < (second_window.value->>'closes')::time
         AND (first_window.value->>'closes')::time > (second_window.value->>'opens')::time
    ) THEN
      RAISE EXCEPTION 'Weekly availability windows cannot overlap' USING ERRCODE = '22023';
    END IF;

    IF v_teacher_id IS NULL THEN
      INSERT INTO ashtra_school.teachers
        (school, slug, display_name, active, rate_currency, rate_cents)
      VALUES
        (school_name, teacher_slug, teacher_name, teacher_active, currency_code, price_cents)
      RETURNING id INTO v_teacher_id;
    ELSE
      UPDATE ashtra_school.teachers
         SET school = school_name,
             slug = teacher_slug,
             display_name = teacher_name,
             active = teacher_active,
             rate_currency = currency_code,
             rate_cents = price_cents,
             updated_at = pg_catalog.clock_timestamp()
       WHERE id = v_teacher_id;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Teacher not found' USING ERRCODE = 'P0002';
      END IF;
    END IF;

    DELETE FROM ashtra_school.teacher_programmes p WHERE p.teacher_id = v_teacher_id
       AND NOT (programmes ? p.programme_key);
    INSERT INTO ashtra_school.teacher_programmes (teacher_id, programme_key)
      SELECT v_teacher_id, pg_catalog.jsonb_array_elements_text(programmes) ON CONFLICT DO NOTHING;
    DELETE FROM ashtra_school.teacher_weekly_availability WHERE teacher_id = v_teacher_id;
    INSERT INTO ashtra_school.teacher_weekly_availability
      (teacher_id, weekday, opens_at, closes_at)
      SELECT v_teacher_id,
             (schedule_item.value->>'weekday')::smallint,
             (schedule_item.value->>'opens')::time,
             (schedule_item.value->>'closes')::time
        FROM pg_catalog.jsonb_array_elements(weekly) AS schedule_item(value);

    RETURN pg_catalog.jsonb_build_object('id', v_teacher_id, 'saved', true);
  END IF;

  IF p_action = 'add_exception' THEN
    v_teacher_id := (p_input->>'teacher_id')::uuid;
    IF p_input->>'kind' NOT IN ('available', 'unavailable')
       OR NOT EXISTS (SELECT 1 FROM ashtra_school.teachers WHERE id = v_teacher_id) THEN
      RAISE EXCEPTION 'Check the teacher and exception type' USING ERRCODE = '22023';
    END IF;
    INSERT INTO ashtra_school.teacher_exceptions
      (teacher_id, kind, starts_at, ends_at, reason)
    VALUES (
      v_teacher_id,
      p_input->>'kind',
      (p_input->>'starts_at')::timestamptz,
      (p_input->>'ends_at')::timestamptz,
      nullif(pg_catalog.btrim(p_input->>'reason'), '')
    )
    RETURNING * INTO exception_row;
    RETURN pg_catalog.jsonb_build_object('id', exception_row.id, 'saved', true);
  END IF;

  IF p_action = 'delete_exception' THEN
    exception_id := (p_input->>'id')::uuid;
    DELETE FROM ashtra_school.teacher_exceptions WHERE id = exception_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Availability exception not found' USING ERRCODE = 'P0002';
    END IF;
    RETURN pg_catalog.jsonb_build_object('id', exception_id, 'deleted', true);
  END IF;

  RAISE EXCEPTION 'Unsupported school administration action' USING ERRCODE = '22023';
END;
$function$;
notify pgrst,'reload schema';
commit;
