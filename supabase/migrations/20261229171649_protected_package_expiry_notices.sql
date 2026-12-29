-- Expiry messages use only the established protected dispatcher, never direct provider sends.
begin;
set local lock_timeout='4s';
insert into ashtra_school.mail_rules(kind,enabled) values('expiry',false) on conflict(kind) do nothing;

create function ashtra_school.package_expiry_milestone(p_expiry timestamptz,p_now timestamptz)
returns integer language sql stable strict security invoker set search_path='' as $milestone$
 select case when p_expiry>p_now and days in (90,30,7,1) then days end
 from (select (p_expiry at time zone 'America/Sao_Paulo')::date-(p_now at time zone 'America/Sao_Paulo')::date as days) d
$milestone$;
revoke all on function ashtra_school.package_expiry_milestone(timestamptz,timestamptz) from public,anon,authenticated,service_role;

create function ashtra_school.prepare_package_expiry_notices()
returns integer language plpgsql security definer set search_path='' as $prepare$
declare n integer;
begin
 if not exists(select from ashtra_school.mail_rules where kind='expiry' and enabled and changed_by is not null) then return 0; end if;
 with eligible as (
   select o.id,o.student,l.email,t.school,
     case when l.data#>>'{campus_profile,language}'='pt-BR' then 'pt-BR' else 'en' end locale,
     e.expiry,ashtra_school.package_expiry_milestone(e.expiry,now()) milestone,b.balance
   from ashtra_school.package_orders o
   join public.ashtra_leads l on l.id=o.student
   join ashtra_school.teachers t on t.id=o.teacher
   cross join lateral (select ashtra_school.package_effective_expiry(o.id,o.paid_at) expiry) e
   cross join lateral (select coalesce(sum(delta),0) balance from ashtra_school.credit_events where purchase=o.id) b
   where not o.test_only and o.paid_at is not null and o.policy_snapshot is not null
     and ashtra_school.package_expiry_milestone(e.expiry,now()) is not null and b.balance>0
     and not ashtra_school.payment_review(o.session_id)
     and l.consent_privacy and l.status<>'archived'
     and exists(select from ashtra_private.members a join auth.users u on u.id=a.uid
       where a.learner=l.id and a.enabled and a.role='learner' and u.email_confirmed_at is not null
       and u.deleted_at is null and coalesce(u.banned_until,now())<=now() and lower(u.email)=l.email)
     and not exists(select from ashtra_private.suppressed s where s.address=lower(btrim(l.email)))
     and not exists(select from ashtra_school.package_withdrawal_requests w where w.purchase=o.id and w.handled_at is null)
     and not exists(select from public.ashtra_messages m where m.idempotency_key='package-expiry/'||o.id||'/'||extract(epoch from e.expiry)::bigint||'/'||ashtra_school.package_expiry_milestone(e.expiry,now()))
   order by e.expiry,o.id limit 100
 )
 insert into public.ashtra_messages(lead_id,idempotency_key,channel,category,recipient,template_key,status,payload)
 select student,'package-expiry/'||id||'/'||extract(epoch from expiry)::bigint||'/'||milestone,
   'email','transactional',email,'package_expiry','draft',
   jsonb_build_object('notice','expiry','kind','expiry','audience','learner','test_only',false,
     'locale',locale,'school',school,'package_id',id,'expires_at',expiry,'milestone',milestone,
     'remaining_credits',balance,
     'subject',case when locale='pt-BR' then 'Validade dos seus créditos' else 'Your lesson credits have an expiry date' end,
     'text',case when locale='pt-BR' then 'Consulte a validade dos seus créditos no Campus.' else 'Check your package validity in Campus.' end)
 from eligible on conflict(idempotency_key) do nothing;
 get diagnostics n=row_count;
 return n;
end $prepare$;
revoke all on function ashtra_school.prepare_package_expiry_notices() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION ashtra_school.current_notice(m ashtra_messages)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 account_id uuid; pref ashtra_school.mail_preferences; notice text:=m.payload->>'notice';
 r ashtra_school.lesson_reservations; k text:=m.payload->>'kind'; audience text:=m.payload->>'audience';
