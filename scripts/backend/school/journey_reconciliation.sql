-- Read-only, aggregate evidence for release 49. No personal identifiers,
-- checkout references, message bodies or invitation tokens leave the database.
-- A zero count without a relevant purchase or booking means untested.
with scopes as (
  select school, test_only from (values ('english'),('portuguese')) schools(school)
  cross join (values (true),(false)) modes(test_only)
), orders as (
  select o.*,t.school, c.payment, c.calendar,
    coalesce(ledger.balance,0) as balance, ledger.grants,ledger.granted,
    exists(select from ashtra_school.checkout_exceptions x where x.session_id=o.session_id) as exception
  from ashtra_school.package_orders o
  join ashtra_school.teachers t on t.id=o.teacher
  left join ashtra_school.purchase_checks c on c.purchase=o.id
  cross join lateral (
    select sum(delta) as balance,count(*) filter(where kind='grant') as grants,
           sum(delta) filter(where kind='grant') as granted
    from ashtra_school.credit_events where purchase=o.id
  ) ledger
), bookings as (
  select r.lesson_id,r.student_id,r.teacher_id,r.school,r.test_only,r.status,r.ends_at,
    (r.payment_event_id like 'credit/%' or exists(
      select from ashtra_school.cancellations x where x.lesson=r.lesson_id and x.payment like 'credit/%'
    )) as credit_payment,
    r.cancelled_at,r.revision, j.state as calendar_state, p.outcome, p.published_at,
    nullif(btrim(p.shared_feedback),'') is not null as feedback,
    nullif(btrim(p.homework),'') is not null as assigned,
    nullif(btrim(p.submitted),'') is not null as submitted,
    exists(select from ashtra_school.materials m where m.lesson=r.lesson_id
      and m.published_at is not null and m.retired_at is null) as materials,
    media.participants,media.both_media,media.relayed,
    l.purchase,l.reserves,l.restores,l.net,l.mismatch,l.distinct_orders
  from ashtra_school.lesson_reservations r
  left join ashtra_school.lesson_reports p on p.lesson=r.lesson_id
  left join ashtra_school.calendar_jobs j on j.lesson=r.lesson_id and j.revision=r.revision
  cross join lateral (
    select count(distinct teacher) as participants,
      count(distinct teacher) filter(where received_audio and received_video) as both_media,
      bool_or(relayed) as relayed
    from ashtra_school.room_activity a where a.lesson=r.lesson_id and a.revision=r.revision
  ) media
  cross join lateral (
    select (array_agg(e.purchase) filter(where e.kind='reserve'))[1] as purchase,
      count(distinct e.purchase) as distinct_orders,
      count(*) filter(where e.kind='reserve') as reserves,
      count(*) filter(where e.kind='restore') as restores,sum(e.delta) as net,
      bool_or(o.test_only is distinct from r.test_only or o.student is distinct from r.student_id
        or o.teacher is distinct from r.teacher_id or o.school is distinct from r.school or o.paid_at is null) as mismatch
    from ashtra_school.credit_events e left join orders o on e.purchase=o.id
    where e.lesson=r.lesson_id and e.kind in ('reserve','restore')
  ) l
  where r.status='confirmed' or r.cancelled_at is not null or l.distinct_orders>0
), repeat_students as (
  select o.school,o.test_only,o.student,count(distinct o.id) as purchases,
    count(distinct o.id) filter(where b.status='confirmed') as booked_orders,
    count(distinct o.id) filter(where b.status='confirmed' and b.outcome='completed'
      and b.published_at is not null and b.feedback and b.assigned and b.submitted
      and b.both_media=2 and b.calendar_state='synced' and b.materials and b.reserves=1
      and b.restores=0 and b.net=-1 and b.distinct_orders=1 and not b.mismatch
      and o.grants=1 and o.granted=o.quantity and not o.exception
      and o.payment='matched' and o.calendar='matched') as evidenced_orders
  from orders o left join bookings b on b.purchase=o.id and b.student_id=o.student
    and b.teacher_id=o.teacher and b.test_only=o.test_only and b.school=o.school
  where o.paid_at is not null group by o.school,o.test_only,o.student
)
select s.school,case when s.test_only then 'sandbox' else 'live' end as environment,
  purchases.*, lessons.*, journeys.*, notices.*
from scopes s
cross join lateral (
  select count(*) filter(where o.paid_at is not null) as settled,
    count(*) filter(where o.paid_at is not null and o.payment='matched' and o.calendar='matched') as provider_matches,
    count(*) filter(where (o.paid_at is not null and (o.grants<>1 or o.granted is distinct from o.quantity))
      or (o.paid_at is null and o.grants>0) or o.balance<0 or o.balance>o.quantity) as ledger_anomalies,
    count(*) filter(where o.exception) as orders_with_exceptions,
    count(*) filter(where o.paid_at is null and o.closed_reason is null and o.session_id is not null
      and o.created < now()-interval '60 minutes') as stale_bound_orders
  from orders o where o.school=s.school and o.test_only=s.test_only
) purchases
cross join lateral (
  select count(*) filter(where status='confirmed') as confirmed,
    count(*) filter(where status='confirmed' and revision>1) as revised,
    count(*) filter(where cancelled_at is not null and restores=1 and reserves=1 and net=0) as credits_returned,
    count(*) filter(where mismatch or distinct_orders>1 or (credit_payment and reserves<>1) or
      (distinct_orders>0 and (reserves<>1 or (cancelled_at is null and (restores<>0 or net<>-1 or status<>'confirmed'))
        or (cancelled_at is not null and (restores<>1 or net<>0))))) as booking_anomalies,
    count(*) filter(where status='confirmed' and purchase is not null and calendar_state is distinct from 'synced') as calendar_outstanding,
    count(*) filter(where status='confirmed' and participants=2) as both_roles,
    count(*) filter(where status='confirmed' and both_media=2) as two_way_media,
    count(*) filter(where status='confirmed' and relayed) as relay_observed,
    count(*) filter(where status='confirmed' and ends_at<now() and outcome is null) as attendance_due,
    count(*) filter(where status='confirmed' and outcome='completed' and published_at is null) as feedback_due,
    count(*) filter(where status='confirmed' and published_at is not null and assigned and not submitted) as homework_due,
    count(*) filter(where status='confirmed' and published_at is not null and assigned and submitted) as work_submitted
  from bookings b where b.school=s.school and b.test_only=s.test_only
) lessons
cross join lateral (
  select count(*) filter(where purchases>=2) as repeat_learners,
    count(*) filter(where booked_orders>=2) as repeat_bookers,
    count(*) filter(where evidenced_orders>=2) as repeat_with_evidence
  from repeat_students a where a.school=s.school and a.test_only=s.test_only
) journeys
cross join lateral (
  select count(*) filter(where m.status='draft') as lesson_drafts,
    count(*) filter(where m.status='sent' and m.provider_message_id is not null) as lesson_mail_accepted,
    count(*) filter(where m.status='failed' or (m.status='sending' and m.approved_at<now()-interval '1 hour')) as mail_review
  from public.ashtra_messages m where m.channel='email' and m.template_key='lesson_confirmation'
    and m.payload->>'school'=s.school and m.payload->'test_only'=to_jsonb(s.test_only)
) notices
order by 1,2;
