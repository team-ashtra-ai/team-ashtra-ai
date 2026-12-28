# ASH-TRA student lifecycle delivery register

Updated 28 December 2026. This is the persistent work register for the 23-stage commercial student journey. “Implemented” describes repository and infrastructure capability; it does not imply a genuine production transaction or delivery. Close each external acceptance with provider evidence and synthetic or expressly authorised accounts only.

| # | Stage | State | Current implementation and evidence | Remaining acceptance |
|---:|---|---|---|---|
| 1 | Website discovery | Implemented / acquisition unverified | Public bilingual site, sitemap, robots, social metadata and release checks | Verify search indexing and measure real acquisition channels |
| 2 | Course exploration | Implemented | English and Brazilian Portuguese school and programme routes, outcomes and methodology | Live-content review and route-level accessibility review |
| 3 | Teacher selection | English teacher linked | The active English teacher has a verified staff account, five weekly windows and four programmes | Confirm real calendar capacity and the Portuguese roster |
| 4 | Registration | Controlled hosted accounts passed | Supabase recorded separate learner and invited English teacher memberships and subsequent password sign-ins | Test recovery and independent public signup on a new device |
| 5 | Email verification | Controlled delivery and verification passed | Both accounts completed Supabase email verification after Resend delivered one-time codes | Confirm public PKCE link completion, expiry, resend and bounce handling |
| 6 | Onboarding | Hosted profile saved | The learner granted privacy consent and saved a profile, preferred language and time zone. Resend confirmed delivery of one scheduled welcome | Verify teacher access after an assigned lesson and learner resume |
| 7 | Package selection | Test-only | An onboarded learner can request a first order for 1, 5, 10, 15 or 20 lessons at USD 25 each with a verified active teacher. Teacher recommendations still apply after lessons | Confirm the first product and approve pricing and policies |
| 8 | Real payment | Not implemented / correctly gated | Live payments remain disabled. The ASH-TRA test sandbox has an enabled USD 25 Checkout path; no card was submitted and no payment was completed | Complete the connected sandbox acceptance, approve commercial terms, then implement and explicitly authorise a separate live path |
| 9 | Payment verification | Sandbox destination verified; webhook fix pending deploy | The test-mode Stripe destination is enabled for the correct Supabase function and all six required events. A signed expiry probe reached the function but received HTTP 503 because the public test gate also blocked webhooks; local code now separates the gates | Deploy and verify signed delivery with the gate off, then complete test settlement, duplicate delivery, refunds and disputes |
| 10 | Credit allocation | Test path implemented | Settlement and credit idempotency pass PostgreSQL 17 and synthetic callback tests | Prove only a provider-verified sandbox order grants credits to its authenticated learner |
| 11 | Availability selection | Partial | English live Google free/busy returned 199 distinct teacher starts and 796 programme options over 28 days; Portuguese has no published times | Verify calendar event create/move/cancel and obtain a real Portuguese teacher roster and schedule |
| 12 | Lesson booking | Test-only / email request available | Protected hold, collision prevention and expiry are implemented. Test-only reservations are excluded from live availability and schedule conflicts | Verify paid sandbox settlement and booking without changing live teacher schedules |
| 13 | Calendar synchronisation | Sandbox isolation implemented locally; production deployment pending | A private São Paulo-time-zone sandbox calendar exists. Test events use a separate calendar ID and event-ID prefix, have no attendees and send no calendar notifications; ordinary lessons retain the production path | Set the dedicated Supabase secret, deploy, then verify sandbox create/move/cancel and production isolation with a paid test booking |
| 14 | Confirmation | Controlled sender verified | Learner and teacher notices are separate, revision-aware and restricted to current recipients | Verify both real booking notifications after calendar confirmation |
| 15 | Automated reminders | Dispatch operational, rules off | Hosted cron and the protected sender delivered one approved welcome. Reminder deadlines and suppression are checked separately | Approve the intended rules and prove delivery for a real booking at each interval |
| 16 | Live classroom | Synthetic media verified | Signed-in learner and guest paths tested with a teacher, two browser contexts and active session renewal | Validate real devices, mobile, separate networks, relay and fallback |
| 17 | Lesson completion | Implemented | Assigned teacher records attendance and completion in Campus | Verify with a mapped teacher and reconcile the lesson and package balance |
| 18 | Feedback | Implemented | Private teacher assessment and published learner feedback | Verify learner/teacher isolation and delivery on an authorised account |
| 19 | Homework | Implemented | Teacher assigns text homework; learner submits an answer; private lesson files are supported | Verify end-to-end review and feedback, plus agreed file/submission limits |
| 20 | Progress tracking | Partial | Lesson history, goals, level, exam need, teacher assessment and feedback are visible by role | Define progress measures and verify history across completed lessons |
| 21 | Package renewal | Partial | A reserve that leaves at most two credits creates one approval-gated draft. Test-only drafts cannot be sent | Verify renewal timing, delivery, customer consent and a follow-on order |
| 22 | Repeat purchase | Test-only / connected acceptance pending | Repeat package order, signed settlement and idempotent credit grant pass synthetic tests; server quotes now preserve $25 per lesson | Complete two connected sandbox purchases and repeat bookings with one controlled learner |
| 23 | Continued education | Not accepted end-to-end | The components above exist in parts, with schedule/communications/payment gates still open | Run the entire guest-to-follow-up-to-repeat-purchase journey with connected integrations |

