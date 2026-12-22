# Historical Project 002 roadmap

This roadmap predates the active static HTML architecture. Its build and generated-output references are not current instructions. Use [the frontend reconstruction record](FRONTEND-RECONSTRUCTION.md) for current work and [README](../README.md) for local and production workflows.

19 December 2026 · Website release project002-public-20261219-6

## Current public and operational status

The [staff calendar and admissions guide](phase3/README.md) covers requests, confirmed appointments, rescheduling, cancellations, tuition offers, admission decisions and approval-only messages. The private Supabase migration has been applied. The website is in email-draft mode pending the public Turnstile key and authorised end-to-end acceptance. No automatic sending is active.

Phase 2 now includes responsive school wordmarks, six bilingual close-reading exercises, 32 photographic feature pages, six bilingual sharing cards, the searchable Atlas and a restrained photographic entrance. Founder portraits, full content review, commercial decisions and final sign-off remain open. Phase 3 still needs connected intake acceptance and verified delivery. [Phase 4 campus](phase4/README.md) adds role-scoped staff and learner views. Live account provisioning and recovery, document sign-off and backup restoration are still outstanding. [Phase 5](phase5/README.md) adds an isolated Stripe test ledger, an Edge Function and gated Campus controls. The switch is off. Stripe credentials, provider tests, commercial decisions, receipts and live financial operations remain outstanding. Phase 6 covers HQ operations.

## Phase 2 editorial update

