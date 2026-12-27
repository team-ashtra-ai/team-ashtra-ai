# School intake, administration, availability and test checkout migrations

All ten additive school migrations are applied to the connected ASH-TRA project:

- `20261226210643_ashtra_school_booking_intake.sql` creates the private scheduling tables, protected hold path and bidirectional calendar guards.
- `20261226212515_ashtra_public_lesson_availability.sql` seeds Ashlyn's English programme, price and weekly schedule, then adds the public read-only availability function.
- `20261226221442_ashtra_lesson_checkout_integration.sql` adds test Stripe session and price snapshots, lengthens new holds to 60 minutes, and creates service-role-only checkout, confirmation, expiry and status RPCs.
- `20261226224219_lesson_test_isolation.sql` marks public lesson requests as test-only, keeps them out of public availability and operational calendar guards, and lets real bookings overlap disposable test reservations.
- `20261226230244_ashtra_lesson_confirmation_drafts.sql` stores a separate bilingual test-only confirmation draft after a verified synthetic payment.
- `20261226230843_ashtra_schedule_lesson_hold_expiry.sql` schedules expired hold cleanup through `pg_cron`.
- `20261227003505_school_admin_access.sql` creates the default-deny operator allowlist and authenticated access check.
- `20261227003950_school_admin_self_check_rls.sql` restricts signed-in users to their own allowlist row and keeps the access check at invoker rights.
- `20261227010106_school_admin_teacher_management.sql` adds an allowlist-gated RPC to manage teacher records, rates, programme assignments, weekly windows and dated exceptions without direct browser access to private tables.
- `20261227010752_school_admin_invoker_rls.sql` moves that RPC to invoker rights and limits teacher-table RLS access to mapped administrators.

The local acceptance runner applies all ten exact school migration files to a disposable PostgreSQL database with synthetic stand-ins for `public.ashtra_leads`, `public.ashtra_sessions`, and `ashtra_private.calendar`. The connected school schema contains Ashlyn and her four public English programmes. There are no numbered teacher fixtures or Portuguese teacher records. The connected reservation and checkout tables remain empty. No real lead rows were copied or changed.

The private `ashtra_school` schema contains configurable teachers, programme assignments, São Paulo weekly teaching windows, dated availability exceptions, one-hour held/confirmed reservations, and hashed checkout handles. Half-open GiST exclusion constraints prevent overlapping real active slots for either a teacher or a student. Public lesson intake is marked `test_only`; those reservations cannot hide real availability or block staff/Campus calendar operations. Real reservations still check each other and existing calendars. UUIDv4 submission IDs make retries idempotent and serve as unguessable checkout handles; the database stores only their SHA-256 digest. New holds expire after 60 minutes. The database snapshots the approved programme price and binds at most one test Stripe session per handle. A verified test payment can confirm only a test reservation.

RLS is enabled and direct grants to `anon`, `authenticated`, and `service_role` are revoked, except the administrator’s own allowlist row. Private functions have an empty search path and restricted grants. The `public.ashtra_create_lesson_hold` entry point is executable only by `service_role`; it requires the Turnstile-verified Edge Function to pass explicit lesson details and creates the lead, hold, and checkout-handle digest atomically. The teacher-management RPC is executable by signed-in users but checks the operator-managed admin allowlist on every call. Supabase `intake` version 9 and `lesson-checkout` version 2 are deployed from their checked-in sources. Lesson intake creates a test-only hold only when Turnstile, the service key, both Stripe test secrets and `ASHTRA_STRIPE_TEST_BOOKING_ENABLED=true` are present. A synthetic live request received a configuration 503 before any lead or reservation was written.

The `public.ashtra_lesson_availability` function is executable by `anon` and `authenticated`. It filters expired real holds, active real holds, confirmed real lessons, dated teacher exceptions, the private staff calendar and existing Campus sessions. Test-only reservations do not reduce real availability. `anon` and `service_role` have no direct schema or table grants for `ashtra_school`. Signed-in users can read only their own admin allowlist row; the four teacher configuration tables grant access only through RLS policies that check the admin allowlist. Reservations, checkout handles and student details remain inaccessible to browser roles. A public RPC call returned Ashlyn's current English slots and the live US$25 rate. The `lesson-checkout` function uses service-only RPCs for server pricing, idempotent session binding, payment confirmation, expiry and generic status; it rejects live Stripe sessions and verifies raw webhook signatures. The Stripe test secrets and explicit test-booking flag are not configured, so its public checkout request currently returns 503.

Run the local acceptance with:

```sh
node scripts/backend/school/postgres-acceptance.mjs
```

It requires Docker, `psql`, and the `postgres:17.12-alpine` image. It creates a disposable PostgreSQL container bound to a random loopback port, tests synthetic records including twenty concurrent attempts for one slot, then removes the container. It does not read project credentials or contact Supabase.

## Not included

- Teacher biography, qualification, language and photo storage fields
- Student, payment, refund, credit, reporting and correspondence administration
- Live-mode lesson payments or payment email delivery
- Calendar/Campus reconciliation beyond the bidirectional no-overlap guard
- Cancellation, refunds, rescheduling, credits, or automated production expiry scheduling
- Additional teacher profiles and Portuguese availability

The bilingual `/availability/` and `/book/` pages show real available times in the visitor's timezone and carry a selection into protected intake. The public test path also requires `ASHTRA_STRIPE_TEST_BOOKING_ENABLED=true`, Turnstile, Supabase service access and Stripe test secrets. It records a separate test-only hold and test session; a signed webhook confirms only the test record. The default-off flag and current missing secrets keep live requests gated with 503 and no hold.
