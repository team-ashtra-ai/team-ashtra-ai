set local lock_timeout='4s';
-- Scope the existing offers, never turn a test checkout into a real one.
alter table ashtra_school.live_offers
 add column audience text not null default 'closed',
 add column controlled_student uuid references public.ashtra_leads(id),
 add column opens_at timestamptz,
 add column closes_at timestamptz,
 add constraint offer_audience check (
   (audience in ('closed','public') and (not enabled or audience='public')
    and controlled_student is null and opens_at is null and closes_at is null)
   or (audience='controlled' and controlled_student is not null and quantity=1
    and opens_at is not null and closes_at is not null and isfinite(opens_at) and isfinite(closes_at)
    and closes_at>opens_at and closes_at<=opens_at+interval '30 minutes')
 );
create unique index one_controlled_offer on ashtra_school.live_offers((true))
 where enabled and audience='controlled';

alter table ashtra_school.package_orders add column controlled_open timestamptz;
create function ashtra_school.offer_access(f ashtra_school.live_offers, learner uuid, order_id uuid)
returns boolean language sql stable set search_path='' as $$
 select f.enabled and ((f.audience='public' and not exists(select from ashtra_school.live_offers c where c.enabled and c.audience='controlled')) or
   (f.audience='controlled' and f.controlled_student=learner
    and statement_timestamp()>=f.opens_at and statement_timestamp()<f.closes_at
    and not exists(select from ashtra_school.live_offers other where other.enabled and other.audience='public')
    and (order_id is null or exists(select from ashtra_school.package_orders o
      where o.id=order_id and not o.test_only and o.student=learner and o.teacher=f.teacher
        and o.quantity=1 and o.controlled_open=f.opens_at and o.created>=f.opens_at and o.created<f.closes_at))))
   and exists(select from ashtra_school.teacher_accounts a where a.teacher_id=f.teacher
     and ashtra_school.hours_status(a.teacher_id,a.account)->>'confirmedAt' is not null)
$$;
revoke all on function ashtra_school.offer_access(ashtra_school.live_offers,uuid,uuid) from public,anon,authenticated;

-- A retry reuses the existing order. A second INSERT in the same window fails
-- even under concurrent transactions. Never interfere with webhook updates.

create unique index one_order_per_controlled_window on ashtra_school.package_orders(controlled_open)
 where controlled_open is not null;
create function ashtra_school.limit_controlled_order() returns trigger
language plpgsql set search_path='' as $limit$
declare offer ashtra_school.live_offers;
begin
 new.controlled_open:=null;
 if not new.test_only then
   select * into strict offer from ashtra_school.live_offers
     where teacher=new.teacher and quantity=new.quantity for share;
   if ashtra_school.offer_access(offer,new.student,null) is not true then raise insufficient_privilege; end if;
   if offer.audience='controlled' then new.controlled_open:=offer.opens_at; end if;
 end if;
 return new;
end
$limit$;
revoke all on function ashtra_school.limit_controlled_order() from public,anon,authenticated;
create trigger limit_controlled_order before insert on ashtra_school.package_orders
 for each row execute function ashtra_school.limit_controlled_order();

-- Keep the normal transaction lock, exact contract checks, webhook and refund paths.
do $patch$
declare
 orders text:=pg_get_functiondef('ashtra_rpc_private.campus_orders(text,jsonb)'::regprocedure);
 checkout text;
 ready text:=pg_get_functiondef('public.ashtra_sales_ready()'::regprocedure);
begin
 select pg_get_functiondef(oid) into strict checkout from pg_proc
 where pronamespace='public'::regnamespace and proname='ashtra_live_pack_checkout';
 orders:=replace(orders,'and f.enabled and','and ashtra_school.offer_access(f,student_id,null) and');
 checkout:=replace(checkout,'f.teacher=o.teacher and f.enabled','f.teacher=o.teacher and ashtra_school.offer_access(f,o.student,o.id)');
 ready:=replace(ready,'where f.enabled and t.active','where ashtra_school.offer_access(f,f.controlled_student,null) and t.active');
 if regexp_count(orders,'offer_access')<>2 or regexp_count(checkout,'offer_access')<>1
  or regexp_count(ready,'offer_access')<>1 then raise exception 'Review current checkout functions'; end if;
 execute orders;
 execute checkout;
 execute ready;
 if exists(select from ashtra_school.live_offers f where f.enabled or ashtra_school.offer_access(f,null,null))
 then raise exception 'Deployment requires closed sales'; end if;
end $patch$;
