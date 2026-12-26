-- Public, read-only lesson discovery for real active teacher records.
-- Only Ashlyn is seeded; no numbered or placeholder profiles are published.
BEGIN;

INSERT INTO ashtra_school.teachers
  (school, slug, display_name, active, timezone, rate_currency, rate_cents)
VALUES
  ('english', 'ashlyn', 'Ashlyn', true, 'America/Sao_Paulo', 'USD', 2500)
ON CONFLICT (slug) DO NOTHING;

DO $verify_ashlyn$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM ashtra_school.teachers
     WHERE slug = 'ashlyn' AND school = 'english' AND display_name = 'Ashlyn'
  ) THEN
    RAISE EXCEPTION 'Ashlyn teacher record conflicts with the public English profile';
  END IF;
END;
$verify_ashlyn$;

WITH ashlyn AS (
  SELECT id FROM ashtra_school.teachers WHERE slug = 'ashlyn'
)
INSERT INTO ashtra_school.teacher_programmes (teacher_id, programme_key)
SELECT ashlyn.id, programme.key
  FROM ashlyn
 CROSS JOIN (VALUES
   ('ielts-preparation'),
   ('academic-english'),
   ('professional-english'),
   ('english-conversation')
 ) AS programme(key)
ON CONFLICT DO NOTHING;

WITH ashlyn AS (
  SELECT id FROM ashtra_school.teachers WHERE slug = 'ashlyn'
)
INSERT INTO ashtra_school.teacher_weekly_availability
  (teacher_id, weekday, opens_at, closes_at)
SELECT ashlyn.id, schedule.weekday, time '07:00', schedule.closes_at
  FROM ashlyn
 CROSS JOIN (VALUES
   (1, time '18:00'), (2, time '18:00'), (3, time '13:00'),
   (4, time '18:00'), (5, time '18:00')
 ) AS schedule(weekday, closes_at)
ON CONFLICT (teacher_id, weekday, opens_at, closes_at) DO NOTHING;

CREATE FUNCTION public.ashtra_lesson_availability(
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
          WHERE r.teacher_id = c.selected_teacher_id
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

REVOKE ALL ON FUNCTION public.ashtra_lesson_availability(text, date, integer)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ashtra_lesson_availability(text, date, integer)
  TO anon, authenticated;

COMMIT;
