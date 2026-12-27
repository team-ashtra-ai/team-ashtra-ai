-- Preserve existing implementations and their auth.uid checks. No table grants.
-- Keep ashtra_rpc_private outside the Data API exposed schema list.
SET LOCAL lock_timeout = '4s';
CREATE SCHEMA ashtra_rpc_private;
REVOKE ALL ON SCHEMA ashtra_rpc_private FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA ashtra_rpc_private TO anon,authenticated;

ALTER FUNCTION public.ashtra_billing(uuid,text,uuid,integer,uuid) SET SCHEMA ashtra_rpc_private;
REVOKE ALL ON FUNCTION ashtra_rpc_private.ashtra_billing(uuid,text,uuid,integer,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION ashtra_rpc_private.ashtra_billing(uuid,text,uuid,integer,uuid) TO authenticated;
CREATE FUNCTION public.ashtra_billing(p_lead uuid, p_action text DEFAULT 'view'::text, p_id uuid DEFAULT NULL::uuid, p_cents integer DEFAULT NULL::integer, p_request uuid DEFAULT NULL::uuid)
RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $rpc$
  SELECT ashtra_rpc_private.ashtra_billing($1,$2,$3,$4,$5);
$rpc$;
REVOKE ALL ON FUNCTION public.ashtra_billing(uuid,text,uuid,integer,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ashtra_billing(uuid,text,uuid,integer,uuid) TO authenticated;

ALTER FUNCTION public.ashtra_campus(text,uuid,jsonb,uuid) SET SCHEMA ashtra_rpc_private;
REVOKE ALL ON FUNCTION ashtra_rpc_private.ashtra_campus(text,uuid,jsonb,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION ashtra_rpc_private.ashtra_campus(text,uuid,jsonb,uuid) TO authenticated;
CREATE FUNCTION public.ashtra_campus(p_action text DEFAULT 'read'::text, p_lead uuid DEFAULT NULL::uuid, p_input jsonb DEFAULT '{}'::jsonb, p_request uuid DEFAULT NULL::uuid)
RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $rpc$
  SELECT ashtra_rpc_private.ashtra_campus($1,$2,$3,$4);
$rpc$;
REVOKE ALL ON FUNCTION public.ashtra_campus(text,uuid,jsonb,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ashtra_campus(text,uuid,jsonb,uuid) TO authenticated;

ALTER FUNCTION public.ashtra_lesson_availability(text,date,integer) SET SCHEMA ashtra_rpc_private;
REVOKE ALL ON FUNCTION ashtra_rpc_private.ashtra_lesson_availability(text,date,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION ashtra_rpc_private.ashtra_lesson_availability(text,date,integer) TO anon,authenticated;
CREATE FUNCTION public.ashtra_lesson_availability(p_school text DEFAULT NULL::text, p_from date DEFAULT NULL::date, p_days integer DEFAULT 28)
RETURNS TABLE(teacher_id uuid, teacher_name text, teacher_slug text, school text, programme_key text, price_currency text, price_cents integer, teacher_timezone text, starts_at timestamp with time zone, ends_at timestamp with time zone)
LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $rpc$
  SELECT * FROM ashtra_rpc_private.ashtra_lesson_availability($1,$2,$3);
$rpc$;
REVOKE ALL ON FUNCTION public.ashtra_lesson_availability(text,date,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ashtra_lesson_availability(text,date,integer) TO anon,authenticated;

DO $check$
BEGIN
 IF EXISTS (SELECT FROM pg_proc WHERE pronamespace='public'::regnamespace
    AND proname IN ('ashtra_billing','ashtra_campus','ashtra_lesson_availability') AND prosecdef)
 OR has_function_privilege('anon','public.ashtra_campus(text,uuid,jsonb,uuid)','execute')
 OR has_function_privilege('anon','public.ashtra_billing(uuid,text,uuid,integer,uuid)','execute')
 THEN RAISE EXCEPTION 'Unexpected RPC privileges'; END IF;
END
$check$;
NOTIFY pgrst, 'reload schema';
