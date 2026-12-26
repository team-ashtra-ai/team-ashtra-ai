-- Queue an idempotent, bilingual test-only payment preview after a verified
-- test Checkout confirms. The existing operator approval workflow remains the
-- only sender, and its guard rejects every test-only message.
BEGIN;

ALTER TABLE public.ashtra_messages
  ADD COLUMN idempotency_key text,
  ADD CONSTRAINT ashtra_messages_idempotency_key_check
    CHECK (idempotency_key IS NULL OR length(idempotency_key) BETWEEN 1 AND 200),
  ADD CONSTRAINT ashtra_messages_idempotency_key_unique UNIQUE (idempotency_key);

CREATE FUNCTION ashtra_school.queue_lesson_confirmation_draft()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  learner public.ashtra_leads;
  instructor ashtra_school.teachers;
  locale text;
  recipient_zone text;
  timezone_candidate text;
  programme_label text;
  subject_line text;
  message_body text;
  student_time text;
  school_time text;
  checkout_price text;
BEGIN
  IF OLD.status = 'confirmed' OR NEW.status <> 'confirmed'
     OR NEW.stripe_session_id IS NULL OR NEW.checkout_amount_cents IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT * INTO learner FROM public.ashtra_leads WHERE id = NEW.student_id;
  SELECT * INTO instructor FROM ashtra_school.teachers WHERE id = NEW.teacher_id;
  IF NOT FOUND OR learner.id IS NULL THEN
    RAISE LOG 'Lesson confirmation preview skipped for reservation %: linked record missing', NEW.request_id;
    RETURN NEW;
  END IF;

  locale := CASE WHEN learner.data->>'meeting-language' = 'pt-BR' THEN 'pt-BR' ELSE 'en' END;
  timezone_candidate := (pg_catalog.regexp_match(
    coalesce(learner.data->>'preferred-start', ''), '\| tz=([^|]+)$'))[1];
  IF timezone_candidate IS NULL OR NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = timezone_candidate
  ) THEN
    recipient_zone := 'America/Sao_Paulo';
  ELSE
    recipient_zone := timezone_candidate;
  END IF;

  programme_label := CASE NEW.programme_key
    WHEN 'ielts-preparation' THEN CASE locale WHEN 'pt-BR' THEN 'Preparação para o IELTS' ELSE 'IELTS preparation' END
    WHEN 'academic-english' THEN CASE locale WHEN 'pt-BR' THEN 'Inglês acadêmico' ELSE 'Academic English' END
    WHEN 'professional-english' THEN CASE locale WHEN 'pt-BR' THEN 'Inglês profissional' ELSE 'Professional English' END
    WHEN 'english-conversation' THEN CASE locale WHEN 'pt-BR' THEN 'Conversação em inglês' ELSE 'English conversation' END
    ELSE NEW.programme_key
  END;
  student_time := pg_catalog.to_char(NEW.starts_at AT TIME ZONE recipient_zone, 'YYYY-MM-DD HH24:MI') || ' ' || recipient_zone;
  school_time := pg_catalog.to_char(NEW.starts_at AT TIME ZONE instructor.timezone, 'YYYY-MM-DD HH24:MI') || ' ' || instructor.timezone;
  checkout_price := pg_catalog.upper(NEW.checkout_currency) || ' ' ||
    pg_catalog.to_char(NEW.checkout_amount_cents::numeric / 100, 'FM999999990.00');

  IF locale = 'pt-BR' THEN
    subject_line := '[SOMENTE TESTE] Prévia de checkout da aula | ASH-TRA';
    message_body := 'Olá, ' || coalesce(learner.full_name, 'estudante') || E'.\n\n' ||
      'MODO DE TESTE: esta é apenas uma prévia. Nenhuma aula real foi reservada e nenhum pagamento foi cobrado.' || E'\n\n' ||
      'Professor(a): ' || instructor.display_name || E'\n' ||
      'Programa: ' || programme_label || E'\n' ||
      'Horário local: ' || student_time || E'\n' ||
      'Horário da escola: ' || school_time || E'\n' ||
      'Duração: 60 minutos' || E'\n' ||
      'Valor simulado: ' || checkout_price || E'\n\n' ||
      'Esta mensagem permanece como rascunho e não foi enviada.' || E'\n' || 'ASH-TRA';
  ELSE
    subject_line := '[TEST ONLY] Lesson checkout preview | ASH-TRA';
    message_body := 'Hello, ' || coalesce(learner.full_name, 'student') || E'.\n\n' ||
      'TEST MODE: this is a preview only. No real lesson was reserved and no payment was collected.' || E'\n\n' ||
      'Teacher: ' || instructor.display_name || E'\n' ||
      'Programme: ' || programme_label || E'\n' ||
      'Student local time: ' || student_time || E'\n' ||
      'School time: ' || school_time || E'\n' ||
      'Duration: 60 minutes' || E'\n' ||
      'Simulated amount: ' || checkout_price || E'\n\n' ||
      'This message remains a draft and has not been sent.' || E'\n' || 'ASH-TRA';
  END IF;

  INSERT INTO public.ashtra_messages (
    id, lead_id, idempotency_key, channel, category, recipient, template_key, payload, status
  ) VALUES (
    pg_catalog.gen_random_uuid(), learner.id,
    'lesson-confirmation:' || NEW.request_id::text,
    'email', 'transactional', learner.email, 'lesson_confirmation',
    pg_catalog.jsonb_build_object(
      'event', 'lesson_confirmation',
      'test_only', NEW.test_only,
      'reservation_id', NEW.request_id,
      'school', instructor.school,
      'locale', locale,
      'timezone', recipient_zone,
      'starts_at', NEW.starts_at,
      'ends_at', NEW.ends_at,
      'checkout_currency', NEW.checkout_currency,
      'checkout_amount_cents', NEW.checkout_amount_cents,
      'subject', subject_line,
      'text', message_body
    ),
    'draft'
  ) ON CONFLICT (idempotency_key) DO NOTHING;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION ashtra_school.queue_lesson_confirmation_draft()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER ashtra_school_queue_lesson_confirmation_draft
  AFTER UPDATE OF status ON ashtra_school.lesson_reservations
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'confirmed')
  EXECUTE FUNCTION ashtra_school.queue_lesson_confirmation_draft();

COMMENT ON COLUMN public.ashtra_messages.idempotency_key IS
  'Stable event key for retry-safe transactional draft creation; null for legacy messages.';
COMMENT ON FUNCTION ashtra_school.queue_lesson_confirmation_draft() IS
  'Creates a bilingual draft after a verified test lesson checkout. Test-only payloads are rejected by send-approved-email.';

COMMIT;
