-- New messages require an explicit HQ rule. Low-balance and submission
-- alerts also require an account opt-in. Never send or backfill on migration.
begin;
set local lock_timeout='4s';
insert into ashtra_school.mail_rules(kind) values ('submission'),('balance');
create table ashtra_school.mail_preferences(
 account uuid not null references auth.users(id) on delete cascade,
 kind text not null check(kind in ('day','hour','ten','feedback','submission','balance')),
 enabled boolean not null, changed_at timestamptz not null default now(),
 primary key(account,kind)
);
alter table ashtra_school.mail_preferences enable row level security;
revoke all on ashtra_school.mail_preferences from public,anon,authenticated,service_role;

create function ashtra_rpc_private.mail_preferences(p_kind text,p_enabled boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); member_role text; choices text[];
begin
 select role into member_role from ashtra_private.members where uid=actor and enabled
   and role in ('learner','staff') and since_epoch<=coalesce((auth.jwt()->>'iat')::bigint,0);
 if not found then raise insufficient_privilege; end if;
 choices:=array['day','hour','ten']||case when member_role='staff' then array['submission'] else array['feedback','balance'] end;
 if p_kind is not null or p_enabled is not null then
   if p_enabled is null or p_kind is null or not (p_kind=any(choices)) then raise invalid_parameter_value; end if;
   insert into ashtra_school.mail_preferences(account,kind,enabled) values(actor,p_kind,p_enabled)
     on conflict(account,kind) do update set enabled=excluded.enabled,changed_at=now()
     where mail_preferences.enabled is distinct from excluded.enabled;
 end if;
 return (select jsonb_object_agg(k,coalesce(m.enabled,k not in ('submission','balance')))
   from unnest(choices) k left join ashtra_school.mail_preferences m on m.account=actor and m.kind=k);
end $$;
create function public.ashtra_mail_preferences(p_kind text default null,p_enabled boolean default null)
returns jsonb language sql security invoker set search_path='' as $$
 select ashtra_rpc_private.mail_preferences($1,$2)
$$;
revoke all on function public.ashtra_mail_preferences(text,boolean),ashtra_rpc_private.mail_preferences(text,boolean)
 from public,anon,service_role;
grant execute on function public.ashtra_mail_preferences(text,boolean),ashtra_rpc_private.mail_preferences(text,boolean)
 to authenticated;

-- A teacher can revise feedback and a learner can revise their answer. A stale
-- browser cannot silently reassign submitted work or uncomplete a published lesson.
create function ashtra_school.protect_report() returns trigger
language plpgsql set search_path='' as $$
begin
 if old.submitted<>'' and new.homework is distinct from old.homework then
   raise exception 'This assignment already has a submission' using errcode='23514';
 end if;
 if new.published_at is not null and new.outcome<>'completed' then
   raise exception 'Published feedback requires a completed lesson' using errcode='23514';
 end if;
 return new;
end $$;
create trigger protect_report before update on ashtra_school.lesson_reports
 for each row execute function ashtra_school.protect_report();

create function ashtra_school.homework_draft() returns trigger
language plpgsql security definer set search_path='' as $$
declare r ashtra_school.lesson_reservations; recipient_address text; pt boolean;
begin
 select * into r from ashtra_school.lesson_reservations where lesson_id=new.lesson and status='confirmed';
 if not found or new.published_at is null or new.outcome<>'completed' or new.homework='' then return new; end if;
 recipient_address:=ashtra_school.teacher_mailbox(r.teacher_id);
 if recipient_address is null then return new; end if;
 pt:=r.school='portuguese';
 insert into public.ashtra_messages(idempotency_key,channel,category,recipient,template_key,status,payload)
 values('submission/'||r.lesson_id,'email','transactional',recipient_address,'lesson_confirmation','draft',
  jsonb_build_object('subject',case when pt then 'Tarefa entregue no Campus' else 'Homework submitted in Campus' end,
   'text',case when pt then E'Uma tarefa foi entregue. Entre no Campus para revisar a resposta.\n\nhttps://ash-tra.com/campus/?lang=pt'
   else E'New homework is ready for review. Sign in to your teaching diary to read the response.\n\nhttps://ash-tra.com/campus/' end,
   'locale',case when pt then 'pt-BR' else 'en' end,'notice','submission','kind','submission','audience','teacher',
   'test_only',r.test_only,'school',r.school,'school_lesson',r.lesson_id,'revision',r.revision))
 on conflict(idempotency_key) do nothing;
 return new;
