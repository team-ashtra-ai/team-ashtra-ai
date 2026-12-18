-- ASH-TRA private school operations database candidate. STAGED ONLY.
-- Dedicated project: girhytnjqizlklfpynkk. Do not apply to any other project.
-- No student rows, provider calls, deletion, emails or certificate issuance.
create extension if not exists pgcrypto;

create table if not exists public.ashtra_leads (
 id uuid primary key default gen_random_uuid(),
 external_submission_id uuid not null unique,
 source text not null check (source in ('contact','consultation','application','interest','whatsapp')),
 full_name text check (full_name is null or char_length(full_name) between 2 and 200),
 email text not null check (char_length(email) between 3 and 254),
 whatsapp text check (whatsapp is null or char_length(whatsapp) <= 60),
 consent_privacy boolean not null default false check (consent_privacy = true),
 consent_marketing boolean not null default false,
 privacy_notice_version text not null default '2026-11-22',
 status text not null default 'new' check (status in ('new','reviewing','contacted','qualified','declined','enrolled','archived')),
 data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
 source_url text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists astra_leads_status_created_idx on public.ashtra_leads(status,created_at desc);
create index if not exists astra_leads_email_idx on public.ashtra_leads(lower(email));

create table if not exists public.ashtra_courses (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 cohort text,
 start_on date,
 end_on date,
 planned_minutes integer not null default 0 check (planned_minutes >= 0),
 syllabus_version text,
 status text not null default 'draft' check (status in ('draft','approved','active','completed','archived')),
 created_at timestamptz not null default now()
);

create table if not exists public.ashtra_enrollments (
 id uuid primary key default gen_random_uuid(),
 lead_id uuid not null references public.ashtra_leads(id) on delete restrict,
 course_id uuid not null references public.ashtra_courses(id) on delete restrict,
 status text not null default 'pending_review'
   check (status in ('pending_review','invited','contract_pending','active','paused','withdrawn','completed')),
 enrollment_approved_by text,
 enrollment_approved_at timestamptz,
 contracted_at timestamptz,
 completed_at timestamptz,
 created_at timestamptz not null default now(),
 unique(lead_id,course_id),
 constraint astra_enrollment_approval_pair check ((enrollment_approved_by is null) = (enrollment_approved_at is null))
);
create index if not exists astra_enrollments_course_status_idx on public.ashtra_enrollments(course_id,status);

create table if not exists public.ashtra_sessions (
 id uuid primary key default gen_random_uuid(),
 course_id uuid not null references public.ashtra_courses(id) on delete restrict,
 session_number integer not null check(session_number > 0),
 starts_at timestamptz not null,
 ends_at timestamptz not null,
 title text,
 objectives text,
 status text not null default 'planned' check (status in ('planned','completed','cancelled')),
 unique(course_id, session_number),
 check (ends_at > starts_at)
);
create index if not exists astra_sessions_course_time_idx on public.ashtra_sessions(course_id,starts_at);

create table if not exists public.ashtra_attendance (
 id uuid primary key default gen_random_uuid(),
 enrollment_id uuid not null references public.ashtra_enrollments(id) on delete restrict,
 session_id uuid not null references public.ashtra_sessions(id) on delete restrict,
 outcome text not null check(outcome in ('present','absent','excused','partial')),
 attended_minutes integer not null default 0 check(attended_minutes >= 0),
 evidence_ref text,
 recorded_by text not null,
 recorded_at timestamptz not null default now(),
 unique(enrollment_id, session_id)
);
create index if not exists astra_attendance_enrollment_idx on public.ashtra_attendance(enrollment_id);

create table if not exists public.ashtra_documents (
 id uuid primary key default gen_random_uuid(),
 enrollment_id uuid not null references public.ashtra_enrollments(id) on delete restrict,
 kind text not null check(kind in ('contract','syllabus','attendance_statement','transcript','certificate')),
 template_version text not null,
 storage_ref text,
 status text not null default 'draft'
   check(status in ('draft','reviewed','approved','issued','revoked')),
 reviewed_by text,
 approved_by text,
 approved_at timestamptz,
 issued_at timestamptz,
 created_at timestamptz not null default now(),
 check (status not in ('approved','issued') or (approved_by is not null and approved_at is not null)),
 check (status <> 'issued' or (storage_ref is not null and issued_at is not null))
);
create index if not exists astra_documents_enrollment_idx on public.ashtra_documents(enrollment_id,kind,status);

create table if not exists public.ashtra_messages (
 id uuid primary key default gen_random_uuid(),
 lead_id uuid references public.ashtra_leads(id) on delete restrict,
 channel text not null check(channel in ('email','whatsapp')),
 category text not null check(category in ('transactional','marketing')),
 recipient text not null,
 template_key text not null,
 payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
 status text not null default 'draft'
   check(status in ('draft','approved','sending','sent','failed','cancelled')),
 approved_by text,
 approved_at timestamptz,
 provider_message_id text,
 sent_at timestamptz,
 created_at timestamptz not null default now(),
 check(status not in ('approved','sending','sent') or (approved_by is not null and approved_at is not null))
);
create index if not exists astra_messages_status_idx on public.ashtra_messages(status,created_at);

create table if not exists public.ashtra_audit_events (
 id uuid primary key default gen_random_uuid(),
 actor_type text not null check(actor_type in ('system','staff','student')),
 actor_ref text,
 event_type text not null,
 record_type text,
 record_id uuid,
 metadata jsonb not null default '{}'::jsonb check(jsonb_typeof(metadata) = 'object'),
 created_at timestamptz not null default now()
);
create index if not exists astra_audit_events_at_idx on public.ashtra_audit_events(created_at desc);

-- Supabase public schema is potentially API-exposed, so deny browser access.
-- No anon/authenticated RLS policies. Trusted Edge backend only.
alter table public.ashtra_leads enable row level security;
alter table public.ashtra_courses enable row level security;
alter table public.ashtra_enrollments enable row level security;
alter table public.ashtra_sessions enable row level security;
alter table public.ashtra_attendance enable row level security;
alter table public.ashtra_documents enable row level security;
alter table public.ashtra_messages enable row level security;
alter table public.ashtra_audit_events enable row level security;
revoke all on table public.ashtra_leads, public.ashtra_courses,
 public.ashtra_enrollments, public.ashtra_sessions, public.ashtra_attendance,
 public.ashtra_documents, public.ashtra_messages, public.ashtra_audit_events
 from anon, authenticated;
-- No automatic messaging, enrolment approval, contracts or certificates.

-- The fresh project contains a pre-existing SECURITY DEFINER event-trigger
-- helper. Neither anonymous nor signed-in API callers should invoke it.
-- This does not disable the event trigger itself or drop the function.
revoke execute on function public.rls_auto_enable() from PUBLIC, anon, authenticated;
