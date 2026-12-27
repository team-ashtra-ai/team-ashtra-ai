-- Allowlist-gated teacher, programme, price, schedule and exception management.
-- No browser role receives direct access to school data tables.
BEGIN;

CREATE FUNCTION public.ashtra_school_admin(
  p_action text,
  p_input jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_teacher_id uuid;
  exception_id uuid;
  school_name text;
  teacher_slug text;
  teacher_name text;
  currency_code text;
  price_cents integer;
  teacher_active boolean;
  programmes jsonb;
  weekly jsonb;
  interval_row record;
  exception_row ashtra_school.teacher_exceptions;
BEGIN
  IF auth.uid() IS NULL OR NOT public.ashtra_school_is_admin() THEN
    RAISE insufficient_privilege;
  END IF;
  IF p_input IS NULL OR pg_catalog.octet_length(p_input::text) > 32000
     OR pg_catalog.jsonb_typeof(p_input) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Invalid administration request' USING ERRCODE = '22023';
  END IF;

  IF p_action = 'list' THEN
    RETURN pg_catalog.jsonb_build_object(
      'teachers', coalesce((
        SELECT pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'id', teacher.id,
            'school', teacher.school,
            'slug', teacher.slug,
            'display_name', teacher.display_name,
            'active', teacher.active,
            'rate_currency', teacher.rate_currency,
            'rate_cents', teacher.rate_cents,
            'programmes', coalesce((
              SELECT pg_catalog.jsonb_agg(assigned.programme_key ORDER BY assigned.programme_key)
                FROM ashtra_school.teacher_programmes AS assigned
               WHERE assigned.teacher_id = teacher.id
            ), '[]'::jsonb),
            'weekly', coalesce((
              SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                'weekday', availability.weekday,
                'opens', pg_catalog.to_char(availability.opens_at, 'HH24:MI'),
                'closes', pg_catalog.to_char(availability.closes_at, 'HH24:MI')
              ) ORDER BY availability.weekday, availability.opens_at)
                FROM ashtra_school.teacher_weekly_availability AS availability
               WHERE availability.teacher_id = teacher.id
            ), '[]'::jsonb),
            'exceptions', coalesce((
              SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                'id', exception.id,
                'kind', exception.kind,
                'starts_at', exception.starts_at,
                'ends_at', exception.ends_at,
                'reason', exception.reason
              ) ORDER BY exception.starts_at)
                FROM ashtra_school.teacher_exceptions AS exception
               WHERE exception.teacher_id = teacher.id
                 AND exception.ends_at >= pg_catalog.clock_timestamp() - interval '7 days'
            ), '[]'::jsonb)
          ) ORDER BY teacher.school, teacher.display_name, teacher.id
        )
          FROM ashtra_school.teachers AS teacher
      ), '[]'::jsonb)
    );
  END IF;

  IF p_action = 'save_teacher' THEN
    v_teacher_id := nullif(p_input->>'id', '')::uuid;
    school_name := p_input->>'school';
    teacher_slug := pg_catalog.lower(pg_catalog.btrim(p_input->>'slug'));
    teacher_name := pg_catalog.btrim(p_input->>'display_name');
    currency_code := pg_catalog.upper(pg_catalog.btrim(p_input->>'rate_currency'));
    price_cents := (p_input->>'rate_cents')::integer;
    teacher_active := (p_input->>'active')::boolean;
    programmes := p_input->'programmes';
    weekly := p_input->'weekly';

    IF school_name IS NULL OR school_name NOT IN ('english', 'portuguese')
       OR teacher_slug IS NULL OR teacher_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
       OR teacher_name IS NULL OR pg_catalog.length(teacher_name) NOT BETWEEN 2 AND 120
       OR currency_code IS NULL OR currency_code !~ '^[A-Z]{3}$'
       OR price_cents IS NULL OR price_cents NOT BETWEEN 1 AND 100000000
       OR teacher_active IS NULL
       OR pg_catalog.jsonb_typeof(programmes) IS DISTINCT FROM 'array'
       OR pg_catalog.jsonb_typeof(weekly) IS DISTINCT FROM 'array'
       OR pg_catalog.jsonb_array_length(programmes) > 20
       OR pg_catalog.jsonb_array_length(weekly) > 35 THEN
      RAISE EXCEPTION 'Check the teacher profile, price, programmes and weekly hours' USING ERRCODE = '22023';
    END IF;
    IF teacher_active AND pg_catalog.jsonb_array_length(programmes) = 0 THEN
      RAISE EXCEPTION 'An active teacher needs at least one programme' USING ERRCODE = '22023';
    END IF;

    FOR interval_row IN
      SELECT pg_catalog.jsonb_array_elements_text(programmes) AS programme_key
    LOOP
      IF interval_row.programme_key !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' THEN
        RAISE EXCEPTION 'Programme keys must use lowercase letters, numbers and hyphens' USING ERRCODE = '22023';
      END IF;
    END LOOP;

    IF EXISTS (
      SELECT 1
        FROM pg_catalog.jsonb_array_elements(weekly) WITH ORDINALITY AS first_window(value, position)
        JOIN pg_catalog.jsonb_array_elements(weekly) WITH ORDINALITY AS second_window(value, position)
          ON first_window.position < second_window.position
         AND (first_window.value->>'weekday')::smallint = (second_window.value->>'weekday')::smallint
         AND (first_window.value->>'opens')::time < (second_window.value->>'closes')::time
         AND (first_window.value->>'closes')::time > (second_window.value->>'opens')::time
    ) THEN
      RAISE EXCEPTION 'Weekly availability windows cannot overlap' USING ERRCODE = '22023';
    END IF;

    IF v_teacher_id IS NULL THEN
      INSERT INTO ashtra_school.teachers
        (school, slug, display_name, active, rate_currency, rate_cents)
      VALUES
        (school_name, teacher_slug, teacher_name, teacher_active, currency_code, price_cents)
      RETURNING id INTO v_teacher_id;
    ELSE
      UPDATE ashtra_school.teachers
         SET school = school_name,
             slug = teacher_slug,
             display_name = teacher_name,
             active = teacher_active,
             rate_currency = currency_code,
             rate_cents = price_cents,
             updated_at = pg_catalog.clock_timestamp()
       WHERE id = v_teacher_id;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Teacher not found' USING ERRCODE = 'P0002';
      END IF;
    END IF;

    DELETE FROM ashtra_school.teacher_programmes WHERE teacher_id = v_teacher_id;
    INSERT INTO ashtra_school.teacher_programmes (teacher_id, programme_key)
      SELECT v_teacher_id, pg_catalog.jsonb_array_elements_text(programmes);
    DELETE FROM ashtra_school.teacher_weekly_availability WHERE teacher_id = v_teacher_id;
    INSERT INTO ashtra_school.teacher_weekly_availability
      (teacher_id, weekday, opens_at, closes_at)
      SELECT v_teacher_id,
             (schedule_item.value->>'weekday')::smallint,
             (schedule_item.value->>'opens')::time,
             (schedule_item.value->>'closes')::time
        FROM pg_catalog.jsonb_array_elements(weekly) AS schedule_item(value);

    RETURN pg_catalog.jsonb_build_object('id', v_teacher_id, 'saved', true);
  END IF;

  IF p_action = 'add_exception' THEN
    v_teacher_id := (p_input->>'teacher_id')::uuid;
    IF p_input->>'kind' NOT IN ('available', 'unavailable')
       OR NOT EXISTS (SELECT 1 FROM ashtra_school.teachers WHERE id = v_teacher_id) THEN
      RAISE EXCEPTION 'Check the teacher and exception type' USING ERRCODE = '22023';
    END IF;
    INSERT INTO ashtra_school.teacher_exceptions
      (teacher_id, kind, starts_at, ends_at, reason)
    VALUES (
      v_teacher_id,
      p_input->>'kind',
      (p_input->>'starts_at')::timestamptz,
      (p_input->>'ends_at')::timestamptz,
      nullif(pg_catalog.btrim(p_input->>'reason'), '')
    )
    RETURNING * INTO exception_row;
    RETURN pg_catalog.jsonb_build_object('id', exception_row.id, 'saved', true);
  END IF;

  IF p_action = 'delete_exception' THEN
    exception_id := (p_input->>'id')::uuid;
    DELETE FROM ashtra_school.teacher_exceptions WHERE id = exception_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Availability exception not found' USING ERRCODE = 'P0002';
    END IF;
    RETURN pg_catalog.jsonb_build_object('id', exception_id, 'deleted', true);
  END IF;

  RAISE EXCEPTION 'Unsupported school administration action' USING ERRCODE = '22023';
END;
$function$;

REVOKE ALL ON FUNCTION public.ashtra_school_admin(text, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ashtra_school_admin(text, jsonb) TO authenticated;

COMMENT ON FUNCTION public.ashtra_school_admin(text, jsonb) IS
  'Operator-allowlisted teacher, programme, pricing, schedule and exception management; browser roles receive no direct table access.';

COMMIT;
