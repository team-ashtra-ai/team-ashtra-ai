BEGIN;

CREATE FUNCTION public.ashtra_campus_progress(p_input jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  actor uuid := auth.uid();
  member_role text;
BEGIN
  IF actor IS NULL
     OR jsonb_typeof(p_input) IS DISTINCT FROM 'object'
     OR length(p_input::text) > 2400 THEN
    RAISE insufficient_privilege;
  END IF;

  SELECT member.role
    INTO member_role
    FROM ashtra_private.members AS member
   WHERE member.uid = actor
     AND member.enabled
     AND member.since_epoch <= coalesce((auth.jwt()->>'iat')::bigint, 0);

  IF member_role IS NULL THEN
    RAISE insufficient_privilege;
  END IF;

  RETURN (
    WITH visible_students AS (
      SELECT member.learner AS student_id
        FROM ashtra_private.members AS member
       WHERE member.uid = actor
         AND member_role = 'learner'
         AND member.learner IS NOT NULL
      UNION
      SELECT reservation.student_id
        FROM ashtra_school.lesson_reservations AS reservation
       WHERE member_role = 'learner'
         AND NOT reservation.test_only
         AND ashtra_school.owns_lead(reservation.student_id)
      UNION
      SELECT reservation.student_id
        FROM ashtra_school.lesson_reservations AS reservation
       WHERE member_role = 'staff'
         AND NOT reservation.test_only
         AND ashtra_school.teaches(reservation.teacher_id)
         AND (reservation.status = 'confirmed' OR reservation.cancelled_at IS NOT NULL)
    ),
    completed_lessons AS (
      SELECT reservation.student_id,
             reservation.lesson_id,
             reservation.starts_at,
             reservation.programme_key,
             CASE WHEN report.published_at IS NOT NULL THEN report.shared_feedback END AS feedback,
             CASE WHEN member_role = 'staff' OR report.published_at IS NOT NULL
                  THEN report.homework END AS homework,
             nullif(btrim(report.submitted), '') IS NOT NULL AS homework_submitted,
             CASE WHEN member_role = 'staff' THEN report.assessment END AS assessment,
             CASE WHEN member_role = 'staff' THEN report.recommendation END AS recommendation
        FROM visible_students AS student
        JOIN ashtra_school.lesson_reservations AS reservation
          ON reservation.student_id = student.student_id
        JOIN ashtra_school.lesson_reports AS report
          ON report.lesson = reservation.lesson_id
       WHERE NOT reservation.test_only
         AND reservation.status = 'confirmed'
         AND reservation.ends_at <= pg_catalog.clock_timestamp()
         AND report.outcome = 'completed'
    ),
    totals AS (
      SELECT student.student_id,
             lead.full_name,
             coalesce(lead.data #>> '{campus_profile,goals}', '') AS goals,
             coalesce(lead.data #>> '{campus_profile,level}', '') AS level,
             coalesce(lead.data #>> '{campus_profile,exam}', '') AS exam,
             coalesce(lead.data #>> '{campus_profile,exam_goal}', '') AS exam_goal,
             count(completed.lesson_id)::integer AS completed_lessons,
             count(completed.lesson_id) FILTER (
               WHERE nullif(btrim(completed.homework), '') IS NOT NULL
             )::integer AS homework_assigned,
             count(completed.lesson_id) FILTER (
               WHERE nullif(btrim(completed.homework), '') IS NOT NULL
                 AND completed.homework_submitted
             )::integer AS homework_submitted,
             count(completed.lesson_id) FILTER (
               WHERE nullif(btrim(completed.feedback), '') IS NOT NULL
             )::integer AS feedback_count,
             max(completed.starts_at) AS last_completed_at
        FROM visible_students AS student
        JOIN public.ashtra_leads AS lead
          ON lead.id = student.student_id
        LEFT JOIN completed_lessons AS completed
          ON completed.student_id = student.student_id
       GROUP BY student.student_id, lead.full_name, lead.data
    ),
    progress AS (
      SELECT total.*,
             jsonb_build_array(
               jsonb_build_object('threshold', 1, 'earned', total.completed_lessons >= 1),
               jsonb_build_object('threshold', 5, 'earned', total.completed_lessons >= 5),
               jsonb_build_object('threshold', 10, 'earned', total.completed_lessons >= 10),
               jsonb_build_object('threshold', 20, 'earned', total.completed_lessons >= 20)
             ) AS achievements,
             coalesce((
               SELECT jsonb_agg(
                 jsonb_build_object(
                   'id', recent.lesson_id,
                   'start', recent.starts_at,
                   'programme', recent.programme_key,
                   'feedback', recent.feedback,
                   'homework', recent.homework,
                   'homeworkSubmitted', recent.homework_submitted
                 ) || CASE WHEN member_role = 'staff'
                           THEN jsonb_build_object(
                             'teacherNotes', jsonb_build_object(
                               'assessment', recent.assessment,
                               'recommendation', recent.recommendation
                             )
                           )
                           ELSE '{}'::jsonb
                      END
                 ORDER BY recent.starts_at DESC, recent.lesson_id DESC
               )
                 FROM (
                   SELECT completed.*
                     FROM completed_lessons AS completed
                    WHERE completed.student_id = total.student_id
                    ORDER BY completed.starts_at DESC, completed.lesson_id DESC
                    LIMIT 8
                 ) AS recent
             ), '[]'::jsonb) AS recent
        FROM totals AS total
    )
    SELECT jsonb_build_object(
      'role', member_role,
      'students', coalesce(
        jsonb_agg(
          jsonb_build_object(
            'id', progress.student_id,
            'name', progress.full_name,
            'goals', progress.goals,
            'level', progress.level,
            'exam', progress.exam,
            'examGoal', progress.exam_goal,
            'completedLessons', progress.completed_lessons,
            'homeworkAssigned', progress.homework_assigned,
            'homeworkSubmitted', progress.homework_submitted,
            'feedbackCount', progress.feedback_count,
            'lastCompletedAt', progress.last_completed_at,
            'achievements', progress.achievements,
            'recent', progress.recent
          )
          ORDER BY progress.last_completed_at DESC NULLS LAST,
                   progress.full_name,
                   progress.student_id
        ),
        '[]'::jsonb
      )
    )
      FROM progress
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.ashtra_campus_progress(jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ashtra_campus_progress(jsonb)
  TO authenticated;

COMMIT;
