-- Default-deny allowlist for school administration. Auth IDs are provisioned
-- by a verified project operator; there is deliberately no self-enrolment RPC.
BEGIN;

CREATE TABLE ashtra_school.school_admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT true,
  since_epoch bigint NOT NULL DEFAULT floor(
    extract(epoch FROM pg_catalog.clock_timestamp())
  )::bigint CHECK (since_epoch >= 0),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp()
);

ALTER TABLE ashtra_school.school_admins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE ashtra_school.school_admins
  FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.ashtra_school_is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
      FROM ashtra_school.school_admins AS admin
     WHERE admin.user_id = auth.uid()
       AND admin.enabled
       AND admin.since_epoch <= coalesce((auth.jwt() ->> 'iat')::bigint, 0)
  );
$function$;

REVOKE ALL ON FUNCTION public.ashtra_school_is_admin()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ashtra_school_is_admin() TO authenticated;

COMMENT ON TABLE ashtra_school.school_admins IS
  'Private operator-managed allowlist for the school administration UI; never self-assigned.';
COMMENT ON FUNCTION public.ashtra_school_is_admin() IS
  'Returns whether the authenticated UUID has an enabled operator-granted school-admin mapping newer than the session issue time.';

COMMIT;
