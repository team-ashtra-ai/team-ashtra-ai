# ASH-TRA commercial execution missions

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

## Mission 2 — Live payments, receipts, tax and reconciliation
Goal: Finish money handling and operational finance before opening sales. Verify protected HQ health read for the actual runtime live key (not merely name or format), live webhook endpoint mode/events and signature delivery. Validate customer-visible amount, USD currency, fee/conversion disclosures, payment receipt and order history. Implement missing receipt, authorised refund/dispute handling, finance export and reconciliation of gross, processor fee, refund, net, exchange rate, settlement currency and payout. Keep fiscal invoice distinct from payment receipt. Prepare an accountant packet: verified entity, tax regime, services classification, domestic/international revenue, timing and issuer of NFS-e, conversion source/date and evidence, fiscal export and cancellation process. If registered in Londrina, verify current municipal and national issuer obligations directly, not assumptions: https://nota.londrina.pr.gov.br/index.php/faq?catid=4 ; https://www.nfse.gov.br/EmissorNacional/Login . Do not assign tax rates or issue fiscal documents without the applicable confirmed configuration. Use sandbox for replay, duplication and failure exercises. Do not generate charge or release public sales until remaining gates evidenced.

Done: authored and verified finance workflow, signed live delivery and controlled payment later reconciled to actual payout, with required accounting findings recorded.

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

## Handoff rule

For each mission, use current source and provider evidence, fix real gaps and commit to main. Run focused tests, deploy changed assets/functions/migrations in the correct order with the existing release process, verify hosted state, and update the roadmap plus lifecycle register. Report human-dependent actions in one concise list. Never claim a blocked external activity is complete merely because delegated by the founder.
