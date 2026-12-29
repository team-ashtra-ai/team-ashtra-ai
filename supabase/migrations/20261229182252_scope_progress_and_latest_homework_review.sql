set local lock_timeout='4s';
-- Limit each completed lesson separately, even for a learner taking both languages.
do $migration$
declare
 progress_sql text:=pg_get_functiondef('public.ashtra_campus_progress(jsonb)'::regprocedure);
 desk text:=pg_get_functiondef('ashtra_rpc_private.school_desk(text,jsonb)'::regprocedure);
begin
 progress_sql:=replace(progress_sql,'AND report.outcome = ''completed''',$body$AND report.outcome = 'completed'
         AND (member_role='learner' OR (member_role='staff' AND ashtra_school.teaches(reservation.teacher_id)))$body$);
 progress_sql:=replace(progress_sql,'SELECT reservation.student_id,',$body$SELECT reservation.student_id,
             (select h.reviewed_at from ashtra_school.homework_versions h
               where h.lesson=reservation.lesson_id order by h.version desc limit 1) as latest_review,$body$);
 progress_sql:=replace(progress_sql,'''homeworkSubmitted'', recent.homework_submitted',$body$'homeworkSubmitted', recent.homework_submitted,
                   'reviewedAt', case when recent.homework_submitted then recent.latest_review end$body$);
 progress_sql:=replace(progress_sql,'AS homework_assigned,',$body$AS homework_assigned,
             count(completed.lesson_id) filter (where completed.homework_submitted
               and completed.latest_review is not null)::integer AS homework_reviewed,$body$);
 progress_sql:=replace(progress_sql,'''feedbackCount'', progress.feedback_count',$body$'homeworkReviewed', progress.homework_reviewed,
            'feedbackCount', progress.feedback_count$body$);
 desk:=replace(desk,'''answer'',case when a.tutor or a.learner then f.submitted end,',$body$
         'answer',case when a.tutor or a.learner then f.submitted end,
         'answerReview',case when (a.tutor or a.learner) and f.published_at is not null and f.submitted is not null
           then (select jsonb_build_object('version',h.version,'reviewedAt',h.reviewed_at)
             from ashtra_school.homework_versions h where h.lesson=r.lesson_id order by h.version desc limit 1) end,$body$);
 if position('member_role=''staff'' AND ashtra_school.teaches' in progress_sql)=0
  or position('homeworkReviewed' in progress_sql)=0 or position('as latest_review' in progress_sql)=0
  or position('answerReview' in desk)=0 then raise exception 'Review academic function definitions'; end if;
 execute progress_sql;
 execute desk;
end $migration$;