end $$;
create trigger homework_draft after update of submitted on ashtra_school.lesson_reports
 for each row when (old.submitted='' and new.submitted<>'') execute function ashtra_school.homework_draft();

-- Live alerts use the learner's combined balance for that teacher. Ignore
-- reserve/restore churn and invalidate queued alerts after top-ups or reviews.
create function ashtra_school.low_balance(p_order uuid,p_student uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from ashtra_school.package_orders base
   join ashtra_school.package_orders o on o.student=base.student and o.teacher=base.teacher
   join ashtra_school.credit_events e on e.purchase=o.id
   where base.id=p_order and base.student=p_student and not base.test_only and base.paid_at is not null
    and base.campus_order and not o.test_only and o.paid_at is not null
   group by base.id having sum(e.delta) between 0 and 2 and not bool_or(ashtra_school.payment_review(o.session_id)))
$$;

create function ashtra_school.enrich_school_draft() returns trigger
language plpgsql security definer set search_path='' as $$
declare pt boolean:=new.payload->>'locale'='pt-BR'; message_text text;
begin
 if new.template_key='package_renewal' and new.payload->'test_only'='false'::jsonb then
   if not ashtra_school.low_balance((new.payload->>'package_id')::uuid,new.lead_id) then return null; end if;
   message_text:=case when pt then E'Você tem no máximo dois créditos disponíveis com este professor. Confira o saldo na área de créditos do Campus.\n\nhttps://ash-tra.com/campus/?lang=pt&view=credits'
     else E'You have two or fewer lesson credits left with this teacher. Check your balance in Campus.\n\nhttps://ash-tra.com/campus/?view=credits' end;
   new.payload:=new.payload||jsonb_build_object('notice','balance','text',message_text);
 elsif new.template_key='lesson_confirmation' and new.payload->>'kind'='feedback' and new.payload->>'audience'='learner'
   and exists(select from ashtra_school.lesson_reports f where f.lesson=(new.payload->>'school_lesson')::uuid
       and f.published_at is not null and f.homework<>'') then
   new.payload:=new.payload||jsonb_build_object('text',(new.payload->>'text')||case when pt
     then E'\n\nHá uma tarefa para esta aula. Envie sua resposta pelo Campus.'
     else E'\n\nThis lesson includes homework. Submit your answer in Campus.' end);
 end if;
 return new;
end $$;
create trigger enrich_school_draft before insert on public.ashtra_messages
 for each row when (new.status='draft' and new.template_key in ('package_renewal','lesson_confirmation'))
 execute function ashtra_school.enrich_school_draft();
revoke all on function ashtra_school.protect_report(),ashtra_school.homework_draft(),
 ashtra_school.low_balance(uuid,uuid),ashtra_school.enrich_school_draft() from public,anon,authenticated,service_role;

create or replace function ashtra_school.current_notice(m public.ashtra_messages)
returns boolean language plpgsql stable security definer set search_path='' as $$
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
end $$;


create or replace function ashtra_school.notice_guard() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.status='sending' and (new.payload ? 'notice' or new.template_key='package_renewal') and new.template_key in ('campus_welcome','lesson_confirmation','package_payment','package_refund','package_renewal') then
   if not ashtra_school.current_notice(new) or not exists(select from ashtra_school.mail_dispatch d
     join ashtra_school.mail_rules r on d.kind=r.kind where d.message=new.id and
     (not d.automatic or (r.enabled and r.changed_at<=new.created_at)))
   then raise exception 'Inactive Campus notice'; end if;
 end if;
 return new;
end $$;
create or replace function ashtra_school.dispatch_notices() returns int
language plpgsql security definer set search_path='' as $$
declare mid uuid; ticket text; n int:=0;
begin
 if not pg_try_advisory_xact_lock(hashtextextended('campus-dispatch',0)) then return 0; end if;
 -- An invalid draft must not prevent a lesson reminder going out.
 begin
   perform ashtra_school.package_drafts();
 exception when others then raise warning 'Payment email queue needs review';
 end;
 for mid in select m.id from public.ashtra_messages m join ashtra_school.mail_rules r on r.kind=m.payload->>'notice'
   where r.enabled and m.created_at>=r.changed_at and m.created_at>now()-interval '12 hours'
    and m.template_key in ('campus_welcome','lesson_confirmation','package_payment','package_refund','package_renewal') and m.status='draft' and m.payload->'test_only'='false'::jsonb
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

notify pgrst,'reload schema';
commit;
