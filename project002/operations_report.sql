-- Read-only HQ operator report. No personal identifiers or message bodies.
with people as (
  select lower(btrim(email)) as who, count(*) as requests
  from public.ashtra_leads group by 1
), metrics as (
  select 'contacts' as metric, count(*) as total from people
  union all select 'repeat contacts',count(*) from people where requests>1
  union all select 'awaiting first review',count(*) from public.ashtra_leads where status='new'
  union all select 'open applications',count(*) from public.ashtra_leads where source='application'
    and status in ('new','reviewing','contacted','qualified')
  union all select 'support awaiting review',count(*) from public.ashtra_leads where data->>'topic'='support' and status='new'
  union all select 'active enrolments',count(*) from public.ashtra_enrollments where status='active'
  union all select 'active courses',count(distinct course_id) from public.ashtra_enrollments where status='active'
  union all select 'sessions next seven days',count(*) from public.ashtra_sessions
    where status='planned' and starts_at>=now() and starts_at<now()+interval '7 days'
  union all select 'past sessions awaiting review',count(*) from public.ashtra_sessions
    where status='planned' and ends_at<now()
  union all select 'attendance entries',count(*) from public.ashtra_attendance
  union all select 'issued documents',count(*) from public.ashtra_documents where issued_at is not null
  union all select 'email drafts',count(*) from public.ashtra_messages where channel='email' and status='draft'
  union all select 'email exceptions',count(*) from public.ashtra_messages where channel='email'
    and (status='failed' or (status='sending' and approved_at<now()-interval '1 hour'))
)
select metric,total from metrics order by metric;
