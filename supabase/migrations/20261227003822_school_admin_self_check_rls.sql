-- Let signed-in users read only their own admin mapping. The public RPC can
-- then use invoker rights instead of a SECURITY DEFINER privilege elevation.
BEGIN;

GRANT USAGE ON SCHEMA ashtra_school TO authenticated;
GRANT SELECT ON TABLE ashtra_school.school_admins TO authenticated;
CREATE POLICY school_admins_read_self
  ON ashtra_school.school_admins
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.ashtra_school_is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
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

COMMENT ON FUNCTION public.ashtra_school_is_admin() IS
  'Returns whether the authenticated UUID can read its enabled operator-granted school-admin mapping with a session issued after the grant.';

COMMIT;
