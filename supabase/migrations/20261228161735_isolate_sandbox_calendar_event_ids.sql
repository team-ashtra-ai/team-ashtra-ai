-- Sandbox calendar events use a distinct stable provider ID prefix. The
-- original production-only constraint made event creation succeed at Google
-- and then fail while saving the mapping, leaving every retry unconfirmed.
begin;

alter table ashtra_school.google_calendar_events
  drop constraint google_calendar_events_provider_event_id_check,
  add constraint google_calendar_events_provider_event_id_check
    check (provider_event_id ~ '^[at][0-9a-f]{32}$');

create function ashtra_school.validate_calendar_event_environment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare test_event boolean;
begin
  select r.test_only into test_event
  from ashtra_school.lesson_reservations r
  where r.lesson_id = new.lesson_id;

  if not found then
    raise exception 'Calendar lesson does not exist' using errcode = '23503';
  end if;

  if (test_event and new.provider_event_id !~ '^t[0-9a-f]{32}$') or
     (not test_event and new.provider_event_id !~ '^a[0-9a-f]{32}$') then
    raise exception 'Calendar event ID does not match lesson environment' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function ashtra_school.validate_calendar_event_environment()
  from public, anon, authenticated, service_role;
create trigger google_calendar_event_environment
  before insert or update of lesson_id, provider_event_id
  on ashtra_school.google_calendar_events
  for each row execute function ashtra_school.validate_calendar_event_environment();

commit;
