-- Bind a Stripe test Checkout Session to a protected lesson hold, then confirm
-- it only from a verified, amount-matched Stripe event.
BEGIN;

ALTER TABLE ashtra_school.lesson_reservations
  ALTER COLUMN expires_at SET DEFAULT (pg_catalog.clock_timestamp() + interval '60 minutes'),
  ADD COLUMN stripe_session_id text,
  ADD COLUMN checkout_amount_cents integer,
  ADD COLUMN checkout_currency text,
  ADD CONSTRAINT lesson_checkout_session_test_only
    CHECK (stripe_session_id IS NULL OR stripe_session_id ~ '^cs_test_[A-Za-z0-9]+$'),
  ADD CONSTRAINT lesson_checkout_values_together
    CHECK (
      (stripe_session_id IS NULL AND checkout_amount_cents IS NULL AND checkout_currency IS NULL)
      OR
      (stripe_session_id IS NOT NULL AND checkout_amount_cents BETWEEN 50 AND 100000000
       AND checkout_currency = 'usd')
    );
CREATE UNIQUE INDEX lesson_checkout_session_unique
  ON ashtra_school.lesson_reservations (stripe_session_id)
  WHERE stripe_session_id IS NOT NULL;

CREATE FUNCTION public.ashtra_lesson_checkout_details(p_checkout_handle uuid)
RETURNS TABLE (
  reservation_status text,
  hold_expires_at timestamptz,
  stripe_session_id text,
  student_email text,
  teacher_name text,
  programme_key text,
  price_currency text,
  price_cents integer,
  starts_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'Service role required' USING ERRCODE = '42501';
  END IF;
  IF p_checkout_handle IS NULL THEN
    RAISE EXCEPTION 'Checkout handle required' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT CASE
           WHEN r.status = 'held' AND r.expires_at <= pg_catalog.clock_timestamp() THEN 'expired'
           ELSE r.status
         END,
         r.expires_at,
         r.stripe_session_id,
         l.email,
         t.display_name,
         r.programme_key,
         coalesce(r.checkout_currency, t.rate_currency),
         coalesce(r.checkout_amount_cents, t.rate_cents),
         r.starts_at
    FROM ashtra_school.checkout_handles AS h
    JOIN ashtra_school.lesson_reservations AS r ON r.request_id = h.request_id
    JOIN ashtra_school.teachers AS t ON t.id = r.teacher_id
    JOIN public.ashtra_leads AS l ON l.id = r.student_id
   WHERE h.handle_digest = extensions.digest(p_checkout_handle::text, 'sha256');
END;
$function$;

CREATE FUNCTION public.ashtra_bind_lesson_checkout(
  p_checkout_handle uuid,
  p_stripe_session_id text,
  p_amount_cents integer,
  p_currency text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  booking ashtra_school.lesson_reservations;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'Service role required' USING ERRCODE = '42501';
  END IF;
  IF p_checkout_handle IS NULL OR p_stripe_session_id IS NULL
     OR p_amount_cents IS NULL OR p_currency IS NULL
     OR p_stripe_session_id !~ '^cs_test_[A-Za-z0-9]+$'
     OR p_amount_cents NOT BETWEEN 50 AND 100000000 OR p_currency <> 'usd' THEN
    RAISE EXCEPTION 'Invalid Stripe test checkout binding' USING ERRCODE = '22023';
  END IF;

  SELECT r.* INTO booking
    FROM ashtra_school.checkout_handles AS h
    JOIN ashtra_school.lesson_reservations AS r ON r.request_id = h.request_id
   WHERE h.handle_digest = extensions.digest(p_checkout_handle::text, 'sha256')
   FOR UPDATE OF r;
  IF NOT FOUND THEN RETURN 'unknown'; END IF;
  IF booking.status = 'confirmed' THEN RETURN 'confirmed'; END IF;
  IF booking.status = 'expired' OR booking.expires_at <= pg_catalog.clock_timestamp() THEN
    UPDATE ashtra_school.lesson_reservations
       SET status = 'expired'
     WHERE request_id = booking.request_id AND status = 'held';
    RETURN 'expired';
  END IF;
  IF booking.status <> 'held' THEN RETURN 'unavailable'; END IF;
  IF booking.stripe_session_id IS NOT NULL THEN
    IF booking.stripe_session_id <> p_stripe_session_id
       OR booking.checkout_amount_cents <> p_amount_cents
       OR booking.checkout_currency <> p_currency THEN
      RAISE EXCEPTION 'Checkout handle is already bound to another session' USING ERRCODE = '22023';
    END IF;
    RETURN 'bound';
  END IF;

  UPDATE ashtra_school.lesson_reservations
     SET stripe_session_id = p_stripe_session_id,
         checkout_amount_cents = p_amount_cents,
         checkout_currency = p_currency
   WHERE request_id = booking.request_id;
  RETURN 'bound';
END;
$function$;

CREATE FUNCTION public.ashtra_confirm_lesson_checkout(
  p_checkout_handle uuid,
  p_event_id text,
  p_stripe_session_id text,
  p_amount_cents integer,
  p_currency text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  booking ashtra_school.lesson_reservations;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'Service role required' USING ERRCODE = '42501';
  END IF;
  IF p_checkout_handle IS NULL OR p_event_id IS NULL OR p_stripe_session_id IS NULL
     OR p_amount_cents IS NULL OR p_currency IS NULL
     OR p_event_id !~ '^evt_[A-Za-z0-9]+$'
     OR p_stripe_session_id !~ '^cs_test_[A-Za-z0-9]+$'
     OR p_amount_cents NOT BETWEEN 50 AND 100000000 OR p_currency <> 'usd' THEN
    RAISE EXCEPTION 'Invalid verified payment details' USING ERRCODE = '22023';
  END IF;

  SELECT r.* INTO booking
    FROM ashtra_school.checkout_handles AS h
    JOIN ashtra_school.lesson_reservations AS r ON r.request_id = h.request_id
   WHERE h.handle_digest = extensions.digest(p_checkout_handle::text, 'sha256')
   FOR UPDATE OF r;
  IF NOT FOUND THEN RETURN 'unknown'; END IF;
  IF booking.stripe_session_id IS DISTINCT FROM p_stripe_session_id
     OR booking.checkout_amount_cents IS DISTINCT FROM p_amount_cents
     OR booking.checkout_currency IS DISTINCT FROM p_currency THEN
    RAISE EXCEPTION 'Payment does not match the lesson checkout' USING ERRCODE = '22023';
  END IF;
  IF booking.status = 'confirmed' THEN
    IF booking.payment_event_id = p_event_id OR booking.stripe_session_id = p_stripe_session_id THEN
      RETURN 'confirmed';
    END IF;
    RAISE EXCEPTION 'Lesson is already confirmed' USING ERRCODE = '22023';
  END IF;
  IF booking.status = 'expired' OR booking.expires_at <= pg_catalog.clock_timestamp() THEN
    UPDATE ashtra_school.lesson_reservations
       SET status = 'expired'
     WHERE request_id = booking.request_id AND status = 'held';
    RETURN 'expired';
  END IF;
  IF booking.status <> 'held' THEN RETURN 'unavailable'; END IF;

  PERFORM ashtra_school.confirm_lesson(booking.request_id, p_event_id);
  RETURN 'confirmed';
END;
$function$;

CREATE FUNCTION public.ashtra_expire_lesson_checkout(
  p_checkout_handle uuid,
  p_stripe_session_id text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  booking ashtra_school.lesson_reservations;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'Service role required' USING ERRCODE = '42501';
  END IF;
  IF p_checkout_handle IS NULL OR p_stripe_session_id IS NULL
     OR p_stripe_session_id !~ '^cs_test_[A-Za-z0-9]+$' THEN
    RAISE EXCEPTION 'Invalid checkout expiry' USING ERRCODE = '22023';
  END IF;
  SELECT r.* INTO booking
    FROM ashtra_school.checkout_handles AS h
    JOIN ashtra_school.lesson_reservations AS r ON r.request_id = h.request_id
   WHERE h.handle_digest = extensions.digest(p_checkout_handle::text, 'sha256')
   FOR UPDATE OF r;
  IF NOT FOUND THEN RETURN 'unknown'; END IF;
  IF booking.status = 'confirmed' THEN RETURN 'confirmed'; END IF;
  IF booking.stripe_session_id <> p_stripe_session_id THEN
    RAISE EXCEPTION 'Checkout session does not match hold' USING ERRCODE = '22023';
  END IF;
  IF booking.status = 'held' THEN
    UPDATE ashtra_school.lesson_reservations
       SET status = 'expired'
     WHERE request_id = booking.request_id AND status = 'held';
  END IF;
  RETURN 'expired';
END;
$function$;

CREATE FUNCTION public.ashtra_lesson_checkout_status(p_stripe_session_id text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  booking ashtra_school.lesson_reservations;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'Service role required' USING ERRCODE = '42501';
  END IF;
  IF p_stripe_session_id !~ '^cs_test_[A-Za-z0-9]+$' THEN RETURN 'unknown'; END IF;
  SELECT r.* INTO booking FROM ashtra_school.lesson_reservations AS r
   WHERE r.stripe_session_id = p_stripe_session_id;
  IF NOT FOUND THEN RETURN 'unknown'; END IF;
  IF booking.status = 'confirmed' THEN RETURN 'confirmed'; END IF;
  IF booking.status = 'expired' OR booking.expires_at <= pg_catalog.clock_timestamp() THEN RETURN 'expired'; END IF;
  RETURN 'pending';
END;
$function$;

REVOKE ALL ON FUNCTION public.ashtra_lesson_checkout_details(uuid)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.ashtra_bind_lesson_checkout(uuid, text, integer, text)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.ashtra_confirm_lesson_checkout(uuid, text, text, integer, text)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.ashtra_expire_lesson_checkout(uuid, text)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.ashtra_lesson_checkout_status(text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ashtra_lesson_checkout_details(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.ashtra_bind_lesson_checkout(uuid, text, integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.ashtra_confirm_lesson_checkout(uuid, text, text, integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.ashtra_expire_lesson_checkout(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.ashtra_lesson_checkout_status(text) TO service_role;

COMMIT;
