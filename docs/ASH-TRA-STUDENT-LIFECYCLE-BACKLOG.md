# ASH-TRA student lifecycle delivery register

Updated 28 December 2026. This is the persistent work register for the 23-stage commercial student journey. “Implemented” describes repository and infrastructure capability; it does not imply a genuine production transaction or delivery. Close each external acceptance with provider evidence and synthetic or expressly authorised accounts only.

| # | Stage | State | Current implementation and evidence | Remaining acceptance |
|---:|---|---|---|---|
| 1 | Website discovery | Implemented / acquisition unverified | Public bilingual site, sitemap, robots, social metadata and release checks | Verify search indexing and measure real acquisition channels |
| 2 | Course exploration | Implemented | English and Brazilian Portuguese school and programme routes, outcomes and methodology | Live-content review and route-level accessibility review |
| 3 | Teacher selection | Partial | School schedules and teacher records exist. A published timetable does not establish an authenticated teacher | Complete invitation setup and verify hours for each roster |
| 4 | Registration | Implemented / hosted acceptance pending | Registration uses Supabase PKCE. The server returns the membership role before learner onboarding begins | Verify both role journeys and recovery privately |
| 5 | Email verification | Partial provider evidence | Resend reported delivery of teacher invitations, a learner signup link and an authorised one-time learner code. That does not establish successful account activation or automated lesson emails | Confirm signup, expiry, resend and bounce handling |
| 6 | Onboarding | Implemented / account acceptance pending | Learner-only goals, level, exam details, preferred language and time zone. A failed profile save can be retried without replaying registration | Verify the real teacher view and resume after interruption |
| 7 | Package selection | Test-only | An onboarded learner can request a first order for 1, 5, 10, 15 or 20 lessons at USD 25 each with a verified active teacher. Teacher recommendations still apply after lessons | Confirm the first product and approve pricing and policies |
| 8 | Real payment | Missing live implementation | The Edge Function and hosted database restrict Checkout sessions to test mode | Implement isolated live settlement, obtain approval and verify the complete delivery path |
| 9 | Payment verification | Sandbox code only | Signature verification, fresh provider lookup, duplicate protection and exception recording exist | Verify the correct event destination, two sandbox payments, partial refunds and disputes |
| 10 | Credit allocation | Test path implemented | Settlement and credit idempotency pass PostgreSQL 17 and synthetic callback tests | Prove only a provider-verified sandbox order grants credits to its authenticated learner |
| 11 | Availability selection | Partial | Weekly hours and school conflicts; teachers can manage their weekly windows; public fallback is labelled as a preference | Founder completes Google OAuth consent; verify free/busy, token refresh and Portuguese roster |
| 12 | Lesson booking | Test-only / email request available | Protected hold, collision prevention, expiry and sandbox booking path | Verify confirmed production calendar booking and cancellation with authorised test accounts |
| 13 | Calendar synchronisation | Partial | Single-calendar integration implemented. Owner consent and Google event delivery remain unverified | Verify calendar association and real reconciliation on create, move and cancellation |
| 14 | Confirmation | Drafts only | The scheduler prepares revision-aware learner messages | Verify teacher and learner notifications through the protected sender |
| 15 | Automated reminders | Partial | The hosted cron prepares drafts. Successful cron runs do not prove dispatch | Verify approval, automated dispatch, retries, preferences and provider delivery |
| 16 | Live classroom | Synthetic media verified | Signed-in learner and guest paths tested with a teacher, two browser contexts and active session renewal | Validate real devices, mobile, separate networks, relay and fallback |
| 17 | Lesson completion | Implemented | Assigned teacher records attendance and completion in Campus | Verify with a mapped teacher and reconcile the lesson and package balance |
| 18 | Feedback | Implemented | Private teacher assessment and published learner feedback | Verify learner/teacher isolation and delivery on an authorised account |
| 19 | Homework | Implemented | Teacher assigns text homework; learner submits an answer; private lesson files are supported | Verify end-to-end review and feedback, plus agreed file/submission limits |
| 20 | Progress tracking | Partial | Lesson history, goals, level, exam need, teacher assessment and feedback are visible by role | Define progress measures and verify history across completed lessons |
| 21 | Package renewal | Partial | A reserve that leaves at most two credits creates one approval-gated draft. Test-only drafts cannot be sent | Verify renewal timing, delivery, customer consent and a follow-on order |
| 22 | Repeat purchase | Test-only / connected acceptance pending | Repeat package order, signed settlement and idempotent credit grant pass synthetic tests; server quotes now preserve $25 per lesson | Complete two connected sandbox purchases and repeat bookings with one controlled learner |
| 23 | Continued education | Not accepted end-to-end | The components above exist in parts, with schedule/communications/payment gates still open | Run the entire guest-to-follow-up-to-repeat-purchase journey with connected integrations |

