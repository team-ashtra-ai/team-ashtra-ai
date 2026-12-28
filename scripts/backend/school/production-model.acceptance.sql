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
  (id, school, slug, display_name, active, timezone, rate_currency, rate_cents)
VALUES
  ('10000000-0000-4000-8000-000000000001', 'english', 'synthetic-one', 'Synthetic Teacher One', true, 'America/Sao_Paulo', 'USD', 2500),
  ('10000000-0000-4000-8000-000000000002', 'english', 'synthetic-two', 'Synthetic Teacher Two', true, 'America/Sao_Paulo', 'USD', 2500),
  ('10000000-0000-4000-8000-000000000003', 'portuguese', 'portuguese-1', 'Synthetic Portuguese Record', false, 'America/Sao_Paulo', 'USD', 2500);
INSERT INTO ashtra_school.teacher_programmes (teacher_id, programme_key)
VALUES
  ('10000000-0000-4000-8000-000000000001', 'synthetic-general'),
  ('10000000-0000-4000-8000-000000000002', 'synthetic-general');
INSERT INTO ashtra_school.teacher_weekly_availability
  (teacher_id, weekday, opens_at, closes_at)
SELECT t.id, d.weekday, time '07:00',
       CASE WHEN d.weekday = 3 THEN time '13:00' ELSE time '18:00' END
  FROM ashtra_school.teachers t
 CROSS JOIN pg_catalog.generate_series(1, 5) AS d(weekday)
 WHERE t.slug LIKE 'synthetic-%';
INSERT INTO ashtra_school.teacher_weekly_availability
  (teacher_id, weekday, opens_at, closes_at)
SELECT t.id, d.weekday, time '07:00', time '17:00'
  FROM ashtra_school.teachers AS t
 CROSS JOIN pg_catalog.generate_series(1, 5) AS d(weekday)
 WHERE t.slug = 'portuguese-1';

DO $public_availability$
DECLARE
  local_today date := (pg_catalog.clock_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date;
  week_start date;
  ashlyn uuid;
  first_slot timestamptz;
  available_count integer;
  public_count integer;
  expired_count integer;
BEGIN
  week_start := local_today + 7 + ((8 - pg_catalog.date_part('isodow', local_today)::integer) % 7);
  SELECT id INTO ashlyn FROM ashtra_school.teachers WHERE slug = 'ashlyn';
  IF ashlyn IS NULL OR (SELECT count(*) FROM ashtra_school.teachers WHERE active) <> 3 THEN
    RAISE EXCEPTION 'Only Ashlyn plus the two private synthetic fixtures should be active';
  END IF;
  IF (SELECT count(*) FROM ashtra_school.teacher_programmes WHERE teacher_id = ashlyn) <> 4
     OR (SELECT count(*) FROM ashtra_school.teacher_weekly_availability WHERE teacher_id = ashlyn) <> 5 THEN
    RAISE EXCEPTION 'Ashlyn seed programmes or weekday schedule are incomplete';
  END IF;
  SELECT count(*) INTO available_count
    FROM public.ashtra_lesson_availability('english', week_start, 7) AS slot
   WHERE slot.teacher_id = ashlyn;
  IF available_count <> 200 THEN
    RAISE EXCEPTION 'Expected 50 weekly Ashlyn slots across four programmes, got %', available_count;
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.ashtra_lesson_availability('english', week_start, 7) AS slot
     WHERE slot.teacher_id = ashlyn
       AND slot.starts_at AT TIME ZONE 'America/Sao_Paulo'::text =
           (week_start + 2 + time '13:00')
  ) OR EXISTS (
    SELECT 1 FROM public.ashtra_lesson_availability('english', week_start, 7) AS slot
     WHERE slot.teacher_id = ashlyn
       AND pg_catalog.date_part('isodow', slot.starts_at AT TIME ZONE 'America/Sao_Paulo') IN (6, 7)
  ) THEN
    RAISE EXCEPTION 'The public reader exposed Wednesday afternoon or weekend slots';
  END IF;
  IF EXISTS (SELECT 1 FROM public.ashtra_lesson_availability('portuguese', week_start, 7)) THEN
    RAISE EXCEPTION 'The public reader exposed a Portuguese teacher without an approved record';
  END IF;
  SELECT slot.starts_at INTO first_slot
    FROM public.ashtra_lesson_availability('english', week_start, 7) AS slot
   WHERE slot.teacher_id = ashlyn
   ORDER BY slot.starts_at LIMIT 1;
  PERFORM ashtra_school.reserve_lesson(
    '30000000-0000-4000-8000-000000000099',
    '20000000-0000-4000-8000-000000000040', ashlyn,
    'ielts-preparation', first_slot);
  SELECT count(*) INTO public_count
    FROM public.ashtra_lesson_availability('english', week_start, 7) AS slot
   WHERE slot.teacher_id = ashlyn;
  IF public_count <> 196 THEN
    RAISE EXCEPTION 'A held slot remained public across its four programmes';
  END IF;
  UPDATE ashtra_school.lesson_reservations
     SET expires_at = pg_catalog.clock_timestamp() - interval '1 second'
   WHERE request_id = '30000000-0000-4000-8000-000000000099';
  expired_count := ashtra_school.expire_lesson_holds();
  SELECT count(*) INTO public_count
    FROM public.ashtra_lesson_availability('english', week_start, 7) AS slot
   WHERE slot.teacher_id = ashlyn;
  IF expired_count <> 1 OR public_count <> 200 THEN
    RAISE EXCEPTION 'Expired holds did not release public availability';
  END IF;
  IF NOT pg_catalog.has_function_privilege('anon',
       'public.ashtra_lesson_availability(text,date,integer)', 'EXECUTE')
     OR NOT pg_catalog.has_function_privilege('authenticated',
       'public.ashtra_lesson_availability(text,date,integer)', 'EXECUTE')
     OR pg_catalog.has_schema_privilege('anon', 'ashtra_school', 'USAGE')
     OR pg_catalog.has_table_privilege('anon', 'ashtra_school.teachers', 'SELECT') THEN
    RAISE EXCEPTION 'Public availability grants exposed private tables';
  END IF;
