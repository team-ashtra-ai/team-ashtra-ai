# ASH-TRA public schools · 21 December 2026

### Announcement bar

Edit `notice` in `project002/navigation.json` and rebuild both editions. Each item has an icon from `NOTICE_ICONS` in `navigation.py`, a canonical English URL, and English and Portuguese pairs of message and button text. The build localises public links. Higher numeric `priority` comes first, with file order breaking ties. Optional `start` (inclusive) and `expiry` (exclusive) use ISO 8601 timestamps with a time zone, such as `2027-01-01T00:00:00-03:00`. Keep an undated item for readers without scripting. Scheduling controls visibility only. All copy ships in the public HTML.

`intervalSeconds` defaults to 12 with a five-second minimum. Reduced motion starts paused. Dismissal applies across both languages until restored under Browser preferences or site data is cleared.

Release `ashtra-static-20261221-1` contains 236 English destinations and their Brazilian Portuguese counterparts. Each edition includes 50 short stories, ten category pages and the blog home. The earlier 228 briefs describe the project history.

## What changed

The current builder renders and validates both public editions. The older 104-page graph per language is an intermediate step. The final renderer now takes the price, layout choices, photo credits, navigation and EdBot from versioned sources.

- [Brief decisions](brief-decisions.csv) covers all 228 original briefs, including redirects, protected destinations and non-indexed states. Twelve independent study destinations are retired in each language. Their old addresses lead to school information. Their content and worksheets stay outside the published pages.
- [Public route inventory](public-routes.csv) includes language pairs, titles, headings and incoming links. Both editions use the same public routes, with a /pt-br prefix for Portuguese. The old Portuguese redirects to English are gone. Twelve historical aliases per edition point to canonical pages. Account and transaction screens remain shared and excluded from public search.
- The shared menu, 16 footer groups, school menus, searchable nine-topic Atlas and journal categories provide separate paths for prospective and current students. The reading-language switch keeps the equivalent page and selected booking parameters. Login sits on its own thin row. Help, Verify and Search share the next row with one small flag that switches to the opposite reading language; on compact screens that row shows only the language switch. The compact menu keeps its single-column category order and has no internal scroll; opened dropdowns use two columns. Only the floating EdBot button opens the local guide. WhatsApp, EdBot and Back to top form a vertical stack. The stack yields while the compact menu is open or a compact form has focus. WhatsApp is green and Contact uses parent plum.
- The [image manifest](../docs/visual-transformation/asset-manifest.csv) records the active photograph variants, crops, sources and licences. The copyright page in each edition lists the eight source records. Separate documentation of logo ownership and WhatsApp use remains open.
- The build and the calculator share `assets/data/pricing.json` and the public policy allows same-origin requests. Both pricing pages display the hourly fee even with scripting disabled. Exam preparation is limited to IELTS and CELPE-Bras. No promise of a particular teacher for Portuguese, admission, visa outcome or official result is made.
- English and Brazilian Portuguese use independent copy. The Portuguese edition is more concise. Original reviews appear in the language in which students wrote them. The same 50 story URLs exist in both editions and include onward reading.
- Public forms use the existing Turnstile and school intake. A successful acknowledgement requires HTTP 202 and an affirmative receipt. Failed submissions preserve the draft and reuse the request identifier. An acknowledgement does not confirm scheduling, enrolment, payment or newsletter activation.

## Page and section artwork

