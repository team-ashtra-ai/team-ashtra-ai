-- Credit redemption does not have a Stripe checkout handle. Persist a job
-- with the reservation, even when the learner closes the tab immediately.
begin;
create table ashtra_school.calendar_jobs(
 lesson uuid primary key references ashtra_school.lesson_reservations(lesson_id),
 revision int not null, state text not null default 'pending' check(state in ('pending','synced','review')),
 attempts int not null default 0, due timestamptz not null default now(),
 issued timestamptz, ticket_digest text, finished timestamptz
);
alter table ashtra_school.calendar_jobs enable row level security;
revoke all on ashtra_school.calendar_jobs from public,anon,authenticated,service_role;
create index calendar_pending on ashtra_school.calendar_jobs(due) where state='pending';

create function ashtra_school.enqueue_credit_calendar() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if (new.status='confirmed' and new.payment_event_id like 'credit/%') or
    (new.cancelled_at is not null and old.payment_event_id like 'credit/%') then
   insert into ashtra_school.calendar_jobs as j(lesson,revision)
    values(new.lesson_id,new.revision)
   on conflict(lesson) do update set revision=excluded.revision,state='pending',attempts=0,
     ticket_digest=null,finished=null,issued=null,
     due=greatest(now(),j.issued+interval '90 seconds')
    where excluded.revision>j.revision;
 end if;
 return new;
end $$;
create trigger credit_calendar_change after update of status,revision on ashtra_school.lesson_reservations
 for each row execute function ashtra_school.enqueue_credit_calendar();

-- One attempt per issued ticket. A lost HTTP response or a failed provider
-- write can be retried without any change to the student's credit balance.
create function ashtra_school.issue_calendar_job(p_lesson uuid) returns text
language plpgsql set search_path='' as $$
declare j ashtra_school.calendar_jobs; secret text;
begin
 select * into j from ashtra_school.calendar_jobs where lesson=p_lesson
   and state='pending' and due<=now() for update skip locked;
 if not found then return null; end if;
 if j.attempts>=6 then
   update ashtra_school.calendar_jobs set state='review',ticket_digest=null where lesson=p_lesson;
   return null;
 end if;
 secret:=encode(extensions.gen_random_bytes(32),'hex');
 update ashtra_school.calendar_jobs set attempts=attempts+1,
    ticket_digest=encode(sha256(convert_to(secret,'UTF8')),'hex'),issued=now(),
    due=now()+make_interval(mins=>least(30,2<<attempts))
  where lesson=p_lesson;
 return secret;
end $$;

create function public.ashtra_claim_calendar_job(p_digest text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare job jsonb;
begin
 if auth.role() is distinct from 'service_role' then raise insufficient_privilege; end if;
 update ashtra_school.calendar_jobs j set ticket_digest=null
   from ashtra_school.lesson_reservations r
   where j.lesson=r.lesson_id and j.revision=r.revision and j.state='pending'
     and p_digest ~ '^[0-9a-f]{64}$' and j.ticket_digest=p_digest and j.issued>=now()-interval '45 seconds'
     and (r.status='confirmed' or r.cancelled_at is not null)
     and exists(select from ashtra_school.credit_events c join ashtra_school.package_orders p on p.id=c.purchase
       where c.lesson=j.lesson and c.kind='reserve' and p.test_only=r.test_only and p.paid_at is not null)
 returning jsonb_build_object('lesson_id',j.lesson,'revision',j.revision) into job;
 return coalesce(job,'{}'::jsonb);
end $$;
create function public.ashtra_finish_calendar_job(p_lesson uuid,p_revision int) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if auth.role() is distinct from 'service_role' then raise insufficient_privilege; end if;
 update ashtra_school.calendar_jobs j set state='synced',finished=now(),ticket_digest=null
 from ashtra_school.lesson_reservations r
 where j.lesson=p_lesson and j.revision=p_revision and r.lesson_id=j.lesson and r.revision=j.revision
   and ((r.cancelled_at is not null and not exists(select from ashtra_school.google_calendar_events e where e.lesson_id=j.lesson))
    or (r.status='confirmed' and exists(select from ashtra_school.google_calendar_events e
        where e.lesson_id=j.lesson and e.synced_revision=j.revision)));
 return found;
end $$;

create function ashtra_school.dispatch_calendar_jobs() returns integer
language plpgsql security definer set search_path='' as $$
declare target uuid; ticket text; n integer:=0;
begin
 for target in select lesson from ashtra_school.calendar_jobs where state='pending' and due<=now()
    order by due limit 10 for update skip locked
 loop
   ticket:=ashtra_school.issue_calendar_job(target);
   if ticket is not null then
     perform net.http_post(url:='https://girhytnjqizlklfpynkk.supabase.co/functions/v1/google-calendar?action=scheduled',
       headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer calendar_'||ticket),
       body:='{}'::jsonb,timeout_milliseconds:=30000);
     n:=n+1;
   end if;
 end loop;
 return n;
end $$;

revoke all on function ashtra_school.enqueue_credit_calendar(),ashtra_school.issue_calendar_job(uuid),
 ashtra_school.dispatch_calendar_jobs(),public.ashtra_claim_calendar_job(text),
 public.ashtra_finish_calendar_job(uuid,int) from public,anon,authenticated,service_role;
grant execute on function public.ashtra_claim_calendar_job(text),public.ashtra_finish_calendar_job(uuid,int) to service_role;

-- Catch already redeemed sandbox lessons if an upgrade occurred mid-session.
insert into ashtra_school.calendar_jobs(lesson,revision)
 select r.lesson_id,r.revision from ashtra_school.lesson_reservations r
 where r.test_only and r.status='confirmed' and r.starts_at>now()
   and exists(select from ashtra_school.credit_events c where c.lesson=r.lesson_id and c.kind='reserve')
   and not exists(select from ashtra_school.google_calendar_events e where e.lesson_id=r.lesson_id and e.synced_revision=r.revision)
 on conflict do nothing;
do $$
begin
 if exists(select from pg_extension where extname='pg_cron') and exists(select from pg_extension where extname='pg_net') then
   perform cron.schedule('ashtra-credit-calendar','* * * * *','select ashtra_school.dispatch_calendar_jobs()');
 end if;
end $$;
notify pgrst,'reload schema';
commit;
