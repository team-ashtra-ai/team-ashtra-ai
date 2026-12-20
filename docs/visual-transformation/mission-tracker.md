# Project 002 · Visual transformation mission tracker

**Authority:** [ASH-TRA Master Visual Transformation Mission](master-visual-transformation-mission.md), received 20 December 2026. This tracker records implementation status and evidence; the mission remains the full acceptance standard.

**Branch policy:** `main` only. **Production:** Cloudflare Pages follows `main`; main pushes are releases, so validate and inspect each milestone before pushing. Never activate real payments or change live student records as part of visual work.

## Milestones

| Phase | Milestone | Status | Evidence / remaining work |
|---|---|---|---|
| 0 | Discovery and creative audit | Complete | Baseline screenshots, source/architecture audit and creative research are recorded in `baseline/`, `discovery-audit.md` and `creative-reference-principles.md`. Main visual defects and unresolved checks now have explicit owners in later phases. |
| 1 | Page structure, content and navigation | In progress | `docs/ASH-TRA-Master-Navigation.md`, 228-route coverage and 1,200 section decisions already exist on current `main`. Reconcile against prior Project 002 requirements, remove unsupported exams and public learning materials, and verify content and journeys page by page. |
| 2 | Master design bible | Complete | `design-bible.md` reconciles the mission palettes, project-approved Portuguese palette, licensed local fonts, page art direction, components, composition, motion, image rights, content/SEO and code mapping. Active school theme tokens now match it. |
| 3 | Tokens and CSS architecture | In progress | Active `school.css` exposes the full mission parent/English palette values, project Portuguese theme values, semantic surfaces, type families, spacing/motion/layer tokens and responsive gutter/content width. Map remaining repeated values and split architecture where it reduces duplication. |
| 4 | Typography and editorial design | In progress | Local OFL records, hosted font files and PT-BR accent/punctuation coverage were checked with `fc-query`; current desktop/mobile pages were visually reviewed. Finish weighted style and page-level line-wrap checks as art-directed routes are reviewed. |
| 5 | Component library | Not started | Inventory, document, refine and build an internal showcase of reusable, accessible variants. |
| 6 | Composition and layout library | Not started | Establish a useful, evidence-based composition vocabulary; remove adjacent repetition and test at mobile widths. |
| 7 | Individual page art direction | Not started | Classify and register every public page; implement and review all applicable page briefs, prioritising parent and school flagships. |
| 8 | Asset inventory and asset bible | Not started | Reconcile all current assets, rights/provenance, actual dimensions, responsive crops, alt text, placeholders and use. |
| 9 | Photography and graphic production | Not started | Produce or source only rights-cleared authentic assets; record any sourcing or approval blocker instead of publishing placeholders. |
| 10 | Visual layering and decoration | Not started | Implement restrained, brand-grounded surfaces and details with contrast and mobile checks. |
| 11 | JavaScript, motion and interaction | Not started | Preserve native accessible controls; define reduced-motion-aware motion and test real interactions. |
| 12 | Mobile-first art direction | Not started | Test 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920px, long text, zoom, keyboard and landscape. |
| 13 | Visual regression and technical quality | Not started | Establish reusable screenshot capture and baselines; test accessibility, performance and compatibility using available local tools. |
| 14 | Page-by-page editorial and visual review | Not started | Inspect all public pages and relevant states; record defects, corrections, evidence and justified exceptions. |
| 15 | Final polish, production and governance | Not started | Validate, commit to `main`, push under the approved main-only release policy, verify Cloudflare/live critical journeys and maintain registers. |

## Release gates and open decisions

- Use only IELTS and CELPE-Bras as supported examinations. Remove public TOEFL, Cambridge and other unsupported exam claims/routes.
- Keep public lessons, exercises, quizzes and teaching materials out of the public site; keep the editorial blog and remove instructional activities embedded in its articles.
- Use the approved shared US$25 per 60-minute hour rate. Portuguese schedules, hours, capacity, add-on fees, payment methods and cancellation/refund terms remain subject to the source-of-truth review in `docs/project002-fact-reconciliation.md`.
- Keep private Campus work private. Preserve Supabase, Cloudflare, Stripe and Resend architecture; do not activate real transactions or access live student data for visual QA.
- Do not claim final content, image rights, test coverage, accessibility, performance or production verification without recorded evidence.

## Evidence log

| Date | Milestone | Evidence |
|---|---|---|
| 2026-12-20 | 0.2 baseline | Twelve Chromium headless PNG captures in `baseline/`: home, About, English School, Portuguese School, pricing and journal, desktop and 390px. Screenshots are local, from the current `main` checkout. |
| 2026-12-20 | 0.1 repository audit | Current `main` already contains the 228 route/page inventory and section-level decisions. The active public stack is `school.css`, `prospectus.css` and `navigation.css`, with licensed local fonts. `assets/css/site.css` is legacy and not loaded by sampled pages. |
| 2026-12-20 | 0.3 creative research | Read official Visit Brasil / Marca Brasil and Visit Dublin / MoLI editorial pages. Reference principles, not copied layouts or assets, are recorded in `creative-reference-principles.md`. |
| 2026-12-20 | 0 exit | Documented base and roadmap | Twelve desktop/mobile captures were visually reviewed; initial repo, nav, page, typography, image and route checks are in `discovery-audit.md`. `npm run check` first reported 16 legacy URLs from shared partials; the checker now accepts only exact `_redirects` aliases whose local targets resolve, and the check passes. |
| 2026-12-20 | 1 / rate centralisation | Implemented and visually inspected | `assets/data/pricing.json` is the one rate source (USD 25 / 60 minutes). Both English and Portuguese pricing pages render the hourly copy and calculator from it. Chromium 1440px and 390px captures are in `milestone-01/`; headless DOM output showed US$25 and the four-hour US$100 calculation. Local validation passed. |
| 2026-12-20 | 15 / first live pricing release | Corrected and verified | Live browser testing initially exposed that the public CSP blocked same-origin pricing data. `675f605` adds `'self'` to the public `connect-src` and retains the existing Supabase intake allowlist. After Cloudflare refreshed, live `/assets/data/pricing.json` returned 200 and Chromium rendered US$25 and US$100; the blocked-rate fallback was absent. |
| 2026-12-20 | 2–3 / design bible and first token pass | Implemented, screenshot-reviewed and locally validated | `design-bible.md` now governs the active public token locations. Four routes captured at 1440px and 390px in `milestone-02/`. Review found a missing dark `--soft` theme mapping that caused low contrast; explicit per-school values fixed it before commit. `npm run check`, forms, JavaScript syntax and whitespace checks pass. |
| 2026-12-20 | 4 / local font and content audit | Evidence gathered | `fc-query` confirmed PT-BR accented letters and punctuation in Bodoni Moda, Cormorant Garamond and Source Sans 3 subsets. OFL records are present for the four editorial families. Eight sampled Portuguese stories have narrative copy with no embedded exercise interface or answer task; wording such as “an exercise in taking everything in” is figurative editorial prose. Registry confirms all 472 public pages exclude exam and public-teaching markers. |
| 2026-12-20 | Release tooling reconciliation | Blocker recorded | `release_inventory.py`, `test_registry.py`, `test_public_interactions.cjs`, `npm run check` and `npm run test:forms` pass against the current release. `npm run public:build` / `public:check` still use the older 104-page preview source and fail output comparison against the approved 472-page release (first observed at generated `prospectus.css`). Do not use that stale builder as the production source. Synchronising or replacing its source graph is required before claiming clean-build reproducibility. `test_bilingual.py` cannot start because Playwright is not installed; the local dependency policy does not permit adding it just for this check. |

