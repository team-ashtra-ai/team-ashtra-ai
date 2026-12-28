BEGIN;

CREATE FUNCTION ashtra_school.require_verified_teacher_signin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.active AND NOT EXISTS (
    SELECT 1
      FROM ashtra_school.teacher_accounts AS account
      JOIN ashtra_private.members AS member
        ON member.uid = account.account
       AND member.enabled
       AND member.role = 'staff'
      JOIN auth.users AS user_record
        ON user_record.id = account.account
       AND user_record.email_confirmed_at IS NOT NULL
       AND user_record.last_sign_in_at > account.granted_at
       AND user_record.deleted_at IS NULL
       AND coalesce(user_record.banned_until, now()) <= now()
     WHERE account.teacher_id = NEW.id
  ) THEN
    RAISE EXCEPTION
      'A teacher needs an enabled, verified staff account and a sign-in after linking before availability can be published'
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION ashtra_school.require_verified_teacher_signin()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER teacher_verified_signin_required
  BEFORE INSERT OR UPDATE ON ashtra_school.teachers
  FOR EACH ROW
  EXECUTE FUNCTION ashtra_school.require_verified_teacher_signin();

COMMIT;
