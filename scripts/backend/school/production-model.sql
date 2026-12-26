-- STAGING-ONLY model scaffold. This file is not a Supabase migration and has not
-- been applied to the connected ASH-TRA project. Do not deploy it from Cloudflare.
-- Tables are private; future access must go through reviewed, role-aware RPCs.
BEGIN;

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;
CREATE SCHEMA IF NOT EXISTS ashtra_school;
REVOKE ALL ON SCHEMA ashtra_school FROM PUBLIC, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA ashtra_school
  REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA ashtra_school
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE ashtra_school.teachers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school text NOT NULL CHECK (school IN ('english', 'portuguese')),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  display_name text NOT NULL CHECK (length(btrim(display_name)) BETWEEN 2 AND 120),
  active boolean NOT NULL DEFAULT false,
  timezone text NOT NULL DEFAULT 'America/Sao_Paulo'
    CHECK (timezone = 'America/Sao_Paulo'),
  rate_currency text NOT NULL DEFAULT 'USD' CHECK (rate_currency ~ '^[A-Z]{3}$'),
  rate_cents integer NOT NULL CHECK (rate_cents BETWEEN 1 AND 100000000),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE ashtra_school.teacher_programmes (
  teacher_id uuid NOT NULL REFERENCES ashtra_school.teachers(id) ON DELETE RESTRICT,
  programme_key text NOT NULL CHECK (programme_key ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  PRIMARY KEY (teacher_id, programme_key)
);

CREATE TABLE ashtra_school.teacher_weekly_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES ashtra_school.teachers(id) ON DELETE CASCADE,
  weekday smallint NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  opens_at time NOT NULL,
  closes_at time NOT NULL,
  CHECK (opens_at < closes_at),
  UNIQUE (teacher_id, weekday, opens_at, closes_at)
);
CREATE INDEX teacher_weekly_lookup
  ON ashtra_school.teacher_weekly_availability (teacher_id, weekday, opens_at, closes_at);

CREATE TABLE ashtra_school.teacher_exceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES ashtra_school.teachers(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('available', 'unavailable')),
  starts_at timestamptz NOT NULL CHECK (isfinite(starts_at)),
  ends_at timestamptz NOT NULL CHECK (isfinite(ends_at) AND ends_at > starts_at),
  period tstzrange GENERATED ALWAYS AS (tstzrange(starts_at, ends_at, '[)')) STORED,
  reason text CHECK (reason IS NULL OR length(reason) <= 500),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT teacher_exceptions_do_not_overlap
    EXCLUDE USING gist (
      teacher_id extensions.gist_uuid_ops WITH =,
      period WITH &&
    )
);

