# Project 002 · Phase C review · 19 December 2026

The development branch contains three distinct modes. The ordinary static build and portable Phase B file still review drafts on the device. The Phase C desk accepts fictional data on loopback. The separate connected build targets the existing HQ intake function and must stay unpublished until release approval. No database migration is required for receipt drafts.

## Reproduce locally

Use a new worktree as described in PHASE-B.md and install the Python requirements there. Use Node 24 for the Edge contract tests. Replace the HQ path if necessary.

```sh
npm run phase-c:check
npm run phase-c:edge -- /run/media/code/Storage1/GitHub/ashtra/ai-company-hq
npm run test:forms
npm run check
python3 project002/commercial_review.py --output ../ASH-TRA-Phase-C.html
npm run phase-c:preview
```

Visit http://127.0.0.1:8090/ and submit an enquiry using an @example.org address with fictional details. Open /login and use the temporary code printed in the terminal. Review the request in /desk. Create a tuition estimate, move the case to reviewing, schedule a future meeting with an explicit offset, then inspect the message queue and printable documents. Review status cannot send email. Close the process to discard temporary state. For repeated synthetic testing, use a fresh private directory outside the repo with mode 700 and pass its absolute path after `-- --state`. Never expose this server or import customer records.

## AT-11 · Intake

The eight form pages use one submit handler. Seven intents cover enquiries, consultations, applications, tuition quotes, lesson requests, course interest and support. Course interest uses the contact source without marketing permission. Applications require a separate accuracy confirmation. Only a successful receipt counts as saved. Retries of an unchanged payload reuse the same submission UUID during the open page session. The deployed endpoint ignores duplicate IDs. It does not compare changed payloads or return the stored record. Investigate ambiguous submissions by reference before creating a new request.

For a release review only, generate a separate directory with
`python3 project002/commercial.py --output ../connected-review --public-site-key "$TURNSTILE_PUBLIC_SITE_KEY"`.
Use the **public** Turnstile site key only. Sending requires an approved ash-tra.com origin. This command does not deploy. The original production form scripts are excluded from this generated site. Never combine the two builds. Check the privacy notice, consent version in the database, Turnstile configuration, abuse controls and retention policy before activation.

## AT-12 · Commercial decisions

The shared calculator uses USD 25 per teaching hour. English estimates cover 1–100 hours. Portuguese estimates cover 12–50 weeks at 15 hours per week. A 40-week estimate is USD 15,000. The USD 250 illustration is excluded from staff quotations. Confirm any documentation charges separately. Mixed study requires separate loads. Monday to Friday 07:00–17:00 São Paulo is a planning window. Verify actual capacity, consultation cost, cancellation terms, refund rules and any package terms before making an offer.

The local desk rejects overlapping and past appointments and rolls back a failed move. Staff prepare one reminder per reservation. A cancellation or move retires the old drafts. This schedule does not synchronise with a live calendar or reserve production capacity.

## AT-13 · Review and approval

The CSV maps the 191 email events and 63 documents from the HQ founder pack by original ID. 82 email events have EN and pt-BR review copy. The other 109 entries are deferred, including provider, account, security, reporting and campaign events. Marketing examples stay outside the transaction queue. Do not activate them without subscription, suppression and unsubscribe handling.

The private operator utility project002/hq_drafts.py accepts one new Supabase lead UUID. It needs ASHTRA_SUPABASE_SECRET_KEY from the private operator environment. Keep it outside any browser or published directory. With no option it reads one record and reports eligibility. The --estimate option takes English hours or Portuguese weeks and prints a review estimate. After authorisation, --write-drafts can insert a learner receipt and staff notification in ashtra_messages. Deterministic IDs prevent duplicate inserts or overwriting an existing decision. Reconcile existing manual replies first. No polling worker is enabled.

Each receipt requires staff review of the original request, recipient and wording. Only the existing protected send-approved-email function may deliver approved messages. It currently sends plain text and copies the school inbox on learner mail. Check that copy policy and avoid redundant notifications. Do not retry uncertain provider responses until the ledger and Resend agree. No operator credentials belong in Git.

## AT-14 · Documents

The desk offers 62 evidence-based forms plus the calculated quotation. Renderings carry a version, record reference, school identity and review watermark. The local store retains the digest for each document. These are structured drafts. Formal contracts, educational evidence, signatures and fiscal documents still require the appropriate human or provider process.

## Verification boundary

Tests cover 208 routes, 278 calculator cases, 28 local intake combinations, consent, changed retries, scheduling, document validation and both languages. The HQ function sources matched the deployed intake v4 and send-approved-email v3 at review. Node executed those sources with intercepted Turnstile, storage and Resend requests, including 56 simulated sends, unauthorised calls, duplicates and provider failure. The connected Supabase project had only its default branch. No production submissions or live messages were made.

Before release, use an authorised staging environment to verify real browser behaviour, challenge completion, stored records, staff approval, inbox delivery, bounce handling, mobile layout and failure recovery. Reconcile any local-only work, validate the actual school calendar and obtain separate release approval.
