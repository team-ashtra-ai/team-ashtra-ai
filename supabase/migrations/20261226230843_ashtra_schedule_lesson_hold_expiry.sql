-- Mark expired lesson holds closed at one-minute intervals. Availability and
-- reservation writes also check expiry synchronously, so missed cron runs do
-- not keep a slot unavailable.
BEGIN;

DO $schedule$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_available_extensions WHERE name = 'pg_cron'
  ) THEN
    CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
    GRANT USAGE ON SCHEMA cron TO postgres;
    GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA cron TO postgres;
    PERFORM cron.schedule(
      'ashtra-expire-lesson-holds',
      '* * * * *',
      'select ashtra_school.expire_lesson_holds();'
    );
  END IF;
END;
$schedule$;

COMMIT;
