-- Private Google Calendar OAuth credentials, one-use state and event mapping.
-- Browser roles never read OAuth tokens or calendar event identifiers.
BEGIN;

CREATE TABLE ashtra_school.google_calendar_oauth_states (
  state_digest text PRIMARY KEY CHECK (state_digest ~ '^[0-9a-f]{64}$'),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp()
);

CREATE TABLE ashtra_school.google_calendar_connection (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  calendar_id text NOT NULL CHECK (length(calendar_id) BETWEEN 3 AND 255),
  connected_email text NOT NULL CHECK (length(connected_email) BETWEEN 3 AND 254),
  refresh_token text NOT NULL CHECK (length(refresh_token) BETWEEN 20 AND 4096),
  access_token text,
  access_expires_at timestamptz,
  granted_scopes text NOT NULL,
  connected_by uuid NOT NULL REFERENCES auth.users(id),
  connected_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp()
);

CREATE TABLE ashtra_school.google_calendar_events (
  lesson_id uuid PRIMARY KEY REFERENCES ashtra_school.lesson_reservations(lesson_id) ON DELETE CASCADE,
  provider_event_id text NOT NULL UNIQUE CHECK (provider_event_id ~ '^a[0-9a-f]{32}$'),
  synced_revision integer NOT NULL CHECK (synced_revision >= 0),
  synced_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp()
);

