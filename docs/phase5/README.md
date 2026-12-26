# Stripe test checkout · off by default

[Implementation and acceptance tests](../../scripts/backend/stripe-test/)

The founder chose Stripe and deferred setup. The ASH-TRA Supabase project has the test ledger and the `ashtra-stripe-test` Edge Function. No live payments, refund initiation, fiscal documents, automatic receipts or changes to actual tuition balances are implemented here. Do not reapply the installed migration. As of 2026-12-26, a synthetic unauthenticated POST to the deployed function returned HTTP 503 with `configured:false`; the required Stripe sandbox key, webhook signing secret and server Supabase key are not configured. The lesson availability page is live, but test checkout cannot start until those secrets are provisioned.

[Campus operations](../phase4/README.md) · [Roadmap](../PROJECT-002-ROADMAP.md) · [Stripe testing](https://docs.stripe.com/testing) · [Webhook signatures](https://docs.stripe.com/webhooks/signature)

## When the school is ready for a supervised test

1. Use a dedicated Stripe sandbox. Keep provider emails off and use only synthetic school accounts and test cards. Confirm an assigned staff account, a separate learner, an admitted offer and an active individual enrolment. The Campus switch is project-wide. Do not enable it alongside actual students.
2. In Stripe register a **test** webhook destination for the following URL. Select the seven events below. Configure snapshot events with the API version used by the pinned SDK. Never share secret keys in chat, code, screenshots or build variables.

   `https://girhytnjqizlklfpynkk.supabase.co/functions/v1/ashtra-stripe-test`

   - checkout.session.completed
   - checkout.session.expired
   - checkout.session.async_payment_succeeded
   - checkout.session.async_payment_failed
   - payment_intent.payment_failed
   - charge.refunded
   - refund.updated

3. Save the sandbox secret key as `ASHTRA_STRIPE_TEST_KEY` (sk_test_ prefix) and this endpoint's signing secret as `ASHTRA_STRIPE_TEST_SIGNING_SECRET` (whsec_ prefix) in [Supabase Edge Function secrets](https://supabase.com/dashboard/project/girhytnjqizlklfpynkk/functions/secrets). The function also uses the existing server-only `ASHTRA_SUPABASE_SECRET_KEY`. No Stripe browser key is required. The deployed function has gateway JWT validation disabled for signed webhooks. It verifies raw webhook signatures through the SDK. Checkout uses the learner's bearer token for database authorisation. An unsigned request without credentials must never return a session.
4. Only after configuration, use the private SQL editor to enable the test UI. Check that Records displays a test notice. To stop new sessions set enabled to false. Previously issued sessions can still exist in Stripe. Expire open sessions in the sandbox and reconcile outstanding events before removing credentials.

```sql
-- Supervised test only
update ashtra_private.stripe_config set enabled=true where singleton;
-- Stop new checkouts after the test
update ashtra_private.stripe_config set enabled=false where singleton;
```

## Acceptance run

- Staff open Records and create a USD instalment below the agreed total. Check the cap and cancel an unstarted item. Create another and open it as the assigned learner. Confirm a different learner cannot see it. An open session must be reused on retry. A browser cancellation returns to Campus and does not refund or settle anything.
- Test a decline followed by success, expiration, a second instalment, webhook retry and delayed delivery. Re-enter Campus after returning from Stripe. The return URL has no authority over payment status. Only verified provider snapshots can record settlement. A mismatch or provider outage requires investigation before another attempt.
- Use the **sandbox dashboard** for partial and full refunds. Compare Stripe amounts and IDs against the query below. Verify just one simulated receipt per change in money, including when resending an event. A failed or stale checkout with no linked session requires manual review against the Stripe trial metadata before retrying. Never clear a record to bypass this check.
- Repeat for both schools. Record the test date, reviewer, provider event IDs and discrepancies privately. The consistency flag compares local event totals with the test ledger. It does not reconcile processor fees, exchange rates or bank settlement.

```sql
select id, session_id, intent, status, cents, paid, returned, net_usd_cents,
       fiscal_reference, consistent
from ashtra_private.reconcile_test;
select trial, event_id, kind, paid_delta, returned_delta, received
from ashtra_private.stripe_events order by received;
select trial, event_id, status from ashtra_private.test_receipts;
```

## Verification and remaining work

Run acceptance.sql against an isolated database with Phases 3–5 installed. Its synthetic changes roll back. Run test_stripe.mjs with Node 24 and stripe@23.4.0 installed in an isolated working directory alongside index.ts. It intercepts all provider and database traffic. Run scripts/test_campus.py with Chromium and Playwright from the website root. These checks cannot prove actual provider delivery.

A separate production implementation and approval are required. Agree settlement currency, costs, refund authority, tax handling and fiscal references. Implement production reconciliation, reviewed receipts through the protected Resend-only approval workflow, and exception handling before authorising any specific live payment or reversal. Never put live keys into this function or forward test receipts to the real message queue.
