-- Keep school management at invoker rights. Admin-only policies grant the
-- allowed user the minimum table access needed by the authenticated RPC.
BEGIN;

GRANT USAGE ON SCHEMA ashtra_school TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE ashtra_school.teachers,
           ashtra_school.teacher_programmes,
           ashtra_school.teacher_weekly_availability,
           ashtra_school.teacher_exceptions
  TO authenticated;

CREATE POLICY school_admin_manage_teachers
  ON ashtra_school.teachers
  FOR ALL TO authenticated
  USING (public.ashtra_school_is_admin())
  WITH CHECK (public.ashtra_school_is_admin());
CREATE POLICY school_admin_manage_programmes
  ON ashtra_school.teacher_programmes
  FOR ALL TO authenticated
  USING (public.ashtra_school_is_admin())
  WITH CHECK (public.ashtra_school_is_admin());
CREATE POLICY school_admin_manage_weekly_availability
  ON ashtra_school.teacher_weekly_availability
  FOR ALL TO authenticated
  USING (public.ashtra_school_is_admin())
  WITH CHECK (public.ashtra_school_is_admin());
CREATE POLICY school_admin_manage_exceptions
  ON ashtra_school.teacher_exceptions
  FOR ALL TO authenticated
  USING (public.ashtra_school_is_admin())
  WITH CHECK (public.ashtra_school_is_admin());

ALTER FUNCTION public.ashtra_school_admin(text, jsonb) SECURITY INVOKER;

COMMENT ON FUNCTION public.ashtra_school_admin(text, jsonb) IS
  'Invoker-rights school administration RPC. RLS permits teacher configuration access only for operator-allowlisted authenticated users.';

COMMIT;
