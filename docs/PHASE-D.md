# Project 002 · Phase D · 19 December 2026

## Scope and provider policy

Resend is the only outbound email provider across both website layouts. The browser submits to the dedicated Supabase intake with a Turnstile challenge. Staff prepare and approve messages privately. Only the protected send-approved-email function can request delivery. No form data goes to a messaging app or a browser mail client. Ordinary standalone contact links remain available.

The original layout now has one delegated handler for applications, contact, consultation, quotations and the newsletter banner, including the injected header and its fallback. Registration requires explicit privacy and marketing consent. It is excluded from transactional receipt drafting. Never send a campaign from the transactional queue. The original layout requires the public turnstileSiteKey in assets/js/site-config.js before release. Its submit buttons default to disabled. The transformed site still uses the separate build documented in PHASE-C.md. Keep layouts separate.

## Reproduce

Use a separate worktree of transformation/at01-reconciliation and the Python environment in PHASE-B.md with Node 24. From the site root run

```sh
npm run phase-d:check
npm run phase-c:edge -- /run/media/code/Storage1/GitHub/ashtra/ai-company-hq
python3 project002/desk_review.py --output ../ASH-TRA-Phase-D.html
npm run phase-d:preview
```

The portable file contains read-only examples. The server binds to http://127.0.0.1:8090/ and uses temporary data by default. Use fictional records and @example.org addresses only. Do not expose the server, publish private files, import customer records or place state in the site root. The school desk uses a local test code instead of production identity management.

## AT-15 · School desk

1. Submit a synthetic request on either school contact page. Sign in at /login with the staff code from the terminal.
2. Search /desk by email, name or ID. Filter by school, stage or open work. Requests use a common contact by normalised email. This is a grouping aid only. Access is per case even when two requests share an address.
3. Assign follow-ups with an owner and due date. Follow-ups and notes stay internal. Support replies and coursework are student-visible.
4. Review the case before moving it through qualified, offered and enrolled. Use the case actions to schedule lessons and record progress.

The local report includes tasks, overdue work, submissions awaiting feedback and test balances. The separate operations_report.sql is a read-only query for the private HQ operator. It reports 13 aggregate metrics over existing Supabase tables without copying personal records. It ran successfully against the school project and returned zero for every metric on 19 December. The report does not import or synchronise the local test desk.

## AT-16 · Learner area

Create a one-hour test invitation on an enrolled case. Use a different browser profile at /login. The learner sees the schedule, learning record, coursework, support and balances. Assign a task or assessment, submit a response and return feedback. Staff can explicitly share and withdraw selected learning documents. Financial, admission and certificate drafts are excluded. The review watermark remains on every copy. Paused and completed cases have read-only access. A replacement invitation, learner logout or staff revocation invalidates the previous code.

## AT-17 · Simulated USD ledger

Use a unique test- reference for each payment request and each transaction. Enter English hours or Portuguese weeks. The desk calculates tuition in integer USD cents and creates a review document and an email draft. Record partial payments, check the running balance, and reverse a payment against its original transaction. Refunds reopen the balance. Void a request with zero net receipts if the charge no longer applies. No transfers, real charges, foreign exchange conversions, provider calls or fiscal invoices occur. The exercise covers tuition only. Existing Phase C standalone synthetic entries remain historical and are not automatically applied to a bill.

## Release gaps

- The interactive desk and learner area use local synthetic storage. Production needs authenticated staff roles, verified student identities, server-side case authorisation, protected document storage and approved persistence for assignments, tasks and finance. Test them in staging before any customer use.
- Select authorised payment rails, settlement currencies, exchange and refund rules. Test signed provider events, reconciliation and failed deliveries in the selected sandbox before requesting activation.
- Verify the public challenge key, approved sender, real submission persistence, staff delivery and inbox receipt on an authorised test environment. Confirm unsubscribe controls before any marketing. The provider contract tests intercept all external requests.
- Review real browser layouts, restore procedures and unpublished local changes. Obtain separate founder approval for production. No live forms, migrations, mail or charges were activated by this review.
