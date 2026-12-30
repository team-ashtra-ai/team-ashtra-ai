# ASH-TRA commercial execution missions

## 30 December 2026 · Founder recovery and acceptance continuation

- Founder reports successful learner sign-in after recovery email delivery. Recovery email delivery was observed; password and tokens are not recorded. Expired link rejection and independent fresh signup remain separate checks.
- Founder confirms learner and one teacher available today for a supervised exercise and reports accountant confirmation of manual NFS-e timing and BRL conversion evidence. Accountant's underlying records were not independently inspected. Founder supplied Paraná, Brazil, not a complete approved supplier/service address; request full approved address before public opening.
- User-operated private backup: four original SHA-256 checks passed before/after isolated restoration. Network-isolated Supabase PostgreSQL 17.12 recovery used existing local managed roles (roles dump intentionally not applied because of reserved role protection). Managed Auth/Storage definitions restored before application schema, deferring only the two school material access policies until their dependency existed. DATA restored transactionally with triggers suppressed, then session mode origin. All 99 COPY tables matched, 323 backed-up records, zero count mismatch. No storage objects in snapshot. Both deferred policies present; restored policy counts 5 school + 2 storage. This verifies an isolated data recovery, not role, row-value, provider settings or full disaster recovery equivalence.
- Fresh hosted read-only baseline independently matches all eight restored record totals and seven policy counts. Hosted policy definition digest `86d5b68620d6afaf84cf918a639ddced`; RLS catalogue digest `35037731f89250e5e1ab9b3808fb8c44` (103 tables, 92 RLS-enabled). All 103 hosted foreign keys checked with zero violations. Run the supplemental [read-only backup check](../scripts/backend/school/verify-isolated-recovery.sql) against the isolated container, never as a migration, to compare catalogue fingerprints and check restored referential integrity. Local execution and matching fingerprints not yet observed. Managed roles, effective grants, file bytes (none in snapshot), auth/provider configuration and event reconciliation remain separate from the data exercise.
- No live financial switch, catalogue opening, payment, lesson or public activation performed. Keep the one-learner bounded acceptance window closed until prerequisites and payer readiness; then verify signed order/grant, receipt, calendar and lesson, close and reconcile. Continue with existing sandbox credit for technical/academic acceptance where appropriate.

## Release 77 · Account and controlled commercial acceptance · 30 December 2026

Evidence for the founder's immediate eight-step checklist (separate from the longer seven-mission register below):

1. Four genuine production sign-ins succeeded: HQ administrator, English teacher, Portuguese teacher and designated learner. Both teaching accounts loaded six Campus destinations; learner loaded nine. No credential values, private records or payment details are recorded here.
2. Release 76 `6b49619ec17d6b1434a0f0e14220de76ba617dfb` canonical deployment `6092b8e8-219b-439b-b3ff-46f511174620` succeeded with 178/178 automated tests and 493 pages, 448 sitemap entries, 1,625 public files.
3. After reauthentication on Release 76, all eleven HQ menu destinations changed URL and title; ten loaded without the generic action error. HQ Teaching availability alone attempted the teacher-only RPC although the admin has a separate login. Release 77 uses the existing authenticated roster read for HQ, never the teacher-only action; teachers retain their own confirmation form. Both languages covered by regression tests. Live R77 authenticated verification subsequently passed all eleven destinations, including the corrected teaching hours screen and both confirmations.
4–5. HQ production Launch review showed 1/1 active linked teacher confirmed per school. Hosted readback independently matched each confirmation actor to that teacher's linked account. English confirmed 10:49 and Portuguese 10:50 São Paulo on 30 December. No synthetic or delegated confirmation was inserted.
6. Verified all ten live offer rows: quantities 1, 5, 10, 15 and 20 per teacher, USD 25 per lesson, terms school-20261229. All are disabled with closed audience; no controlled/public window or live order exists. Catalogue configuration is verified; opening is separate.
7. Direct live Stripe account read: card payments active, charges and payouts enabled, details submitted, no currently due requirements. The only live endpoint is enabled and targets lesson-checkout?mode=live with completed, async succeeded, async failed, expired, charge refunded and dispute created events. Provider returned zero open live Checkout Sessions. Prior HQ runtime read confirmed Checkout access and presence of separate live signing secret; live switch remains off. Endpoint configuration does not prove signed delivery, payment capture or settlement.
8. Controlled purchase not performed. Remain closed until the bounded acceptance prerequisites (including isolated restore, required policy/finance evidence and participant readiness) are satisfied and the authorised payer is present. Scope exactly one USD 25 offer to the controlled learner for at most 30 minutes. Enable the runtime gate only for that window, confirm unrelated access remains closed, use the hosted Checkout (never transmit card details in chat), verify one signed live order/grant and receipt, close immediately and reconcile any outstanding session. No charge, public activation or provider setting change in this release.

Local 58 school tests, bilingual intake and Pages policy checks passed; complete local npm test stopped at /about/ absent in the partial workspace. Cloudflare canonical deployment `17c8f172-2390-4f8a-81fa-0b3f44bbb61f` from `d9d80cbff19903bc82d9067e013758ad98d81252` succeeded: 180/180 tests, 493 pages, 448 sitemap entries, 1,625 output files. Browser verified ash-tra.com/release.json reported Release 77 and all eleven authenticated HQ sections worked without the prior action error. Fresh HQ runtime check confirmed live Checkout read access and separate signing secret; sales still off. Controlled learner membership was independently verified as enabled, email-confirmed and linked. Signed webhook, real payment/credits/receipt, settlement, full approved service address and remaining recovery equivalence checks remain unverified. See the newer 30 December continuation above for successful learner recovery and isolated data restoration.

