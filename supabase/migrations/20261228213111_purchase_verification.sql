-- A check reads the exact bound Stripe session and the latest non-cancelled
-- credit booking. No grants, retries of charges, writes to Google or emails.
begin;
set local lock_timeout='4s';
create table ashtra_school.purchase_checks(
 purchase uuid primary key references ashtra_school.package_orders,
 requested timestamptz not null default now(), claimed timestamptz, checked timestamptz,
 digest text unique, attempt uuid not null default gen_random_uuid(),
 payment text check(payment in ('matched','review','unavailable')),
 calendar text check(calendar in ('matched','review','unavailable','none'))
);
alter table ashtra_school.purchase_checks enable row level security;
revoke all on ashtra_school.purchase_checks from public,anon,authenticated,service_role;

create function ashtra_school.issue_purchase_check(p_order uuid) returns boolean
language plpgsql set search_path='' as $$
declare token text:=encode(extensions.gen_random_bytes(32),'hex'); sandbox boolean;
begin
 select test_only into sandbox from ashtra_school.package_orders
 where id=p_order and paid_at is not null and session_id is not null;
 if not found then return false; end if;
 insert into ashtra_school.purchase_checks as c(purchase,digest)
   values(p_order,encode(sha256(convert_to(token,'UTF8')),'hex'))
 on conflict(purchase) do update set requested=now(),digest=excluded.digest,claimed=null,attempt=excluded.attempt,
   checked=null,payment=null,calendar=null where c.requested<now()-interval '1 minute';
 if not found then return false; end if;
 perform net.http_post(url:='https://girhytnjqizlklfpynkk.supabase.co/functions/v1/lesson-checkout?audit=1'||
   case when sandbox then '' else '&mode=live' end,
   headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer audit_'||token),
   body:='{}'::jsonb,timeout_milliseconds:=45000);
 return true;
end $$;

create function public.ashtra_claim_purchase_check(p_digest text,p_test boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.role() is distinct from 'service_role' then raise insufficient_privilege; end if;
 update ashtra_school.purchase_checks c set digest=null,claimed=now()
 from ashtra_school.package_orders o where c.purchase=o.id and o.test_only=p_test and o.paid_at is not null
  and p_digest ~ '^[0-9a-f]{64}$' and c.digest=p_digest and c.requested>now()-interval '60 seconds'
 returning jsonb_build_object('attempt',c.attempt,'order',o.id,'session',o.session_id,'amount',o.unit_cents*o.quantity,
   'valid',not ashtra_school.payment_review(o.session_id) and
     (select sum(delta) from ashtra_school.credit_events where purchase=o.id and kind='grant')=o.quantity,
   'booking',(select jsonb_build_object('lesson_id',r.lesson_id,'revision',r.revision,'test_only',r.test_only)
     from ashtra_school.credit_events e join ashtra_school.lesson_reservations r on r.lesson_id=e.lesson
     where e.purchase=o.id and e.kind='reserve' and r.status='confirmed' and r.test_only=o.test_only
     order by r.confirmed_at desc limit 1)) into result;
 return coalesce(result,'{}'::jsonb);
end $$;

create function public.ashtra_finish_purchase_check(p_attempt uuid,p_payment text,p_calendar text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if auth.role() is distinct from 'service_role' then raise insufficient_privilege; end if;
 update ashtra_school.purchase_checks set payment=p_payment,calendar=p_calendar,checked=now()
   where attempt=p_attempt and claimed>now()-interval '90 seconds' and checked is null
   and p_payment is not null and p_calendar is not null;
 return found;
end $$;

create function public.ashtra_purchase_check(p_order uuid,p_refresh boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or public.ashtra_school_is_admin() is not true then raise insufficient_privilege; end if;
 if p_refresh then perform ashtra_school.issue_purchase_check(p_order); end if;
 select jsonb_build_object('checked',checked,'payment',payment,'calendar',calendar,
  'state',case when checked is not null then 'done' when requested>now()-interval '90 seconds' then 'pending' else 'retry' end)
 into result from ashtra_school.purchase_checks where purchase=p_order;
 return coalesce(result,'{}'::jsonb);
end $$;
revoke all on function ashtra_school.issue_purchase_check(uuid),public.ashtra_claim_purchase_check(text,boolean),
 public.ashtra_finish_purchase_check(uuid,text,text),public.ashtra_purchase_check(uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.ashtra_claim_purchase_check(text,boolean),
 public.ashtra_finish_purchase_check(uuid,text,text) to service_role;
grant execute on function public.ashtra_purchase_check(uuid,boolean) to authenticated;
notify pgrst,'reload schema';
commit;
