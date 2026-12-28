BEGIN;

ALTER TABLE ashtra_school.lesson_reservations
  ADD COLUMN school text;

UPDATE ashtra_school.lesson_reservations AS reservation
   SET school = teacher.school
  FROM ashtra_school.teachers AS teacher
 WHERE teacher.id = reservation.teacher_id;

ALTER TABLE ashtra_school.lesson_reservations
  ALTER COLUMN school SET NOT NULL,
  ADD CONSTRAINT lesson_reservations_school_check
    CHECK (school IN ('english', 'portuguese'));

CREATE FUNCTION ashtra_school.set_lesson_reservation_school()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  teacher_school text;
BEGIN
  SELECT teacher.school
    INTO teacher_school
    FROM ashtra_school.teachers AS teacher
   WHERE teacher.id = NEW.teacher_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Teacher not found' USING ERRCODE = '23503';
  END IF;
  NEW.school := teacher_school;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION ashtra_school.set_lesson_reservation_school()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER lesson_reservations_set_school
  BEFORE INSERT OR UPDATE OF teacher_id, school
  ON ashtra_school.lesson_reservations
  FOR EACH ROW
  EXECUTE FUNCTION ashtra_school.set_lesson_reservation_school();

ALTER TABLE ashtra_school.lesson_reservations
  ADD CONSTRAINT lesson_reservations_cross_school_no_overlap
  EXCLUDE USING gist (
    school extensions.gist_text_ops WITH <>,
    pg_catalog.tstzrange(starts_at, ends_at, '[)') WITH &&
  ) WHERE (NOT test_only AND status IN ('held', 'confirmed'));

DO $portuguese_approved_configuration$
DECLARE
  selected_teacher_id uuid;
  teacher_timezone text;
  teacher_currency text;
  teacher_rate integer;
BEGIN
  SELECT teacher.id, teacher.timezone, teacher.rate_currency, teacher.rate_cents
    INTO selected_teacher_id, teacher_timezone, teacher_currency, teacher_rate
    FROM ashtra_school.teachers AS teacher
   WHERE teacher.school = 'portuguese'
     AND teacher.slug = 'portuguese-1';

  IF FOUND THEN
    IF teacher_timezone <> 'America/Sao_Paulo'
       OR teacher_currency <> 'USD'
       OR teacher_rate <> 2500 THEN
      RAISE EXCEPTION 'Portuguese teacher configuration differs from the approved timezone or rate';
    END IF;

    IF EXISTS (
      SELECT availability.weekday, availability.opens_at, availability.closes_at
        FROM ashtra_school.teacher_weekly_availability AS availability
       WHERE availability.teacher_id = selected_teacher_id
      EXCEPT
      SELECT day.weekday::smallint, time '07:00', time '17:00'
        FROM pg_catalog.generate_series(1, 5) AS day(weekday)
    ) OR EXISTS (
      SELECT day.weekday::smallint, time '07:00', time '17:00'
        FROM pg_catalog.generate_series(1, 5) AS day(weekday)
      EXCEPT
      SELECT availability.weekday, availability.opens_at, availability.closes_at
        FROM ashtra_school.teacher_weekly_availability AS availability
       WHERE availability.teacher_id = selected_teacher_id
    ) THEN
      RAISE EXCEPTION 'Portuguese teacher schedule differs from the approved weekday hours';
    END IF;
  END IF;
END;
$portuguese_approved_configuration$;

INSERT INTO ashtra_school.teacher_programmes (teacher_id, programme_key)
SELECT teacher.id, programme.key
  FROM ashtra_school.teachers AS teacher
 CROSS JOIN (VALUES
   ('everyday'),
   ('professional'),
   ('study'),
   ('celpe')
 ) AS programme(key)
 WHERE teacher.school = 'portuguese'
   AND teacher.slug = 'portuguese-1'