The public [brand studio](https://ash-tra.com/assets/brand/studio/#prints) offers local PNG export for each page and section. Choose the organisation or school, reading language, page and section. The active scenes are mapped in `illustrations.json` and rendered by `illustrations.py`. The studio uses seven full sheets for exports. Public pages select individual 224 or 496 pixel frames. To regenerate these files, the masthead and the eight mobile AVIF crops after replacing originals, run `node project002/web_images.mjs` with ImageMagick 6 and FFmpeg with libaom installed. Keep the original WebP sources and their credits. The build refreshes both studio catalogues from the pages. The original black placement register under `original/` is historical. Signed-out Campus views use the same illustrations without pulling private records into the public catalogue.

## Maintaining the edition

Edit navigation.json for destinations and notice scheduling. Edit english.json and pt-br.txt for brief copy. Use letters.json and cartas.json for the paired stories. The last field of each cartas.json row is the English closing paragraph. The other four are the Portuguese title, lead and two paragraphs. The keys are the original English paths. Update matching labels in labels-pt.txt. The public renderer uses student_release.py and bilingual.py. The final pass in static_site.py assembles the shared head, image sources and versioned assets. Archived planning and lesson sources under project002 are kept behind the source-directory redirect.

Edit `page-art-direction.csv` for the 176 general route pairs, `story-art-direction.json` for the 50 stories and `category-art-direction.json` for the ten topic pairs. Shared navigation lives in `project002/navigation.{py,css,js}`. The build includes `guide.css` and `student-site.js` in the delivered navigation files. Use `edition.css` and `prospectus.css` in this directory for base and page styles.

Run `npm ci` before building. The Node tools only run locally during generation. `optimise.mjs` retains the CSS cascade in one public stylesheet, drops selectors for absent classes and minifies the scripts. Keep dynamic class names as full strings or register them in the build. The page tools in `page-tools.js` load only where needed. Booking controls live in `prospectus.js` and protected requests use `intake.js` and `requests.js`. Generated styles and scripts use a content digest in the URL. Private routes keep their no-store policy.

Run `npm run public:build` to update generated files after editing sources. The build uses a temporary directory and checks the final pages before copying. The Campus and 30 signed-out entry routes share `gates.py`, `gates.json` and `gate.html`. Edit `campus-app.js` and `campus-directory.js` for private behaviour. Only signed-out markup is generated. `npm run public:check` compares the staged output with the checkout without writing it. Run these checks from the repository root. For the last three scripts, serve the checkout separately with `python3 -m http.server 8091 --bind 127.0.0.1`, use Python Playwright and set `CHROMIUM` to an installed executable if needed. Browser tests intercept external requests.

```sh
npm run public:check
npm run check
python3 project002/test_registry.py
python3 project002/release_inventory.py
npm run visual:inventory
python3 scripts/build_branding_register.py
npm run test:forms
node project002/test_public_interactions.cjs
node --check navigation.js
node --check prospectus.js
node --check requests.js
node --check school.js
node --check campus/campus.js
python3 project002/test_bilingual.py
python3 project002/test_guide.py
python3 project002/test_public_layout.py
```

Pass `--captures DIR` to `test_public_layout.py` to save phone and desktop views, and append paths such as `/pricing/ /pt-br/pricing/` to retest a subset. Use an output folder outside the checkout for a full sweep.

## Verification and remaining evidence

The registry checks 472 public pages, paired system states, canonical and alternate links, pricing, navigation, image sizes and credits, fragments, internal destinations and teaching exclusions. Every public page has an incoming link from its own language. The build comparison includes versioned bundles and all 31 private entry screens.

[Milestone 05](../docs/visual-transformation/milestone-05/README.md) records the Chromium viewport checks, visual review, accessibility sampling and outstanding evidence. Firefox, WebKit and physical-device review remain open.

Both language journeys passed at 390 and 1366 pixels in Chromium. Tests covered keyboard menus, language choice, pricing, search, the Atlas, a Portuguese booking with CELPE-Bras and time preserved, invalid form fields, a simulated service error and a successful retry. They also checked English IELTS Writing selection. No live enquiry, subscription, payment or email was created. CRM receipt, staff inbox delivery, unsubscribe processing and authenticated student access remain unverified. Keep outgoing mail on the approved Resend path.

Founder details and qualifications use existing school copy. The review archive is the existing approved English collection. This release does not independently authenticate credentials, publication permissions, teacher availability, agreement terms or the business registration. The site does not name a Portuguese instructor. Confirm those facts with the school before making any further claims.

## Private Campus work

Keep assigned materials outside all static assets. The existing signed-out account gates are the starting point. Before admitting students, test recovery and sign-in, match verified payment to the right enrolment, enforce course and teacher permissions for every file, and test pending, active, wrong-course, refunded and expired access. Next connect individual schedules, lesson plans, submissions, teacher feedback, assessments and progress to the enrolment record. Add staff review of document requests, access logs, retention, revocation and support for billing issues. Rehearse with isolated test accounts before using real students or payment data.

## External communications · 20 December 2026

The three palettes and institutional identity are in `communications_brand.json`. `correspondence.py` renders all 191 bilingual email and 63 evidence-based document drafts using `communications_layout.py`; `hq_drafts.py` supplies school and locale to the existing approved message queue. Supabase's `send-approved-email` v5 applies the same visual identity to escaped approved text, retaining Resend, the text fallback, transactional allowlist, manual approval and idempotency. Source is maintained in the HQ integration (commit b62cda557dfee950cc2cf3477558b7312a066dcb).

Export the editable HTML brand kit outside the static website with `python project002/brand_kit.py /path/to/private-brand-kit`. It includes signatures, welcome/newsletter stationery, document review layouts, a study worksheet, share/advertisement compositions, slide compositions and digital contact cards; the public vCards are under `assets/brand/cards/`. Print document and slide layouts to PDF locally. Campus has school-specific authenticated mastheads and printable private summaries. Drafts are not issued certificates, fiscal invoices or payment receipts. Newsletter automation, live Stripe, official issuance and external social/advertising publication remain gated; no real communications or payments were triggered in this change.

## Identity collection · release 7

Open /assets/brand/studio/ for EN and pt-BR downloads, photo and film attribution, examples and licences. Keep the founder's original PNG as the institutional master. The complementary page, wave and arch emblems are ASH-TRA artwork. The live schools, signed-in Campus, commercial stationery and contact cards use the same three identities. Private records and correspondence remain outside the gallery. No approved founder portrait was available for this release.

Maintain school colours, headlines, names and descriptors in communications_brand.json and the shared CSS roles and type in edition.css. identity.py and identity_art.py generate the outlined artwork (FontTools with Brotli). studio.py publishes the gallery data and type tokens. press.py takes a local checkout server URL and exports the social images and A4 stationery using Playwright Chromium. Use brand_kit.py for editable copies. The bilingual builder binds these assets through identity_site.py and assets/brand/identity.css. Keep the film sources and adaptations in assets/brand/films/credits.json and still-image rights in photography.json. Keep author credits and applicable share-alike terms when reusing media.

The Studio offers one bilingual download per identity. Run `python project002/brand_downloads.py` after changing the public exports. The packages come from an explicit public file list, exclude student data and contain editable HTML, finished social and print materials, font licences and media credits. The three full-colour Studio covers are generated illustrations. The original photographs remain separately credited. The approved Resend sender uses the three email PNGs from HQ commit 0a11646d38e782c542d96116b191615a744891ad.
