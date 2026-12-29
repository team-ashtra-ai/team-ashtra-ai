-- Keep settlement, membership, staffing, pricing and availability checks.
-- Teaching recommendations never gate a new purchase.
begin;
set local lock_timeout='4s';
CREATE OR REPLACE FUNCTION ashtra_school.pack_allowed(lead_id uuid, tutor uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select exists(select from ashtra_school.lesson_reservations r
 join ashtra_school.teachers t on t.id=r.teacher_id
 where r.student_id=$1 and r.teacher_id=$2 and r.status='confirmed' and r.stripe_session_id is not null
   and r.test_only and not ashtra_school.payment_review(r.stripe_session_id) and t.active and t.rate_currency='USD' and t.rate_cents>=150 and r.ends_at<=now()
   )
$function$;
CREATE OR REPLACE FUNCTION ashtra_school.purchase_allowed_in_mode(p_student uuid, p_teacher uuid, p_test boolean)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select exists(
   select from public.ashtra_leads l
   join ashtra_private.members m on m.learner=l.id and m.enabled and m.role='learner'
   join auth.users u on u.id=m.uid and lower(u.email)=lower(btrim(l.email))
   join ashtra_school.teachers t on t.id=p_teacher
   join ashtra_school.teacher_accounts a on a.teacher_id=t.id
   join ashtra_private.members staff on staff.uid=a.account and staff.enabled and staff.role='staff'
   join auth.users v on v.id=staff.uid
   where l.id=p_student and l.consent_privacy is true and u.email_confirmed_at is not null
    and u.deleted_at is null and coalesce(u.banned_until,now())<=now()
    and (p_test or v.last_sign_in_at>a.granted_at) and v.email_confirmed_at is not null and v.deleted_at is null and coalesce(v.banned_until,now())<=now()
    and l.data->'campus_profile'->>'updated_at' is not null
    and t.active and t.rate_currency='USD' and t.rate_cents=2500
    and exists(select from ashtra_school.teacher_weekly_availability w where w.teacher_id=t.id)
    and exists(select from ashtra_school.teacher_programmes p where p.teacher_id=t.id)
    and not exists(select from ashtra_school.package_orders prior where prior.student=l.id and
       prior.teacher=t.id and prior.test_only=p_test and ashtra_school.payment_review(prior.session_id))
    and not exists(select from ashtra_school.lesson_reservations r where r.student_id=l.id
       and r.teacher_id=t.id and r.test_only=p_test and ashtra_school.payment_review(r.stripe_session_id))
 )
$function$;

-- Freeze display facts at draft time. No access tokens or private notes here.
create function ashtra_school.mail_display_facts() returns trigger language plpgsql
security definer set search_path='' as $$
declare p jsonb:=new.payload; details jsonb;
begin
 if new.channel<>'email' or new.status<>'draft' then return new; end if;
 if new.template_key='lesson_confirmation' and p ? 'school_lesson' then
   select jsonb_build_object('teacher',t.display_name,'programme',r.programme_key,
     'zone',case when p->>'audience'='teacher' then t.timezone else
       coalesce(l.data#>>'{campus_profile,timezone}',l.data->>'timezone',
       (regexp_match(coalesce(l.data->>'preferred-start',''),'\| tz=([^|]+)$'))[1],'America/Sao_Paulo') end,
     'assigned',coalesce(f.published_at is not null and f.homework<>'',false))
   into details from ashtra_school.lesson_reservations r
   join ashtra_school.teachers t on t.id=r.teacher_id join public.ashtra_leads l on l.id=r.student_id
   left join ashtra_school.lesson_reports f on f.lesson=r.lesson_id
   where r.lesson_id::text=p->>'school_lesson' and r.revision::text=p->>'revision'
    and (r.student_id=new.lead_id or (new.lead_id is null and p->>'audience'='teacher'));
 elsif new.template_key in ('package_payment','package_refund') then
   select jsonb_build_object('quantity',o.quantity,'teacher',t.display_name) into details
    from ashtra_school.package_orders o join ashtra_school.teachers t on t.id=o.teacher
    where o.id::text=p->>'package_id' and o.student=new.lead_id and o.paid_at is not null and not o.test_only;
 elsif new.template_key='lead_received' then
   details:=jsonb_build_object('reference',(select l.external_submission_id from public.ashtra_leads l where l.id=new.lead_id),
    'school',case when p->>'subject' like 'ASH-TRA English School%' then 'english'
    when p->>'subject' like 'ASH-TRA Portuguese School%' then 'portuguese' else 'parent' end);
 end if;
 new.payload:=p||coalesce(details,'{}'::jsonb);
 return new;
end $$;
revoke all on function ashtra_school.mail_display_facts() from public,anon,authenticated,service_role;
create trigger school_mail_facts before insert or update of payload on public.ashtra_messages
 for each row execute function ashtra_school.mail_display_facts();

-- Readbacks are provider observations, never inferred from a successful POST.
create table ashtra_school.mail_observations(
 message uuid not null references public.ashtra_messages(id) on delete cascade,
 event text not null, checked_at timestamptz not null default now(),primary key(message,event)
);
alter table ashtra_school.mail_observations enable row level security;
revoke all on ashtra_school.mail_observations from public,anon,authenticated,service_role;
create function public.ashtra_email_observed(p_id uuid,p_provider text,p_event text) returns boolean
language plpgsql security definer set search_path='' as $$
declare addr text;
begin
 if auth.role() is distinct from 'service_role' or p_event is null or p_event not in
 ('sent','queued','scheduled','delivery_delayed','delivered','failed','bounced','complained','suppressed','opened','clicked')
 then return false; end if;
 select lower(btrim(recipient)) into addr from public.ashtra_messages
  where id=p_id and channel='email' and status='sent' and provider_message_id=p_provider
   and payload->'test_only' is distinct from 'true'::jsonb;
 if addr is null then return false; end if;
 insert into ashtra_school.mail_observations values (p_id,p_event,now())
   on conflict(message,event) do update set checked_at=now();
 if p_event in ('bounced','complained','suppressed') then
   insert into ashtra_private.suppressed(address,reason) values(addr,'resend_'||p_event)
     on conflict(address) do nothing;
 end if;
 return true;
end $$;
revoke all on function public.ashtra_email_observed(uuid,text,text) from public,anon,authenticated;
grant execute on function public.ashtra_email_observed(uuid,text,text) to service_role;

-- Resolve the recipient from the signed-in verified HQ account. There is no
-- client-provided destination and no access to a student record.
create table ashtra_school.mail_proofs(
 actor uuid primary key references auth.users(id) on delete cascade, requested timestamptz not null
);
alter table ashtra_school.mail_proofs enable row level security;
revoke all on ashtra_school.mail_proofs from public,anon,authenticated,service_role;
create function ashtra_rpc_private.email_centre(p_proof boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare destination text;
begin
 if auth.uid() is null or public.ashtra_school_is_admin() is not true then raise insufficient_privilege; end if;
 if p_proof then
   select lower(btrim(u.email)) into destination from auth.users u where u.id=auth.uid()
     and u.email_confirmed_at is not null and u.deleted_at is null and coalesce(u.banned_until,now())<=now()
     and not exists(select from ashtra_private.suppressed s where s.address=lower(btrim(u.email)));
   if destination is null then return '{}'::jsonb; end if;
   insert into ashtra_school.mail_proofs as proof values(auth.uid(),now())
    on conflict(actor) do update set requested=now() where proof.requested<now()-interval '60 seconds';
   if not found then return '{}'::jsonb; end if;
   return jsonb_build_object('recipient',destination);
 end if;
 return jsonb_build_object(
 'rules',(select jsonb_object_agg(kind,enabled) from ashtra_school.mail_rules),
 'pending',(select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) from (
   select j.kind,j.due,r.school,r.test_only from ashtra_school.lesson_jobs j
   join ashtra_school.lesson_reservations r on r.lesson_id=j.lesson and r.revision=j.revision
   where j.state='scheduled' and (r.status='confirmed' or j.kind='cancelled') order by due limit 25) q),
 'recent',(select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) from (
   select m.id,m.template_key,m.status,m.created_at,m.payload->>'kind' kind,m.payload->>'audience' audience,
    m.payload->'test_only' sandbox,d.attempts,
    (select o.event from ashtra_school.mail_observations o where o.message=m.id order by o.checked_at desc limit 1) observed
   from public.ashtra_messages m left join ashtra_school.mail_dispatch d on d.message=m.id
    where m.channel='email' and m.category='transactional' order by m.created_at desc limit 50) q));
end $$;
create function public.ashtra_email_centre(p_proof boolean default false) returns jsonb
language sql security invoker set search_path='' as $$ select ashtra_rpc_private.email_centre($1) $$;
revoke all on function public.ashtra_email_centre(boolean),ashtra_rpc_private.email_centre(boolean) from public,anon,service_role;
grant execute on function public.ashtra_email_centre(boolean),ashtra_rpc_private.email_centre(boolean) to authenticated;
notify pgrst,'reload schema';
commit;