begin
 if m.channel<>'email' or m.category<>'transactional' or m.payload->'test_only' is distinct from 'false'::jsonb
    or m.provider_message_id is not null or m.created_at<now()-interval '12 hours'
    or exists(select from ashtra_private.suppressed s where s.address=lower(btrim(m.recipient)))
 then return false; end if;
 if m.template_key='lesson_confirmation' then
   select * into r from ashtra_school.lesson_reservations where lesson_id=(m.payload->>'school_lesson')::uuid;
   if not found or r.test_only is not false or r.revision is distinct from (m.payload->>'revision')::int
     or notice is distinct from (case when k in ('invitation','moved','cancelled') then 'booking' else k end)
   then return false; end if;
   if audience='teacher' then
     select account into account_id from ashtra_school.teacher_accounts where teacher_id=r.teacher_id;
   elsif audience='learner' then
     select uid into account_id from ashtra_private.members where learner=r.student_id and enabled and role='learner';
   else return false; end if;
   if k in ('day','hour','ten','feedback','submission') then
     select * into pref from ashtra_school.mail_preferences where account=account_id and kind=k;
     if (found and (not pref.enabled or pref.changed_at>m.created_at)) or (not found and k='submission')
       then return false; end if;
   end if;
   if k='submission' then
     return audience='teacher' and m.lead_id is null and r.status='confirmed'
       and m.recipient is not distinct from ashtra_school.teacher_mailbox(r.teacher_id)
       and exists(select from ashtra_school.lesson_reports f where f.lesson=r.lesson_id and f.author=account_id
         and f.published_at is not null and f.outcome='completed' and f.submitted<>'' and f.homework<>'');
   end if;
   if not exists(select from ashtra_school.lesson_jobs j where j.lesson=r.lesson_id and j.revision=r.revision
             and j.kind=k and j.state='draft' and j.due<=now()
             and (j.kind not in ('day','hour','ten') or j.due>=now()-interval '5 minutes'))
   then return false; end if;
   if exists(select from ashtra_school.calendar_jobs c where c.lesson=r.lesson_id
     and (c.revision<>r.revision or c.state<>'synced')) then return false; end if;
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
 elsif m.template_key='package_expiry' then
   if notice is distinct from 'expiry' or not exists(
     select 1 from ashtra_school.package_orders o
     where o.id::text=m.payload->>'package_id' and o.student=m.lead_id and not o.test_only
       and o.paid_at is not null and not ashtra_school.payment_review(o.session_id)
       and to_jsonb(ashtra_school.package_effective_expiry(o.id,o.paid_at))=m.payload->'expires_at'
       and to_jsonb(ashtra_school.package_expiry_milestone(ashtra_school.package_effective_expiry(o.id,o.paid_at),now()))=m.payload->'milestone'
       and coalesce((select sum(delta) from ashtra_school.credit_events where purchase=o.id),0)>0
       and not exists(select from ashtra_school.package_withdrawal_requests w where w.purchase=o.id and w.handled_at is null))
   then return false; end if;
 elsif m.template_key='package_renewal' then
   if notice is distinct from 'balance'
     or not ashtra_school.low_balance((m.payload->>'package_id')::uuid,m.lead_id)
     or not exists(select from ashtra_private.members a join ashtra_school.mail_preferences p on p.account=a.uid
       where a.learner=m.lead_id and a.enabled and a.role='learner' and p.kind='balance' and p.enabled and p.changed_at<=m.created_at)
     then return false; end if;
 elsif m.template_key in ('package_payment','package_refund') then
   if m.template_key is distinct from 'package_'||(m.payload->>'notice')
    or not exists(select from ashtra_school.package_orders o
     where o.id=(m.payload->>'package_id')::uuid and o.student=m.lead_id and o.paid_at is not null
       and o.campus_order and not o.test_only and o.currency='USD' and
       ((m.template_key='package_payment' and not ashtra_school.payment_review(o.session_id)
          and (m.payload->>'cents')::int=o.quantity*o.unit_cents
          and exists(select from ashtra_school.credit_events c where c.purchase=o.id and c.kind='grant' and c.delta=o.quantity))
        or (m.template_key='package_refund' and (m.payload->>'cents')::int=(
           select max(x.refunded) from ashtra_school.checkout_exceptions x
            where x.session_id=o.session_id and x.kind in ('refunded','partial_refund')))))
   then return false; end if;
 elsif m.template_key='campus_welcome' then
   if m.payload->>'notice' is distinct from 'welcome' then return false; end if;
 else return false;
 end if;
 return exists(select from public.ashtra_leads l join ashtra_private.members a on a.learner=l.id
   join auth.users u on u.id=a.uid where l.id=m.lead_id and l.consent_privacy and l.status<>'archived'
   and m.recipient=l.email and m.recipient=lower(u.email) and a.enabled and a.role='learner'
   and u.email_confirmed_at is not null and u.deleted_at is null and coalesce(u.banned_until,now())<=now()
   and (m.template_key<>'campus_welcome' or l.data#>>'{campus_profile,updated_at}' is not null));
end $function$;
CREATE OR REPLACE FUNCTION ashtra_school.notice_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if new.status='sending' and (new.payload ? 'notice' or new.template_key in ('package_renewal','package_expiry')) and new.template_key in ('campus_welcome','lesson_confirmation','package_payment','package_refund','package_renewal','package_expiry') then
   if not ashtra_school.current_notice(new) or not exists(select from ashtra_school.mail_dispatch d
     join ashtra_school.mail_rules r on d.kind=r.kind where d.message=new.id and
     (not d.automatic or (r.enabled and r.changed_at<=new.created_at)))
   then raise exception 'Inactive Campus notice'; end if;
 end if;
 return new;
end $function$;
CREATE OR REPLACE FUNCTION ashtra_school.dispatch_notices()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare mid uuid; ticket text; n int:=0;
begin
 if not pg_try_advisory_xact_lock(hashtextextended('campus-dispatch',0)) then return 0; end if;
 -- An invalid draft must not prevent a lesson reminder going out.
 begin
   perform ashtra_school.package_drafts();
 exception when others then raise warning 'Payment email queue needs review';
 end;
 begin
   perform ashtra_school.prepare_package_expiry_notices();
 exception when others then raise warning 'Package expiry email queue needs review';
 end;
 for mid in select m.id from public.ashtra_messages m join ashtra_school.mail_rules r on r.kind=m.payload->>'notice'
   where r.enabled and m.created_at>=r.changed_at and m.created_at>now()-interval '12 hours'
    and m.template_key in ('campus_welcome','lesson_confirmation','package_payment','package_refund','package_renewal','package_expiry') and m.status='draft' and m.payload->'test_only'='false'::jsonb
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
end $function$;
do $test$ begin
 if ashtra_school.package_expiry_milestone('2027-04-01 15:00-03','2027-01-01 10:00-03') is distinct from 90
 or ashtra_school.package_expiry_milestone('2027-04-01 15:00-03','2027-03-02 10:00-03') is distinct from 30
 or ashtra_school.package_expiry_milestone('2027-04-01 15:00-03','2027-03-25 10:00-03') is distinct from 7
 or ashtra_school.package_expiry_milestone('2027-04-01 15:00-03','2027-03-31 10:00-03') is distinct from 1
 or ashtra_school.package_expiry_milestone('2027-04-01 15:00-03','2027-04-01 10:00-03') is not null
 or has_function_privilege('authenticated','ashtra_school.prepare_package_expiry_notices()','EXECUTE')
 or ashtra_school.prepare_package_expiry_notices()<>0 then raise exception 'Expiry notice test failed'; end if;
end $test$;
commit;
