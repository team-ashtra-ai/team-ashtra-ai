-- Enable all ten approved live packages while the independent runtime sales
-- switch remains closed. Teacher activity, rate, programme and schedule checks
-- must still pass before any offer is eligible for checkout.
begin;
set local lock_timeout='4s';

do $guard$
declare
  eligible_offers integer;
begin
  select count(*) into eligible_offers
    from ashtra_school.live_offers f
    join ashtra_school.teachers t on t.id=f.teacher
   where t.active
     and t.rate_currency='USD'
     and t.rate_cents=2500
     and f.unit_cents=t.rate_cents
     and f.terms_version='school-20261229'
     and f.quantity in (1,5,10,15,20)
     and exists(select from ashtra_school.teacher_programmes p where p.teacher_id=t.id)
     and exists(select from ashtra_school.teacher_weekly_availability w where w.teacher_id=t.id);

  if eligible_offers<10 then
    raise exception 'Expected at least ten currently approved and eligible live offers; found %',eligible_offers;
  end if;
  if exists(select from ashtra_school.live_offers where audience='controlled') then
    raise exception 'A controlled acceptance offer exists; review before opening the public catalogue';
  end if;
end
$guard$;

update ashtra_school.live_offers
   set enabled=true,audience='public'
 where quantity in (1,5,10,15,20)
   and unit_cents=2500
   and terms_version='school-20261229'
   and exists(select from ashtra_school.teachers t
     where t.id=live_offers.teacher and t.active
       and t.rate_currency='USD' and t.rate_cents=live_offers.unit_cents
       and exists(select from ashtra_school.teacher_programmes p where p.teacher_id=t.id)
       and exists(select from ashtra_school.teacher_weekly_availability w where w.teacher_id=t.id));

do $verify$
declare eligible_enabled integer; eligible_total integer;
begin
  select count(*) into eligible_total
    from ashtra_school.live_offers f join ashtra_school.teachers t on t.id=f.teacher
   where t.active and t.rate_currency='USD' and t.rate_cents=2500
     and f.unit_cents=t.rate_cents and f.terms_version='school-20261229'
     and f.quantity in (1,5,10,15,20)
     and exists(select from ashtra_school.teacher_programmes p where p.teacher_id=t.id)
     and exists(select from ashtra_school.teacher_weekly_availability w where w.teacher_id=t.id);
  select count(*) into eligible_enabled
    from ashtra_school.live_offers f join ashtra_school.teachers t on t.id=f.teacher
   where t.active and t.rate_currency='USD' and t.rate_cents=2500
     and f.unit_cents=t.rate_cents and f.terms_version='school-20261229'
     and f.quantity in (1,5,10,15,20)
     and exists(select from ashtra_school.teacher_programmes p where p.teacher_id=t.id)
     and exists(select from ashtra_school.teacher_weekly_availability w where w.teacher_id=t.id)
     and f.enabled and f.audience='public';
  if eligible_total<10 or eligible_enabled<>eligible_total then
    raise exception 'All approved offers were not enabled as public offers (% of %)',eligible_enabled,eligible_total;
  end if;
end
$verify$;
commit;
