-- Runs only against the disposable PostgreSQL database started by
-- postgres-acceptance.mjs. All IDs and contacts are synthetic.
INSERT INTO public.ashtra_leads
  (id, external_submission_id, source, full_name, email, consent_privacy)
SELECT ('20000000-0000-4000-8000-' || pg_catalog.lpad(n::text, 12, '0'))::uuid,
       ('40000000-0000-4000-8000-' || pg_catalog.lpad(n::text, 12, '0'))::uuid,
       'contact', 'Synthetic Student ' || n,
       'student-' || n || '@example.invalid', true
  FROM pg_catalog.generate_series(1, 40) AS n;

INSERT INTO ashtra_school.teachers
  (id, school, slug, display_name, active, rate_currency, rate_cents)
VALUES
  ('10000000-0000-4000-8000-000000000001', 'english', 'synthetic-one', 'Synthetic Teacher One', true, 'USD', 2500),
  ('10000000-0000-4000-8000-000000000002', 'english', 'synthetic-two', 'Synthetic Teacher Two', true, 'USD', 2500);
INSERT INTO ashtra_school.teacher_programmes (teacher_id, programme_key)
VALUES
  ('10000000-0000-4000-8000-000000000001', 'synthetic-general'),
  ('10000000-0000-4000-8000-000000000002', 'synthetic-general');
INSERT INTO ashtra_school.teacher_weekly_availability
  (teacher_id, weekday, opens_at, closes_at)
SELECT t.id, d.weekday, time '07:00',
       CASE WHEN d.weekday = 3 THEN time '13:00' ELSE time '18:00' END
  FROM ashtra_school.teachers t
 CROSS JOIN pg_catalog.generate_series(1, 5) AS d(weekday);

