-- Test-only ledger. No production balance, enrolment or outgoing mail updates.
create table ashtra_private.stripe_config (
 singleton boolean primary key default true check(singleton), enabled boolean not null default false
);
insert into ashtra_private.stripe_config default values;
create table ashtra_private.stripe_trials (
 id uuid primary key, enrollment uuid not null references public.ashtra_enrollments(id),
 cents integer not null check(cents>0), paid integer not null default 0, returned integer not null default 0,
 session_id text unique check(session_id like 'cs_test_%'), intent text unique,
 status text not null default 'pending' check(status in ('pending','open','failed','expired','paid','partial_refund','refunded','cancelled')),
 fiscal_reference text, created timestamptz not null default now(), staff uuid not null,
 check(returned between 0 and paid and paid between 0 and cents)
);
create unique index ashtra_one_test_checkout on ashtra_private.stripe_trials(enrollment) where status in ('pending','open','failed');
create table ashtra_private.stripe_events (
 event_id text primary key, trial uuid not null references ashtra_private.stripe_trials(id),
 kind text not null, paid_delta int not null, returned_delta int not null, received timestamptz default now()
);
create table ashtra_private.test_receipts (
 trial uuid references ashtra_private.stripe_trials(id), event_id text primary key references ashtra_private.stripe_events(event_id),
 template_key text default 'course_notice', status text default 'simulation' check(status='simulation'),payload jsonb not null
);
alter table ashtra_private.stripe_config enable row level security;
alter table ashtra_private.stripe_trials enable row level security;
alter table ashtra_private.stripe_events enable row level security;
alter table ashtra_private.test_receipts enable row level security;
revoke all on all tables in schema ashtra_private from public,anon,authenticated,service_role;

