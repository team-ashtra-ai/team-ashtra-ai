# School intake and public availability migrations

Both additive migrations are applied to the connected ASH-TRA project:

- `20261226210643_ashtra_school_booking_intake.sql` creates the private scheduling tables, protected hold path and bidirectional calendar guards.
- `20261226230000_ashtra_public_lesson_availability.sql` seeds Ashlyn's English programme, price and weekly schedule, then adds the public read-only availability function.

The local acceptance runner applies both exact files to a disposable PostgreSQL database with synthetic stand-ins for `public.ashtra_leads`, `public.ashtra_sessions`, and `ashtra_private.calendar`. The connected school schema contains Ashlyn and her four public English programmes. There are no numbered teacher fixtures, Portuguese teacher records, reservations or checkout handles. No real lead rows were copied or changed.

The private `ashtra_school` schema contains configurable teachers, programme assignments, São Paulo weekly teaching windows, dated availability exceptions, one-hour held/confirmed reservations, and hashed checkout handles. Half-open GiST exclusion constraints prevent overlapping active slots for either a teacher or a student. A shared advisory lock also protects new holds against the existing private calendar and Campus session table in both directions. UUIDv4 submission IDs make retries idempotent and serve as unguessable checkout handles; the database stores only their SHA-256 digest. Holds expire after 30 minutes; a verified payment event is required to confirm a hold, and a late event cannot confirm an expired slot.

RLS is enabled and direct grants to `anon`, `authenticated`, and `service_role` are revoked. Functions have an empty search path and are also revoked from those roles. The `public.ashtra_create_lesson_hold` entry point is executable only by `service_role`; it requires the Turnstile-verified Edge Function to pass explicit lesson details and creates the lead, hold, and checkout-handle digest atomically. Supabase `intake` version 7 is deployed from `supabase/functions/intake/index.ts`; a synthetic invalid-input request confirmed the live function loaded its helper and rejected the request before reaching Turnstile or the database.

The `public.ashtra_lesson_availability` function is executable by `anon` and `authenticated`. It filters expired holds, active holds, confirmed lessons, dated teacher exceptions, the private staff calendar and existing Campus sessions. Browser roles still have no schema or table access to `ashtra_school`. A public RPC call returned Ashlyn's current English slots and the live US$25 rate.

Run the local acceptance with:

```sh
node scripts/backend/school/postgres-acceptance.mjs
```

It requires Docker, `psql`, and the `postgres:17.12-alpine` image. It creates a disposable PostgreSQL container bound to a random loopback port, tests synthetic records including twenty concurrent attempts for one slot, then removes the container. It does not read project credentials or contact Supabase.

## Not included

- Authentication-aware booking or teacher administration APIs
- A payment Checkout Session endpoint or verified lesson-payment webhook
- Payment provider verification, receipt generation, or email delivery
- Calendar/Campus reconciliation beyond the bidirectional no-overlap guard
- Cancellation, refunds, rescheduling, credits, or automated production expiry scheduling
- Additional teacher profiles and Portuguese availability

The bilingual `/availability/` and `/book/` pages show the live read-only schedule in the visitor's timezone and carry a selection into the existing protected lesson request form. Selecting a slot does not create a hold. The deployed Stripe test function currently has no configured provider secrets, so this is not a self-service paid booking yet.