DO $acceptance$
DECLARE
  teacher_one constant uuid := '10000000-0000-4000-8000-000000000001';
  teacher_two constant uuid := '10000000-0000-4000-8000-000000000002';
  student_one constant uuid := '20000000-0000-4000-8000-000000000001';
  local_today date := (pg_catalog.clock_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date;
  next_weekday date;
  next_full_day date;
  next_wednesday date;
  next_saturday date;
  next_sunday date;
  starts_at timestamptz;
  booking ashtra_school.lesson_reservations;
  same_request ashtra_school.lesson_reservations;
  caught boolean;
  expires integer;
  rls_enabled boolean;
  first_hold record;
  retry_hold record;
  lesson_fields jsonb := pg_catalog.jsonb_build_object(
    'topic', 'lesson', 'privacy-consent', 'Yes', 'meeting-language', 'en',
    'programme', 'synthetic-general', 'full-name', 'Synthetic First Booking',
    'email', 'first-booking@example.invalid');
BEGIN
  SELECT local_today + offset_days INTO next_weekday
    FROM pg_catalog.generate_series(1, 14) AS days(offset_days)
   WHERE pg_catalog.date_part('isodow', local_today + offset_days) BETWEEN 1 AND 5
   ORDER BY offset_days LIMIT 1;
  SELECT local_today + offset_days INTO next_wednesday
    FROM pg_catalog.generate_series(1, 14) AS days(offset_days)
   WHERE pg_catalog.date_part('isodow', local_today + offset_days) = 3
   ORDER BY offset_days LIMIT 1;
  SELECT local_today + offset_days INTO next_full_day
    FROM pg_catalog.generate_series(1, 14) AS days(offset_days)
   WHERE pg_catalog.date_part('isodow', local_today + offset_days) IN (1, 2, 4, 5)
   ORDER BY offset_days LIMIT 1;
  SELECT local_today + offset_days INTO next_saturday
    FROM pg_catalog.generate_series(1, 14) AS days(offset_days)
   WHERE pg_catalog.date_part('isodow', local_today + offset_days) = 6
   ORDER BY offset_days LIMIT 1;
  SELECT local_today + offset_days INTO next_sunday
    FROM pg_catalog.generate_series(1, 14) AS days(offset_days)
   WHERE pg_catalog.date_part('isodow', local_today + offset_days) = 7
   ORDER BY offset_days LIMIT 1;

  starts_at := (next_weekday + time '10:00') AT TIME ZONE 'America/Sao_Paulo';
  booking := ashtra_school.reserve_lesson(
    '30000000-0000-4000-8000-000000000001', student_one, teacher_one,
    'synthetic-general', starts_at);
  IF booking.status <> 'held' OR booking.ends_at <> starts_at + interval '60 minutes' THEN
    RAISE EXCEPTION 'Initial hold or one-hour duration failed';
  END IF;
  same_request := ashtra_school.reserve_lesson(
    '30000000-0000-4000-8000-000000000001', student_one, teacher_one,
    'synthetic-general', starts_at);
  IF same_request.request_id <> booking.request_id OR same_request.created_at <> booking.created_at THEN
    RAISE EXCEPTION 'Idempotent retry created another reservation';
  END IF;

  caught := false;
  BEGIN
    PERFORM ashtra_school.reserve_lesson(
      '30000000-0000-4000-8000-000000000001', student_one, teacher_one,
      'synthetic-general', starts_at + interval '1 hour');
  EXCEPTION WHEN SQLSTATE '22023' THEN caught := true;
  END;
  IF NOT caught THEN RAISE EXCEPTION 'Changed retry payload was accepted'; END IF;

  caught := false;
  BEGIN
    PERFORM ashtra_school.reserve_lesson(
      '30000000-0000-4000-8000-000000000002',
      '20000000-0000-4000-8000-000000000002', teacher_one,
      'synthetic-general', starts_at);
  EXCEPTION WHEN exclusion_violation THEN caught := true;
  END;
  IF NOT caught THEN RAISE EXCEPTION 'Teacher overlap was accepted'; END IF;

  caught := false;
  BEGIN
    PERFORM ashtra_school.reserve_lesson(
      '30000000-0000-4000-8000-000000000003', student_one, teacher_two,
      'synthetic-general', starts_at);
  EXCEPTION WHEN exclusion_violation THEN caught := true;
  END;
  IF NOT caught THEN RAISE EXCEPTION 'Student overlap was accepted'; END IF;

  caught := false;
  BEGIN
    PERFORM ashtra_school.reserve_lesson(
      '30000000-0000-4000-8000-000000000004',
      '20000000-0000-4000-8000-000000000005', teacher_one,
      'synthetic-general', (next_wednesday + time '13:00') AT TIME ZONE 'America/Sao_Paulo');
  EXCEPTION WHEN SQLSTATE '22023' THEN caught := true;
  END;
  IF NOT caught THEN RAISE EXCEPTION 'Wednesday afternoon booking was accepted'; END IF;

  caught := false;
  BEGIN
    PERFORM ashtra_school.reserve_lesson(
      '30000000-0000-4000-8000-000000000005',
      '20000000-0000-4000-8000-000000000006', teacher_one,
      'synthetic-general', (next_sunday + time '08:00') AT TIME ZONE 'America/Sao_Paulo');
  EXCEPTION WHEN SQLSTATE '22023' THEN caught := true;
  END;
  IF NOT caught THEN RAISE EXCEPTION 'Sunday booking without an exception was accepted'; END IF;

  INSERT INTO ashtra_school.teacher_exceptions
    (teacher_id, kind, starts_at, ends_at, reason)
  VALUES (teacher_one, 'available',
    (next_saturday + time '08:00') AT TIME ZONE 'America/Sao_Paulo',
    (next_saturday + time '09:00') AT TIME ZONE 'America/Sao_Paulo', 'Synthetic extra slot');
  booking := ashtra_school.reserve_lesson(
    '30000000-0000-4000-8000-000000000006',
    '20000000-0000-4000-8000-000000000007', teacher_one,
    'synthetic-general', (next_saturday + time '08:00') AT TIME ZONE 'America/Sao_Paulo');
  IF booking.status <> 'held' THEN RAISE EXCEPTION 'Added exception did not open a slot'; END IF;

  starts_at := (next_full_day + time '14:00') AT TIME ZONE 'America/Sao_Paulo';
  INSERT INTO ashtra_school.teacher_exceptions
    (teacher_id, kind, starts_at, ends_at, reason)
  VALUES (teacher_one, 'unavailable', starts_at, starts_at + interval '1 hour', 'Synthetic absence');
  caught := false;
  BEGIN
    INSERT INTO ashtra_school.teacher_exceptions
      (teacher_id, kind, starts_at, ends_at, reason)
    VALUES (teacher_one, 'available', starts_at + interval '30 minutes',
            starts_at + interval '90 minutes', 'Synthetic overlapping override');
  EXCEPTION WHEN exclusion_violation THEN caught := true;
  END;
  IF NOT caught THEN RAISE EXCEPTION 'Overlapping availability exceptions were stored'; END IF;
  caught := false;
  BEGIN
    PERFORM ashtra_school.reserve_lesson(
      '30000000-0000-4000-8000-000000000007',
      '20000000-0000-4000-8000-000000000008', teacher_one,
      'synthetic-general', starts_at);
  EXCEPTION WHEN SQLSTATE '22023' THEN caught := true;
  END;
  IF NOT caught THEN RAISE EXCEPTION 'Unavailable exception was ignored'; END IF;

  starts_at := (next_weekday + time '11:00') AT TIME ZONE 'America/Sao_Paulo';
  booking := ashtra_school.reserve_lesson(
    '30000000-0000-4000-8000-000000000008',
    '20000000-0000-4000-8000-000000000003', teacher_one,
    'synthetic-general', starts_at);
  UPDATE ashtra_school.lesson_reservations
     SET expires_at = pg_catalog.clock_timestamp() - interval '1 second'
   WHERE request_id = booking.request_id;
  expires := ashtra_school.expire_lesson_holds();
  IF expires <> 1 THEN RAISE EXCEPTION 'Hold expiry count was %, expected one', expires; END IF;
  IF ashtra_school.expire_lesson_holds() <> 0 THEN RAISE EXCEPTION 'Expiry is not idempotent'; END IF;
  SELECT * INTO booking FROM ashtra_school.lesson_reservations WHERE request_id = booking.request_id;
  IF booking.status <> 'expired' THEN RAISE EXCEPTION 'Expired hold did not release its slot'; END IF;
  booking := ashtra_school.confirm_lesson(booking.request_id, 'synthetic-late-event');
  IF booking.status <> 'expired' OR booking.payment_event_id IS NOT NULL THEN
    RAISE EXCEPTION 'Late payment confirmed an expired slot';
  END IF;

  starts_at := (next_weekday + time '12:00') AT TIME ZONE 'America/Sao_Paulo';
  booking := ashtra_school.reserve_lesson(
    '30000000-0000-4000-8000-000000000009',
    '20000000-0000-4000-8000-000000000004', teacher_one,
    'synthetic-general', starts_at);
  booking := ashtra_school.confirm_lesson(booking.request_id, 'synthetic-paid-event-1');
  IF booking.status <> 'confirmed' OR booking.payment_event_id <> 'synthetic-paid-event-1' THEN
    RAISE EXCEPTION 'Confirmation did not preserve verified event';
  END IF;
  same_request := ashtra_school.confirm_lesson(booking.request_id, 'synthetic-paid-event-1');
  IF same_request.status <> 'confirmed' THEN RAISE EXCEPTION 'Duplicate payment event was not idempotent'; END IF;
  caught := false;
  BEGIN
    PERFORM ashtra_school.confirm_lesson(booking.request_id, 'synthetic-paid-event-2');
  EXCEPTION WHEN SQLSTATE '22023' THEN caught := true;
  END;
  IF NOT caught THEN RAISE EXCEPTION 'A second payment event reconfirmed the lesson'; END IF;

  -- Only a verified service-role intake can atomically create the lead, hold
  -- and opaque checkout handle. The retry is idempotent across all three.
  starts_at := (next_full_day + time '13:00') AT TIME ZONE 'America/Sao_Paulo';
  lesson_fields := lesson_fields || pg_catalog.jsonb_build_object(
    'teacher-id', teacher_one::text, 'programme-key', 'synthetic-general',
    'lesson-start', starts_at);
  PERFORM pg_catalog.set_config('request.jwt.claim.role', 'anon', true);
  caught := false;
  BEGIN
    PERFORM * FROM public.ashtra_create_lesson_hold(
      '50000000-0000-4000-8000-000000000001', 'Synthetic First Booking',
      'first-booking@example.invalid', NULL, false, lesson_fields,
      'https://ash-tra.com', teacher_one, 'synthetic-general', starts_at);
  EXCEPTION WHEN insufficient_privilege THEN caught := true;
  END;
  IF NOT caught THEN RAISE EXCEPTION 'Anonymous lesson intake reached the service RPC'; END IF;

  PERFORM pg_catalog.set_config('request.jwt.claim.role', 'service_role', true);
  SELECT * INTO first_hold FROM public.ashtra_create_lesson_hold(
    '50000000-0000-4000-8000-000000000001', 'Synthetic First Booking',
    'first-booking@example.invalid', NULL, false, lesson_fields,
    'https://ash-tra.com', teacher_one, 'synthetic-general', starts_at);
  IF first_hold.status <> 'held' OR first_hold.reservation_id IS NULL
     OR first_hold.hold_expires_at <= pg_catalog.clock_timestamp() THEN
    RAISE EXCEPTION 'Verified intake did not create an expiring hold';
  END IF;
  SELECT * INTO retry_hold FROM public.ashtra_create_lesson_hold(
    '50000000-0000-4000-8000-000000000001', 'Synthetic First Booking',
    'first-booking@example.invalid', NULL, false, lesson_fields,
    'https://ash-tra.com', teacher_one, 'synthetic-general', starts_at);
  IF retry_hold.reservation_id <> first_hold.reservation_id
     OR retry_hold.hold_expires_at <> first_hold.hold_expires_at
     OR (SELECT count(*) FROM public.ashtra_leads
          WHERE external_submission_id = '50000000-0000-4000-8000-000000000001') <> 1
     OR (SELECT count(*) FROM ashtra_school.checkout_handles
          WHERE request_id = first_hold.reservation_id) <> 1 THEN
    RAISE EXCEPTION 'Verified intake retry duplicated lead, hold, or handle';
  END IF;

  caught := false;
  BEGIN
    PERFORM * FROM public.ashtra_create_lesson_hold(
      '50000000-0000-4000-8000-000000000001', 'Synthetic First Booking',
      'first-booking@example.invalid', NULL, false, lesson_fields,
      'https://ash-tra.com', teacher_one, 'synthetic-general', starts_at + interval '1 hour');
  EXCEPTION WHEN SQLSTATE '22023' THEN caught := true;
  END;
  IF NOT caught THEN RAISE EXCEPTION 'Changed lesson retry was accepted'; END IF;

  caught := false;
  BEGIN
    INSERT INTO ashtra_private.calendar (kind, starts_at, ends_at, staff)
    VALUES ('block', starts_at + interval '30 minutes', starts_at + interval '90 minutes', 'Synthetic Staff');
  EXCEPTION WHEN exclusion_violation THEN caught := true;
  END;
  IF NOT caught THEN RAISE EXCEPTION 'Legacy calendar overlapped an active lesson hold'; END IF;

  starts_at := (next_full_day + time '15:00') AT TIME ZONE 'America/Sao_Paulo';
  INSERT INTO public.ashtra_sessions (starts_at, ends_at, status)
  VALUES (starts_at, starts_at + interval '1 hour', 'planned');
  caught := false;
  BEGIN
    PERFORM ashtra_school.reserve_lesson(
      '30000000-0000-4000-8000-000000000010',
      '20000000-0000-4000-8000-000000000010', teacher_one,
      'synthetic-general', starts_at);
  EXCEPTION WHEN exclusion_violation THEN caught := true;
  END;
  IF NOT caught THEN RAISE EXCEPTION 'School reservation overlapped an existing class session'; END IF;

  SELECT NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'ashtra_school' AND c.relkind = 'r' AND NOT c.relrowsecurity
  ) INTO rls_enabled;
  IF NOT rls_enabled THEN RAISE EXCEPTION 'RLS is not enabled on every table'; END IF;
  IF pg_catalog.has_schema_privilege('anon', 'ashtra_school', 'USAGE')
     OR pg_catalog.has_table_privilege('authenticated', 'ashtra_school.lesson_reservations', 'SELECT')
     OR pg_catalog.has_function_privilege('service_role',
       'ashtra_school.reserve_lesson(uuid,uuid,uuid,text,timestamptz)', 'EXECUTE')
     OR pg_catalog.has_function_privilege('anon',
       'public.ashtra_create_lesson_hold(uuid,text,text,text,boolean,jsonb,text,uuid,text,timestamptz)', 'EXECUTE')
     OR NOT pg_catalog.has_function_privilege('service_role',
       'public.ashtra_create_lesson_hold(uuid,text,text,text,boolean,jsonb,text,uuid,text,timestamptz)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Private schema grants were exposed';
  END IF;
  PERFORM pg_catalog.set_config('request.jwt.claim.role', '', true);
END;
$acceptance$;