## Release 32 on 28 December 2026

The controlled learner completed email verification, consent, profile setup and a subsequent sign-in. The invited English teacher verified a separate account, signed in and linked to the existing English teaching record. The learner has no staff or administrator role. The teacher has staff access without administrator permissions. The Portuguese record remains inactive.

The scheduler dispatched one manually approved welcome to the authorised learner. The message ledger recorded one attempt and Resend reported delivery. All six automatic email categories remain off. No booking notification, reminder, sale or live lesson was verified by this welcome.

## Read-only production recheck after release 32 · 28 December 2026

- `npm run school:production` matched the deployed release marker and six public JavaScript assets to this checkout. All 40 probes completed with zero technical failures and two review items.
- The English availability endpoint reported `calendar_checked=true`, with 199 distinct teacher starts and 796 programme options across the 28-day window. This verifies live free/busy reads only, not a booking or calendar event write. Portuguese returned no published times.
- Anonymous administration and learner-profile reads remained denied; Campus checkout preflight allowed its required headers. The public sandbox checkout gate reported disabled. `npm run school:hosted` confirmed only that the dedicated Stripe test key and signing-secret names exist; their values, mode, webhook destination and event delivery were not inspected or verified.
- The Pages Turnstile verifier returned HTTP 204 to a read-only HEAD probe. The direct Supabase `TURNSTILE_SECRET_KEY` name was absent; a valid challenge and real intake submission remain unverified.
- `npm test` passed. Under Node 24.22.3, all 64 school tests and `npm run build:pages` passed; the isolated build contained 1,619 public files. No account actions, form submissions, Stripe transactions, email deliveries or Google Calendar writes were performed.

## Supervised sandbox checkout attempt · 28 December 2026