ALTER TABLE ashtra_school.google_calendar_oauth_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE ashtra_school.google_calendar_connection ENABLE ROW LEVEL SECURITY;
ALTER TABLE ashtra_school.google_calendar_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ashtra_school.google_calendar_oauth_states,
  ashtra_school.google_calendar_connection,
  ashtra_school.google_calendar_events
  FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.ashtra_google_calendar_private(p_action text, p_input jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  result jsonb;
  target uuid;
  reservation ashtra_school.lesson_reservations;
  learner public.ashtra_leads;
  instructor ashtra_school.teachers;
  mapping ashtra_school.google_calendar_events;
  connection ashtra_school.google_calendar_connection;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    RAISE insufficient_privilege;
  END IF;
  IF p_input IS NULL OR pg_catalog.jsonb_typeof(p_input) IS DISTINCT FROM 'object'
     OR pg_catalog.octet_length(p_input::text) > 12000 THEN
    RAISE EXCEPTION 'Invalid Google Calendar request' USING ERRCODE = '22023';
  END IF;

  IF p_action = 'state_create' THEN
    IF p_input->>'state_digest' !~ '^[0-9a-f]{64}$'
       OR (p_input->>'user_id')::uuid IS NULL THEN
      RAISE EXCEPTION 'Invalid OAuth state' USING ERRCODE = '22023';
    END IF;
    DELETE FROM ashtra_school.google_calendar_oauth_states
     WHERE expires_at <= pg_catalog.clock_timestamp();
    INSERT INTO ashtra_school.google_calendar_oauth_states(state_digest,user_id,expires_at)
    VALUES ((p_input->>'state_digest'),(p_input->>'user_id')::uuid,
      pg_catalog.clock_timestamp() + interval '10 minutes');
    RETURN pg_catalog.jsonb_build_object('created',true);
  ELSIF p_action = 'state_consume' THEN
    DELETE FROM ashtra_school.google_calendar_oauth_states
     WHERE state_digest = p_input->>'state_digest'
       AND expires_at > pg_catalog.clock_timestamp()
    RETURNING user_id INTO target;
    RETURN pg_catalog.jsonb_build_object('user_id',target);
  ELSIF p_action = 'connection_save' THEN
    IF p_input->>'calendar_id' IS DISTINCT FROM 'team.ashtra.ai@gmail.com'
       OR pg_catalog.lower(p_input->>'connected_email') IS DISTINCT FROM 'team.ashtra.ai@gmail.com'
       OR length(coalesce(p_input->>'refresh_token','')) NOT BETWEEN 20 AND 4096
       OR (p_input->>'connected_by') IS NULL THEN
      RAISE EXCEPTION 'Calendar account does not match the approved school calendar' USING ERRCODE = '22023';
    END IF;
    INSERT INTO ashtra_school.google_calendar_connection(
      singleton,calendar_id,connected_email,refresh_token,access_token,access_expires_at,
      granted_scopes,connected_by
    ) VALUES (
      true,p_input->>'calendar_id',pg_catalog.lower(p_input->>'connected_email'),
      p_input->>'refresh_token',p_input->>'access_token',
      (p_input->>'access_expires_at')::timestamptz,
      p_input->>'granted_scopes',(p_input->>'connected_by')::uuid
    ) ON CONFLICT(singleton) DO UPDATE SET
      calendar_id=excluded.calendar_id,
      connected_email=excluded.connected_email,
      refresh_token=excluded.refresh_token,
      access_token=excluded.access_token,
      access_expires_at=excluded.access_expires_at,
      granted_scopes=excluded.granted_scopes,
      connected_by=excluded.connected_by,
      updated_at=pg_catalog.clock_timestamp();
    RETURN pg_catalog.jsonb_build_object('connected',true);
  ELSIF p_action = 'connection_get' THEN
    SELECT * INTO connection FROM ashtra_school.google_calendar_connection WHERE singleton;
    IF NOT FOUND THEN RETURN '{}'::jsonb; END IF;
    RETURN pg_catalog.jsonb_build_object(
      'calendar_id',connection.calendar_id,'connected_email',connection.connected_email,
      'refresh_token',connection.refresh_token,'access_token',connection.access_token,
      'access_expires_at',connection.access_expires_at,'granted_scopes',connection.granted_scopes
    );
  ELSIF p_action = 'connection_access_update' THEN
    UPDATE ashtra_school.google_calendar_connection
       SET access_token=p_input->>'access_token',
           access_expires_at=(p_input->>'access_expires_at')::timestamptz,
           updated_at=pg_catalog.clock_timestamp()
     WHERE singleton;
    RETURN pg_catalog.jsonb_build_object('updated',FOUND);
  ELSIF p_action = 'lesson_get' THEN
    target := nullif(p_input->>'lesson_id','')::uuid;
    IF target IS NULL AND p_input->>'checkout_handle' IS NOT NULL THEN
      SELECT r.lesson_id INTO target
        FROM ashtra_school.checkout_handles h
        JOIN ashtra_school.lesson_reservations r ON r.request_id=h.request_id
       WHERE h.handle_digest=extensions.digest((p_input->>'checkout_handle')::uuid::text,'sha256');
    END IF;
    SELECT * INTO reservation FROM ashtra_school.lesson_reservations WHERE lesson_id=target;
    IF NOT FOUND THEN RETURN '{}'::jsonb; END IF;
    SELECT * INTO learner FROM public.ashtra_leads WHERE id=reservation.student_id;
    SELECT * INTO instructor FROM ashtra_school.teachers WHERE id=reservation.teacher_id;
    SELECT * INTO mapping FROM ashtra_school.google_calendar_events WHERE lesson_id=reservation.lesson_id;
    RETURN pg_catalog.jsonb_build_object(
      'lesson_id',reservation.lesson_id,'revision',reservation.revision,
      'status',reservation.status,'cancelled',reservation.cancelled_at IS NOT NULL,
      'test_only',reservation.test_only,'starts_at',reservation.starts_at,'ends_at',reservation.ends_at,
      'student_email',learner.email,'programme_key',reservation.programme_key,
      'teacher_timezone',instructor.timezone,'provider_event_id',mapping.provider_event_id
    );
  ELSIF p_action = 'event_save' THEN
    INSERT INTO ashtra_school.google_calendar_events(lesson_id,provider_event_id,synced_revision)
    VALUES ((p_input->>'lesson_id')::uuid,p_input->>'provider_event_id',(p_input->>'revision')::integer)
    ON CONFLICT(lesson_id) DO UPDATE SET provider_event_id=excluded.provider_event_id,
      synced_revision=excluded.synced_revision,synced_at=pg_catalog.clock_timestamp();
    RETURN pg_catalog.jsonb_build_object('saved',true);
  ELSIF p_action = 'event_delete' THEN
    DELETE FROM ashtra_school.google_calendar_events WHERE lesson_id=(p_input->>'lesson_id')::uuid;
    RETURN pg_catalog.jsonb_build_object('deleted',true);
  ELSIF p_action = 'status' THEN
    SELECT * INTO connection FROM ashtra_school.google_calendar_connection WHERE singleton;
    RETURN pg_catalog.jsonb_build_object('connected',FOUND,
      'calendar_id',connection.calendar_id,'connected_email',connection.connected_email,
      'updated_at',connection.updated_at);
  END IF;
  RAISE EXCEPTION 'Unsupported Google Calendar action' USING ERRCODE = '22023';
END;
$function$;

REVOKE ALL ON FUNCTION public.ashtra_google_calendar_private(text,jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ashtra_google_calendar_private(text,jsonb) TO service_role;
COMMENT ON FUNCTION public.ashtra_google_calendar_private(text,jsonb) IS
  'Service-role-only Google Calendar OAuth and lesson-event storage. Never expose refresh tokens to browser roles.';

COMMIT;
