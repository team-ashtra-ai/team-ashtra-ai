# School scheduling model (staging-only)

`production-model.sql` is a typed design scaffold for a disposable PostgreSQL staging database. It is **not** a Supabase migration, has not been applied to the ASH-TRA project, and has no production callers. The SQL acceptance fixture creates a minimal synthetic `public.ashtra_leads` table; the real project’s existing lead FK was confirmed from schema metadata. No real lead rows are copied or changed.

The private `ashtra_school` schema contains configurable teachers, programme assignments, São Paulo weekly teaching windows, dated availability exceptions, and one-hour held/confirmed reservations. Half-open GiST exclusion constraints prevent overlapping active slots for either a teacher or a student. Request IDs make retries idempotent. Holds expire after 30 minutes; a verified payment event is required to confirm a hold, and a late event cannot confirm an expired slot.

RLS is enabled and direct grants to `anon`, `authenticated`, and `service_role` are revoked. Functions have an empty search path and are also revoked from those roles. A future production integration must add reviewed, identity-aware RPC entry points; this scaffold intentionally grants no role permission.

Run the local acceptance with:

```sh
node scripts/backend/school/postgres-acceptance.mjs
```

It requires Docker, `psql`, and the `postgres:17.12-alpine` image. It creates a disposable PostgreSQL container bound to a random loopback port, tests synthetic records including twenty concurrent attempts for one slot, then removes the container. It does not read project credentials or contact Supabase.

## Not included

- Production migration or Supabase function deployment
- Authentication-aware booking or teacher administration APIs
- Payment provider verification, receipt generation, or email delivery
- Backfill or dual-write to `ashtra_private.calendar`, `ashtra_sessions`, Campus, or billing
- Cancellation, refunds, rescheduling, credits, or automated production expiry scheduling
- Teacher fixtures, real teacher profiles, or public availability
