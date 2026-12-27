# ASH-TRA student lifecycle delivery register

Updated 27 December 2026. This is the persistent work register for the 23-stage commercial student journey. “Implemented” describes repository and infrastructure capability; it does not imply a genuine production transaction or delivery. Close each external acceptance with provider evidence and synthetic or expressly authorised accounts only.

| # | Stage | State | Current implementation and evidence | Remaining acceptance |
|---:|---|---|---|---|
| 1 | Website discovery | Implemented / acquisition unverified | Public bilingual site, sitemap, robots, social metadata and release checks | Verify search indexing and measure real acquisition channels |
| 2 | Course exploration | Implemented | English and Brazilian Portuguese school and programme routes, outcomes and methodology | Live-content review and route-level accessibility review |
| 3 | Teacher selection | Partial | School timetable and teacher identifiers, protected teacher records and admin profile management | Publish verified qualifications and bios; confirm capacity and both language rosters |
| 4 | Registration | Implemented | Campus email registration uses Supabase OTP/PKCE and verified email; admin/staff access stays allowlisted | Verify signup, recovery and account isolation with authorised real accounts |
| 5 | Email verification | Code implemented / delivery unverified | Supabase verification links and approved Resend sender | Prove hosted delivery, expiry, resend and bounce handling |
| 6 | Onboarding | Implemented in release 26 | New learner setup captures language, time zone, goals, level and exam needs; learner can edit private profile in Campus | Prove profile visibility for teacher and learner with real mapped accounts |
| 7 | Package selection | Test-only / terms pending | USD packages now quote the documented $25 per lesson at every supported quantity, with no volume discount; Campus offers a quote route | Approve currency, tax, invoice, cancellation and refund terms |
| 8 | Real payment | Blocked by activation and policy | Dedicated live-sales gate remains off; no live charge was created | Obtain financial authorisation and approved commercial terms; activate only after delivery acceptance |
| 9 | Payment verification | Code implemented / sandbox acceptance pending | Signed Stripe event verification, session retrieval, idempotency, refund and dispute handling; the authenticated Stripe sandbox has an active endpoint for the six events handled by Checkout | Make a dedicated `sk_test_` key and matching `whsec_` usable by Supabase, then complete a connected sandbox checkout and reconciliation |
| 10 | Credit allocation | Test path implemented | Settlement and credit idempotency pass PostgreSQL 17 and synthetic callback tests | Prove only a provider-verified sandbox order grants credits to its authenticated learner |
| 11 | Availability selection | Partial | Weekly hours and school conflicts; teachers can manage their weekly windows; public fallback is labelled as a preference | Founder completes Google OAuth consent; verify free/busy, token refresh and Portuguese roster |
| 12 | Lesson booking | Test-only / email request available | Protected hold, collision prevention, expiry and sandbox booking path | Verify confirmed production calendar booking and cancellation with authorised test accounts |
| 13 | Calendar synchronisation | Code implemented / owner consent pending | Google free/busy and event create, move and cancel handlers pass synthetic checks | Complete owner consent and verify each event lifecycle in the intended calendar |
| 14 | Confirmation | Queued / delivery unverified | Revision-aware bilingual transactional drafts and approved sender | Verify provider acceptance, delivery, correct participants and duplicate suppression |
| 15 | Automated reminders | Queue and scheduler implemented / delivery unverified | Reminder jobs, retries and bilingual templates pass synthetic tests | Verify schedule, consent, delivered reminder and opt-out boundaries in hosted services |
| 16 | Live classroom | Implemented / network acceptance pending | Private invitation, participant checks, reconnect, devices, screen share, board and chat | Test real devices and separate student/teacher networks, including relay and mobile |
| 17 | Lesson completion | Implemented | Assigned teacher records attendance and completion in Campus | Verify with a mapped teacher and reconcile the lesson and package balance |
| 18 | Feedback | Implemented | Private teacher assessment and published learner feedback | Verify learner/teacher isolation and delivery on an authorised account |
| 19 | Homework | Implemented | Teacher assigns text homework; learner submits an answer; private lesson files are supported | Verify end-to-end review and feedback, plus agreed file/submission limits |
| 20 | Progress tracking | Partial | Lesson history, goals, level, exam need, teacher assessment and feedback are visible by role | Define progress measures and verify history across completed lessons |
| 21 | Package renewal | Implemented / delivery unverified | Release 28 queues one bilingual transactional draft when a package reaches two or fewer credits; Campus shows a matching notice and keeps the quote route. Test-only drafts cannot be sent | Verify timing and delivery with an authorised learner after the connected sandbox cycle is accepted |
| 22 | Repeat purchase | Test-only / connected acceptance pending | Repeat package order, signed settlement and idempotent credit grant pass synthetic tests; server quotes now preserve $25 per lesson | Complete two connected sandbox purchases and repeat bookings with one controlled learner |
| 23 | Continued education | Not accepted end-to-end | The components above exist in parts, with schedule/communications/payment gates still open | Run the entire guest-to-follow-up-to-repeat-purchase journey with connected integrations |

## Current external gates

- Release 28 is active in Cloudflare Pages from commit `7eca0c4a` (deployment `9bd13ccd-a0b4-4ec2-81c0-4778950116ec`). The read-only production probe passed 28 checks with zero technical failures and three reviews: Google owner consent, no published Portuguese times, and test checkout disabled.
- Supabase migrations `20261227223000` and `20261227224500` are applied. All 29 local and hosted migration versions match. `send-approved-email` v27 is deployed with `verify_jwt=false` preserved; no message was sent. A no-auth sender preflight returned 401 after its configuration check, which does not prove provider delivery.
- Stripe CLI is authenticated as the founder but remains in its sandbox context. A test webhook endpoint exists for the school Checkout URL and the six events handled by the function. No reusable dedicated `sk_test_` key is available in that CLI profile, and Supabase's public checkout gate remains false. The generic Stripe secret is not used to infer mode.
- The Google Calendar API is enabled in the owner project, and the authenticated Cloud SDK identity matches the designated owner. Calendar free/busy still returns 403 until the owner grants the requested OAuth consent from School Administration.
- Supabase's secret inventory contains the Resend key, verified sender, automation and Stripe setting names. No values were read. No hosted email was delivered, no valid Turnstile proof was submitted, and no real student booking, payment, calendar event, payout or separate-network classroom session has been claimed.
- Portuguese has no published teacher times. Profile save/read and teacher visibility still need authorised real account acceptance; no account or student record was invented for these checks.

## Next independent execution order

1. Have the founder connect the designated Google Calendar owner from `/school-admin/` and grant the consent requested there; then verify free/busy and one authorised event lifecycle.
2. Have the founder select or create the dedicated test-mode Stripe sandbox credentials, configure Supabase secrets `ASHTRA_STRIPE_TEST_KEY` and `ASHTRA_STRIPE_TEST_SIGNING_SECRET`, and run the connected sandbox purchase, webhook, credit and booking cycle. Keep live sales off.
3. Use an explicitly authorised learner and mapped teacher account for registration, email verification, profile access, lesson, classroom, homework, feedback, renewal and repeat-purchase acceptance. Do not create or contact real accounts without authorisation.
4. Verify hosted Resend delivery, a valid Turnstile intake, cross-network classroom access and financial reconciliation on controlled accounts; keep evidence and policy approvals here.