END;
$public_availability$;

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
  test_slot_start timestamptz;
  booking ashtra_school.lesson_reservations;
  same_request ashtra_school.lesson_reservations;
  caught boolean;
  expires integer;
  rls_enabled boolean;
  confirmation_draft_count integer;
  confirmation_payload jsonb;
  confirmation_template text;
  first_hold record;
  retry_hold record;
  checkout_details record;
  checkout_state text;
  available_test_count integer;
  admin_id constant uuid := '90000000-0000-4000-8000-000000000001';
  managed_teacher_id uuid;
  managed_exception_id uuid;
  admin_result jsonb;
  second_fields jsonb;
  lesson_fields jsonb := pg_catalog.jsonb_build_object(
    'topic', 'lesson', 'privacy-consent', 'Yes', 'meeting-language', 'en',
    'programme', 'synthetic-general', 'full-name', 'Synthetic First Booking',
    'email', 'first-booking@example.invalid',
    'preferred-start', '2026-12-26 15:00 America/Sao_Paulo | tz=America/New_York');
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
  test_slot_start := starts_at;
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
  IF NOT (SELECT test_only FROM ashtra_school.lesson_reservations
           WHERE request_id = first_hold.reservation_id) THEN
    RAISE EXCEPTION 'Public lesson intake was not isolated as test-only';
  END IF;
  SELECT count(*) INTO available_test_count
    FROM public.ashtra_lesson_availability('english', next_full_day, 1) AS slot
   WHERE slot.teacher_id = teacher_one AND slot.starts_at = test_slot_start;
  IF available_test_count <> 1 THEN
    RAISE EXCEPTION 'A test hold hid a real public slot';
  END IF;

  SELECT * INTO checkout_details
    FROM public.ashtra_lesson_checkout_details('50000000-0000-4000-8000-000000000001');
  IF checkout_details.reservation_status <> 'held'
     OR checkout_details.student_email <> 'first-booking@example.invalid'
     OR checkout_details.teacher_name <> 'Synthetic Teacher One'
     OR checkout_details.price_currency <> 'USD'
     OR checkout_details.price_cents <> 2500 THEN
    RAISE EXCEPTION 'Protected checkout details did not use database identity and price';
  END IF;
  checkout_state := public.ashtra_bind_lesson_checkout(
    '50000000-0000-4000-8000-000000000001', 'cs_test_syntheticOne', 2500, 'usd');
  IF checkout_state <> 'bound'
     OR public.ashtra_bind_lesson_checkout(
       '50000000-0000-4000-8000-000000000001', 'cs_test_syntheticOne', 2500, 'usd') <> 'bound' THEN
    RAISE EXCEPTION 'Checkout binding did not safely reuse its idempotent session';
  END IF;
  caught := false;
  BEGIN
    PERFORM public.ashtra_bind_lesson_checkout(
      '50000000-0000-4000-8000-000000000001', 'cs_test_otherSession', 3000, 'usd');
  EXCEPTION WHEN SQLSTATE '22023' THEN caught := true;
  END;
  IF NOT caught THEN RAISE EXCEPTION 'Checkout binding accepted a changed session or amount'; END IF;
  caught := false;
  BEGIN
    PERFORM public.ashtra_confirm_lesson_checkout(
      '50000000-0000-4000-8000-000000000001', 'evt_syntheticPaid',
      'cs_test_syntheticOne', 3000, 'usd');
  EXCEPTION WHEN SQLSTATE '22023' THEN caught := true;
  END;
  IF NOT caught THEN RAISE EXCEPTION 'Payment confirmation accepted a changed amount'; END IF;
  IF public.ashtra_confirm_lesson_checkout(
       '50000000-0000-4000-8000-000000000001', 'evt_syntheticPaid',
       'cs_test_syntheticOne', 2500, 'usd') <> 'confirmed'
     OR public.ashtra_lesson_checkout_status('cs_test_syntheticOne') <> 'confirmed'
     OR public.ashtra_confirm_lesson_checkout(
       '50000000-0000-4000-8000-000000000001', 'evt_syntheticPaid',
       'cs_test_syntheticOne', 2500, 'usd') <> 'confirmed' THEN
    RAISE EXCEPTION 'Verified test payment did not confirm idempotently';
  END IF;
  SELECT count(*) INTO confirmation_draft_count
    FROM public.ashtra_messages
   WHERE idempotency_key = 'lesson-confirmation:' || first_hold.reservation_id::text;
  SELECT payload INTO confirmation_payload
    FROM public.ashtra_messages
   WHERE idempotency_key = 'lesson-confirmation:' || first_hold.reservation_id::text;
  SELECT template_key INTO confirmation_template
    FROM public.ashtra_messages
   WHERE idempotency_key = 'lesson-confirmation:' || first_hold.reservation_id::text;
  IF confirmation_draft_count <> 1
     OR (SELECT status FROM public.ashtra_messages
          WHERE idempotency_key = 'lesson-confirmation:' || first_hold.reservation_id::text) <> 'draft'
     OR confirmation_template <> 'lesson_confirmation'
     OR confirmation_payload->>'test_only' <> 'true'
     OR confirmation_payload->>'timezone' <> 'America/New_York'
     OR confirmation_payload->>'checkout_amount_cents' <> '2500'
     OR confirmation_payload->>'subject' NOT LIKE '[TEST ONLY]%'
     OR confirmation_payload->>'text' NOT LIKE '%No real lesson was reserved%' THEN
    RAISE EXCEPTION 'Verified test payment did not create one safe, local-time draft';
  END IF;
  SELECT count(*) INTO available_test_count
    FROM public.ashtra_lesson_availability('english', next_full_day, 1) AS slot
   WHERE slot.teacher_id = teacher_one AND slot.starts_at = test_slot_start;
  IF available_test_count <> 1 THEN
    RAISE EXCEPTION 'A confirmed test payment hid a real public slot';
  END IF;
  booking := ashtra_school.reserve_lesson(
    '70000000-0000-4000-8000-000000000001', student_one, teacher_one,
    'synthetic-general', test_slot_start);
  IF booking.test_only OR booking.status <> 'held' THEN
    RAISE EXCEPTION 'A real reservation could not overlap an isolated test reservation';
  END IF;
  SELECT count(*) INTO available_test_count
    FROM public.ashtra_lesson_availability('english', next_full_day, 1) AS slot
   WHERE slot.teacher_id = teacher_one AND slot.starts_at = test_slot_start;
  IF available_test_count <> 0 THEN
    RAISE EXCEPTION 'A real hold did not hide the public slot after an isolated test booking';
  END IF;

  second_fields := lesson_fields || pg_catalog.jsonb_build_object(
    'full-name', 'Synthetic Second Booking', 'email', 'second-booking@example.invalid',
    'teacher-id', teacher_two::text, 'programme-key', 'synthetic-general',
    'lesson-start', starts_at);
  SELECT * INTO retry_hold FROM public.ashtra_create_lesson_hold(
    '50000000-0000-4000-8000-000000000002', 'Synthetic Second Booking',
    'second-booking@example.invalid', NULL, false, second_fields,
    'https://ash-tra.com', teacher_two, 'synthetic-general', starts_at);
  IF retry_hold.status <> 'held' OR public.ashtra_bind_lesson_checkout(
       '50000000-0000-4000-8000-000000000002', 'cs_test_syntheticTwo', 2500, 'usd') <> 'bound' THEN
    RAISE EXCEPTION 'Second synthetic checkout did not bind';
  END IF;
  UPDATE ashtra_school.lesson_reservations
     SET expires_at = pg_catalog.clock_timestamp() - interval '1 second'
   WHERE request_id = retry_hold.reservation_id;
  IF public.ashtra_confirm_lesson_checkout(
       '50000000-0000-4000-8000-000000000002', 'evt_syntheticLate',
       'cs_test_syntheticTwo', 2500, 'usd') <> 'expired'
     OR public.ashtra_lesson_checkout_status('cs_test_syntheticTwo') <> 'expired' THEN
    RAISE EXCEPTION 'Late payment confirmed an expired checkout hold';
  END IF;
  IF EXISTS (SELECT 1 FROM public.ashtra_messages
              WHERE idempotency_key = 'lesson-confirmation:' || retry_hold.reservation_id::text) THEN
    RAISE EXCEPTION 'An expired late payment created a lesson confirmation draft';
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
  WITH fixture AS (
    INSERT INTO public.ashtra_courses(title) VALUES ('Synthetic course') RETURNING id
  )
  INSERT INTO public.ashtra_sessions (course_id,session_number,starts_at,ends_at,status)
  VALUES ((select id from fixture),1,starts_at,starts_at + interval '1 hour','planned');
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
     OR pg_catalog.has_table_privilege('anon', 'ashtra_school.school_admins', 'SELECT')
     OR pg_catalog.has_table_privilege('service_role', 'ashtra_school.school_admins', 'SELECT')
     OR NOT pg_catalog.has_table_privilege('authenticated', 'ashtra_school.school_admins', 'SELECT')
     OR pg_catalog.has_table_privilege('anon', 'ashtra_school.teachers', 'SELECT')
     OR pg_catalog.has_table_privilege('service_role', 'ashtra_school.teachers', 'SELECT')
     OR NOT pg_catalog.has_table_privilege('authenticated', 'ashtra_school.teachers', 'SELECT')
     OR pg_catalog.has_function_privilege('service_role',
       'ashtra_school.reserve_lesson(uuid,uuid,uuid,text,timestamptz)', 'EXECUTE')
     OR pg_catalog.has_function_privilege('anon', 'public.ashtra_school_is_admin()', 'EXECUTE')
     OR pg_catalog.has_function_privilege('service_role', 'public.ashtra_school_is_admin()', 'EXECUTE')
     OR NOT pg_catalog.has_function_privilege('authenticated', 'public.ashtra_school_is_admin()', 'EXECUTE')
     OR pg_catalog.has_function_privilege('anon', 'public.ashtra_school_admin(text,jsonb)', 'EXECUTE')
     OR pg_catalog.has_function_privilege('service_role', 'public.ashtra_school_admin(text,jsonb)', 'EXECUTE')
     OR NOT pg_catalog.has_function_privilege('authenticated', 'public.ashtra_school_admin(text,jsonb)', 'EXECUTE')
     OR pg_catalog.has_function_privilege('anon',
       'public.ashtra_create_lesson_hold(uuid,text,text,text,boolean,jsonb,text,uuid,text,timestamptz)', 'EXECUTE')
     OR pg_catalog.has_function_privilege('anon', 'public.ashtra_lesson_checkout_details(uuid)', 'EXECUTE')
     OR pg_catalog.has_function_privilege('authenticated', 'public.ashtra_bind_lesson_checkout(uuid,text,integer,text)', 'EXECUTE')
     OR pg_catalog.has_function_privilege('anon', 'public.ashtra_confirm_lesson_checkout(uuid,text,text,integer,text)', 'EXECUTE')
     OR pg_catalog.has_function_privilege('anon', 'public.ashtra_expire_lesson_checkout(uuid,text)', 'EXECUTE')
     OR pg_catalog.has_function_privilege('authenticated', 'public.ashtra_lesson_checkout_status(text)', 'EXECUTE')
     OR NOT pg_catalog.has_function_privilege('service_role', 'public.ashtra_lesson_checkout_details(uuid)', 'EXECUTE')
     OR NOT pg_catalog.has_function_privilege('service_role', 'public.ashtra_bind_lesson_checkout(uuid,text,integer,text)', 'EXECUTE')
     OR NOT pg_catalog.has_function_privilege('service_role', 'public.ashtra_confirm_lesson_checkout(uuid,text,text,integer,text)', 'EXECUTE')
     OR NOT pg_catalog.has_function_privilege('service_role', 'public.ashtra_expire_lesson_checkout(uuid,text)', 'EXECUTE')
     OR NOT pg_catalog.has_function_privilege('service_role', 'public.ashtra_lesson_checkout_status(text)', 'EXECUTE')
     OR NOT pg_catalog.has_function_privilege('service_role',
       'public.ashtra_create_lesson_hold(uuid,text,text,text,boolean,jsonb,text,uuid,text,timestamptz)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Private schema grants were exposed';
  END IF;
  IF coalesce((SELECT prosecdef FROM pg_catalog.pg_proc
                WHERE oid = 'public.ashtra_school_admin(text,jsonb)'::regprocedure), true)
     OR (SELECT count(*) FROM pg_catalog.pg_policies
          WHERE schemaname = 'ashtra_school'
            AND policyname IN (
              'school_admin_manage_teachers', 'school_admin_manage_programmes',
              'school_admin_manage_weekly_availability', 'school_admin_manage_exceptions')) <> 4 THEN
    RAISE EXCEPTION 'School administration did not retain invoker rights and admin-only RLS policies';
  END IF;

  PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM pg_catalog.set_config('request.jwt.claim.sub', admin_id::text, true);
  PERFORM pg_catalog.set_config('request.jwt.claims',
    pg_catalog.jsonb_build_object('sub', admin_id, 'iat', 1000)::text, true);
  IF public.ashtra_school_is_admin() THEN
    RAISE EXCEPTION 'A signed-in account without an operator mapping gained school-admin access';
  END IF;
  INSERT INTO auth.users (id, email) VALUES (admin_id, 'synthetic-admin@example.invalid');
  INSERT INTO ashtra_school.school_admins (user_id, since_epoch) VALUES (admin_id, 1000);
  IF NOT public.ashtra_school_is_admin() THEN
    RAISE EXCEPTION 'An explicitly mapped school administrator was denied';
  END IF;
  PERFORM pg_catalog.set_config('request.jwt.claims',
    pg_catalog.jsonb_build_object('sub', admin_id, 'iat', 999)::text, true);
  IF public.ashtra_school_is_admin() THEN
    RAISE EXCEPTION 'A session issued before the admin grant was accepted';
  END IF;
  UPDATE ashtra_school.school_admins SET enabled = false WHERE user_id = admin_id;
  PERFORM pg_catalog.set_config('request.jwt.claims',
    pg_catalog.jsonb_build_object('sub', admin_id, 'iat', 1000)::text, true);
  IF public.ashtra_school_is_admin() THEN
    RAISE EXCEPTION 'A disabled school administrator remained authorised';
  END IF;
  UPDATE ashtra_school.school_admins SET enabled = true WHERE user_id = admin_id;
  admin_result := public.ashtra_school_admin('list', '{}'::jsonb);
  IF pg_catalog.jsonb_array_length(admin_result->'teachers') <> 4 THEN
    RAISE EXCEPTION 'The allowlisted school administrator could not load current teacher configuration';
  END IF;
  admin_result := public.ashtra_school_admin('save_teacher', pg_catalog.jsonb_build_object(
    'school', 'portuguese',
    'slug', 'synthetic-admin-managed',
    'display_name', 'Synthetic Managed Teacher',
    'active', false,
    'rate_currency', 'USD',
    'rate_cents', 2800,
    'programmes', pg_catalog.jsonb_build_array('synthetic-portuguese'),
    'weekly', pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object(
      'weekday', 1, 'opens', '08:00', 'closes', '12:00'))
  ));
  managed_teacher_id := (admin_result->>'id')::uuid;
  IF NOT EXISTS (
    SELECT 1 FROM ashtra_school.teachers
     WHERE id = managed_teacher_id
       AND slug = 'synthetic-admin-managed'
       AND NOT active
       AND rate_cents = 2800
  ) OR NOT EXISTS (
    SELECT 1 FROM ashtra_school.teacher_programmes
     WHERE teacher_id = managed_teacher_id AND programme_key = 'synthetic-portuguese'
  ) OR NOT EXISTS (
    SELECT 1 FROM ashtra_school.teacher_weekly_availability
     WHERE teacher_id = managed_teacher_id AND weekday = 1
       AND opens_at = time '08:00' AND closes_at = time '12:00'
  ) THEN
    RAISE EXCEPTION 'The school-admin RPC did not save the teacher, rate, programme and weekly hours atomically';
  END IF;
  admin_result := public.ashtra_school_admin('add_exception', pg_catalog.jsonb_build_object(
    'teacher_id', managed_teacher_id,
    'kind', 'unavailable',
    'starts_at', pg_catalog.date_trunc('hour', pg_catalog.clock_timestamp() + interval '2 days'),
    'ends_at', pg_catalog.date_trunc('hour', pg_catalog.clock_timestamp() + interval '2 days') + interval '1 hour',
    'reason', 'Synthetic test block'
  ));
  managed_exception_id := (admin_result->>'id')::uuid;
  admin_result := public.ashtra_school_admin('list', '{}'::jsonb);
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.jsonb_array_elements(admin_result->'teachers') AS item(value)
     WHERE value->>'id' = managed_teacher_id::text
       AND pg_catalog.jsonb_array_length(value->'exceptions') = 1
  ) THEN
    RAISE EXCEPTION 'The school-admin RPC did not return the saved availability exception';
  END IF;
  PERFORM public.ashtra_school_admin('delete_exception',
    pg_catalog.jsonb_build_object('id', managed_exception_id));
  caught := false;
  BEGIN
    PERFORM public.ashtra_school_admin('save_teacher', pg_catalog.jsonb_build_object(
      'id', managed_teacher_id,
      'school', 'portuguese',
      'slug', 'synthetic-admin-managed',
      'display_name', 'Synthetic Managed Teacher',
      'active', false,
      'rate_currency', 'USD',
      'rate_cents', 2800,
      'programmes', pg_catalog.jsonb_build_array('synthetic-portuguese'),
      'weekly', pg_catalog.jsonb_build_array(
        pg_catalog.jsonb_build_object('weekday', 1, 'opens', '08:00', 'closes', '11:00'),
        pg_catalog.jsonb_build_object('weekday', 1, 'opens', '10:00', 'closes', '12:00'))
    ));
  EXCEPTION WHEN SQLSTATE '22023' THEN caught := true;
  END;
  IF NOT caught THEN RAISE EXCEPTION 'Overlapping weekly hours were accepted by school administration'; END IF;
  PERFORM pg_catalog.set_config('request.jwt.claim.role', '', true);
END;
$acceptance$;
