# ASH-TRA public schools · 20 December 2026

This is the public release record for `ashtra-bilingual-20261220-4`. It supersedes the English-only publication notes. The earlier 228 briefs describe the project history. The current publication contains 236 English destinations and their Brazilian Portuguese counterparts. Each edition includes 50 short stories, ten category pages and the blog home.

## What changed

The previous navigation commit was d7b8b3f. Its successor 733cf9c had already removed public teaching tools, rewritten English stories and centralised the rate. The checkout started clean at 733cf9c. A clean build failed to resolve a course link carrying enquiry parameters. The renderer now looks up the label using the path and keeps the requested query.

- [Brief decisions](brief-decisions.csv) covers all 228 original briefs, including redirects, protected destinations and non-indexed states. Twelve independent study destinations are retired in each language. Their old addresses lead to school information. Their content and worksheets stay outside the published pages.
- [Public route inventory](public-routes.csv) includes language pairs, titles, headings and incoming links. Both editions use the same public routes, with a /pt-br prefix for Portuguese. The old Portuguese redirects to English are gone. Twelve historical aliases per edition point to canonical pages. Account and transaction screens remain shared and excluded from public search.
- The shared menu, 16 footer groups, mobile contact link, school menus, searchable nine-topic Atlas and journal categories provide separate paths for prospective students and current students. The reading-language switch keeps the equivalent page and relevant booking parameters.
- Published marketing pages use local photography and no longer use the old black layout plates. The historical asset register does not establish rights for the image files. See `docs/phase-a/media.md` and `docs/visual-transformation/asset-manifest.csv`; source, permission and attribution for current photography remain to be confirmed. The signed-out Campus entry screens remain separate.
- Pricing and the calculator share RATE in catalog.py. Only the two pricing pages publish the hourly fee. Exam preparation is limited to IELTS and CELPE-Bras. No promise of a particular teacher for Portuguese, admission, visa outcome or official result is made.
- English and Brazilian Portuguese use independent copy. The Portuguese edition is more concise. Original reviews appear in the language in which students wrote them. The same 50 story URLs exist in both editions and include onward reading.
- Public forms use the existing Turnstile and school intake. A successful acknowledgement requires HTTP 202 and an affirmative receipt. Failed submissions preserve the draft and reuse the request identifier. An acknowledgement does not confirm scheduling, enrolment, payment or newsletter activation.

## Maintaining the edition

Edit navigation.json for destinations and notice scheduling. Edit english.json and pt-br.txt for brief copy. Use letters.json and cartas.json for the paired stories. The last field of each cartas.json row is the English closing paragraph. The other four are the Portuguese title, lead and two paragraphs. The keys are the original English paths. Update matching labels in labels-pt.txt. The final rendering steps are student_release.py and bilingual.py. Archived planning and lesson sources under project002 are kept behind the source-directory redirect.

Run the current-release checks from the website repository. For the optional full browser suite, serve the checkout on loopback port 8091 and set CHROMIUM to an installed executable if needed. That test intercepts external requests and does not send student data.

```sh
python3 project002/test_registry.py
python3 project002/release_inventory.py
npm run visual:inventory
npm run test:forms
node project002/test_public_interactions.cjs
node --check navigation.js
node --check prospectus.js
node --check requests.js
node --check school.js
node --check campus/campus.js
python3 project002/test_bilingual.py
```

**Build source drift:** `npm run public:build` and `npm run public:check` currently point to `project002/public_site.py`, which rebuilds the superseded 104-page preview graph. It does not reproduce `ashtra-bilingual-20261220-4` (472 public pages); a local check first reports generated `prospectus.css` drift. Do not run its write mode against this edition. The current-release checks above validate the committed route inventory and actual public files. A complete clean-build proof remains open until the generator is reconciled with the current release source.

## Verification and remaining evidence

The registry checked all 472 public pages for metadata, alternate language links, pricing, menu structure, media files, internal destinations, fragments and teaching exclusions. All had incoming links in their own language. The 30 account and transaction paths retained their signed-out entry screens. The checks also cover the English system pages. The clean-build proof is currently blocked by the source drift described above.

A Chromium layout sweep at 360, 768, 1280 and 1536 CSS pixels found no document-width overflow, measured heading, paragraph or field overflow, or uncaught script errors. The sweep suppressed remote calls and image downloads. Sample pages were also inspected with photography enabled. This was automated coverage with selected visual checks, not an individual visual or assistive-technology review of every page. Safari, Firefox and physical devices still need independent testing.

Both language journeys passed at 390 and 1366 pixels in Chromium. The suite covered keyboard menus, language choice, pricing, search, the Atlas, a Portuguese booking with CELPE-Bras and time preserved, invalid form fields, a simulated service error and a successful retry. It also checked English IELTS Writing selection. The live endpoint allowed the production origin in a preflight request. Server-side function access was unavailable. No live enquiry, subscription, payment or email was created. CRM receipt, staff inbox delivery, unsubscribe processing and authenticated student access remain unverified. Keep outgoing mail on the approved Resend path. No credentials, provider settings or trackers changed.

Founder details and qualifications use existing school copy. The review archive is the existing approved English collection. This release does not independently authenticate credentials, publication permissions, teacher availability, agreement terms or the business registration. The site does not name a Portuguese instructor. Confirm those facts with the school before making any further claims.

## Private Campus work

Keep assigned materials outside all static assets. The existing signed-out account gates are the starting point. Before admitting students, test recovery and sign-in, match verified payment to the right enrolment, enforce course and teacher permissions for every file, and test pending, active, wrong-course, refunded and expired access. Next connect individual schedules, lesson plans, submissions, teacher feedback, assessments and progress to the enrolment record. Add staff review of document requests, access logs, retention, revocation and support for billing issues. Rehearse with isolated test accounts before using real students or payment data.
