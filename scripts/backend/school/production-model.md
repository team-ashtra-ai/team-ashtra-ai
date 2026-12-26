# School intake, availability and test checkout migrations

All three additive migrations are applied to the connected ASH-TRA project:

- `20261226210643_ashtra_school_booking_intake.sql` creates the private scheduling tables, protected hold path and bidirectional calendar guards.
- `20261226212515_ashtra_public_lesson_availability.sql` seeds Ashlyn's English programme, price and weekly schedule, then adds the public read-only availability function.
- `20261226221442_ashtra_lesson_checkout_integration.sql` adds test Stripe session and price snapshots, lengthens new holds to 60 minutes, and creates service-role-only checkout, confirmation, expiry and status RPCs.

The local acceptance runner applies all three exact files to a disposable PostgreSQL database with synthetic stand-ins for `public.ashtra_leads`, `public.ashtra_sessions`, and `ashtra_private.calendar`. The connected school schema contains Ashlyn and her four public English programmes. There are no numbered teacher fixtures, Portuguese teacher records, reservations or checkout handles. No real lead rows were copied or changed.

The private `ashtra_school` schema contains configurable teachers, programme assignments, São Paulo weekly teaching windows, dated availability exceptions, one-hour held/confirmed reservations, and hashed checkout handles. Half-open GiST exclusion constraints prevent overlapping active slots for either a teacher or a student. A shared advisory lock also protects new holds against the existing private calendar and Campus session table in both directions. UUIDv4 submission IDs make retries idempotent and serve as unguessable checkout handles; the database stores only their SHA-256 digest. New holds expire after 60 minutes. The database snapshots the approved programme price and binds at most one test Stripe session per handle. A verified payment event is required to confirm a hold, and a late event cannot confirm an expired slot.

RLS is enabled and direct grants to `anon`, `authenticated`, and `service_role` are revoked. Functions have an empty search path and are also revoked from those roles. The `public.ashtra_create_lesson_hold` entry point is executable only by `service_role`; it requires the Turnstile-verified Edge Function to pass explicit lesson details and creates the lead, hold, and checkout-handle digest atomically. Supabase `intake` version 8 is deployed from `supabase/functions/intake/index.ts`; `lesson-checkout` version 1 is deployed from `supabase/functions/lesson-checkout/`. Lesson intake creates a hold only when Turnstile, the service key and both Stripe test secrets are present. A synthetic live request received a configuration 503 before any lead or reservation was written.

The `public.ashtra_lesson_availability` function is executable by `anon` and `authenticated`. It filters expired holds, active holds, confirmed lessons, dated teacher exceptions, the private staff calendar and existing Campus sessions. Browser roles still have no schema or table access to `ashtra_school`. A public RPC call returned Ashlyn's current English slots and the live US$25 rate. The `lesson-checkout` function uses service-only RPCs for server pricing, idempotent session binding, payment confirmation, expiry and generic status; it rejects live Stripe sessions and verifies raw webhook signatures. The Stripe test secrets are not configured, so its public checkout request currently returns 503.

Run the local acceptance with:

```sh
node scripts/backend/school/postgres-acceptance.mjs
```

It requires Docker, `psql`, and the `postgres:17.12-alpine` image. It creates a disposable PostgreSQL container bound to a random loopback port, tests synthetic records including twenty concurrent attempts for one slot, then removes the container. It does not read project credentials or contact Supabase.

## Not included

- Authentication-aware booking or teacher administration APIs
- Live-mode lesson payments or payment email delivery
- Calendar/Campus reconciliation beyond the bidirectional no-overlap guard
- Cancellation, refunds, rescheduling, credits, or automated production expiry scheduling
- Additional teacher profiles and Portuguese availability

The bilingual `/availability/` and `/book/` pages show the live read-only schedule in the visitor's timezone and carry a selection into protected intake. With the required Turnstile, Supabase service and Stripe test secrets configured, intake creates a 60-minute hold and the test-only endpoint creates Checkout; a signed webhook confirms payment. Those secrets are currently unavailable, so live lesson intake and checkout remain gated and return 503 without creating a hold.
