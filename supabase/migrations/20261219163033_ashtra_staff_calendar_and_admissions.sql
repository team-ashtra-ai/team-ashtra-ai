-- Project 002. Private operator routines, invoked through the project SQL editor.
-- No browser grants, outbound requests or automatic approval.
create schema ashtra_private;
revoke all on schema ashtra_private from public, anon, authenticated, service_role;
alter default privileges in schema ashtra_private revoke execute on functions from public;

create table ashtra_private.calendar (
 id uuid primary key default gen_random_uuid(),
 lead_id uuid references public.ashtra_leads(id) on delete cascade,
 kind text not null check(kind in ('lesson','consultation','block')),
 starts_at timestamptz not null, ends_at timestamptz not null,
 staff text not null check(length(btrim(staff)) between 2 and 100),
 cancelled_at timestamptz,
 check((kind='block')=(lead_id is null)),
 check(ends_at>starts_at and isfinite(starts_at) and isfinite(ends_at)),
 exclude using gist (tstzrange(starts_at,ends_at,'[)') with &&) where (cancelled_at is null)
);
create table ashtra_private.offers (
 id uuid primary key default gen_random_uuid(),
 lead_id uuid not null references public.ashtra_leads(id) on delete cascade,
 hours integer not null check(hours between 1 and 750),
 tuition_usd integer generated always as (hours*25) stored,
 terms text not null check(length(btrim(terms)) between 10 and 3000),
 expires_at timestamptz not null check(isfinite(expires_at)),
 decision text not null default 'pending' check(decision in ('pending','admitted','declined','withdrawn')),
 staff text not null check(length(btrim(staff)) between 2 and 100),
 decided_at timestamptz,
 created_at timestamptz not null default now(),
 check(expires_at>created_at)
);
create table ashtra_private.suppressed(
 address text primary key check(address=lower(btrim(address))),
 reason text not null, created_at timestamptz not null default now()
);
alter table ashtra_private.calendar enable row level security;
alter table ashtra_private.offers enable row level security;
alter table ashtra_private.suppressed enable row level security;
revoke all on all tables in schema ashtra_private from public,anon,authenticated,service_role;

-- Staff-confirmed appointments share one teaching calendar across both schools.
-- Existing class rows are checked in both directions. A transaction lock serialises changes.
create function ashtra_private.check_slot() returns trigger
language plpgsql security definer set search_path='' as $$
declare busy tstzrange;
begin
 perform pg_advisory_xact_lock(82002003);
 if tg_table_name='ashtra_sessions' then
   if new.status='cancelled' then return new; end if;
   if exists(select 1 from ashtra_private.calendar where cancelled_at is null and
     tstzrange(starts_at,ends_at,'[)') && tstzrange(new.starts_at,new.ends_at,'[)'))
     then raise exception 'Existing calendar commitment'; end if;
 else
   if new.cancelled_at is not null then return new; end if;
   busy:=tstzrange(new.starts_at,new.ends_at,'[)');
   if exists(select 1 from public.ashtra_sessions where status<>'cancelled' and
     tstzrange(starts_at,ends_at,'[)') && busy) then raise exception 'Existing class'; end if;
   if new.kind<>'block' and (new.starts_at<=now() or
     extract(isodow from new.starts_at at time zone 'America/Sao_Paulo')>5 or
     (new.starts_at at time zone 'America/Sao_Paulo')::date<>(new.ends_at at time zone 'America/Sao_Paulo')::date or
     (new.starts_at at time zone 'America/Sao_Paulo')::time<time '07:00' or
     (new.ends_at at time zone 'America/Sao_Paulo')::time>time '17:00')
     then raise exception 'Outside weekday teaching hours'; end if;
 end if;
 return new;
end $$;
create trigger ashtra_guard_class before insert or update of starts_at,ends_at,status on public.ashtra_sessions
 for each row execute function ashtra_private.check_slot();
create trigger guard_slot before insert or update on ashtra_private.calendar
 for each row execute function ashtra_private.check_slot();

