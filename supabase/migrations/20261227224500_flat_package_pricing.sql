-- Keep every lesson package at the documented per-lesson reference price.
-- Do not apply a volume discount while payment and commercial terms are pending.
begin;
create or replace function ashtra_school.package_unit(rate integer, quantity integer)
returns integer language sql immutable strict set search_path='' as $$
 select case when quantity in (5,10,15,20) and rate>=150 then rate end
$$;
revoke all on function ashtra_school.package_unit(integer,integer) from public,anon,authenticated,service_role;
commit;