- A synthetic English lesson request passed Turnstile and intake with HTTP 202. The subsequent `lesson-checkout` request returned HTTP 503 twice. No Checkout URL, payment, webhook settlement, credit grant or calendar event was confirmed. The Edge request logs showed a function error, while application logs contained no actionable detail.
- The public sandbox gate was restored to `false` after the attempt. Any accepted test hold is not a confirmed booking and expires automatically.
- Release 33 adds allow-listed Stripe/RPC error diagnostics without logging error messages, response bodies, credentials or learner data. The bilingual contact form now identifies sandbox-only requests, and a fresh Turnstile proof no longer clears the checkout failure message.
- Live browser review then found the explicit “Open test checkout form” action dropped the `checkout=test` marker. Release 34 preserves that marker so the contact-page disclosure is shown on the actual test journey. The sandbox gate remains off.
- Release 34 passed all 66 school tests, website checks and the 1,619-file Pages build. The local browser journey also passed with a mocked 503, same-request retry, visible disclosure in both languages and no overflow at eight required widths. The post-deployment supervised retry is recorded below; keep the sandbox gate off outside supervised acceptance.
- The post-release-34 supervised retry reached intake (HTTP 202), then failed to create a Checkout Session (HTTP 503). The sanitized function log identifies an upstream `StripeInvalidRequestError` (HTTP 400); release 34 did not log the provider's rejected parameter. No Checkout URL, payment, webhook settlement, credit grant or calendar event was confirmed. The sandbox gate was disabled immediately afterward, and the readiness endpoint confirmed `enabled=false`.
- Release 35 adds allow-listed logging for Stripe's parameter *name* only, with a regression test proving parameter values remain redacted. The resulting supervised retry is recorded below; keep the gate off outside supervised attempts.
- The post-release-35 same-request retry again reached intake (HTTP 202), and its sanitized Stripe diagnostic identified `payment_method_types` as the rejected parameter. Stripe's current Checkout API documents `allowed_payment_method_types` as the supported filter; release 36 switches both lesson and package sessions to that card-only filter. No Checkout URL or payment was confirmed in this retry; the sandbox gate is off.
- The post-release-36 retry reached Stripe but returned `StripeIdempotencyError` (HTTP 400): the original idempotency key had already been used with the retired request shape. No Checkout URL or payment was confirmed, and the gate was closed. Release 37 versions lesson and package idempotency keys so this held request can retry with the corrected parameters while retaining same-version retry deduplication.
- After release 37, the same synthetic request opened a Stripe-hosted Sandbox Checkout and displayed the server-priced USD 25.00 lesson. No card details or payment were submitted, so no payment verification, credit allocation, lesson confirmation, or calendar sync occurred. The test gate was closed immediately and readiness confirmed `enabled=false`. This resolves the repeated checkout 503 for the supervised request.
- Keep live-mode payment disabled. A test payment is still pending; the live calendar route and webhook gate must be deployed and verified before submitting a test card.

### Next executable work and founder dependencies

1. Obtain consent for the hosted Supabase sandbox-calendar secret update and Edge Function deployment. Then verify that the signed expiry event returns successfully with the public test gate still off.
2. Run one controlled test payment after the calendar/webhook deployment, then verify its test-only booking, event, confirmation path and idempotent replay. Keep the public gate off again immediately afterward.
3. Obtain the Portuguese teacher's real, founder-approved identity, qualifications, contact address and availability through the secure administration workflow. Repository and migration history contain no approved Portuguese schedule; do not invent one.
4. Confirm the lesson and package prices, duration, cancellation/refund terms and tax/invoicing policy for each school. Live payment activation remains blocked until those terms and separate explicit financial authorisation are confirmed.

## Release 39 · sandbox isolation and webhook gate correction · 28 December 2026

- Created a private `ASH-TRA Sandbox` Google Calendar owned by the existing ASH-TRA Google account, with the `America/Sao_Paulo` time zone and public sharing disabled.
- Implemented test-only calendar routing locally. Sandbox events have a distinct stable ID prefix, explicit test-only labeling, no attendees and `sendUpdates=none`; create, reschedule and cancellation target only the sandbox calendar. A missing sandbox ID or an event ID from the other environment fails closed. Production events continue to use the configured school calendar and attendee notifications.
- The current Stripe account is the `ASH-TRA school testing` sandbox. Its enabled destination points to the production `lesson-checkout` function, is `livemode=false`, and subscribes to exactly the six required events. The configured test signing-secret name exists in Supabase, but its value was neither read nor exposed.
- A Stripe-generated `checkout.session.expired` test event reached the hosted function. Supabase recorded HTTP 503 because `ASHTRA_STRIPE_TEST_BOOKING_ENABLED=false` also disabled webhook handling. Changed the local handler so the flag gates only new public test checkouts; configured, signed test webhooks remain processable while checkout stays closed. Added regression tests for this split.
- The complete school test suite passes (74 cases), and `npm test` passes. No sandbox payment, credit grant, customer email or calendar event has been created.
- Release 39 is live on Cloudflare Pages. `npm run school:production` matched the live release marker and all six checked JavaScript assets, with 40 probes, zero technical failures and two known reviews (Portuguese has no published times; the sandbox checkout gate remains off).
- The Stripe-generated Checkout Session is confirmed `expired`, `unpaid` and test-mode. Its trigger-created test product and price were both deactivated; no live payment or school-ledger record was created.
- Supabase configuration and Edge Function deployment are pending the CLI's required production-mutation confirmation. The attempted secret update made no change. No migration is needed for this calendar-ID configuration.