create function public.ashtra_billing(p_lead uuid,p_action text default 'view',p_id uuid default null,
 p_cents integer default null,p_request uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r text:=ashtra_private.authorised(p_lead); is_staff boolean:=r='staff'; total int; paid int; item ashtra_private.stripe_trials;
begin
 if p_lead is null or not exists(select from public.ashtra_leads where id=p_lead and status<>'archived') then raise insufficient_privilege;end if;
 if not (select enabled from ashtra_private.stripe_config where singleton) then return jsonb_build_object('enabled',false);end if;
 if p_action='create' then
  if not is_staff then raise insufficient_privilege;end if;
  select o.tuition_usd*100 into total from public.ashtra_enrollments e join ashtra_private.studies st on st.enrollment=e.id
   join ashtra_private.offers o on o.id=st.offer where e.id=p_id and e.lead_id=p_lead and e.status='active'
   and o.lead_id=e.lead_id and o.decision='admitted' for update of e;
  if not found then raise insufficient_privilege;end if;
  select coalesce(sum(t.paid-t.returned),0) into paid from ashtra_private.stripe_trials t where t.enrollment=p_id;
  if p_cents is null or p_cents<50 or p_cents>total-paid then raise exception 'Invalid instalment';end if;
  insert into ashtra_private.stripe_trials(id,enrollment,cents,staff) values(p_request,p_id,p_cents,auth.uid()) on conflict(id) do nothing;
 elsif p_action='checkout' then
  if is_staff then raise insufficient_privilege;end if;
  select t.* into item from ashtra_private.stripe_trials t join public.ashtra_enrollments e on e.id=t.enrollment
    where e.lead_id=p_lead and e.status='active' and t.id=p_id and t.status in ('pending','open','failed') for update of t;
  if not found then raise insufficient_privilege;end if;
  if item.session_id is null then
    if item.created<now()-interval '20 hours' then raise exception 'Reconcile stale checkout first';end if;
    update ashtra_private.stripe_trials set status='open' where id=p_id;
  end if;
  return jsonb_build_object('trial',item.id,'cents',item.cents,'session',item.session_id);
 elsif p_action='cancel' then
  if not is_staff then raise insufficient_privilege;end if;
  update ashtra_private.stripe_trials t set status='cancelled' from public.ashtra_enrollments e
   where t.id=p_id and e.id=t.enrollment and e.lead_id=p_lead and t.status='pending';
  if not found then raise exception 'Only unstarted trials may be cancelled locally';end if;
 elsif p_action is distinct from 'view' then raise exception 'Unknown action';end if;
 return jsonb_build_object('enabled',true,'courses',coalesce((select jsonb_agg(jsonb_build_object(
   'id',e.id,'title',c.title,'total',o.tuition_usd*100,
   'trials',(select jsonb_agg(jsonb_build_object('id',t.id,'amount',t.cents,'paid',t.paid,'refunded',t.returned,'status',t.status)
    order by t.created desc) from ashtra_private.stripe_trials t where t.enrollment=e.id)))
 from public.ashtra_enrollments e join public.ashtra_courses c on c.id=e.course_id join ashtra_private.studies st on st.enrollment=e.id
 join ashtra_private.offers o on o.id=st.offer where e.lead_id=p_lead and e.status='active'),'[]'));
end $$;
revoke all on function public.ashtra_billing(uuid,text,uuid,integer,uuid) from public,anon,service_role;
grant execute on function public.ashtra_billing(uuid,text,uuid,integer,uuid) to authenticated;

-- Trusted webhook snapshots are verified and refreshed against Stripe before this call.
create function public.ashtra_stripe_event(p_trial uuid,p_event text,p_kind text,p_session text,p_intent text,
 p_currency text,p_total integer,p_paid integer,p_refunded integer)
returns text language plpgsql security definer set search_path='' as $$
declare t ashtra_private.stripe_trials; next_paid int; next_back int; state text; pt boolean;
begin
 select * into t from ashtra_private.stripe_trials where id=p_trial for update;
 if not found or p_event is null or p_event='' or p_kind is null or p_kind not in ('linked','failed','expired','paid','refund')
  or p_currency is distinct from 'usd' or p_total is distinct from t.cents
  or p_session is null or left(p_session,8)<>'cs_test_' or (t.session_id is not null and t.session_id<>p_session)
  or (t.intent is not null and p_intent is not null and t.intent<>p_intent)
  or p_paid is null or p_paid not in (0,t.cents) or p_refunded is null or p_refunded not between 0 and p_paid
  or (p_paid>0 and (p_intent is null or left(p_intent,3)<>'pi_')) or (p_kind in ('paid','refund') and p_paid=0)
  or t.status='cancelled' then raise exception 'Invalid test event';end if;
 if exists(select from ashtra_private.stripe_events where event_id=p_event) then return 'duplicate';end if;
 if t.status='expired' and p_paid>0 then raise exception 'Reconcile expired checkout';end if;
 next_paid:=greatest(t.paid,p_paid);
 next_back:=greatest(t.returned,p_refunded);
 state:=case when next_back=t.cents then 'refunded' when next_back>0 then 'partial_refund'
   when next_paid>0 then 'paid' when t.status='expired' or p_kind='expired' then 'expired'
   when p_kind='failed' or t.status='failed' then 'failed' else 'open' end;
 insert into ashtra_private.stripe_events(event_id,trial,kind,paid_delta,returned_delta)
 values(p_event,t.id,p_kind,next_paid-t.paid,next_back-t.returned);
 update ashtra_private.stripe_trials set paid=next_paid,returned=next_back,status=state,session_id=p_session,
 intent=coalesce(t.intent,p_intent) where id=t.id;
 if next_paid>t.paid or next_back>t.returned then
  select coalesce(l.data->>'meeting-language'='pt-BR',false) into pt from public.ashtra_leads l
   join public.ashtra_enrollments e on e.lead_id=l.id where e.id=t.enrollment;
  insert into ashtra_private.test_receipts(trial,event_id,payload) values(t.id,p_event,jsonb_build_object(
    'subject',case when pt then 'Simulação de pagamento' else 'Test payment summary' end,
    'text',case when pt then 'TESTE · Sem valor fiscal. Saldo pago em USD ' else 'TEST · No fiscal validity. Net paid in USD ' end||
    ((next_paid-next_back)/100.0)::numeric(12,2)::text,'trial',t.id,'status',state));
 end if;
 return state;
end $$;
revoke all on function public.ashtra_stripe_event(uuid,text,text,text,text,text,integer,integer,integer) from public,anon,authenticated;
grant execute on function public.ashtra_stripe_event(uuid,text,text,text,text,text,integer,integer,integer) to service_role;
create view ashtra_private.reconcile_test with (security_invoker=true) as
 select t.id,t.enrollment,t.session_id,t.intent,t.fiscal_reference,t.status,t.cents,t.paid,t.returned,t.paid-t.returned as net_usd_cents,
 coalesce(sum(e.paid_delta),0)=t.paid and coalesce(sum(e.returned_delta),0)=t.returned as consistent
 from ashtra_private.stripe_trials t left join ashtra_private.stripe_events e on e.trial=t.id group by t.id;
revoke all on ashtra_private.reconcile_test from public,anon,authenticated,service_role;

do $tests$
declare lead uuid; member uuid:=gen_random_uuid(); learner uuid:=gen_random_uuid(); c uuid; e uuid; o uuid; trial uuid:=gen_random_uuid(); result jsonb;
begin
 begin
  insert into public.ashtra_leads(external_submission_id,source,email,consent_privacy,data)
   values(gen_random_uuid(),'contact','billing-test@example.invalid',true,'{"programme":"english_with_ashlyn/help"}') returning id into lead;
  insert into ashtra_private.members(uid,role,learner,since_epoch) values(member,'staff',null,0),(learner,'learner',lead,0);
  insert into ashtra_private.ownership values(lead,member);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',member,'iat',100)::text,true);
  update ashtra_private.stripe_config set enabled=true;
  o:=ashtra_private.offer('QA',lead,10,'Test offer for ten hours',now()+interval '1 day');
  perform ashtra_private.decide('QA',o,'admitted');
  insert into public.ashtra_courses(title,status) values('QA','active') returning id into c;
  insert into public.ashtra_enrollments(lead_id,course_id,status) values(lead,c,'active') returning id into e;
  insert into ashtra_private.studies values(o,e);
  perform public.ashtra_billing(lead,'create',e,5000,trial);
  perform public.ashtra_billing(lead,'cancel',trial);
  trial:=gen_random_uuid();
  perform public.ashtra_billing(lead,'create',e,10000,trial);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',learner,'iat',100)::text,true);
  begin perform public.ashtra_billing(lead,'create',e,100,gen_random_uuid());raise exception 'Learner created amount';exception when insufficient_privilege then null;end;
  result:=public.ashtra_billing(lead,'checkout',trial);
  if result->>'cents' is distinct from '10000' then raise exception 'Amount';end if;
  perform public.ashtra_stripe_event(trial,'qa1','linked','cs_test_x',null,'usd',10000,0,0);
  perform public.ashtra_stripe_event(trial,'qa2','failed','cs_test_x',null,'usd',10000,0,0);
  perform public.ashtra_stripe_event(trial,'qa3','paid','cs_test_x','pi_x','usd',10000,10000,0);
  if public.ashtra_stripe_event(trial,'qa3','paid','cs_test_x','pi_x','usd',10000,10000,0)<>'duplicate' then raise exception 'Duplicate';end if;
  perform public.ashtra_stripe_event(trial,'qa4','refund','cs_test_x','pi_x','usd',10000,10000,4000);
  perform public.ashtra_stripe_event(trial,'qa5','paid','cs_test_x','pi_x','usd',10000,10000,0);
  if not exists(select from ashtra_private.reconcile_test where id=trial and net_usd_cents=6000 and consistent) then raise exception 'Partial refund';end if;
  perform public.ashtra_stripe_event(trial,'qa6','refund','cs_test_x','pi_x','usd',10000,10000,10000);
  if not exists(select from ashtra_private.reconcile_test where id=trial and net_usd_cents=0 and consistent) or (select count(*) from ashtra_private.test_receipts t where t.trial=(select id from ashtra_private.stripe_trials where session_id='cs_test_x'))<>3 then raise exception 'Refund';end if;
  raise exception using errcode='Z0005',message='rollback';
 exception when sqlstate 'Z0005' then null;end;
 if exists(select from public.ashtra_leads where id=lead) then raise exception 'Rollback';end if;
end $tests$;
