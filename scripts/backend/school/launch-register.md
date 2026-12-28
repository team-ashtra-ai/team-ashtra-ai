# School production acceptance register — 28 December 2026

## Verified continuation baseline

Main `2079798897ddbbf6dd0335adcfd84bbf47c05127` (site release 47) supersedes the earlier release-44 assessment. The repository and hosted migration histories both contain the same 46 version/name pairs, including the recovered sandbox calendar migration. These are history identifiers, not a full schema checksum.

| Release | Implemented / verified | Still required |
|---|---|---|
| 45 | Calendar migration recovery, duplicate fixture correction, HQ provider-check path; hosted purchase check reports both Stripe and Google matched for the one sandbox order. | Independent operator reconciliation and controlled cancellation/rescheduling evidence. |
| 46 | Classroom room entry, one-use TURN tickets, advisory media telemetry, lesson report and homework functionality. | Real two-device audio/video, screen share/reconnect, TURN fallback, genuine classroom and report acceptance. |
| 47 | Protected transactional drafts, bilingual payment/refund templates and rules. | Provider delivery/receipt and retry acceptance for each notification type, including reminders. |
| 48 | Isolated live orders, offers, settlement, exceptions, credit booking and provider reconciliation code. | Live signing configuration, controlled webhook/recovery/refund and settlement acceptance. All live offers remain disabled. |
| 49 | One sandbox package purchased and one confirmed lesson with an invitation. | Two genuine controlled journeys, repeat purchase/renewal and Portuguese acceptance. |
| 50 | Not authorised for commercial launch. | Founder-approved policy, tax/invoice arrangements, monitoring and recovery, explicit financial activation. |

## Hosted evidence at the baseline

The aggregate read-only query in `scripts/backend/school/launch_evidence.sql` found one sandbox package, one settled package, one granted credit, one confirmed lesson, zero missing current invitations, and one completed purchase check whose payment and calendar both report matched. There are no room-activity rows establishing both roles or bidirectional media, no published reports, no assigned/submitted homework, and no sent sandbox emails. One past confirmed sandbox lesson still has no report. Live orders, live bookings and enabled live offers are all zero. The database contains one message marked sent in the live scope; this does not establish delivery of booking mail to a recipient.

The reports deliberately do not disclose student identifiers, provider references or any secrets. Database state and advisory client telemetry are not substitutes for provider-side evidence or a witnessed lesson.

## Repeatable release checks

- Run `npm run test:all` and `node scripts/backend/school/postgres-acceptance.mjs` in a complete checkout with a disposable PostgreSQL 17 environment.
- Run `npm run school:production` after deployment. The default expects live sales OFF. An explicitly approved launch operator may use `npm run school:production -- --expect-live` only after activation; neither command changes sales state.
- Run `scripts/backend/school/launch_evidence.sql` as a trusted database operator. Review the aggregate evidence by environment, not just overall totals.
- Perform the provider audit from HQ and retrieve provider-side proof separately; record no fabricated purchase, attendance, feedback, homework or delivery.
- Complete the teacher/student pilot on separate devices and networks with actual participants. Record the relevant evidence and exceptions, then repeat for a returning student and Portuguese school.

The commercial gate must not be opened to turn a failed acceptance check green.

## Static build 48 · Campus follow-up

The site build number is independent of the six commercial milestones above.

- Teacher and learner lesson filters cover the loaded page. Attendance starts blank, requires an explicit choice and remains separate from room diagnostics. The published assignment stays with the existing answer when the teacher edits feedback in Campus.
- Camera access is optional. The teacher's browser attempts at most two automatic reconnects per manual join. Screen sharing requires another user action. A relay availability message indicates configuration, while “Relay in use” comes from the connection statistics.
- A Stripe return retains the pending order reference in the current browser history entry. Campus reads the signed-in order status up to five more times, with a manual check available. Only cancelled, pending orders offer resume, using the same order and mode. Renewal quotes are scoped to the same teacher and environment. No recurring charge is created.
- HQ Reports can check recent accepted messages against Resend without sending mail. Failed and unverified records need operator review. The readbacks are temporary and do not modify the delivery ledger.

Run the Node school suite and the Pages publication policy test. Run the intercepted browser scenarios in scripts/test_campus_access.py, scripts/test_school_admin.py and scripts/test_school_room.py in a complete checkout with Chromium. Repeat the room test with ASHTRA_ROOM_LEARNER=1. These simulations do not establish delivery, device compatibility or commercial acceptance.

## From classroom to follow-up

Leaving an active classroom refreshes the teacher diary. After the scheduled end, the teacher can record attendance and private notes, then publish feedback and homework separately. Unsaved drafts survive changes of view in the same open desk. Reloading or signing out clears them. Room activity never records an attendance decision.

Run `scripts/backend/school/journey_reconciliation.sql` for separate English and Portuguese sandbox and live totals. Investigate ledger and booking anomalies before repeating a purchase. The report distinguishes a second settled order, a second booked order and two orders with lesson and provider evidence. Check actual mail receipt, classroom quality and device behaviour separately. Empty scopes are untested. The English and Portuguese repeat-purchase tests use simulated data only.

## Hosted changes after build 48

- HQ Reports distinguishes a live Stripe key format, Checkout read permission, the presence of a distinct signing secret, the sales switch and offer eligibility. The check uses a read-only query that excludes customer records. Verify signed delivery separately in Stripe Workbench. The live endpoint uses the lesson-checkout function with `?mode=live` and handles completed, expired, asynchronous payment success/failure, refunds and new disputes. Never put keys in the repository.
- In Campus, open Lessons and select Email preferences. Day, hour and ten-minute reminders can be turned off independently. Learners can also turn off feedback mail. Optional low-balance alerts and teacher homework alerts require an individual opt-in and an enabled HQ rule. Payment and refund notices remain separate. Existing account verification, suppression, expiry and sandbox exclusions still apply.
- First homework submission creates at most one teacher draft per lesson without the answer, private notes or invitation link. Updating an answer does not issue a second alert. A published lesson retains its completed outcome, and an assignment with submitted work cannot be replaced from a stale tab.
- Record actual inbox receipt, real two-device media, a published report, returned homework and a second purchase for each school before claiming end-to-end acceptance. A green build cannot establish these outcomes.
