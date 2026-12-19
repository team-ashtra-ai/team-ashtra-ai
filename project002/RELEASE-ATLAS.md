# ASH-TRA · release audit · 19 December 2026

Start with [the page register](PROGRESS.md), [individual requirements](register.json) and [the brief](brief.md). The original 208 HTML documents are a bilingual foundation, including activities, readings and extra historical URLs. They never represented 208 of the 228 briefs. The build expands that foundation to 540 public URLs in two languages. Five system pages per language are excluded from indexing. The 30 protected or transactional briefs in each language go to Campus. A redirect or a login gate does not establish a successful transaction.

## Build and verification

Use Python 3.12, Pillow, lxml, Playwright, Chromium and Node 24. Run from the checkout root. Set CHROMIUM_BIN to the Chromium executable if it is outside the Playwright installation. Supply a local copy of axe-core for the automated audit. No production dependency was added.

```sh
npm run public:build
npm run public:check
npm run phase-e:check
npm run test:forms
node --check requests.js && node --check campus/campus.js
python project002/test_registry.py
python project002/test_requests.py
python project002/test_campus.py
python project002/test_interactions.py
python project002/test_atlas.py --axe "$AXE_JS" --output /tmp/atlas-browser.json
node project002/test_edge.cjs "$HQ_CHECKOUT"
python project002/verify_live.py /tmp/atlas-live.json
python project002/evidence.py /tmp/atlas-browser.json /tmp/atlas-live.json
```

The legacy phase checks validate a separate historical export. The final export needs the additional registry and browser checks. The production verifier only reads public URLs. Test providers were intercepted. No credentials, student data, financial actions, live mail or document issuance were used.

The 19 December release passed a Chromium viewport sweep at 320, 375, 390, 430, 768, 1024, 1360 and 1920 pixels on 552 views. Axe 4.14.1 scanned the desktop DOM of each. Manual keyboard and interactive tests covered the main workflows. This does not certify WCAG conformance, speech output, cross-engine behaviour, or real user performance.

## Resume editing

- seminars.txt holds the extended lesson sections. practice.txt holds the original exercises with zero-based answer indices, language, level and bilingual explanations. review.txt holds section evidence in the original brief order. A leading exclamation mark denotes an unresolved requirement.
- The archive remains in the original Python generators. Edit desk.txt for service pages and studio.txt for teaching examples. Each line starts with the brief number, followed by paired titles and introductions. Teaching pages have two original stimulus lines. Both files end each line with paired explanations and a linked brief number. These are public words. Keep unverified staff, images, awards and events out.
- inventory228.py resolves aliases and parses all 1,200 original requirements. atlas.py builds the shared navigation, metadata, redirects and both indexes. workshops.py renders activity controls. The presentation and interactions live in atlas.css and atlas.js. Run the generator after edits. Avoid hand-editing generated HTML.
- [Photo assignments and credits](photography.json) supplement the [legacy media register](../docs/phase-a/media.md). The cases and example prompts are teaching illustrations. Only approved wording from english-reviews.json is used for student quotations.
- evidence.py holds reviewed mappings in original section order. Pending means the full requirement has not been demonstrated. Add specific evidence only after checking both languages and the applicable controls. A page may be live with incomplete requirements.
- Campus sign-in, roles, records, attendance, coursework, replies and staff decisions still use the existing authenticated RPC. See [Campus](../docs/phase4/README.md). Account provisioning and recovery use staff identity checks. Certificate verification and access to issued records still require staff. There is no public certificate lookup.
- Public intake remains in draft mode. A deployment requires the production Turnstile site key and an authenticated end-to-end test. Preserve the dedicated intake and approved Resend-only delivery function. Keep the [Stripe test ledger](../docs/phase5/README.md) off until explicitly configured. No newsletter list, synthetic events, live outage monitor or unverified payment states are presented.
- For production, put exact Cloudflare redirect rules before wildcard rules. The initial release returned four Portuguese 404s at the tail of the file. The revised order resolved all four. Recheck the actual domain after every push.

## Published revision and evidence

The public release marker is `ashtra-atlas-20261219-3` at website commit `84a9586`. The 641 read-only HTTP checks comprise 540 public HTML documents, 10 localised system screens, 60 private redirects, 23 exact aliases, the Campus login, the real HTTP 404, the release marker, sitemap and four shared scripts/styles. After the second complete live crawl, the practice update was checked against 117 affected and representative URLs, including every changed public HTML file, all shared assets under test and every exact redirect. The other checks apply to unchanged files. Cloudflare rewrites contact addresses, so the live comparison normalises its email placeholder before matching the text of the main region. The crawler does not access private records.

All 552 Chromium views passed the eight viewport checks on the final site. The signed-in tests used synthetic identities and intercepted requests. The form suite covered 28 draft and 28 mocked transport combinations. The edge contract suite exercised 28 intake and 56 approved delivery variants with intercepted providers. The 21 exercise keys were checked in both interface languages. Audio playback depends on the device and voice availability. No real orders, student notifications, enrolments or document approvals were attempted.

A live destination is separate from a complete brief. The short exercise bank is not a calibrated placement exam. Newsletter and certificate verification requests are not processed automatically. The 403, 500 and maintenance screens provide guidance only. No service outage was induced. The founder pack and tracked assets did not establish a separately authorised Ashlyn portrait. Use a verified original when available. The site still needs deeper individual review and new service integrations as detailed in the register.
