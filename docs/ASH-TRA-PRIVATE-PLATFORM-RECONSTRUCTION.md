# ASH-TRA private platform reconstruction

30 December 2026 · Baseline db4583ef · Release 68 · main only

Scope begins at account access. Preserve public marketing, booking entry points, provider integrations, permissions and controlled commercial gates. Keep English and Brazilian Portuguese equivalent. Revalidate each release on Cloudflare and record the exact revision and evidence before claiming acceptance.

## Release 69 · Foundation

1. **Private design system.** Consolidate typography, colour, spacing, grid, navigation, controls, statuses, forms, focus, loading, error, empty and disabled states. Isolate application styling from public pages. Preserve the private asset cache key. Verify Campus, HQ, classroom and account layouts.
2. **Application shell.** Unify the directory and role navigation. Give users an accessible mobile menu, current location, account access and contextual actions. Preserve course office functionality, payment returns, selection, language and browser navigation. Verify all direct links with and without course records and prevent cross-role access.
3. **Authentication and onboarding.** Finish sign-in, registration, recovery, verification, invited account activation, profile completion, expired links and session recovery. Preserve booking preferences across verification. Require genuine student onboarding through first booking, teacher invitation and administrator sign-in for live acceptance.

## Release 70 · Student journey

4. **Student home.** Show next eligible class, balance, schedule, homework, feedback and actions for new, active, returning and payment-review states.
5. **Calendar and booking.** Month, week and agenda views, school and teacher filters, local time, preference recovery, slot conflict handling, booking, cancellation and rescheduling with credit consequences. Exercise both schools on mobile.
6. **Finance.** Compare 1, 5, 10, 15 and 20 lessons at server prices. Separate checkout, verification, history, balance, renewals, expiry, refunds, contracts and receipts. Keep accountant-managed NFS-e separate. Confirm payment only after authoritative readback.

## Release 71 · Teaching and learning

7. **Teacher workspace.** Daily dashboard, availability and exceptions, assigned learners, preparation, reports, attendance, private notes and review queue. Each teacher confirms their own timetable.
8. **Classroom.** Waiting room, device selection, audio fallback, screen sharing, teaching tools, connectivity recovery and completion. Verify two independent participants and devices.
9. **Academic destinations.** Courses, learning resources, tasks, submissions, assessment, feedback, attendance, progress, certificates and documents. Verify the complete academic cycle and private note isolation.

## Release 72 · Operations and quality

10. **HQ.** Consolidate school, people, admissions, schedule, classroom, programme, finance, accounting, support, communications, diagnostics, reports and launch controls. Confirm founder can operate both schools using authorised data.
11. **Account and communications.** Profile, security, preferences, notifications and support history with contextual links and controlled Resend delivery.
12. **Quality.** Throughout delivery and again before launch, capture both languages and roles at 320, 390, 430, 768, 820, 1024, 1280, 1440, 1920, 2560 and 3440 px. Test keyboard and screen reader access, focus, contrast, touch, failure recovery, performance, privacy and public regressions. Run the repository suite and Pages build.

## Release 73 · Acceptance

13. **Commercial verification.** Follow [commercial missions](ASH-TRA-COMMERCIAL-EXECUTION-MISSIONS.md) and [lifecycle evidence](ASH-TRA-STUDENT-LIFECYCLE-BACKLOG.md). Require real teacher confirmations, account recovery, email delivery, paired classroom, provider readiness, controlled payment, signed webhook, receipt, payout and bank reconciliation, approved service address, applicable privacy and accounting review and isolated restore. Keep sales closed until applicable gates pass.

## Evidence

Release 68 verified a limited desktop learner journey. Teacher and administrator acceptance, the full browser matrix and commercial acceptance remain outstanding. The implementation sequence is 1–3, 4–6, 7–9, 10–12 and 13, with quality checks throughout.

### Release 69 · 30 December 2026

- M1 implemented in the private scope of site.css. Shared colours, type scale, focus, forms, loading and feedback, responsive shell, teaching room and HQ overrides inherit the versioned bundle. Public markup is unchanged.
- M2 moves directory resources into relevant course tabs. A single role menu, current section, mobile disclosure, Escape, Back and Forward use private-navigation.mjs. Section and pane query values are allowlisted. Only the server grants access. Existing grouped destinations remain until milestones 4–11.
- M3 adds account stages, verification and recovery feedback, inline password support, profile guidance, session expiry and invited teacher completion. Existing PKCE, OTP, HttpOnly session and eligibility controls remain in place. The language is fixed during verified password and profile entry to avoid losing partially completed fields.
- Local evidence includes 32 focused tests, bilingual form checks, module syntax and Pages policy. The partial checkout lacks public pages required for npm test. Chromium was unavailable locally. The browser suite now covers 11 widths and history. Authenticated visual, invitation, recovery and first booking checks remain open. No commercial activation.
- Production served ashtra-static-20261230-69 after commit a2d13bcc36b3741edd348a30c4c0b6d9565c01ad. Desktop checks confirmed Campus language switching in both directions, password visibility and masking, registration, Portuguese recovery and both school administration entry pages. Both public homepages and /english/ loaded. No email was sent and no account was created. Signed-in navigation, role isolation and end-to-end acceptance remain open.