ON CONFLICT (teacher_id, programme_key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.ashtra_lesson_availability(
  p_school text DEFAULT NULL,
  p_from date DEFAULT NULL,
  p_days integer DEFAULT 28
)
RETURNS TABLE (
  teacher_id uuid,
  teacher_name text,
  teacher_slug text,
  school text,
  programme_key text,
  price_currency text,
  price_cents integer,
  teacher_timezone text,
  starts_at timestamptz,
  ends_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  local_today date := (pg_catalog.clock_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date;
  first_day date := coalesce(p_from, local_today);
BEGIN
  IF p_school IS NOT NULL AND p_school NOT IN ('english', 'portuguese') THEN
    RAISE EXCEPTION 'Unsupported school' USING ERRCODE = '22023';
  END IF;
  IF p_days IS NULL OR p_days NOT BETWEEN 1 AND 31 THEN
    RAISE EXCEPTION 'Availability window must be 1 to 31 days' USING ERRCODE = '22023';
  END IF;
  IF first_day < local_today OR first_day > local_today + 60 THEN
    RAISE EXCEPTION 'Availability date is outside the allowed window' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  WITH requested_days AS (
    SELECT series.day::date AS local_day
      FROM pg_catalog.generate_series(
        first_day::timestamp,
        (first_day + (p_days - 1))::timestamp,
        interval '1 day'
      ) AS series(day)
  ), weekly_starts AS (
    SELECT t.id AS selected_teacher_id,
           t.display_name AS selected_teacher_name,
           t.slug AS selected_teacher_slug,
           t.school AS selected_school,
           t.rate_currency AS selected_currency,
           t.rate_cents AS selected_price,
           t.timezone AS selected_timezone,
           (d.local_day + a.opens_at + (n.hour_offset * interval '1 hour')) AS local_start
      FROM ashtra_school.teachers AS t
      JOIN ashtra_school.teacher_weekly_availability AS a ON a.teacher_id = t.id
      JOIN requested_days AS d ON pg_catalog.date_part('isodow', d.local_day)::smallint = a.weekday
      CROSS JOIN LATERAL pg_catalog.generate_series(
        0,
        pg_catalog.floor(pg_catalog.date_part('epoch', (a.closes_at - a.opens_at)) / 3600)::integer - 1
      ) AS n(hour_offset)
     WHERE t.active
       AND (p_school IS NULL OR t.school = p_school)
  ), exception_starts AS (
    SELECT t.id AS selected_teacher_id,
           t.display_name AS selected_teacher_name,
           t.slug AS selected_teacher_slug,
           t.school AS selected_school,
           t.rate_currency AS selected_currency,
           t.rate_cents AS selected_price,
           t.timezone AS selected_timezone,
           ((e.starts_at AT TIME ZONE t.timezone) + (n.hour_offset * interval '1 hour')) AS local_start
      FROM ashtra_school.teachers AS t
      JOIN ashtra_school.teacher_exceptions AS e ON e.teacher_id = t.id AND e.kind = 'available'
      CROSS JOIN LATERAL pg_catalog.generate_series(
        0,
        pg_catalog.floor(pg_catalog.date_part('epoch', (e.ends_at - e.starts_at)) / 3600)::integer - 1
      ) AS n(hour_offset)
     WHERE t.active
       AND (p_school IS NULL OR t.school = p_school)
       AND (e.starts_at AT TIME ZONE t.timezone)::date BETWEEN first_day AND first_day + (p_days - 1)
  ), all_starts AS (
    SELECT * FROM weekly_starts
    UNION
    SELECT * FROM exception_starts
  ), slot_instants AS (
    SELECT DISTINCT
           c.selected_teacher_id,
           c.selected_teacher_name,
           c.selected_teacher_slug,
           c.selected_school,
           c.selected_currency,
           c.selected_price,
           c.selected_timezone,
           (c.local_start AT TIME ZONE c.selected_timezone) AS slot_start,
           ((c.local_start + interval '60 minutes') AT TIME ZONE c.selected_timezone) AS slot_end
      FROM all_starts AS c
     WHERE c.local_start = pg_catalog.date_trunc('hour', c.local_start)
       AND (c.local_start AT TIME ZONE c.selected_timezone) > pg_catalog.clock_timestamp() + interval '30 minutes'
       AND (c.local_start AT TIME ZONE c.selected_timezone) <= pg_catalog.clock_timestamp() + interval '60 days'
       AND NOT EXISTS (
         SELECT 1 FROM ashtra_school.teacher_exceptions AS e
          WHERE e.teacher_id = c.selected_teacher_id AND e.kind = 'unavailable'
            AND e.period && pg_catalog.tstzrange(
              (c.local_start AT TIME ZONE c.selected_timezone),
              ((c.local_start + interval '60 minutes') AT TIME ZONE c.selected_timezone), '[)')
       )
       AND NOT EXISTS (
         SELECT 1 FROM ashtra_school.lesson_reservations AS r
          WHERE r.school <> c.selected_school
            AND NOT r.test_only
            AND (r.status = 'confirmed' OR (r.status = 'held' AND r.expires_at > pg_catalog.clock_timestamp()))
            AND pg_catalog.tstzrange(r.starts_at, r.ends_at, '[)') && pg_catalog.tstzrange(
              (c.local_start AT TIME ZONE c.selected_timezone),
              ((c.local_start + interval '60 minutes') AT TIME ZONE c.selected_timezone), '[)')
       )
       AND NOT EXISTS (
         SELECT 1 FROM ashtra_private.calendar AS c0
          WHERE c0.cancelled_at IS NULL
            AND pg_catalog.tstzrange(c0.starts_at, c0.ends_at, '[)') && pg_catalog.tstzrange(
              (c.local_start AT TIME ZONE c.selected_timezone),
              ((c.local_start + interval '60 minutes') AT TIME ZONE c.selected_timezone), '[)')
       )
       AND NOT EXISTS (
         SELECT 1 FROM public.ashtra_sessions AS s
          WHERE s.status <> 'cancelled'
            AND pg_catalog.tstzrange(s.starts_at, s.ends_at, '[)') && pg_catalog.tstzrange(
              (c.local_start AT TIME ZONE c.selected_timezone),
              ((c.local_start + interval '60 minutes') AT TIME ZONE c.selected_timezone), '[)')
       )
  )
  SELECT slot.selected_teacher_id,
         slot.selected_teacher_name,
         slot.selected_teacher_slug,
         slot.selected_school,
         programme.programme_key,
         slot.selected_currency,
         slot.selected_price,
         slot.selected_timezone,
         slot.slot_start,
         slot.slot_end
    FROM slot_instants AS slot
    JOIN ashtra_school.teacher_programmes AS programme
      ON programme.teacher_id = slot.selected_teacher_id
   ORDER BY slot.slot_start, programme.programme_key;
END;
$function$;

COMMIT;