CREATE TABLE ashtra_school.lesson_reservations (
  request_id uuid PRIMARY KEY,
  student_id uuid NOT NULL REFERENCES public.ashtra_leads(id) ON DELETE RESTRICT,
  teacher_id uuid NOT NULL REFERENCES ashtra_school.teachers(id) ON DELETE RESTRICT,
  programme_key text NOT NULL,
  starts_at timestamptz NOT NULL CHECK (isfinite(starts_at)),
  ends_at timestamptz NOT NULL CHECK (isfinite(ends_at) AND ends_at > starts_at),
  status text NOT NULL DEFAULT 'held' CHECK (status IN ('held', 'confirmed', 'expired')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL DEFAULT (clock_timestamp() + interval '30 minutes'),
  confirmed_at timestamptz,
  payment_event_id text UNIQUE CHECK (payment_event_id IS NULL OR length(payment_event_id) BETWEEN 1 AND 200),
  FOREIGN KEY (teacher_id, programme_key)
    REFERENCES ashtra_school.teacher_programmes(teacher_id, programme_key) ON DELETE RESTRICT,
  CHECK (
    (status = 'confirmed' AND confirmed_at IS NOT NULL AND payment_event_id IS NOT NULL)
    OR (status IN ('held', 'expired') AND confirmed_at IS NULL AND payment_event_id IS NULL)
  ),
  CHECK (ends_at - starts_at = interval '60 minutes'),
  CONSTRAINT lesson_reservations_teacher_no_overlap
    EXCLUDE USING gist (
      teacher_id extensions.gist_uuid_ops WITH =,
      tstzrange(starts_at, ends_at, '[)') WITH &&
    ) WHERE (status IN ('held', 'confirmed')),
  CONSTRAINT lesson_reservations_student_no_overlap
    EXCLUDE USING gist (
      student_id extensions.gist_uuid_ops WITH =,
      tstzrange(starts_at, ends_at, '[)') WITH &&
    ) WHERE (status IN ('held', 'confirmed'))
);
CREATE INDEX lesson_reservations_expiry
  ON ashtra_school.lesson_reservations (expires_at)
  WHERE status = 'held';

ALTER TABLE ashtra_school.teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE ashtra_school.teacher_programmes ENABLE ROW LEVEL SECURITY;
ALTER TABLE ashtra_school.teacher_weekly_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE ashtra_school.teacher_exceptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ashtra_school.lesson_reservations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA ashtra_school FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION ashtra_school.expire_lesson_holds()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  expired_count integer;
BEGIN
  UPDATE ashtra_school.lesson_reservations
     SET status = 'expired'
   WHERE status = 'held'
     AND expires_at <= pg_catalog.clock_timestamp();
  GET DIAGNOSTICS expired_count = ROW_COUNT;
  RETURN expired_count;
END;
$function$;

CREATE FUNCTION ashtra_school.reserve_lesson(
  p_request_id uuid,
  p_student_id uuid,
  p_teacher_id uuid,
  p_programme_key text,
  p_starts_at timestamptz
)
RETURNS ashtra_school.lesson_reservations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  prior ashtra_school.lesson_reservations;
  instructor ashtra_school.teachers;
  local_start timestamp;
  local_end timestamp;
  target_slot tstzrange;
  weekly_match boolean;
  added_match boolean;
  blocked_match boolean;
BEGIN
  IF p_request_id IS NULL OR p_student_id IS NULL OR p_teacher_id IS NULL
     OR p_programme_key IS NULL OR p_starts_at IS NULL THEN
    RAISE EXCEPTION 'Reservation fields are required' USING ERRCODE = '22023';
  END IF;

  PERFORM ashtra_school.expire_lesson_holds();

  SELECT * INTO prior
    FROM ashtra_school.lesson_reservations
   WHERE request_id = p_request_id
   FOR UPDATE;
  IF FOUND THEN
    IF prior.student_id <> p_student_id OR prior.teacher_id <> p_teacher_id
       OR prior.programme_key <> p_programme_key OR prior.starts_at <> p_starts_at THEN
      RAISE EXCEPTION 'Idempotency key reused for a different lesson' USING ERRCODE = '22023';
    END IF;
    RETURN prior;
  END IF;

  SELECT * INTO instructor
    FROM ashtra_school.teachers
   WHERE id = p_teacher_id AND active
   FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Teacher is unavailable' USING ERRCODE = '55000';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM ashtra_school.teacher_programmes
     WHERE teacher_id = p_teacher_id AND programme_key = p_programme_key
  ) THEN
    RAISE EXCEPTION 'Programme is unavailable for this teacher' USING ERRCODE = '22023';
  END IF;

  local_start := p_starts_at AT TIME ZONE instructor.timezone;
  local_end := (p_starts_at + interval '60 minutes') AT TIME ZONE instructor.timezone;
  IF local_start <> pg_catalog.date_trunc('hour', local_start)
     OR local_start::date <> local_end::date
     OR p_starts_at <= pg_catalog.clock_timestamp() + interval '30 minutes'
     OR p_starts_at > pg_catalog.clock_timestamp() + interval '60 days' THEN
    RAISE EXCEPTION 'Choose a valid future one-hour slot' USING ERRCODE = '22023';
  END IF;

  target_slot := pg_catalog.tstzrange(p_starts_at, p_starts_at + interval '60 minutes', '[)');
  SELECT EXISTS (
    SELECT 1 FROM ashtra_school.teacher_weekly_availability a
     WHERE a.teacher_id = p_teacher_id
       AND a.weekday = pg_catalog.date_part('isodow', local_start)::smallint
       AND a.opens_at <= local_start::time
       AND a.closes_at >= local_end::time
  ) INTO weekly_match;
  SELECT EXISTS (
    SELECT 1 FROM ashtra_school.teacher_exceptions e
     WHERE e.teacher_id = p_teacher_id AND e.kind = 'available' AND e.period @> target_slot
  ) INTO added_match;
  SELECT EXISTS (
    SELECT 1 FROM ashtra_school.teacher_exceptions e
     WHERE e.teacher_id = p_teacher_id AND e.kind = 'unavailable' AND e.period && target_slot
  ) INTO blocked_match;
  IF NOT (weekly_match OR added_match) OR blocked_match THEN
    RAISE EXCEPTION 'Outside teaching availability' USING ERRCODE = '22023';
  END IF;

  INSERT INTO ashtra_school.lesson_reservations
    (request_id, student_id, teacher_id, programme_key, starts_at, ends_at)
  VALUES (p_request_id, p_student_id, p_teacher_id, p_programme_key,
          p_starts_at, p_starts_at + interval '60 minutes')
  ON CONFLICT (request_id) DO NOTHING;

  SELECT * INTO prior
    FROM ashtra_school.lesson_reservations
   WHERE request_id = p_request_id
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Reservation could not be stored' USING ERRCODE = 'XX000';
  END IF;
  IF prior.student_id <> p_student_id OR prior.teacher_id <> p_teacher_id
     OR prior.programme_key <> p_programme_key OR prior.starts_at <> p_starts_at THEN
    RAISE EXCEPTION 'Idempotency key reused for a different lesson' USING ERRCODE = '22023';
  END IF;
  RETURN prior;