-- Queue only transactional drafts. Use the same stable receipt IDs as hq_drafts.py.
create function ashtra_private.receipts() returns trigger
language plpgsql security definer set search_path='' as $$
declare pt boolean:=new.data->>'meeting-language'='pt-BR'; ref text:=new.external_submission_id::text;
 topic text:=new.data->>'topic'; school text;
begin
 if new.consent_privacy is not true or new.consent_marketing is true
    or new.data->>'privacy-consent' is distinct from 'Yes'
    or coalesce(topic,'') not in ('contact','quote','application','support','consultation','lesson','interest')
    or coalesce(new.data->>'meeting-language','') not in ('pt-BR','en')
    or new.source<>(case when topic in ('consultation','application') then topic else 'contact' end)
    or (topic='application' and new.data->>'accurate-information' is distinct from 'Yes')
    then return new; end if;
 school:=case split_part(new.data->>'programme','/',1)
   when 'english_with_ashlyn' then 'ASH-TRA English School'
   when 'ashtra_portuguese' then 'ASH-TRA Portuguese School' end;
 if school is null then return new; end if;
 insert into public.ashtra_messages(id,lead_id,channel,category,recipient,template_key,status,payload) values
 (extensions.uuid_generate_v5(new.id,'project002-receipt-staff'),new.id,'email','transactional','ashtra.hq@gmail.com','lead_received','draft',
 jsonb_build_object('audience','staff','subject',school||' · '||topic,'text','Review request '||ref||' in the private school inbox. No appointment or admission is confirmed.')),
 (extensions.uuid_generate_v5(new.id,'project002-receipt-learner'),new.id,'email','transactional',new.email,'lead_received','draft',
 jsonb_build_object('audience','learner','subject',school||case when pt then ' · Solicitação recebida' else ' · Request received' end,
 'text',case when pt then 'Recebemos sua solicitação. Aguarde a análise da escola. Horários e matrículas dependem de confirmação por escrito. Referência '
 else 'We received your request. The school will review it. Times and enrolment require written confirmation. Reference ' end||ref))
 on conflict(id) do nothing;
 return new;
end $$;
create trigger ashtra_queue_receipts after insert on public.ashtra_leads
 for each row execute function ashtra_private.receipts();

-- Changes supersede unsent drafts for that specific booking or offer.
create function ashtra_private.record_change() returns trigger
language plpgsql security definer set search_path='' as $$
declare event text; address text; pt boolean; subject text; body text; template text:='course_notice';
begin
 if tg_table_name='calendar' then
   event:=case when new.cancelled_at is not null then 'cancelled' when tg_op='INSERT' then 'confirmed' else 'rescheduled' end;
 else
   event:=case when tg_op='INSERT' then 'offer' else new.decision end;
 end if;
 insert into public.ashtra_audit_events(actor_type,actor_ref,event_type,record_type,record_id,metadata)
 values('staff',new.staff,'school.'||event,tg_table_name,new.id,jsonb_build_object('lead_id',new.lead_id));
 if new.lead_id is null then return new; end if;
 select email,coalesce(data->>'meeting-language'='pt-BR',false) into address,pt from public.ashtra_leads
 where id=new.lead_id and consent_privacy and status<>'archived';
 if address is null then raise exception 'Inactive lead'; end if;
 update public.ashtra_messages set status='cancelled' where lead_id=new.lead_id and payload->>'record'=new.id::text and status in ('draft','approved');
 if tg_table_name='calendar' then
   subject:=case event when 'cancelled' then case when pt then 'Horário cancelado' else 'Appointment cancelled' end
     when 'rescheduled' then case when pt then 'Novo horário' else 'Appointment rescheduled' end
     else case when pt then 'Horário confirmado' else 'Appointment confirmed' end end;
   body:=subject||' · '||to_char(new.starts_at at time zone 'America/Sao_Paulo','DD Mon YYYY HH24:MI')||' – '||
     to_char(new.ends_at at time zone 'America/Sao_Paulo','HH24:MI')||' (Brasília)';
   if new.kind='consultation' and event='confirmed' then template:='consultation_confirmed'; end if;
 else
   subject:=case event when 'offer' then case when pt then 'Proposta de estudos' else 'Study offer' end
    when 'admitted' then case when pt then 'Admissão aprovada' else 'Admission approved' end
    when 'withdrawn' then case when pt then 'Proposta retirada' else 'Offer withdrawn' end
    else case when pt then 'Admissão não aprovada' else 'Admission declined' end end;
   body:=subject;
   if event in ('offer','admitted') then
    body:=body||' · '||new.hours||' h · US$'||new.tuition_usd||E'\n'||new.terms||E'\n'||
      case when pt then 'Válida até ' else 'Valid until ' end||to_char(new.expires_at at time zone 'America/Sao_Paulo','DD Mon YYYY HH24:MI')||' (Brasília)';
   end if;
 end if;
 insert into public.ashtra_messages(lead_id,channel,category,recipient,template_key,status,payload)
 values(new.lead_id,'email','transactional',address,template,'draft',jsonb_build_object('subject','ASH-TRA · '||subject,'text',body,'record',new.id,'event',event));
 return new;