## Release 75 · HQ language continuity and Release 74 production evidence · 30 December 2026

Release 74 deployed from main `784b7d79d299bf896fa489064932a90bc938777d` using canonical Cloudflare deployment `056c439e-8874-4852-927a-915983f48007`. Full build passed 175 school tests, zero failures, 493 pages, 448 sitemap entries and 1,623 output files. Browser read the canonical Release 74 marker and the English and Portuguese administrator sign-in pages. The signed-out language link discarded the intended HQ destination; Release 75 fixes that by preserving only an allowlisted section, never private query values or fragments. Browser fixture now expects the seven launch cards and checks the signed-out language links. 54 local school tests and bilingual intake/Pages policy checks passed; no authenticated browser action or commercial transaction was performed. Check Release 75 deployment separately.

Resend verified both expected SPF return-path CNAMEs and DKIM; Cloudflare holds the matching unproxied send and rsend CNAMEs, DKIM TXT and founder-approved DMARC p=none. Six Supabase Edge Functions are ACTIVE. These are settings/deployment observations, not proof of actual recipient delivery or each function's runtime behaviour. The Release 74 checklist now records the verified domain configuration and full automated build; other provider and participant gates remain open.

## Release 74 · Consolidated production-readiness mission · 30 December 2026

**Sales remain closed.** This is the current execution tracker for the founder's final 12-milestone mission and supersedes earlier status estimates, not the prior evidence. Continue on main. Do not count an implementation, synthetic test, successful deployment or a zero count as genuine participant/provider acceptance.

Baseline: GitHub main `fa3889feb63aa8fc136c8ffda2b1db897c2f4dde` (Release 73). Cloudflare Pages canonical deployment `25db4123-0b7e-450e-a2da-64c8fd1918ec` succeeded from that exact SHA on 30 December. Resend lists ash-tra.com verified, sending enabled. Hosted read-only aggregate: one active linked teacher in each school (one of three planned positions per school); zero recorded hours confirmations; 10 configured offers, zero enabled; zero live orders; zero unfinished calendar jobs, one provider event mapping, zero lesson reports and zero rooms with both roles observed. These counts are not proof of calendar delivery, participation or absence of defects. Security advisor: 61 informational RLS-enabled/no-policy findings and one leaked-password-protection warning, no higher-severity finding returned; do not weaken deny-by-default RLS or treat the advisor as the whole security review.

Release 74 implementation: HQ now distinguishes each school's roster, active, linked and confirmed counts using the server's current `hours_status.coverage.school` and revision-bound confirmation. Missing/invalid roster response displays unavailable, and inactive/unlinked confirmations cannot inflate readiness. Both languages tested. No new sales, teacher, provider or database settings changed. Local 53 available school tests, bilingual intake and Pages policy self-test passed. Full npm test stopped at absent /about/ in the partial checkout; Chromium launcher exists but its binary is absent. The full production build and authenticated browser/assistive-device checks must be checked separately.

### Master launch checklist (52 gates)

Status: **Complete** = production evidence satisfies the whole gate; **Unverified** = implemented but required acceptance missing; **Partial** = not all requirements implemented/verified; **Missing** = implementation absent; **Blocked** = external participant/access/decision needed. No gate is marked Complete solely from code or historical evidence. The Release 75 follow-up independently verifies two configuration/automation gates (2/52); previous verified substeps remain valid. Read alongside the [private reconstruction](ASH-TRA-PRIVATE-PLATFORM-RECONSTRUCTION.md), [lifecycle evidence](ASH-TRA-STUDENT-LIFECYCLE-BACKLOG.md) and [finance operations](ASH-TRA-FINANCE-OPERATIONS.md). P0/P1 are mandatory before opening.