### Release 70 · 30 December 2026

- M4 implements the learner dashboard with the next eligible class across overview pages, separate balances, due work, recent published feedback, calendar and profile actions. The staff diary and course records remain separate.
- M5 adds a learner calendar at /portal/schedule/ with local month, week and agenda views. Both schools use checked availability. A preference survives checkout in the same tab when session storage is available. It never reserves a slot. Live credit booking and moves require a fresh slot proof. The student sees credit consequences before cancellation.
- M6 adds package comparisons for server-supplied quantities and prices, purchase records, contracts, receipts, withdrawal requests and review states. NFS-e remains separate. Sales gates and server pricing remain unchanged.
- All 40 tests in the available school subset passed, including synthetic English and Portuguese booking, move, cancellation and payment cases. Bilingual form and Pages policy checks passed. Full local site checks stop at missing /about/ in the partial checkout. The browser matrix was extended but local Chromium is missing. Signed-in mobile and real provider acceptance remain open.
- Production served ashtra-static-20261230-70 after 02bd7cff33e2717c7998c941826db97da0dc4bf6. Follow-up 44eabcca11611f63f6af67a6990615ef0a3a1552 verified on the live lessons, schedule, payments and invoices sign-in pages in English and Brazilian Portuguese. Local date checks covered 132 consecutive calendar months. No authenticated production actions or payments were performed.

### Release 71 · 30 December 2026

- M7 adds a teacher diary by local date and assigned learner, preparation links, attendance, feedback and submission queues, plus progress with private notes collapsed. Totals apply to the current teacher page. Weekly changes and teacher confirmations continue through the existing authenticated service. Dated exceptions prepare an email request for HQ approval. Teacher self-service cancellation requires at least 24 hours' notice.
- M8 adds explicit classroom phases, microphone and camera selection after consent, mute-preserving device replacement, classroom exit protection for shared writing and lesson-end feedback. Audio-only access, screen sharing, teaching tools and reconnection remain available. Device identifiers are used only for the current preview.
- M9 separates course summaries, coursework, assessment and feedback, attendance, documents and certificates. Learners see issued records only. Staff retain draft preparation. The searchable lesson library loads files on request and the progress view includes submission progress.
- All 48 tests in the available school subset passed, including simulated paired classroom signalling, writing and release of tracks, device changes, filtered teaching records, private-note isolation and English and Portuguese academic rendering. Bilingual forms, module syntax and Pages policy passed. The full local check stops on missing /about/ and Chromium is absent. Live two-device media, signed-in responsive checks and individual teacher confirmations remain open. No commercial activation.
- Production served ashtra-static-20261230-71 following commit 5bd312e0d59809cc088ae1705780162790fa61f2. The eight academic entry pages and classroom invitation-required state were verified in both languages. These checks did not use a signed-in account, join a live room or change a teacher timetable.

### Release 72 · 30 December 2026

- M10 brings both schools into one HQ overview. Counts link to existing authorised work areas. Finance, email rules, calendar review, provider status and sales controls retain their server checks. Admissions and support open Campus with its own permissions. Teacher search combines programme, name, school and availability. The editor rejects overlapping windows. Founder walkthrough pending.
- M11 adds device status and recovery guidance, lesson updates, reminder choices and searchable support history. Lesson reminders remain separate from newsletter consent. A browser storage failure now leaves a temporary session usable. Delivery still uses existing approved workflows. Live inbox and recovery checks remain open.
- M12 is in progress. The focused school suite, bilingual form and Pages policy checks passed. The new tests cover private entry indexing and cache versions, role boundaries, fallback sessions, theme contrast and compressed source budgets. The partial checkout lacks /about/ and assets/brand/downloads/ash-tra-parent.zip, so the full local suite and Pages build could not finish.
- Run python3 scripts/test_account.py, python3 scripts/test_campus.py and python3 scripts/test_school_admin.py with Playwright Chromium in a full checkout. The latter two capture synthetic screenshots and available accessibility snapshots in a fresh temporary directory under PRIVATE_QA_DIR or the system temporary directory. Review both languages at all eleven widths. Local Chromium is missing. Signed-in visual review, real screen reader, keyboard and touch acceptance and runtime performance remain open. M13 sales gates are unchanged.
- R72 follow-up covers Escape on the menu button, focus on viewport changes, long mobile labels, selected navigation contrast and clearing stale HQ records when the response role changes. The 49 available school tests and bilingual intake passed. The partial checkout stops at /about/. The Chromium launcher lacks its executable, so browser acceptance remains open.

