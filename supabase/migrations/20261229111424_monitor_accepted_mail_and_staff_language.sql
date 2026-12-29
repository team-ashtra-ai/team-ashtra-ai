-- A single-use observation grant is read-only. It cannot authorise sending.
begin;
set local lock_timeout='4s';
-- Learners choose a language in the Campus profile. Staff choose one here,
-- independently of the language they teach. Only future drafts are affected.
alter table ashtra_school.mail_preferences drop constraint mail_preferences_kind_check,
 add constraint mail_preferences_kind_check check(kind in ('day','hour','ten','feedback','submission','balance','language_pt'));
create or replace function ashtra_rpc_private.mail_preferences(p_kind text,p_enabled boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); member_role text; choices text[];
begin
 select role into member_role from ashtra_private.members where uid=actor and enabled
   and role in ('learner','staff') and since_epoch<=coalesce((auth.jwt()->>'iat')::bigint,0);
 if not found then raise insufficient_privilege; end if;
 choices:=array['day','hour','ten']||case when member_role='staff' then array['submission','language_pt'] else array['feedback','balance'] end;
 if p_kind is not null or p_enabled is not null then
   if p_enabled is null or p_kind is null or not (p_kind=any(choices)) then raise invalid_parameter_value; end if;
   insert into ashtra_school.mail_preferences(account,kind,enabled) values(actor,p_kind,p_enabled)
     on conflict(account,kind) do update set enabled=excluded.enabled,changed_at=now()
     where mail_preferences.enabled is distinct from excluded.enabled;
 end if;
 return (select jsonb_object_agg(k,coalesce(m.enabled,case when k='language_pt' then coalesce((select u.raw_user_meta_data->>'locale'='pt-BR' from auth.users u where u.id=actor),false) else k not in ('submission','balance') end))
   from unnest(choices) k left join ashtra_school.mail_preferences m on m.account=actor and m.kind=k);
end $$;

create function ashtra_school.mail_staff_language() returns trigger
language plpgsql security definer set search_path='' as $$
declare pt boolean;
begin
 select coalesce(pref.enabled,u.raw_user_meta_data->>'locale'='pt-BR',false) into pt
 from ashtra_school.lesson_reservations r
 join ashtra_school.teacher_accounts a on a.teacher_id=r.teacher_id
 join auth.users u on u.id=a.account and lower(u.email)=lower(new.recipient)
 left join ashtra_school.mail_preferences pref on pref.account=a.account and pref.kind='language_pt'
 where r.lesson_id::text=new.payload->>'school_lesson';
 if found then
   new.payload:=new.payload||jsonb_build_object('locale',case when pt then 'pt-BR' else 'en' end);
 end if;
 return new;
end $$;
revoke all on function ashtra_school.mail_staff_language() from public,anon,authenticated,service_role;
create trigger staff_language before insert or update of payload on public.ashtra_messages
 for each row when(new.status='draft' and new.template_key='lesson_confirmation' and new.payload->>'audience'='teacher')
 execute function ashtra_school.mail_staff_language();

create table ashtra_school.mail_checks(
 message uuid primary key references public.ashtra_messages(id) on delete cascade,
 digest text unique, issued timestamptz not null, attempts int not null
);
alter table ashtra_school.mail_checks enable row level security;
revoke all on ashtra_school.mail_checks from public,anon,authenticated,service_role;
create function public.ashtra_redeem_mail_check(p_digest text) returns uuid
language sql security definer set search_path='' as $$
 update ashtra_school.mail_checks c set digest=null
 from public.ashtra_messages m
 where c.digest=p_digest and c.issued between now()-interval '90 seconds' and now()
   and m.id=c.message and m.status='sent' and m.provider_message_id is not null
   and m.channel='email' and m.category='transactional'
   and m.payload->'test_only' is distinct from 'true'::jsonb
 returning c.message
$$;
revoke all on function public.ashtra_redeem_mail_check(text) from public,anon,authenticated;
grant execute on function public.ashtra_redeem_mail_check(text) to service_role;

create function ashtra_school.check_accepted_mail() returns int
language plpgsql security definer set search_path='' as $$
declare mid uuid; ticket text; n int:=0;
begin
 if not pg_try_advisory_xact_lock(hashtextextended('check-accepted-mail',0)) then return 0; end if;
 -- Bound provider load and stop on permanent failure. Recheck deliveries
 -- once the following day for late complaints or bounces.
 for mid in select m.id from public.ashtra_messages m
 left join ashtra_school.mail_checks c on c.message=m.id
 where m.channel='email' and m.category='transactional' and m.status='sent'
   and m.provider_message_id is not null and m.created_at>now()-interval '14 days'
   and m.payload->'test_only' is distinct from 'true'::jsonb
   and coalesce(c.attempts,0)<7
   and not exists(select from ashtra_school.mail_observations o where o.message=m.id
     and (o.event in ('failed','bounced','complained','suppressed') or
       (o.event in ('delivered','opened','clicked') and
        (o.checked_at>now()-interval '1 day' or o.checked_at>m.created_at+interval '1 day'))))
   and (c.issued is null or c.issued<now()-case when c.attempts<=2 then interval '10 minutes'
     when c.attempts<=4 then interval '1 hour' else interval '1 day' end)
 order by c.issued nulls first,m.created_at limit 2
 loop
   ticket:=encode(extensions.gen_random_bytes(32),'hex');
   insert into ashtra_school.mail_checks as x values(mid,encode(sha256(convert_to(ticket,'UTF8')),'hex'),now(),1)
    on conflict(message) do update set digest=excluded.digest,issued=now(),attempts=x.attempts+1;
   perform net.http_post(url:='https://girhytnjqizlklfpynkk.supabase.co/functions/v1/send-approved-email/observe',
    headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer observe_'||ticket),
    body:='{}'::jsonb,timeout_milliseconds:=30000);
   n:=n+1;
 end loop;
 return n;
end $$;
revoke all on function ashtra_school.check_accepted_mail() from public,anon,authenticated,service_role;
select cron.schedule('ashtra-check-accepted-mail','*/5 * * * *','select ashtra_school.check_accepted_mail()');
notify pgrst,'reload schema';
commit;