end $$;
create trigger booking_event after insert or update on ashtra_private.calendar for each row execute function ashtra_private.record_change();
create trigger offer_event after insert or update on ashtra_private.offers for each row execute function ashtra_private.record_change();

create function ashtra_private.guard_delivery() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.status in ('approved','sending') and new.channel='email' then
   if exists(select 1 from ashtra_private.suppressed where address=lower(btrim(new.recipient)))
   then raise exception 'Suppressed recipient'; end if;
   if new.payload->>'event' in ('offer','admitted') and not exists(select 1 from ashtra_private.offers
     where id::text=new.payload->>'record' and expires_at>now() and decision in ('pending','admitted'))
   then raise exception 'Inactive offer'; end if;
   if new.payload->>'event' in ('confirmed','rescheduled') and not exists(select 1 from ashtra_private.calendar
     where id::text=new.payload->>'record' and cancelled_at is null and starts_at>now())
   then raise exception 'Inactive appointment'; end if;
 end if;
 return new;
end $$;
create trigger ashtra_delivery_guard before insert or update of status on public.ashtra_messages
 for each row execute function ashtra_private.guard_delivery();

create function ashtra_private.book(p_staff text,p_lead uuid,p_kind text,p_start timestamptz,p_end timestamptz)
returns uuid language sql set search_path='' as $$
 insert into ashtra_private.calendar(staff,lead_id,kind,starts_at,ends_at) values(p_staff,p_lead,p_kind,p_start,p_end) returning id
$$;
create function ashtra_private.change_booking(p_staff text,p_id uuid,p_expected_start timestamptz,p_start timestamptz default null,p_end timestamptz default null)
returns uuid language plpgsql set search_path='' as $$
begin
 if (p_start is null)<>(p_end is null) then raise exception 'Supply both times to move a booking'; end if;
 update ashtra_private.calendar set staff=p_staff,starts_at=coalesce(p_start,starts_at),ends_at=coalesce(p_end,ends_at),
 cancelled_at=case when p_start is null then now() end
 where id=p_id and starts_at=p_expected_start and cancelled_at is null and ends_at>now();
 if not found then raise exception 'Booking changed or inactive'; end if;
 return p_id;
end $$;
create function ashtra_private.offer(p_staff text,p_lead uuid,p_units integer,p_terms text,p_expiry timestamptz)
returns uuid language plpgsql set search_path='' as $$
declare school text; result uuid;
begin
 select split_part(data->>'programme','/',1) into school from public.ashtra_leads where id=p_lead for update;
 if school='english_with_ashlyn' and p_units between 1 and 100 then null;
 elsif school='ashtra_portuguese' and p_units between 12 and 50 then p_units:=p_units*15;
 else raise exception 'Check programme and units'; end if;
 if exists(select 1 from ashtra_private.offers where lead_id=p_lead and decision in ('pending','admitted') and expires_at>now())
 then raise exception 'Review existing offer first'; end if;
 insert into ashtra_private.offers(lead_id,hours,terms,expires_at,staff) values(p_lead,p_units,p_terms,p_expiry,p_staff) returning id into result;
 return result;