| Gate | Priority | Status | Affected surface / next evidence required |
| --- | --- | --- | --- |
| **Private frontend** | | | |
| All authenticated routes | P1 | Unverified | Campus, portal, HQ: signed-in route walk for learner, teacher and admin. |
| Dashboards functional | P1 | Unverified | school-desk.mjs, school-admin.mjs: founder and staff operational walkthrough with real records. |
| Responsive layouts | P2 | Blocked | test_account.py, test_campus.py, test_school_admin.py: full 11-width matrix with Chromium and actual-device review. |
| Accessibility | P2 | Unverified | site.css and private navigation: keyboard, screen reader and contrast across both languages. |
| No placeholder/dead actions | P1 | Unverified | All private controls: exercise success, loading, error, denied and empty states. |
| Bilingual parity | P1 | Unverified | EN/PT routes and templates: signed-in functional parity. |
| **Authentication and security** | | | |
| Registration and verification | P1 | Unverified | account.mjs, Campus Auth: fresh public signup/verification on independent device. Prior controlled signup passed. |
| Login and recovery | P1 | Partial | Founder confirmed successful learner sign-in after delivered recovery mail; expired-link negative acceptance remains. |
| Secure provisioning | P1 | Unverified | HQ staff invitations: teacher and admin acceptance; no public privilege grant. |
| Role permissions | P0 | Unverified | Campus/HQ RPCs: authenticated cross-account and direct URL negative tests. |
| RLS and endpoint security | P0 | Unverified | Supabase private schemas and functions: prior isolation checks; complete hosted regression. |
| No secrets/critical vulnerabilities | P0 | Unverified | Advisor findings above; scan source/build and review compromised-password mitigation. |
| **Commercial operations** | | | |
| Live Stripe configuration | P0 | Blocked | HQ provider settings: runtime key, separate signing secret and signed delivery acceptance. |
| Correct products and prices | P1 | Unverified | Ten offers configured, previous USD 25 check; verify current enabled catalogue against approved terms and no invented discounts. |
| Payment confirmation/reconciliation | P0 | Blocked | lesson-checkout, Stripe: one authorised live order, signed payment event and payout reconciliation. |
| Automatic credits | P0 | Unverified | package_orders and credit_events: sandbox grants previously verified; demonstrate exactly one live grant. |
| Package expiry/discount rules | P1 | Unverified | Commercial policy and credit ledger: hosted boundary checks recorded; verify current purchase and expiry/discount behaviour. |
| Cancellation, rescheduling/refunds | P1 | Unverified | Campus and HQ: sandbox cancellation/refund evidence, live statutory withdrawal and actual recovery outstanding. |
| Duplicate prevention | P0 | Unverified | checkout/booking idempotency: production controlled concurrency and signed replay acceptance. |
| **Academic operations** | | | |
| Teacher availability | P1 | Partial | Both active linked teachers personally confirmed; planned unfilled positions remain separate from current roster. |
| Booking lifecycle | P1 | Unverified | Both schools: prior sandbox book/move/cancel; verify actual authorised booking. |
| Google Calendar sync | P1 | Unverified | google-calendar: one mapping, zero unfinished jobs; verify live provider event create/move/cancel. |
| Google Meet link and delivery | P1 | Unverified | Confirm conference creation, valid link in invitation and actual recipient access; internal Campus room remains separate. |
| Classroom access | P1 | Blocked | lesson-room.mjs: separately authenticated authorised teacher/learner on two devices/networks. |
| Attendance/completion | P1 | Blocked | Lesson reports: zero actual reports and paired rooms; genuine lesson and completion. |
| Feedback/student progress | P1 | Unverified | Campus academic workflows: publication, homework/submission, privacy and progress with real lesson. |
| **Administration** | | | |
| Founder dashboard | P1 | Unverified | HQ: authenticated operational walkthrough. |
| Student/teacher management | P1 | Unverified | HQ & Campus: authorised onboarding, search, edit, role boundaries. |
| Booking/payment management | P1 | Unverified | HQ: exercise operational records, disputes and calendar recovery. |
| Audited credit adjustments | P1 | Unverified | Service-credit restoration/extension controls: hosted guards previously tested, authorised actual use pending. |
| Reports/accounting exports | P1 | Unverified | Finance CSV, audited references: actual accountant reconciliation. |
| Support/recovery | P1 | Unverified | HQ support and runbook: operator exercises including outages. |
| **Communications** | | | |
| Branded transactional emails | P1 | Unverified | send-approved-email: controlled receipt per template and locale. |
| Email domain auth | P1 | Complete | Resend expected SPF/DKIM verified; Cloudflare matching CNAMEs, DKIM and approved DMARC configured. Received-message acceptance remains a separate gate. |
| Booking/reminders | P1 | Blocked | Approved sender: both intended inboxes and provider events with real booking. |
| Cancellation/rescheduling email | P1 | Unverified | Existing templates/queue: verify genuine delivery for both recipients. |
| Email failure recovery | P1 | Unverified | Dispatch and retry logs: controlled provider rejection/suppression/reconciliation. |
| Newsletter consent/unsubscribe | P1 | Unverified | Public intake, consent and preferences: exercise opt-in/withdrawal and suppression. |
| **Legal/business** | | | |
| Terms reviewed | P1 | Blocked | Founder approved internal policy; verify service address and qualified review where needed. |
| Privacy/LGPD controls | P1 | Blocked | Privacy review: retention, transfer, rights and incident procedures with evidence. |
| Consumer cancellation/refunds | P1 | Unverified | Approved policy + withdrawal/restoration workflow: qualified review and actual case path. |
| Simples Nacional | P1 | Unverified | Founder confirmed; accounting handoff recorded; accountant confirmation outstanding. |
| Manual NFS-e | P1 | Blocked | Accountant-managed workflow: confirm issuance and reconciliation on actual transaction. |
| Bilingual commercial policy | P1 | Unverified | Terms, privacy, contracts and checkout: version/readback and actual acceptance. |
| **Infrastructure and QA** | | | |
| Production environment | P1 | Unverified | Pages R74 exact canonical deployment and bilingual entry verified; R75 and all live provider runtime checks pending. |
| Backups and recovery | P0 | Partial | Isolated 99-table restore passed; supplemental FK, catalogue and role equivalence checks outstanding. |
| Monitoring/logging | P1 | Unverified | HQ calendar/email/payment errors and incident response: operator recovery exercise. |
| Automated tests | P1 | Complete | Release 74 full Pages CI: 175 tests, zero failures; full Release 75 deployment must also pass. Browser and production E2E are separate gates. |
| Production E2E | P0 | Blocked | Genuine supervised journey, no fabricated participation or unexpected charges. |
| Repository documentation | P2 | Partial | This consolidated register is current; README/AGENTS/operations handover need reconciliation after remaining gates. |
| Deploy/rollback | P1 | Unverified | Main deploy successful R73; R74 verification and isolated rollback/recovery evidence needed. |
| No unresolved blockers | P0 | Blocked | Close P0/P1 gates with independent evidence before public sales. |

### Order of remaining execution

