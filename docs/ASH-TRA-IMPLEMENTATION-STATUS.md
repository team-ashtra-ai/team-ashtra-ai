# ASH-TRA implementation status

Updated 27 December 2026. Use this file for operational handover. The Project 002 roadmap is historical. The static HTML files, deployed migrations and provider checks take precedence over older setup notes. Keep identifiers for individual learners and all credentials out of this public repository.

## Release record

- Starting main and Cloudflare production both at 04e6f76, release ashtra-static-20261227-12. The Pages API reported success and the apex release file matched. No Actions runs or open issues were returned. The previous PR is closed. No additional platform roadmap was present.
- 8d00197 added the locale and teacher handoff, email route and filtered export. 67fefcf added pagination and late refund idempotency. 2354088 added the school workspaces, packages, classroom and reminders. 04e6f76 added invitations, private files, preferences and service checks.
- ASH-13 changes scripts/pages-build.mjs, scripts/backend/school/postgres-acceptance.mjs, README.md, release.json and this log. The build now includes all six vCards and three verified brand archives. Temporary PostgreSQL clusters can run without Docker using PostgreSQL 17 tools on PATH and `node scripts/backend/school/postgres-acceptance.mjs --native`. The runner binds only to loopback with a random password and removes its own data.

## Verification

- Node 24, npm run build:pages passed. 493 HTML documents, 448 sitemap entries, shared shell, links, assets, bilingual forms, 37 school tests and export rules passed. The filtered build contains 1,617 tracked files. ZIP integrity and all six contact cards checked separately.
- PostgreSQL 17.12, isolated synthetic data. The existing database harness passed role, access, schedule, confirmation, credit, expiry, document and assessment checks. Twenty concurrent connections competed for a single real-mode fixture slot. One reservation succeeded and 19 were excluded. The initial harness substitutes earlier school tables and Auth and Storage services.
- Chromium with intercepted APIs passed scripts/test_requests.py, test_campus.py, test_campus_access.py, test_school_admin.py, test_lesson_availability.py and test_school_room.py. Contact exercised 48 journeys and 32 layouts. The two-context classroom used simulated media and signalling. No cross-network acceptance.
- Supabase had 19 migrations. All 14 repository versions were present. Ten matched byte for byte and four differed only by final newline or transaction boundaries. The five older prerequisites were missing locally. The branch integration reports MIGRATIONS_FAILED from December 17 despite the healthy database and later applied migrations. Do not replay old migrations against production.
- Source matched deployed intake v13, lesson-checkout v7, campus-access v1 and send-approved-email v14. Separate legacy ashtra-stripe-test v5 remains gated. Both one-minute cron jobs are enabled. The school-materials bucket is private with an 8 MiB limit. Public Campus, billing, availability and administration functions run as invoker. Direct access to private RLS tables is intentionally denied. No health lints. Password breach checking is disabled on Free. Do not weaken RLS to clear informational findings.

## Acceptance register

Each row gives the dependency, completion criterion, current implementation and verification, deployment and blocker. A sandbox result never authorises live fulfilment.

| ID | Priority | Scope and dependency | Acceptance | Implementation and evidence | Release and residual blocker |
|---|---|---|---|---|---|
| ASH-13 | 0 | Pages, filtered artifact | Both domains serve public files and downloads only | Build passed locally | Root at baseline, switch and smoke pending |
| DB-01 | 0 | Schema history and foreign keys | Full replay and zero uncovered foreign keys | 11 uncovered keys, five missing historical files | Remote current, isolated replay needed |
| AUTH-01 | 0 | Login, RLS, role revocation, recovery | Two real users cannot read each other's records, role removal takes effect | SQL and browser simulations passed | Auth enabled, real account acceptance pending, leaked-password feature needs Pro or higher |
| FORM-01 | 0 | Intake and Turnstile | Valid proof writes once and wrong, expired and replayed proofs fail | Public widget matches hostname, service role has insert, HTTP 503 logged | Intake deployed, Edge secret provisioning unverified |
| PAY-01 | 0 | Stripe test keys, flag and callback | Signed sandbox event reconciles once, failure and expiry release holds | Test-only lesson and package handlers, simulated callbacks | Checkout 503, no sandbox webhook endpoint, no checkout sessions |
| MAIL-01 | 0 | Protected sender, recipient approval | Approved message accepted once, provider delivery and bounce tracked | Domain, DKIM and SPF verified. Approvals and draft safeguards exist | No delivery proof, check sender secrets and DMARC |
| BOOK-01 | 1 | Availability, FORM-01, PAY-01 | Real teacher, student timezone, single hold, confirmed calendar, reschedule and cancellation | One English teacher, 4 programmes, 200 programme and time pairs over 7 days, zero Portuguese pairs. SQL race passed | Email request available. Test holds do not reserve real inventory. No Portuguese teacher configured |
| EDU-01 | 1 | Teacher identity, booking and claim | Invite, verified login, teacher assessment, eligible order, grant once and redeem | SQL fixtures and browser doubles only | No linked teacher identity at baseline. Test packages only |
| PAY-02 | 1 | PAY-01, financial policy | Refunds, disputes, receipts, invoices and live entitlements reconcile | Live account reports charges and payouts enabled, no currently due fields. Existing BRL products do not establish school pricing | Live sales disabled. Require approved terms, currency, tax, cancellation and refund rules and full acceptance |
| HQ-01 | 2 | Mapped staff, teacher and administrator identities | Operate schedules, leads, payments, cases, reports, documents, approval queue, settings and audit with role checks | Admin and desk implemented in part, one admin, simulated checks | Deployed. Verify staff actions, reporting and financial exceptions with genuine mappings |
| CAMP-01 | 2 | AUTH-01 and EDU-01 | Both roles see only assigned appointments, progress, homework, feedback, files, preferences and notices | Permission and browser fixtures passed | Deployed. Real invitation, recovery and private transfer outstanding |
| ROOM-01 | 2 | Confirmed session and network access | Correct participants, devices, reconnect, screen sharing, board, chat, end and expiry on separate networks | Synthetic two-peer test passed | Deployed. Independent networks, relay and mobile devices unverified |
| MSG-01 | 2 | MAIL-01 and BOOK-01 | Consent, unsubscribe, reminders, receipts, invites and changes delivered without duplicates | Queues and preferences partially implemented | Cron active, provider lifecycle pending |
| WEB-01 | 3 | Bilingual public pages | Both schools, programme, teacher, policy, navigation, metadata, forms and keyboard journeys verified | Static checks and selected Chromium journeys passed | Review media, non-Chromium, assistive technology, performance and live links |
| OPS-01 | 4 | All critical gates | Backup restore, alerting, rollback, logs and complete guest-to-credit scenario | No full run yet | Commercial release blocked |

## Continuation

Current work is ASH-13 followed by DB-01. Verify the Pages build and production release, then replay the exact historical database prerequisites locally. If the public build fails, keep the last good Pages deployment and correct the build before retrying. Roll back a frontend change with a normal revert and verify release.json. Database or Edge changes need their own verification and recovery procedure.
