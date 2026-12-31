# ASH-TRA founder acceptance checklist

Use this once the independent engineering checks are green. It groups the live decisions and observations that require a real account, another person, a provider account, or a qualified professional. Record dates and evidence in the commercial execution register; do not claim an item from a synthetic browser or fixture.

## Accounts, roles and lessons

- [ ] Founder signs in to the real administrator account and confirms its role, HQ navigation, learner/teacher record privacy, and denial of the other role routes.
- [ ] A real learner and assigned teacher sign in on separate devices. Confirm each sees only their own permitted workspace and the same confirmed lesson.
- [ ] Create one immediate sandbox lesson in HQ for that linked learner and teacher. Confirm the one-hour test-only label, selected platform, no credit or live order change, and no production email.
- [ ] Join ASH-TRA Classroom from the learner dashboard, lesson list and lesson detail. On both devices check camera, microphone, device selection, mute/camera controls, screen sharing, chat, shared writing, whiteboard, lesson timer, attendance and reconnection. End the lesson and confirm room access closes.
- [ ] Repeat a controlled join using Google Meet. Confirm the saved preference appears in both accounts, calendar event and eligible email; switching platform must not consume another credit.
- [ ] Use the protected sandbox calendar and inbox for any sandbox run. Do not create an actual customer booking or send a real customer a test email.

## Teacher schedules and school operation

- [x] Both linked teachers personally confirmed their own programme, timezone and recurring-hours coverage in Campus on 30 December; see the Release 77 evidence in the [execution register](ASH-TRA-COMMERCIAL-EXECUTION-MISSIONS.md#release-77--account-and-controlled-commercial-acceptance--30-december-2026). Recheck only if either schedule changes before acceptance.
- [ ] On the supervised learner journey, compare the confirmed public slots and cross-school conflict handling with the current teacher schedules.
- [ ] Administrator reviews a learner, teacher, booking, credit balance and notices in School Administration. Confirm routine actions do not require direct database edits.
- [ ] Founder and teachers confirm the teacher-compensation model, currency, calculation, payout timing and statement requirements before enabling an earnings view. Existing lesson and learner prices are not proof of teacher pay.
- [ ] Confirm which staff inboxes receive approved notices and which inbox owns support, disputes and privacy requests. Verify one authorised controlled delivery per relevant template and provider event, then check retry and suppression behavior.

## Legal, finance and providers

- [ ] Founder chooses a lawful public supplier/service-address disclosure approach. Keep the private address out of public pages until its publication is explicitly approved and configured; obtain qualified advice if an alternative disclosure is needed.
- [ ] Qualified Brazilian accounting/legal reviewers confirm the applicable consumer, privacy, tax, invoicing, currency-conversion, retention, transfer and international-market treatment. Record their findings; internal review is not professional sign-off.
- [ ] Review provider transfer arrangements against the current flows: the live Supabase project is in `us-east-1`; Resend stores customer data in the United States even though the school sending domain routes from `sa-east-1`. Resend says its standard DPA includes EU SCCs and it will not sign Brazil-specific ANPD clauses. Ask qualified counsel to identify and document a valid LGPD transfer mechanism for each provider and data flow, and decide whether a provider or contract change is needed. See [Resend's location and DPA statement](https://resend.com/security/gdpr) and the [ANPD international-transfer guidance](https://www.gov.br/anpd/pt-br/assuntos/assuntos-internacionais/transferencia-internacional-de-dados).
- [x] Read-only Stripe live-account inspection confirmed one enabled endpoint targets the production `lesson-checkout` function and subscribes to the six required checkout, refund and dispute events. This proves configuration only; see the [execution register](ASH-TRA-COMMERCIAL-EXECUTION-MISSIONS.md#release-91-follow-up--stripe-live-webhook-configuration-readback--30-december-2026).
- [ ] Before a bounded live acceptance, verify current runtime live-key validity and prove one signed event reaches the school handler; only proceed after every earlier launch gate passes and the authorised payer is present. `npm run school:hosted` reports only the test key and test signing-secret names; values and live runtime state remain unverified.
- [ ] If approved, use one authorised controlled purchase and reconcile the actual charge, package grant, receipt, fees, refunds or disputes, payout and bank receipt with the accountant. Close the controlled window after acceptance. Do not enable public offers as a substitute for this test.
- [ ] Approve an owner-managed encrypted backup destination and cadence, then run a fresh backup and isolated restore that covers managed roles/grants, provider configuration, storage objects and event reconciliation. The owner-run [PostgreSQL backup runbook](ASH-TRA-POSTGRES-BACKUP-RUNBOOK.md) and GPG-encrypted backup script now exist; the synthetic PostgreSQL 17 exercise verifies the encrypted artifact and exact application-table row digests, API-role privileges, policies, RLS and foreign keys. Earlier founder-operated isolated restoration is separate evidence. Neither establishes recurring production backups or provider/storage recovery. Supabase currently reports the organisation on Free, with no managed automated backups/PITR or leaked-password protection. The connected Cloudflare account has no enabled R2 bucket service. No paid upgrade or backup destination has been approved.

## Opening decision

- [ ] Founder reviews the completed evidence register, confirms unresolved risks are accepted or closed, and explicitly approves whether to open the ten approved offers and unrestricted public enrollment.
- [ ] After any approved release, verify the deployed release marker, live checkout state, monitoring and emergency suspension. Preserve checkout closure if any mandatory gate is incomplete.

## Current evidence boundary

Synthetic Campus and classroom browser runs, local coturn relay tests, database role fixtures, anonymous production probes and hosted secret-name checks are engineering evidence only. Real teacher schedule confirmations and four earlier production sign-ins are recorded under Release 77; they do not establish acceptance of the newer role routes and saved classroom platform, actual email delivery, real two-person media quality, current payment runtime state, financial settlement, professional review or a founder opening decision.
