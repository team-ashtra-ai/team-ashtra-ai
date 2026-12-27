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
| 7 | Package selection | Test-only / terms pending | Server-quoted packages and frozen USD test order; Campus offers quote route | Approve school pricing, currency, tax, invoice, cancellation and refund terms |
| 8 | Real payment | Blocked by activation and policy | Dedicated live-sales gate remains off; no live charge was created | Obtain financial authorisation and approved commercial terms; activate only after delivery acceptance |
| 9 | Payment verification | Code implemented / live integration unavailable | Signed Stripe event verification, session retrieval, idempotency, refund and dispute handling; hosted checkout gate rejects invalid test-key configuration | Configure dedicated sandbox credentials and webhook, complete a connected test checkout and reconciliation |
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
| 21 | Package renewal | Partial | Eligible package offers and quote route; outbox supports transactional events | Verify low-credit reminder timing and delivered renewal message |
| 22 | Repeat purchase | Test-only | Repeat package order, signed settlement and idempotent credit grant pass synthetic tests | Complete two connected sandbox purchases and repeat bookings with one controlled learner |
| 23 | Continued education | Not accepted end-to-end | The components above exist in parts, with schedule/communications/payment gates still open | Run the entire guest-to-follow-up-to-repeat-purchase journey with connected integrations |

## Current external gates

- Release 26 is active in Cloudflare Pages from commit `d5b7be34`. The latest read-only production probe passed 27 checks with zero technical failures and reviews for Google owner consent, absent published Portuguese times and disabled test checkout. Anonymous learner-profile read was denied.
- Safe secret-shape checks found the dedicated school Stripe test key and signing-secret configuration unusable for checkout. The public gate remains disabled. Do not infer test or live mode from a generic Stripe credential.
- No valid Turnstile submission, hosted email delivery, calendar event, real student booking, live payment, payout or separate-network classroom session has been claimed from this work.
- Release 27 is active from commit `0180a347`. It adds assigned-teacher access to the learner's private education profile, scoped to a confirmed lesson. Both profile migrations were dry-run and applied once; PostgreSQL 17 synthetic isolation, required-field validation and Campus/account browser checks passed. The 28-check production probe had zero technical failures and three service reviews. A signed-in learner save/read and live teacher view remain unverified.

## Next independent execution order

1. Verify profile save/read with an authorised learner account and teacher visibility without exposing another learner’s record.
2. Continue account, lesson, class, materials, teacher and administration acceptance using authorised or synthetic accounts; record each outcome here.
3. Continue the live operational work that does not need provider credentials. Keep email, calendar and checkout claims pending until their own hosted integration succeeds.
4. Resume sandbox Checkout only after dedicated test-mode key and signing secret configuration passes the server's mode checks. Keep the live sales gate off pending founder-controlled financial authorisation and approved service terms.