END;
$function$;

CREATE FUNCTION ashtra_school.confirm_lesson(
  p_request_id uuid,
  p_payment_event_id text
)
RETURNS ashtra_school.lesson_reservations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  booking ashtra_school.lesson_reservations;
BEGIN
  IF p_request_id IS NULL OR p_payment_event_id IS NULL
     OR length(p_payment_event_id) NOT BETWEEN 1 AND 200 THEN
    RAISE EXCEPTION 'Verified payment reference is required' USING ERRCODE = '22023';
  END IF;
  PERFORM ashtra_school.expire_lesson_holds();
  SELECT * INTO booking
    FROM ashtra_school.lesson_reservations
   WHERE request_id = p_request_id
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Reservation unavailable' USING ERRCODE = '55000';
  END IF;
  IF booking.status = 'confirmed' THEN
    IF booking.payment_event_id <> p_payment_event_id THEN
      RAISE EXCEPTION 'Reservation already confirmed by another event' USING ERRCODE = '22023';
    END IF;
    RETURN booking;
  END IF;
  IF booking.status = 'expired' THEN RETURN booking; END IF;
  IF booking.status = 'held' AND booking.expires_at <= pg_catalog.clock_timestamp() THEN
    UPDATE ashtra_school.lesson_reservations
       SET status = 'expired'
     WHERE request_id = p_request_id
     RETURNING * INTO booking;
    RETURN booking;
  END IF;
  IF booking.status <> 'held' THEN
    RAISE EXCEPTION 'Reservation expired or closed' USING ERRCODE = '55000';
  END IF;
  UPDATE ashtra_school.lesson_reservations
     SET status = 'confirmed',
         confirmed_at = pg_catalog.clock_timestamp(),
         payment_event_id = p_payment_event_id
   WHERE request_id = p_request_id
   RETURNING * INTO booking;
  RETURN booking;
END;
$function$;

REVOKE ALL ON FUNCTION ashtra_school.expire_lesson_holds() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION ashtra_school.reserve_lesson(uuid, uuid, uuid, text, timestamptz)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION ashtra_school.confirm_lesson(uuid, text)
  FROM PUBLIC, anon, authenticated, service_role;
COMMIT;