## Release 31 on 28 December 2026

Resend reported delivery of a real, operator-approved setup email. Its code was generated by Supabase Auth and sent only to the authorised learner address. This proves delivery to the receiving mail server. The learner must still verify the code and create their own password before the membership and learning profile can be checked.

The new authenticated Campus order route checks the learner’s own verified account and completed profile. It requires a linked, verified teacher with a schedule, programmes and the published USD rate. The checkout service rechecks ownership, the server price and Google availability before requesting a Stripe test session. The previous browser permission for checkout omitted headers used by Campus. The production probe now tests that preflight. The portal checks order status on return and requires a matching grant before displaying a credited status. Expired and failed sessions close their own orders. All purchases, balances and redemptions on this route remain isolated tests.

A disposable PostgreSQL 17 run covered signup, role isolation, first purchase, expiry, replay, initial credit, redemption and restoration. Browser fixtures exercised unavailable calendars and payment status. The dedicated Stripe sandbox inventory returned no webhook endpoints and no event destinations. No connected payment was attempted. No teacher account was linked at review time.

## Assisted registration in release 30

A pending learner can now enter a Supabase email code on their own device at [Campus](https://ash-tra.com/campus/?setup=code). The operator approves one private delivery. Normal public registration still uses a PKCE link opened in the same browser. Code verification and the fresh, authenticated membership RPC remain mandatory on the assisted route. This does not create an administrator or assign a teacher. Verify delivery, activation and profile persistence separately.

## Release 29 review on 27 December 2026

Release 28 on Cloudflare was built from `360d9d96`. The generated review copy is excluded by the Pages build. All 29 migration versions and the 19 source files returned for the six hosted functions matched the repository. No historical migration should be applied during a Pages release.

### Before accepting a student payment

1. Complete verification in the same browser that requested the Campus link. Test an authorised learner, an invited teacher and the founder separately. Confirm the correct assigned teacher sees the saved profile after a lesson is linked. Keep the Portuguese roster closed until there is an approved teacher and a real schedule.
2. Rotate the previously exposed OAuth credential before use. In School Administration choose Google Calendar, then Connect calendar. Verify free/busy, token refresh and create, move and cancel on the target calendar. The current connection model has one calendar. Define the calendar mapping before adding independently scheduled teachers.
3. Reconcile the earlier CLI webhook report with the intended Stripe sandbox. The latest provider inventory did not establish the required school destination. Use the six events in INTEGRATIONS.md, signed requests and a dedicated sandbox key. A provider session without a matching school handle and ledger entry cannot prove fulfilment.
4. Validate the first-purchase path in release 31 with the approved products and commercial terms. Keep all test sales isolated. Add a separately authorised production payment path, production ledger constraints, real credit redemption, cancellations, refunds and reconciliation. Replacing a key cannot do this.
5. Verify the complete controlled cycle twice, including settlement, credits, cancellation, calendar recovery, teacher and learner delivery, two devices on separate networks, attendance, feedback, homework and renewal. Prove that scheduled drafts are approved and dispatched by the protected sender. Check delivery events, deduplication, retry and suppression. Keep personal information, payment references and credentials outside the repository.

### Reproducible release checks

Run `npm run build:pages` and `node scripts/backend/school/postgres-acceptance.mjs --native` with PostgreSQL 17 on PATH. The latter creates a disposable cluster and tests fresh registration, invitation consumption, roles, profile access, payments, credits and concurrent reservations. Run the Python browser suites with Chromium, including `scripts/test_account.py`, `scripts/test_campus.py`, `scripts/test_campus_access.py`, `scripts/test_school_admin.py`, `scripts/test_requests.py`, `scripts/test_lesson_availability.py` and `scripts/test_school_room.py`. Repeat the room suite with `ASHTRA_ROOM_LEARNER=1` for two signed-in synthetic roles. Both room paths require received audio samples and decoded video frames. They use local signalling and generated media.

After publication run `npm run school:production`. Exit status 2 indicates outstanding service reviews even when HTTP checks pass. This probe does not certify a transaction or an attended lesson.