1. Verify Release 75 Cloudflare build/deployment and canonical routes, then finish full private responsive/accessibility acceptance (M2/M3/M6/M10).
2. Real teacher confirmations, fresh learner verification/recovery and authorised HQ login; controlled inbox delivery and calendar invitation + Google Meet checks (M3/M5/M7).
3. Verify runtime Stripe live access, webhook and signed delivery. Only when mandatory prerequisites pass, perform the bounded founder-authorised live acceptance; reconcile one payment, receipt, credits, booking, event, payout and bank deposit (M4/M7/M11).
4. Run two-device academic journey through attendance, feedback, homework, progress and renewal. Resolve any observed failures and retest (M5/M10).
5. Complete service-address and privacy/accounting evidence, isolated restore and operational handover, then independently review the 52 gates. Never enable public sales from the tracker alone (M8/M9/M11/M12).


## Release 68 · Campus asset versions · 29 December 2026

**Production verified.** Cloudflare Pages published d516fccb from main. The canonical domain returned ashtra-static-20261229-68 and the same version (5c117910dc091a54) for the Campus script and stylesheet. The controlled learner signed in through the payments page and reached Credits and booking. Course office retained Records through English → Portuguese → English. Reminders and Lessons opened afterwards. Signing out cleared the identity and workspace. No credit was spent and no profile or reminder setting was saved.

The Campus browser test now covers the eight target widths and the additional 820 px billing-disabled case. The full matrix remains unverified because local Chromium was unavailable. The live check used a desktop browser. Authenticated teacher, administrator, paired classroom, controlled inbox, restore and commercial checks remain open.

Production review of release 67 confirmed direct sign-in at /portal/payments/, a usable test credit, Portuguese availability without redemption, the integrated course office and readable booking action. During rollout the browser retained an earlier entry script while loading the new desk. Switching language removed the office. Release 68 stamps all 35 private HTML entries and their module imports with a shared content version at build time. The deployment probe checks the versioned assets against the expected build. Local staged validation passed with the GitHub media inventory and 142 school tests passed. No live sale, booking or reminder change was made.

## Release 67 · Learner workspace follow-up · 29 December 2026

Cloudflare deployed d36529ec and the canonical domain served release 66. The controlled learner opened the live lesson diary, credits, progress, reminders, profile and course office. Switching to Portuguese retained the course office. The public registration, recovery and admin sign-in controls loaded. No settings, bookings or payments were submitted during this review.

The production review identified inherited public control colours and a blank area before the course office. Release 67 isolates the light controls, places the original office inside the workspace pane, condenses the identity area, puts booking before renewal and groups credits by purchase. The authenticated teacher, HQ, full viewport matrix and supervised commercial checks remain open.

## Release 66 · Private platform · 29 December 2026

Campus, the 20 portal entries and ten transactional entry pages share the authenticated workspace and browser policy. Registration and recovery ask for email first. Learners can open credits, progress, learning goals and reminders directly. The diary highlights the next eligible lesson on the loaded page. Course records appear when there is an assigned record. Teachers can review hours from the diary. HQ links to operations, teacher records and the calendar. Classroom device checks precede joining. No change to the payment gates or provider configuration.

Local checks covered 493 pages and 448 sitemap entries using the GitHub tree for missing media paths, bilingual intake, Pages output policy and 140 school tests. Synthetic checks do not establish provider delivery or real attendance. The local Chromium executable was unavailable. Recheck authenticated layouts at 320, 390, 768, 1024, 1440, 1920, 2560 and 3440px with the browser tests in scripts.

Production aggregates before release showed one active linked teacher per school, zero current hours confirmations, zero live offers enabled, zero live orders, zero unfinished calendar jobs and zero rooms with both roles observed. The historical sandbox booking has no report. Do not infer attendance. Each teacher can review the current schedule at /campus/?view=hours and confirm it personally. Continue with the supervised exercise and external evidence listed below. Commercial enrolment remains closed.

## Release 65 and subsequent backend changes

29 December 2026. This update supersedes the Release 61 engineering status. Commercial enrolment remains closed. The founder confirmed registered coverage for both schools. No CNPJ certificate or independent CNAE lookup is requested.