## Release 31 on 28 December 2026

At release 31 the controlled registration email had been delivered. Verification and a subsequent password sign-in were confirmed during release 32.

The new authenticated Campus order route checks the learner’s own verified account and completed profile. It requires a linked, verified teacher with a schedule, programmes and the published USD rate. The checkout service rechecks ownership, the server price and Google availability before requesting a Stripe test session. The previous browser permission for checkout omitted headers used by Campus. The production probe now tests that preflight. The portal checks order status on return and requires a matching grant before displaying a credited status. Expired and failed sessions close their own orders. All purchases, balances and redemptions on this route remain isolated tests.

A disposable PostgreSQL 17 run covered signup, role isolation, first purchase, expiry, replay, initial credit, redemption and restoration. Browser fixtures exercised unavailable calendars and payment status. The dedicated Stripe sandbox inventory returned no webhook endpoints and no event destinations. No connected payment was attempted. No teacher account was linked at review time.

## Assisted registration in release 30

A pending learner can now enter a Supabase email code on their own device at [Campus](https://ash-tra.com/campus/?setup=code). The operator approves one private delivery. Normal public registration still uses a PKCE link opened in the same browser. Code verification and the fresh, authenticated membership RPC remain mandatory on the assisted route. This does not create an administrator or assign a teacher. Verify delivery, activation and profile persistence separately.

## Release 29 review on 27 December 2026

Release 28 on Cloudflare was built from `360d9d96`. The generated review copy is excluded by the Pages build. All 29 migration versions and the 19 source files returned for the six hosted functions matched the repository. No historical migration should be applied during a Pages release.

### Before accepting a student payment

1. Verify public PKCE registration from the browser that requested the link and test recovery. Confirm that the assigned teacher sees the saved profile only after a confirmed lesson. Keep Portuguese sales closed pending a real roster and schedule.
2. Rotate the previously exposed OAuth credential before use. In School Administration choose Google Calendar, then Connect calendar. Verify free/busy, token refresh and create, move and cancel on the target calendar. The current connection model has one calendar. Define the calendar mapping before adding independently scheduled teachers.
3. Reconcile the earlier CLI webhook report with the intended Stripe sandbox. The latest provider inventory did not establish the required school destination. Use the six events in INTEGRATIONS.md, signed requests and a dedicated sandbox key. A provider session without a matching school handle and ledger entry cannot prove fulfilment.
4. Validate the first-purchase path in release 31 with the approved products and commercial terms. Keep all test sales isolated. Add a separately authorised production payment path, production ledger constraints, real credit redemption, cancellations, refunds and reconciliation. Replacing a key cannot do this.
5. Verify the complete controlled cycle twice, including settlement, credits, cancellation, calendar recovery, teacher and learner delivery, two devices on separate networks, attendance, feedback, homework and renewal. Prove that scheduled drafts are approved and dispatched by the protected sender. Check delivery events, deduplication, retry and suppression. Keep personal information, payment references and credentials outside the repository.

### Reproducible release checks

Run `npm run build:pages` and `node scripts/backend/school/postgres-acceptance.mjs --native` with PostgreSQL 17 on PATH. The latter creates a disposable cluster and tests fresh registration, invitation consumption, roles, profile access, payments, credits and concurrent reservations. Run the Python browser suites with Chromium, including `scripts/test_account.py`, `scripts/test_campus.py`, `scripts/test_campus_access.py`, `scripts/test_school_admin.py`, `scripts/test_requests.py`, `scripts/test_lesson_availability.py` and `scripts/test_school_room.py`. Repeat the room suite with `ASHTRA_ROOM_LEARNER=1` for two signed-in synthetic roles. Both room paths require received audio samples and decoded video frames. They use local signalling and generated media.

After publication run `npm run school:production`. Exit status 2 indicates outstanding service reviews even when HTTP checks pass. This probe does not certify a transaction or an attended lesson.