### Release 73 · 30 December 2026

- M13 frontend adds an admin-only Launch review at /school-admin/?section=launch and /pt-br/school-admin/?section=launch. It reads linked teacher confirmations, calendar reviews, active offers and open checkouts from the current HQ response. The provider check runs on demand independently of reports and drops stale results before retrying. No sales switches or approvals are changed.
- The 52 available school tests, intake checks and Pages output policy passed. The full local Pages build stops at /about/ in the partial checkout. The HQ browser script now covers keyboard entry, language links, history and all eleven widths for the new view. M12 browser and assistive technology acceptance remains open.
- M13 commercial acceptance remains open. Verify both teachers, recovery and delivery, a paired lesson, provider configuration, authorised payment through signed webhook and credit, receipt, payout and bank reconciliation, service address, privacy, accounting and isolated restore with independent evidence.

### Release 74 · 30 December 2026

HQ launch review separates English and Portuguese teacher positions, active linked accounts and confirmed current timetables. It treats an incomplete roster as unavailable, excludes inactive and unlinked accounts from confirmation counts, and notes the three planned positions per school. Hosted read-only verification found one active linked teacher per school and zero recorded confirmations; no teacher or sales settings were changed. 53 local school tests, bilingual intake and Pages policy self-test passed. Full site and Chromium acceptance remain unavailable in the partial local checkout. See the [consolidated 52-gate tracker](ASH-TRA-COMMERCIAL-EXECUTION-MISSIONS.md#release-74--consolidated-production-readiness-mission--30-december-2026) for current progress and real acceptance requirements.

### Release 75 · 30 December 2026

The canonical Release 74 deployment passed 175 school tests with zero failures and the full Pages build. Live browser verified the release marker and both administrator sign-in pages. Release 75 preserves the allowlisted destination when an unauthenticated administrator changes language; private parameters are not forwarded. The synthetic browser script now expects the separate English and Portuguese coverage cards and tests the signed-out language link. The 54 local school tests, bilingual intake and output-policy checks passed; full Release 75 production verification and signed-in browser acceptance remain open.

### Release 76 · 30 December 2026

A real, authorised HQ sign-in succeeded and displayed both teacher rosters and the live Google Calendar connection. The authenticated provider check reported configured Turnstile, test key/signature, email sender and automation, recognised live key format, verified Checkout read access and a separate signing secret; the sales switch was off and no eligible live offer was verified. Signed webhook delivery and settlement remain unverified. An observed navigation failure affected all HQ menu destinations: the absent course office was represented as boolean false, so optional chaining attempted to call a nonexistent querySelector before changing history. The fix represents its absence with null. Both language regression tests now exercise actual browser-navigation wiring and fail against the previous code; the 56 available local school tests and intake/Pages policy checks pass. Full deployment and live navigation retest pending. No sales, provider, teacher or learner records were changed by testing.

### Release 77 · 30 December 2026

Release 76 full canonical deployment succeeded (178 tests, zero failures); real HQ authenticated navigation changed section and URL for all eleven destinations. Ten loaded without the action error; the HQ-only account could not use the teacher-only hours endpoint. HQ now displays the current server roster confirmation by school, with a Staff access action, while teachers retain their private hours editor. Two bilingual regression tests pass and teacher-specific permission boundaries are unchanged. The production HQ showed both teachers confirmed and hosted confirmation actors matched linked accounts. Full R77 canonical deployment `17c8f172-2390-4f8a-81fa-0b3f44bbb61f` succeeded with 180/180 tests; live release marker matched R77. Fresh secure HQ sign-in and all eleven real menu destinations passed without the prior action error. Provider check verified live Checkout read access, separate signing secret, and closed sales. No sales or account state changed by the agent.

### Release 81 · 30 December 2026

Role-specific learner, teacher and administrator roots and destinations now share the existing authenticated Campus/HQ handlers, with backend role checks unchanged. Role navigation writes the matching path, legacy workspace and HQ links redirect, and direct dashboard classroom entry uses the current lesson-room authorization. Local `npm run test:all` passed: 539 HTML files, 448 sitemap entries, 182 school tests and Pages output policy. Headless Chrome checked signed-out EN/PT roots at eight required widths with no overflow and four language changes. Cloudflare canonical deployment `836ff97c-4f21-4018-a8c2-8f5c67644062` served commit `09392998`; production returned 200 for the new role routes and 302 for legacy workspace/HQ routes. Signed-in navigation, platform selection persistence, 15-minute preparation window and real two-device classroom acceptance remain open. No provider or database state changed.