| Area | Implemented on main and deployed | Verification |
| --- | --- | --- |
| Finance | fc3718c3 · 20261229181852. Paid live orders accept audited accounting references and page-level reference exports. | Temporary records tested role, currency, sandbox, duplicate and mismatch handling. Zero real records. See [accounting workflow](ASH-TRA-FINANCE-OPERATIONS.md). |
| Calendar | 916af717 · 20261229182103. Operations lists live review jobs. Check the provider event and connection before confirming a retry. The existing worker handles the latest revision only. | Isolated tests rejected stale, duplicate, wrong-operation, non-admin and sandbox retries. Both existing jobs synced. No calendar changes or invitations made. |
| Teaching | abf97b9f · 20261229182252. Progress now scopes each completed lesson to the assigned teacher. Previously a shared learner could bring another teacher's notes into scope. No lesson reports existed at inspection. The latest answer determines review status. | Temporary two-school learner test showed one lesson to the teacher, both to the learner and no private notes to the learner. Repeated after privilege migration. |
| Onboarding | 86787174 · Lesson summary and cross-device registration link. Request a fresh verification email on the destination device. Recovery and resend preserve the preference. | Canonical release 65 and English IELTS and Portuguese CELPE-Bras summaries observed. Portuguese transfer link contained only public selection and language. Email verification through actual first booking remains to be observed. |
| Email | 315de3fe · Protected sender v59. Bilingual payment and refund emails identify the supplier, explain separate NFS-e handling and link to Credits. | All eight hosted source files matched main. No real mail sent and no unverified automations enabled. |
| Access | 5e4bb5b7 · 20261229182826. Eleven exposed routines now use invoker entry points and private implementations. Retired superseded availability grants. | Role checks, public schedules for both schools and progress isolation passed. Zero public definer routines callable by anonymous or authenticated roles. The remaining advisor warning concerns [leaked-password protection](https://supabase.com/docs/guides/auth/password-security), unavailable on the current Free plan. Billing unchanged. |
| Acceptance | b7da90b9 · 20261229183026. Paid controlled windows lose eligibility immediately. The scheduled task disables paid or expired controlled offers and records the reason. | Temporary cases covered paid, expired, sandbox, public and repeat execution. First scheduled run succeeded. No offer opened. Always check outstanding Stripe sessions separately. |

Fourteen focused Node tests passed along with module syntax and Pages output policy. Full local npm test remains unavailable because the connector checkout lacks the complete shell and page tree. Browser observations cover public routes only. The SQL fixture scripts under scripts/backend/school use temporary data with rollback. They do not establish actual customer, staff, bank or provider acceptance.

**Remaining evidence.** No current teacher confirmations, live orders or classroom activity. Both teachers must confirm their own schedules. Complete the supervised exercise below, controlled inbox and provider delivery checks, live-key and signed webhook checks, real receipt, settlement and bank reconciliation, service address and applicable privacy/accounting review, authenticated operations, account recovery and isolated restore. Keep restricted sales closed until prerequisites pass.

**Founder update, 29 December 2026.** Registered activities cover teaching in both schools. Independent CNAE verification and the CNPJ certificate upload are off the project checklist. No individual code has been verified. Simples Nacional and manual NFS-e issuance by the accountant remain in effect.

29 December 2026 — operational continuation of [launch roadmap](ASH-TRA-LAUNCH-MISSION-ROADMAP.md) and [student lifecycle register](ASH-TRA-STUDENT-LIFECYCLE-BACKLOG.md).

## Gate and evidence

Founder has authorised delegated implementation and preparation for controlled real purchase and public launch once mandatory prerequisites have evidence. This is not evidence of individual teacher consent, professional certification, an executed payment, settlement, or an attended lesson. Keep live and sandbox sales gates closed outside a bounded authorised acceptance exercise. Never fabricate participation, tax classification, customer agreement or bank receipt. Use main only; preserve existing files; avoid repeated audits; independently continue unblocked work.

Baseline inspected: bdded46b; Release 59, 46 hosted probes and 115 school tests previously passed. Two sandbox purchases and refunds, cancellation and restored credits are already recorded. Both schools have verified linked teachers and working published schedules. Do not repeat those exercises unless necessary for a new gate.

### Production configuration correction (29 December)
Read-only SQL confirmed ten disabled live offers, two of each quantity 1/5/10/15/20 at 2500 USD cents, all referencing draft-20261229. There were zero live orders. The terms pages in both languages identify school-20261229. A guarded configuration update changed only the terms_version of the ten disabled offers, requiring ten distinct teacher/quantity pairs across two teachers, the approved price, draft version and zero live orders. Independent read-back confirmed 10 offers, 10 approved terms, 0 enabled, USD 25 unit price and 0 live orders. No schema migration, secret, price, actual order or sale gate was changed. Do not replay historical seed migrations to populate production; ensure future fresh deployments initialise the approved version through a new reviewed migration if required.

Inspected assets/js/school-desk.mjs: live catalogue displays an unchecked checkbox, links to the localised terms page and sends terms version plus accepted:true. Hosted ashtra_rpc_private.campus_orders requires authenticated verified learner, exact true, enabled offer/version/teacher/amount, and records terms_version/accepted_at with the order. public.ashtra_live_pack_checkout isolates live orders and validates the amount, signed session association and event. Actual live acceptance, immutable versioned policy snapshot, and provider fulfilment remain to be proven.

## Mission 1 — Commercial contract, privacy and package rules
Goal: Make the existing approved school-20261229 terms and policy enforceable and consistent in English and Brazilian Portuguese. Complete a versioned immutable policy snapshot for each new purchase (price, package, validity, cancellation/refund policy and acceptance time) without overwriting earlier records. Verify the checkout refuses absent, false, stale and mismatched acceptance, and that the order links to the accessible terms version. Implement 12-month validity, expiry notices, documented exceptions, cancellation/no-show, teacher cancellation and statutory withdrawal workflows per approved policy wherever missing. Keep price, package quantities and checkout closed. Check public terms for legal business name and contact/address disclosures against verified entity details; no guessed identity or address. Simplify privacy retention, provider inventory, data rights request and incident procedures; confirm specific retention periods and applicable transfer safeguards before claiming them. Preserve rights; no blanket waiver. Prepare a short legal review packet covering unresolved Brazilian consumer/privacy obligations and applicable international markets. AI review is preparatory, not qualified sign-off.

Official references for the packet: Brazilian CDC arts 46–49 https://planalto.gov.br/ccivil_03/leis/l8078compilado.htm ; ANPD small-agent regulation https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-2-de-27-de-janeiro-de-2022 ; ANPD security guidance https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-orientativo-sobre-seguranca-da-informacao-para-agentes-de-tratamento-de-pequeno-porte . Confirm applicable jurisdictions, disclosures and withdrawal handling with a qualified reviewer rather than assume global compliance.

Done: policy and actual purchase workflow match, negative tests and historical acceptance retention pass, necessary professional findings recorded.

### Mission 1 progress — production database (29 December 2026)

- Implemented and deployed `20261229165636_freeze_approved_commercial_policy.sql` (36542ba9): immutable bilingual contract and commercial snapshot on new live orders; rejects stale terms, missing acceptance and inconsistent amounts; permits normal settlement. Migration self-tests passed; expanded desk acceptance fixtures are committed but the full suite has not been run in this environment.
- Implemented and deployed `20261229165905_enforce_live_package_validity.sql` (41525a36): twelve calendar months from successful payment, using the established São Paulo timezone; booking and rescheduling reject lessons ending after expiry, expired balances are not spendable, and the financial ledger remains intact. Boundary self-tests and hosted read-back passed.
- Implemented and deployed `20261229170143_document_live_package_extensions.sql` (38fe67a4): administrator-only, audited, idempotent extension operation with reason and effective expiry; protected extension table, no direct authenticated writes. Database self-tests and targeted access checks passed.
- Hosted read-back confirmed ten approved offers, zero enabled offers, zero live orders and zero actual extensions. These are implementation and targeted database verification, not real customer acceptance or a commercial launch.
- Still open: expose expiry and extension controls in Campus, deliver scheduled expiry reminders, verify remaining cancellation/refund/withdrawal rules and authenticated journeys, resolve privacy/retention and verified entity details, and record qualified legal/accounting findings. Full regression and genuine participant/provider acceptance are outstanding. Resume Mission 1 here; Mission 2 has not begun in this execution pass.

### Further Mission 1 implementation and review

- Founder expressly approved the internal reviewer role and commercial policy. [Internal commercial and privacy review](ASH-TRA-COMMERCIAL-POLICY-REVIEW.md) records the decisions, official sources, practical support procedures, and unresolved external facts. This is not qualified professional certification.
- Added bilingual Campus expiry and unused-credit display, audited administrator extension control, and in-app expiry warnings (source on main). Slot filters respect expiry; Node 24 syntax and focused boundary checks passed.
- Hosted migration `20261229170903_customer_contract_and_teacher_cancellation.sql` enables owner/admin contract retrieval and assigned-teacher cancellation of future paid-credit lessons with restoration, and makes exactly 24 hours eligible for student self-service. Added contract download and teacher cancellation UI. Targeted hosted checks passed, no real live order or cancellation occurred. The full regression suite and Pages rollout are unverified.
- Removed the conflicting minor-account language from both privacy notices and added the direct rights request process.
- Remaining before Mission 1 exit: verify current official business identity and contact address, provider transfer safeguards and retention schedule, finish protected scheduled expiry delivery and withdrawal self-service, verify teacher absence and exceptional service recovery, run full regression and authenticated acceptance. Qualified external review is distinct from founder acceptance. Continue with these items rather than repeat completed implementation.


### Implementation completion update — 29 December 2026

- `20261229171340_protected_package_withdrawal_requests.sql` is deployed and committed (634b79f1): paid live order owners can make an electronic withdrawal request without giving a reason; immediate timestamp acknowledgement, duplicate-pending protection and administrator handling record. The control is bilingual (0ad04692). It neither approves nor executes a refund. Customer communications and actual refund/settlement verification belong to the controlled finance acceptance.
- `20261229171649_protected_package_expiry_notices.sql` is deployed and committed (d92e4303): the existing protected dispatcher prepares one idempotent notice per order/effective expiry/milestone (90,30,7,1 São Paulo calendar days); excludes sandbox, withdrawn, disputed, expired, suppressed and zero-credit records; validates current expiry and recipient at dispatch. Existing approved-email sender v58 is deployed; read-back matches all eight source files. New expiry rule is visible in School Administration (4bfc0089) and remains intentionally disabled until controlled delivery acceptance. No real message was sent. Bilingual rendering and sandbox-denial tests passed.
- `20261229171953_audited_service_credit_restoration.sql` is deployed (d4810d31): admin-only documented restoration after teacher absence, school failure or wider outage, once per live paid credit lesson, preserving original payment and class history. UI committed in c114ba78. Actual cases have not occurred; use a documented expiry extension if necessary.
- Full Cloudflare Pages pipeline `npm run build:pages` passed 119 tests, 0 failures and deployed 1,620 public files at 5ccb14af (deployment 2c4f4172-5d49-490f-b9c1-045c657944c1). The final restoration UI commit c114ba78 subsequently passed all 119 school tests with zero failures and Cloudflare confirmed successful canonical production deployment f8c305fb-a518-4eed-8d12-3d38507feabe. Hosted checks show zero enabled live offers, zero live orders, zero withdrawal/restoration records, no anonymous expiry procedure grant and no direct authenticated writes to protected tables. Security advisor reports existing security-definer warnings, RLS no-policy informational findings for deny-by-default tables, and leaked-password protection warning; do not treat as clean security certification. Review remaining advisor warnings in Mission 6.
- **Internal founder policy review accepted; planned engineering controls implemented.** Remaining evidence: approved business/service address, applicable retention/transfer verification and independent qualified findings if required, authenticated real-order and notice delivery acceptance. Public launch remains closed. These items supersede the earlier list of missing withdrawal, service recovery and expiry-reminder implementation; do not reimplement them.

## Mission 2 — Live payments, receipts, tax and reconciliation
Goal: Finish money handling and operational finance before opening sales. Verify protected HQ health read for the actual runtime live key (not merely name or format), live webhook endpoint mode/events and signature delivery. Validate customer-visible amount, USD currency, fee/conversion disclosures, payment receipt and order history. Implement missing receipt, authorised refund/dispute handling, finance export and reconciliation of gross, processor fee, refund, net, exchange rate, settlement currency and payout. Keep fiscal invoice distinct from payment receipt. Prepare an accountant packet: verified entity, tax regime, services classification, domestic/international revenue, timing and issuer of NFS-e, conversion source/date and evidence, fiscal export and cancellation process. If registered in Londrina, verify current municipal and national issuer obligations directly, not assumptions: https://nota.londrina.pr.gov.br/index.php/faq?catid=4 ; https://www.nfse.gov.br/EmissorNacional/Login . Do not assign tax rates or issue fiscal documents without the applicable confirmed configuration. Use sandbox for replay, duplication and failure exercises. Do not generate charge or release public sales until remaining gates evidenced.

Done: authored and verified finance workflow, signed live delivery and controlled payment later reconciled to actual payout, with required accounting findings recorded.

**Mission 2 continuation (29 December 2026):** See [finance operations and accountant handoff](ASH-TRA-FINANCE-OPERATIONS.md). Founder supplied Ashlyn A Merrigan Cursos (ME), Native Ielts, active, Londrina/PR, opened 07/05/2022; Stripe live account corroborates name and municipality. Public bilingual supplier disclosure and receipt source updated without replacing the frozen contract. Stripe charges/payouts enabled and six-event live endpoint configured; no live transaction or settlement verified. Hosted migration 20261229173049 and lesson-checkout v53 capture protected original-charge balance evidence; existing sandbox audit matched payment and returned a pending BRL balance entry. Campus current-page finance CSV and focused regression tests on main. Live runtime key and signed delivery, actual refund/dispute adjustments, payout/bank reconciliation, approved service address and accounting workflow remain evidence gates. Zero live orders and zero enabled offers at check. No new charge/refund/payout, fiscal invoice or gate activation.

## Mission 3 — Student conversion, teacher scheduling and calendar
Goal: Make both schools reliably onboard and book actual adults. Finish any remaining fresh device registration/verification/recovery, onboarding, profile, selection, credits and booking flow. Preserve already verified repeat purchase without teacher report. Confirm teacher access, their own coverage and responsibilities with real teachers; avoid invented confirmations. Verify teacher-controlled schedules, cross-school conflicts, timezone, cancellation and recovery; controlled production calendar create/move/cancel and invitations only for genuinely authorised participants. Polish real purchase/booking routes and both languages, not unrelated pages.

Done: fresh account journey observed, teacher confirmations recorded, booking/calendar and credit transitions match actual provider records.

## Mission 4 — Live classroom and learning lifecycle
Goal: Complete a genuine two-person lesson across separately authenticated devices/networks. Fix media/access/relay/reconnect/sharing issues; observe actual attendance, lesson completion and follow-on feedback, homework submission/review, private files and cross-learner denial. Verify real progress, credit usage and next booking. If a person/session/device is unavailable, prepare the shortest supervised exercise and continue code independently. Synthetic recordings and fixtures do not prove classroom acceptance.

Done: one real controlled lesson through ongoing learning, access protections and actual media acceptance; no invented attendance.

## Mission 5 — Communications and service support
Goal: Finish existing protected send-approved-email/Resend flows and templates. Preserve official identity, logo and plum/gold/cream theme; no unnecessary images or slogans. Verify delivery for learner and teacher booking, change/cancellation, reminders, payment/receipt, refund, failure, homework and renewal. Use controlled authorised inboxes, provider event plus received email where possible. Preserve suppression, retry/idempotency, consent and no real-customer spam; no direct sender bypass. Enable each automation only on evidence. Ensure school office owns support, disputes and privacy requests.

Done: required bilingual notice paths render correctly, protected sender sends once, actual controlled delivery evidence and recovery available.

## Mission 6 — Administration, security and operating recovery
Goal: Make the school operable from School Administration for real staff: people, teachers, programme/offer settings, bookings, credits, payment exceptions, notices, attendance, coursework, exports and support. Finish missing actions rather than build parallel systems. Validate authenticated role boundaries, personal-data isolation, emergency suspension, backup/restore plan and recovery for provider failures. Keep audit records for financial/access changes. Complete a concise day-to-day operator walkthrough and escalation procedure.

Done: authorised operator can complete the workflows, security/recovery evidence recorded, no need to edit database rows for routine work.

## Mission 7 — Controlled commercial acceptance and opening
Goal: When missions 1–6 have passed their prerequisites, prepare one bounded, genuinely authorised live purchase. Expose only the intended controlled offer/account if the mechanism supports that safely; do not use public enrolment as a test. Verify actual signed live payment, exactly one grant per paid package, correct receipt, calendar booking, genuine lesson and academic record, then reconcile actual provider fees, net payout and bank receipt. Close the controlled window immediately after acceptance. Founder has given conditional go-live authorisation: only open the ten approved offers and public enrollment after mandatory evidence is satisfied. Verify production release, checkout, monitoring and emergency suspension. Keep commercial improvements ongoing after opening.

Done: real transaction and teaching lifecycle, settlement evidence, recorded release decision, operational public enrollment and correct fail-safe controls.

## Release 61

29 December 2026. Resumed from c3caebf8 on main. This entry supersedes prior open-item lists where they differ. The founder authorises implementation and opening subject to the gates in this plan. No participant consent, actual service or financial acceptance follows from that authorisation.

| Mission | Evidence collected | Outstanding acceptance |
| --- | --- | --- |
| 1 | [Fiscal handoff](ASH-TRA-FINANCE-OPERATIONS.md) updated. Receita Federal required hCaptcha. No official certificate was retrieved. | Approved service address, retention and transfer safeguards and applicable professional findings. |
| 2 | Founder confirms Simples Nacional and accountant-managed manual NFS-e. Londrina municipal portal checked for the national issuer. Hosted lesson-checkout v53 active. | Accountant confirms service code, timing and FX evidence. Run protected HQ live-key check and verify actual signed delivery, receipt, adjustments, payout and bank match. |
| 3 | 0b3483e9 and 4f1b64e9. Hosted 20261229175134 records only explicit staff confirmation bound to assignment, programmes, timezone and weekly hours. Two linked teachers have signed in since linking. Zero confirmations. Production English academic and Portuguese CELPE-Bras choices matched Campus and registration parameters. Portuguese registration opened in Portuguese. Google Calendar v29 active, one connection, two synced jobs, one event mapping. | Both teachers review and confirm. Observe fresh sign-up, recovery and booking. PKCE uses this browser's pending request. A fresh device without the query or pending request cannot recover that preference. Calendar counts are historical. Observe authorised create, move, cancel and invitations. |
| 4 | 0cda71a2 stops delayed picker captures on peer changes and restores the original camera track on browser stop. Two synthetic tests passed. No hosted room activity, published reports or homework submissions. | Supervised lesson below. |
| 5 | Five email-system tests passed including 251 catalogue entries across each brand and locale, approved proof restrictions and observation isolation. Hosted sender v58 active. One welcome delivery observation. Four draft and eight cancelled lesson jobs. Payment, refund, submission, balance and expiry rules remain off. | Verify each notice with actual controlled recipients and provider events. No new delivery is claimed. |
| 6 | 5b71b587 and migration 20261229175550. Operations shows Calendar job counts and open payment sessions, with an audited admin-only pause for live offers. Public teacher-hours entry is now invoker, authenticated allowed, anonymous denied. Rollback rehearsals and deployed read-back passed. | Test signed-in role isolation, operator pause, MFA, recovery and isolated restore. Earlier advisor findings on exposed definer functions and leaked-password protection remain open. |
| 7 | 2dc7be2f and migration 20261229175855 restrict the existing offer catalogue, ordering, readiness and checkout. A rollback test rejected enabling without an audience. Ten approved USD 25 offers, all disabled with closed audience. No active rehearsal, no live orders. | Controlled acceptance and settlement, then separate public activation after all conditions pass. |

Observed ash-tra.com/release.json move from ashtra-static-20261229-60 to ashtra-static-20261229-61. Nine focused Node tests passed (two registration, two sharing, five email), plus Pages output policy and JavaScript syntax. Local npm test stopped at missing sync-public-shell.mjs in the partial connector checkout. Local Chromium executable unavailable. Production browser checks covered the public flow only. No full build log, authenticated operator acceptance or positive controlled checkout claimed.

### Day-to-day operations and supervised exercise

1. At opening check School Administration → Operations for pending calendar jobs, unresolved checkouts, notices and staff activity. Check teacher links and coverage in Staff. Each teacher signs in independently, opens weekly hours, checks the timezone, programmes, existing commitments and exceptions, corrects hours and confirms personally. Recheck after changes.
2. With consenting adults, choose a time, register in a clean browser, verify email, set password, complete profile, sign in, recover access and recheck the selected time. Confirm the correct teacher before spending a credit. Compare the booking with both calendars. Move it, then cancel a separate eligible reservation and check one restored credit and removal of stale invitations. Keep one agreed lesson for the exercise.
3. Use separate authenticated devices and networks. Check two-way sound and video, screen sharing, browser stop, network interruption, reconnect, mute and camera state. Compare relay indicators and actual media. Leave and end the lesson. After the scheduled end record actual attendance, publish feedback and a private task, submit, review and verify learner progress. Confirm a second controlled learner cannot read the first learner's file. Check the ledger and next booking. Record only sanitised results.
4. For every triggered notice compare recipient role, language, current revision, provider event and inbox. Use the protected sender only. Check suppression before any retry. A draft or sent status alone is insufficient. The school office owns missed lessons, privacy requests and disputes. Escalate tax questions to the accountant and payment discrepancies to the finance operator. Never include tokens, raw provider payloads or learner material in this register.
5. For a sales incident use Operations → Pause all live package sales. Refresh to confirm zero enabled. Check previously issued Stripe sessions individually, keep signed events processing and reconcile before retrying. For Calendar failure check the existing event ID and revision before recovery. For mail failure check delivery before resending. For media failure stop sharing, reconnect or use audio only by agreement and document any service restoration.
6. For recovery, isolate writes, identify a verified backup and restore into an isolated project with outbound work disabled. Validate auth links, RLS, files, ledger totals and reservations against independent records. Reconcile provider events since the restore point before resuming. Record the restore point, time to recover, mismatches and operator decision. No restore has been performed here.

### Controlled opening boundary

After gates pass, scope only one USD 25 single-lesson offer to the verified learner record and agreed teacher. The controlled interval must have finite start and end times no more than 30 minutes apart. Use a fresh window with no outstanding live session. Keep all other offers disabled. Confirm the intended learner sees one offer and an unrelated learner sees none. The order is unique per window. The interval limits new checkout access, not the lifetime of a Stripe session already issued. Close the offer immediately after the exercise, reconcile any outstanding session and retain signed settlement handling. A disabled offer alone cannot reverse a payment. Disable the runtime live switch outside the authorised window. Public activation requires a separate explicit public audience and the original launch evidence.

## Handoff rule

For each mission, use current source and provider evidence, fix real gaps and commit to main. Run focused tests, deploy changed assets/functions/migrations in the correct order with the existing release process, verify hosted state, and update the roadmap plus lifecycle register. Report human-dependent actions in one concise list. Never claim a blocked external activity is complete merely because delegated by the founder.