The founder reports Phase 1 complete locally. Verify the new release separately. The original baseline below describes edition 1. The [current design manual](https://github.com/nexushumano-org/ai-company-hq/tree/main/docs/ash-tra-design) and edition 4 tokens supersede its visual direction.

The public export now applies project002/edition.py after the isolated preview. Edit edition.css and edition.js beside it and rebuild with public_site.py. Keep versioned media/edition files and font licences in the public tree. The three dark themes use photographic openings, responsive crops, the shared masthead, bilingual menu, searchable Atlas, lesson comparisons and direct email. Image sources and licensing appear in the photography credits.

Phase 2 remains open for approved portraits and final mark approval, broader subject-specific photography, commercial decisions including the illustrative document fee, full editorial review and founder acceptance. Check actual photography contrast, non-Chromium browsers and assistive technology. Retain educational examples separately from approved courses.

## Original release baseline

The founder approved production and consolidation on main. This decision supersedes the earlier branch holds for the public website. It does not certify operational readiness or establish commercial terms. The public edition contains educational information, pricing calculators and direct email contact. It has no checkout, automated intake, live portal or real payment workflow. Public website approval does not authorise test charges on real accounts.

## Where the three identities stand

| Identity | Public scope | Next design decision |
| --- | --- | --- |
| ASH-TRA | 13 routes per language. Home, organisation, values, education, school discovery, resources, policies and contact. | Establish the parent story and shared founder biography. The opening question currently gives school selection most of the attention. |
| English School | 16 routes per language. Six adult specialist pathways, costs, resources, Ashlyn's profile and 306 distinct approved English lesson reviews. | Approve the Irish art direction, portrait and school wordmark. Distinguish general English and business requests from the six verified offers. |
| Portuguese School | 75 routes per language. 15 core routes plus ten categories and 50 reading or practice pages. Includes the intensive programme, curriculum, learning in Brazil, application and educational records. | Reconcile the original navy navigation and Site Atlas footer with the shared blue school styling. Approve Brazil-specific photography and programme terms. |

The 208 URLs comprise 54 translated pairs and 50 English readings paired with different Brazilian Portuguese activities. The 235 planning entries mix pages, components and future requirements. They are not an additional 235 pages.

The shared system uses warm paper and copper for the parent, pine green for English and ocean blue for Portuguese. Cormorant Garamond, Manrope and Lucide are local. The candidate uses one shared mark and four illustrative scenes. The reference includes 24 sample applications across email, documents, social media and lessons. Dedicated marks, founder photography, real email rendering and application of the system to private areas are still open.

## Remaining delivery plan

### 1. Stabilise the public release

- 1.1 Verify Cloudflare commit, release marker, both domain variants, indexing, redirects and all legacy links. Compare the original local worktree without overwriting it.
- 1.2 Run Chromium, WebKit and Firefox, mobile and keyboard journeys, zoom, screen readers and real performance measurements. Record failures by page, device and language.
- 1.3 Confirm direct email reachability, access restrictions for operational paths and a recoverable previous release. Keep analytics off until measurement and consent are agreed.

Exit when visitors can reliably reach either school, find an offer, estimate a price and contact the correct team in both languages.

### 2. Complete the three identities and educational offer

- 2.1 Approve parent, English and Portuguese homepages together, including header, footer, navigation, colours, type, marks, photography and social cards. Review transitions between schools without changing the interface language.
- 2.2 Publish cleared portraits, original cultural photography, accessible imagery and verified founder details. Keep English reviews attributed to English teaching. Obtain independent consent before adding Portuguese student stories.
- 2.3 Finalise course eligibility, formats, capacity, dates, programme fees, consultation terms, cancellations and refunds. The USD 25 hourly rate and weekday planning window do not guarantee a slot. Confirm the illustrative USD 250 document fee before charging it.
- 2.4 Review all six English pathways, Portuguese study loads, practical resources, localised pages and legacy blog URL relevance. Expand only approved programmes.

Exit when the founder signs off on a complete sample journey for each school in both languages and the same approved components are applied throughout.

### 3. Make enquiries and admissions operational

- 3.1 Configure approved staging origins, Turnstile, protected Supabase storage, the verified Resend sender and staff inbox. No third-party form relays or automated messaging fallbacks.
- 3.2 Exercise the seven request types across both schools and languages. Verify consent, persistence, repeat requests, outages, staff notifications, replies, confirmation and suppression in real test inboxes.
- 3.3 Connect the real calendar, quote expiry and admission decisions. Verify booking changes against existing commitments. Switch on the connected forms only after end-to-end acceptance.

Exit when one authorised test learner in each school can progress from enquiry through a confirmed appointment and written offer with a traceable record.

### 4. Connect staff, students and records

- 4.1 Map local workflows to existing school tables. Add only missing persistence. Verify staff roles, case ownership, retention, export, deletion and backup restoration.
- 4.2 Deliver authenticated learner access to schedules, assignments, feedback, support and selected learning records. Test account recovery and revocation across two accounts.
- 4.3 Review 82 bilingual email drafts and 63 document structures in actual channels. Prioritise necessary events from the other 109 registered emails. Keep marketing separate. Approve formal records, evidence, signatures and secure delivery before issuance.

Exit when staff and learners can complete a supervised enrolment and lesson cycle without duplicate records or cross-student access.

### 5. Verify financial operations

- 5.1 Approve payment methods, settlement currencies, exchange costs, taxes and refund rules.
- 5.2 Test partial payments, duplicate provider events, cancellations, failed payments, refunds and reconciliation in the chosen sandbox. Connect approved Resend receipts and fiscal references.
- 5.3 Obtain transaction-specific authorisation before real charges. Reconcile the first authorised case against the provider and finance records.

Exit when an authorised payment and its reversal reconcile without duplicate charges or duplicate messages.

### 6. Establish ongoing HQ operations

- 6.1 Reconcile the 11 HQ advisory tasks and 254 registered communication and document items with the deployed revision. Review the 13 aggregate metrics.
- 6.2 Assign owners for editorial review, translation, accessibility, media, SEO, support and finance. Run release checks for each change. Configure alerts for failed submissions, email exceptions and broken routes.
- 6.3 Rehearse incident response and recovery. Enable supervised automation only after successful recorded runs. Keep publishing, financial decisions and official issuance under explicit controls.

Exit when a real incident drill produces an alert, named owner, resolution and audited recovery.

## Maintaining the public site

Edit source under project002, then regenerate and verify before pushing. The root now holds generated public pages. The original Portuguese layout remains under project002/original for source recovery and regression tests. Earlier documents describe their respective checkpoints. The Phase E archive and offline file remain isolated reviews.

```sh
python3 project002/public_site.py --write
python3 project002/public_site.py
node --check school.js
npm run phase-e:check
npm run phase-c:edge -- ../ai-company-hq
```

Do not deploy the review archive over the public edition. Before restoring a previous deployment check whether it reactivates retired handlers. Keep those handlers disabled. Verify the release marker, home, schools, contact, robots and sitemap after every production change.
