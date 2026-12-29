-- Read-only school launch evidence. Aggregates only; no personal data, tokens,
-- lesson IDs or provider references. Run from a trusted DB operator session.
-- Counts do not by themselves certify acceptance or delivery.
with modes(test_only, environment) as (values (true,'sandbox'),(false,'live')),
metrics as (
  select environment, 'package_orders' as metric, count(o.id) as total
  from modes left join ashtra_school.package_orders o using(test_only) group by environment
  union all select environment,'settled_packages',count(o.id)
  from modes left join ashtra_school.package_orders o on o.test_only=modes.test_only and o.paid_at is not null group by environment
  union all select environment,'settled_packages_without_provider_check',count(o.id) filter(where c.checked is null or c.payment is distinct from 'matched')
  from modes left join ashtra_school.package_orders o on o.test_only=modes.test_only and o.paid_at is not null
  left join ashtra_school.purchase_checks c on c.purchase=o.id group by environment
  union all select environment,'settled_packages_with_matching_payment_and_calendar',count(o.id) filter(where c.payment='matched' and c.calendar='matched' and c.checked is not null)
  from modes left join ashtra_school.package_orders o on o.test_only=modes.test_only and o.paid_at is not null
  left join ashtra_school.purchase_checks c on c.purchase=o.id group by environment
  union all select environment,'confirmed_lessons',count(r.lesson_id)
  from modes left join ashtra_school.lesson_reservations r on r.test_only=modes.test_only and r.status='confirmed' group by environment
  union all select environment,'confirmed_lessons_without_invitation',count(r.lesson_id) filter(where i.lesson is null)
  from modes left join ashtra_school.lesson_reservations r on r.test_only=modes.test_only and r.status='confirmed'
  left join ashtra_school.invitations i on i.lesson=r.lesson_id and i.revision=r.revision group by environment
  union all select environment,'past_confirmed_lessons_without_report',count(r.lesson_id) filter(where p.lesson is null)
  from modes left join ashtra_school.lesson_reservations r on r.test_only=modes.test_only and r.status='confirmed' and r.ends_at<now()
  left join ashtra_school.lesson_reports p on p.lesson=r.lesson_id group by environment
  union all select environment,'published_lesson_reports',count(p.lesson)
  from modes left join ashtra_school.lesson_reservations r on r.test_only=modes.test_only
  left join ashtra_school.lesson_reports p on p.lesson=r.lesson_id and p.published_at is not null group by environment
  union all select environment,'rooms_with_both_roles_observed',count(r.lesson_id)
  from modes left join ashtra_school.lesson_reservations r on r.test_only=modes.test_only
    and exists(select 1 from ashtra_school.room_activity a where a.lesson=r.lesson_id and a.revision=r.revision and a.teacher)
    and exists(select 1 from ashtra_school.room_activity a where a.lesson=r.lesson_id and a.revision=r.revision and not a.teacher)
  group by environment
  union all select environment,'rooms_with_bidirectional_audio_and_video',count(r.lesson_id)
  from modes left join ashtra_school.lesson_reservations r on r.test_only=modes.test_only
    and exists(select 1 from ashtra_school.room_activity a where a.lesson=r.lesson_id and a.revision=r.revision and a.teacher and a.received_audio and a.received_video)
    and exists(select 1 from ashtra_school.room_activity a where a.lesson=r.lesson_id and a.revision=r.revision and not a.teacher and a.received_audio and a.received_video)
  group by environment
  union all select environment,'calendar_jobs_not_finished',count(j.lesson)
  from modes left join ashtra_school.lesson_reservations r on r.test_only=modes.test_only
  left join ashtra_school.calendar_jobs j on j.lesson=r.lesson_id and j.revision=r.revision and j.finished is null group by environment
  union all select environment,'mail_sent',count(m.id)
  from modes left join public.ashtra_messages m on m.channel='email' and m.payload->'test_only'=to_jsonb(modes.test_only) and m.status='sent' group by environment
  union all select environment,'mail_failed',count(m.id)
  from modes left join public.ashtra_messages m on m.channel='email' and m.payload->'test_only'=to_jsonb(modes.test_only) and m.status='failed' group by environment
  union all select environment,'credit_grants',coalesce(sum(e.delta),0)
  from modes left join ashtra_school.package_orders o using(test_only)
  left join ashtra_school.credit_events e on e.purchase=o.id and e.kind='grant' group by environment
  union all select environment,'homework_assigned',count(p.lesson)
  from modes left join ashtra_school.lesson_reservations r on r.test_only=modes.test_only
  left join ashtra_school.lesson_reports p on p.lesson=r.lesson_id and p.published_at is not null and nullif(btrim(p.homework),'') is not null group by environment
  union all select environment,'homework_submitted',count(p.lesson)
  from modes left join ashtra_school.lesson_reservations r on r.test_only=modes.test_only
  left join ashtra_school.lesson_reports p on p.lesson=r.lesson_id and p.published_at is not null and nullif(btrim(p.submitted),'') is not null group by environment
  union all select 'live','enabled_offers',count(*) from ashtra_school.live_offers where enabled
)
select environment,metric,total from metrics order by environment,metric;
