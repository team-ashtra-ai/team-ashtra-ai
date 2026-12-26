# School booking and intake migration

`supabase/migrations/20261226210643_ashtra_school_booking_intake.sql` is an additive migration built against the inspected ASH-TRA schema and applied to the connected project. The local acceptance runner applies this exact file to a disposable PostgreSQL database with synthetic stand-ins for `public.ashtra_leads`, `public.ashtra_sessions`, and `ashtra_private.calendar`. The connected teacher, programme, reservation and checkout-handle tables are empty; no real lead rows were copied or changed.

The private `ashtra_school` schema contains configurable teachers, programme assignments, São Paulo weekly teaching windows, dated availability exceptions, one-hour held/confirmed reservations, and hashed checkout handles. Half-open GiST exclusion constraints prevent overlapping active slots for either a teacher or a student. A shared advisory lock also protects new holds against the existing private calendar and Campus session table in both directions. UUIDv4 submission IDs make retries idempotent and serve as unguessable checkout handles; the database stores only their SHA-256 digest. Holds expire after 30 minutes; a verified payment event is required to confirm a hold, and a late event cannot confirm an expired slot.

RLS is enabled and direct grants to `anon`, `authenticated`, and `service_role` are revoked. Functions have an empty search path and are also revoked from those roles. The `public.ashtra_create_lesson_hold` entry point is executable only by `service_role`; it requires the Turnstile-verified Edge Function to pass explicit lesson details and creates the lead, hold, and checkout-handle digest atomically. Supabase `intake` version 7 is deployed from `supabase/functions/intake/index.ts`; a synthetic invalid-input request confirmed the live function loaded its helper and rejected the request before reaching Turnstile or the database.

Run the local acceptance with:

```sh
node scripts/backend/school/postgres-acceptance.mjs
```

It requires Docker, `psql`, and the `postgres:17.12-alpine` image. It creates a disposable PostgreSQL container bound to a random loopback port, tests synthetic records including twenty concurrent attempts for one slot, then removes the container. It does not read project credentials or contact Supabase.

## Not included

- Authentication-aware booking or teacher administration APIs
- Public teacher records, availability reads or booking UI
- A payment Checkout Session endpoint or verified lesson-payment webhook
- Payment provider verification, receipt generation, or email delivery
- Calendar/Campus reconciliation beyond the bidirectional no-overlap guard
- Cancellation, refunds, rescheduling, credits, or automated production expiry scheduling
- Teacher fixtures, approved real teacher profiles, or public availability
