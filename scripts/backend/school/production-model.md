# School intake, administration, availability and test checkout migrations (historical)

> Historical implementation notes retained for migration context. The current release status, hosted acceptance evidence and commercial gates are tracked in [launch-register.md](launch-register.md). Statements below describe the original implementation, not the current live state.

All eleven additive school migrations are applied to the connected ASH-TRA project:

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
- `20261228132056_shared_calendar_cross_school_conflicts.sql` snapshots each reservation's school, rejects overlapping real reservations across schools, filters cross-school conflicts from public availability, and assigns the approved Portuguese programmes without duplicating existing rows.

The local acceptance runner applies all eleven exact school migration files to a disposable PostgreSQL database with synthetic stand-ins for `public.ashtra_leads`, `public.ashtra_sessions`, and `ashtra_private.calendar`. The English record contains Ashlyn and her four public programmes. The approved Portuguese designation is Teacher 1; the existing `portuguese-1` record has the approved weekday schedule, timezone, rate and four programmes, but remains inactive until a genuine verified staff account is linked. No identity, email or qualifications are inferred. The local fixtures are synthetic; no real lead rows are copied or changed.

The private `ashtra_school` schema contains configurable teachers, programme assignments, São Paulo weekly teaching windows, dated availability exceptions, one-hour held/confirmed reservations, and hashed checkout handles. Half-open GiST exclusion constraints prevent overlapping real active slots for a teacher or student; the cross-school constraint also prevents real English and Portuguese reservations from overlapping. Public lesson intake is marked `test_only`; those reservations cannot hide real availability, block real schedules, or create production entitlements. UUIDv4 submission IDs make retries idempotent and serve as unguessable checkout handles; the database stores only their SHA-256 digest. New holds expire after 60 minutes. The database snapshots the approved programme price and binds at most one test Stripe session per handle. A verified test payment can confirm only a test reservation.

RLS is enabled and direct grants to `anon`, `authenticated`, and `service_role` are revoked, except the administrator's own allowlist row. Private functions have an empty search path and restricted grants. The `public.ashtra_create_lesson_hold` entry point is executable only by `service_role`; it requires the Turnstile-verified Edge Function to pass explicit lesson details and creates the lead, hold, and checkout-handle digest atomically. The teacher-management RPC is executable by signed-in users but checks the operator-managed admin allowlist on every call. Supabase `lesson-checkout` v39 and `google-calendar` v18 are deployed; the private sandbox calendar ID is configured without exposing its value. The checkout flag gates new public test sessions only, while signed test webhooks remain processable with checkout disabled. Lesson intake still requires a genuine Turnstile proof, the service key and configured Stripe test credentials before it can create a test-only hold.

The `public.ashtra_lesson_availability` function is executable by `anon` and `authenticated`. It filters expired and active real holds, confirmed lessons, dated teacher exceptions, the shared production calendar, existing Campus sessions and conflicts across schools. Test-only reservations do not reduce real availability. `anon` and `service_role` have no direct schema or table grants for `ashtra_school`. Signed-in users can read only their own admin allowlist row; the four teacher configuration tables grant access only through RLS policies that check the admin allowlist. Reservations, checkout handles and student details remain inaccessible to browser roles. The Portuguese record is inactive and therefore has no public slots. `lesson-checkout` uses service-only RPCs for server pricing, idempotent session binding, payment confirmation, expiry and generic status; it rejects live Stripe sessions and verifies raw webhook signatures. The Stripe test destination subscribes to all six required events; a signed expiry event returned HTTP 200 after deployment. The public test checkout gate is currently false.

Run the local acceptance with:

```sh
node scripts/backend/school/postgres-acceptance.mjs
```

It requires Docker, `psql`, and the `postgres:17.12-alpine` image. It creates a disposable PostgreSQL container bound to a random loopback port, tests synthetic records including twenty concurrent attempts for one slot, then removes the container. It does not read project credentials or contact Supabase.

## Not yet verified or intentionally gated

- Teacher biography, qualification, language and photo storage fields
- A successful connected sandbox payment, settled order, credit allocation, booking or sandbox calendar event
- Real booking confirmation email, reminder delivery or a complete classroom-to-feedback cycle
- Live-mode lesson payments and live customer entitlements
- Portuguese availability publication until the approved teacher record is linked to a verified staff account

The bilingual `/availability/` and `/book/` pages show real available times in the visitor's timezone and carry a selection into protected intake. The public sandbox path requires `ASHTRA_STRIPE_TEST_BOOKING_ENABLED=true`, genuine Turnstile verification, Supabase service access and Stripe test credentials. It records a separate test-only hold and test session; a signed webhook can confirm only the test record. The gate is currently false. Sandbox confirmation drafts are not customer email, and live requests cannot create live payment entitlements.