end $$;
create function ashtra_private.decide(p_staff text,p_id uuid,p_decision text)
returns uuid language plpgsql set search_path='' as $$
begin
 update ashtra_private.offers set decision=p_decision,staff=p_staff,decided_at=now()
 where id=p_id and decision='pending' and expires_at>now() and p_decision in ('admitted','declined','withdrawn');
 if not found then raise exception 'Offer inactive or decision invalid'; end if;
 return p_id;
end $$;
create view ashtra_private.diary with (security_invoker=true) as
 select id,kind,starts_at,ends_at,lead_id from ashtra_private.calendar where cancelled_at is null
 union all select id,'class',starts_at,ends_at,null::uuid from public.ashtra_sessions where status<>'cancelled';
revoke all on all functions in schema ashtra_private from public,anon,authenticated,service_role;
revoke all on all tables in schema ashtra_private from public,anon,authenticated,service_role;

-- Isolated synthetic test. The exception handler always undoes the test writes.
do $test$
declare
 learner uuid; slot uuid; proposal uuid; d timestamptz:=(date_trunc('week',now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')+interval '28 days 8 hours';
begin
 begin
  insert into public.ashtra_leads(external_submission_id,full_name,email,source,consent_privacy,consent_marketing,data)
  values(gen_random_uuid(),'Sample Learner','test-phase3@example.invalid','contact',true,false,
    '{"privacy-consent":"Yes","programme":"ashtra_portuguese/study","meeting-language":"pt-BR","topic":"lesson"}') returning id into learner;
  if (select count(*) from public.ashtra_messages where lead_id=learner and status='draft')<>2 then raise exception 'Draft count'; end if;
  slot:=ashtra_private.book('QA',learner,'lesson',d,d+interval '1 hour');
  begin
   perform ashtra_private.book('QA',null,'block',d,d+interval '20 minutes');
   raise exception 'Overlap accepted';
  exception when exclusion_violation then null; end;
  perform ashtra_private.change_booking('QA',slot,d,d+interval '1 hour',d+interval '2 hours');
  perform ashtra_private.change_booking('QA',slot,d+interval '1 hour');
  if exists(select 1 from ashtra_private.diary where id=slot) then raise exception 'Cancellation'; end if;
  begin
   perform ashtra_private.book('QA',learner,'consultation',d+interval '6 days',d+interval '6 days 30 minutes');
   raise exception 'Sunday accepted';
  exception when raise_exception then if sqlerrm<>'Outside weekday teaching hours' then raise; end if; end;
  proposal:=ashtra_private.offer('QA',learner,12,'Document fee excluded',now()+interval '24 hours');
  if (select tuition_usd from ashtra_private.offers where id=proposal)<>4500 then raise exception 'Fee'; end if;
  perform ashtra_private.decide('QA',proposal,'admitted');
  begin
   perform ashtra_private.decide('QA',proposal,'declined');
   raise exception 'Repeated decision';
  exception when raise_exception then if sqlerrm<>'Offer inactive or decision invalid' then raise; end if;end;
  update ashtra_private.offers set created_at=now()-interval '2 days',expires_at=now()-interval '1 day' where id=proposal;
  proposal:=ashtra_private.offer('QA',learner,20,'Tuition only, no other fees included',now()+interval '1 day');
  update ashtra_private.offers set created_at=now()-interval '2 days',expires_at=now()-interval '1 day' where id=proposal;
  begin
   perform ashtra_private.decide('QA',proposal,'admitted');
   raise exception 'Expired decision';
  exception when raise_exception then if sqlerrm<>'Offer inactive or decision invalid' then raise; end if;end;
  insert into ashtra_private.suppressed values ('test-phase3@example.invalid','QA',now());
  begin
   update public.ashtra_messages set status='approved',approved_at=now(),approved_by='QA' where lead_id=learner and status='draft' and recipient='test-phase3@example.invalid';
   raise exception 'Suppression failed';
  exception when raise_exception then if sqlerrm<>'Suppressed recipient' then raise; end if;end;
  raise exception using errcode='Z0001',message='Roll back synthetic case';
 exception when sqlstate 'Z0001' then null;
 end;
 if exists(select 1 from public.ashtra_leads where id=learner) then raise exception 'Rollback failed'; end if;
end $test$;
