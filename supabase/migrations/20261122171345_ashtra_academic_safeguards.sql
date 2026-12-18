-- ASH-TRA academic safeguards v2, dedicated project girhytnjqizlklfpynkk.
-- No student-data reads are exported and no documents are generated or issued.
-- A founder-approved policy is REQUIRED; no assumed 75%/80% minimum.
alter table public.ashtra_courses
  add column min_attendance_percent numeric(5,2)
  check (min_attendance_percent between 0 and 100);
alter table public.ashtra_enrollments
  add column academic_passed boolean not null default false,
  add column completion_verified_by text,
  add column completion_verified_at timestamptz,
  add constraint astra_completion_review_pair check (
    (completion_verified_by is null) = (completion_verified_at is null)
  );
alter table public.ashtra_documents
  add constraint astra_documents_human_review check (
    status not in ('approved','issued') or reviewed_by is not null
  );

create or replace function public.ashtra_check_attendance_course()
returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $$
declare
  length_minutes numeric;
  matching_course boolean;
  cancelled boolean;
begin
  select extract(epoch from (s.ends_at-s.starts_at))/60,
         (s.course_id=e.course_id),
         (s.status='cancelled')
    into length_minutes,matching_course,cancelled
    from public.ashtra_sessions s
    cross join public.ashtra_enrollments e
   where s.id=new.session_id and e.id=new.enrollment_id;
  if matching_course is distinct from true then
    raise exception 'Attendance session and enrollment do not belong to the same course';
  end if;
  if cancelled then
    raise exception 'Attendance cannot be assigned to a cancelled session';
  end if;
  if new.attended_minutes > length_minutes then
    raise exception 'Recorded attendance exceeds scheduled session duration';
  end if;
  return new;
end; $$;
revoke all on function public.ashtra_check_attendance_course() from public,anon,authenticated;
create trigger astra_attendance_guard
before insert or update on public.ashtra_attendance
for each row execute function public.ashtra_check_attendance_course();

create or replace function public.ashtra_check_certificate_issue()
returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $$
declare
  completed_status text;
  course_status text;
  verified_by text;
  verified_at timestamptz;
  passed boolean;
  completed_at timestamptz;
  required_pct numeric;
  syllabus text;
  planned_minutes integer;
  actual_completed_minutes numeric;
  credited_minutes numeric;
begin
  if new.kind<>'certificate' or new.status<>'issued' then
    return new;
  end if;
  select e.status, c.status, e.completion_verified_by, e.completion_verified_at,
         e.academic_passed, e.completed_at, c.min_attendance_percent,
         c.syllabus_version, c.planned_minutes
    into completed_status,course_status,verified_by,verified_at,passed,
         completed_at,required_pct,syllabus,planned_minutes
    from public.ashtra_enrollments e
    join public.ashtra_courses c on c.id=e.course_id
   where e.id=new.enrollment_id;
  if completed_status is distinct from 'completed'
     or course_status is distinct from 'completed'
     or verified_by is null or verified_at is null
     or passed is distinct from true or completed_at is null
     or required_pct is null or syllabus is null or btrim(syllabus)=''
     or planned_minutes is null or planned_minutes<=0 then
    raise exception 'Completion policy and staff academic verification are required';
  end if;
  select coalesce(sum(extract(epoch from (s.ends_at-s.starts_at))/60),0),
         coalesce(sum(case when a.outcome in ('present','partial')
                   then a.attended_minutes else 0 end),0)
    into actual_completed_minutes,credited_minutes
    from public.ashtra_sessions s
    left join public.ashtra_attendance a
      on a.session_id=s.id and a.enrollment_id=new.enrollment_id
   where s.course_id=(
      select e.course_id from public.ashtra_enrollments e
       where e.id=new.enrollment_id
   ) and s.status='completed';
  if actual_completed_minutes < planned_minutes
     or credited_minutes * 100 < required_pct * planned_minutes then
    raise exception 'Required real course hours and attendance have not been evidenced';
  end if;
  return new;
end; $$;
revoke all on function public.ashtra_check_certificate_issue() from public,anon,authenticated;
create trigger astra_certificate_issue_guard
before insert or update on public.ashtra_documents
for each row execute function public.ashtra_check_certificate_issue();

-- Keep certificates outside any automatic email or model process until
-- an approved file, staff signature and the evidence ledger are verified.
