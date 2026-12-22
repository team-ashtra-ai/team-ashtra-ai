# Historical discovery audit · 20 December 2026

> This audit describes an earlier generated-site experiment and is not a current architecture record. Its references to `project002/`, `school.css`, `prospectus.css`, and `navigation.css` are historical; the active source is static HTML plus `assets/css/site.css` and `assets/js/site.js`. Use [the current frontend reconstruction record](../FRONTEND-RECONSTRUCTION.md) and the repository [README](../../README.md) for present-day instructions.

**Scope:** Historical snapshot of foundation `33935766f0edd75a63a99e33fca6769854c31e23`, inspected on 20 December 2026. Its implementation claims and test results are not current evidence.

## Repository and architecture

- Static HTML/CSS/JavaScript on Cloudflare Pages, with Supabase, Stripe and Resend integration surfaces. `main` is the production branch.
- `docs/ASH-TRA-Master-Navigation.md`, bilingual page registers and section-level content decisions already exist. The latest `main` has a broad bilingual route set and current public release work. The prior candidate branch started from an older base and produces extensive conflicts against current `main`; its full tree is not a safe wholesale migration.
- Sampled public school pages load local root `school.css`, `prospectus.css` and `navigation.css`, with behaviour in `school.js` and `navigation.js`. `school.css` and `prospectus.css` use locally hosted fonts from `/media`; `assets/css/site.css` is a legacy stylesheet and is not loaded by the six sampled flagship pages. Confirm route-wide stylesheet use before refactoring or removing anything.
- Shared header/footer partials and broad navigation are present. Pages use a large static HTML inventory with reusable page metadata/IDs; retain that functioning architecture while improving common visual foundations.
- `assets/pages/` contains 276 SVGs and `assets/media/` contains 152 files. The SVG count includes numerous page-specific assets. Inventory, provenance, real dimensions, responsive behavior and actual usage still need classification.

## First visual baseline review

Captures: `baseline/{home,about,english,portuguese,pricing,journal}-{desktop,mobile}.png`. Desktop is 1440×1000; mobile is 390×844. These represent the current local `main`, not a proposed end state.

- The shared header provides announcement, utility row, school links, account access, primary menus and a conversion CTA. It is dense at mobile, with the announcement and utility links occupying several rows before page content.
- The parent hero uses a large serif display and a dark architectural stage. Desktop capture showed a nearly empty dark hero backdrop while mobile showed a landscape photograph. Treat this as an unresolved asset/loading/art-direction inconsistency.
- The About page uses a Brazilian festival-street hero and Paraná landscape section even though its lead story is about Ashlyn’s work in Dublin. The English School hero uses a dark Atlantic-coast photograph. Current page-to-brand asset assignment needs correction and an asset register.
- The pricing page uses a mountain landscape under a parent-level price offer. The global English/PT-BR masthead and school-specific nav both repeat announcements and school utilities at mobile sizes; review hierarchy and first-screen content.
- The Portuguese School hero uses a full-bleed street/festival photograph and a two-column desktop composition. It creates a strong place-led opening but crops text and image differently at small widths; review focal point, contrast, content order and first-screen CTA on all target widths.
- The active site already has meaningful serif/sans contrast, locally hosted type, square-edged editorial panels, a wordmark, shared slogan, breadcrumbs, full-bleed photography and article-specific composition. `prospectus.css` supplies the editorial display/body stack and parent/English/Portuguese themes; `navigation.css` supplies the shared announcement, utility band and gold CTA. Preserve these strengths.
- The active site is not uniformly dark or card-based. Sampled marketing routes use a cinematic cover and chapter rhythm; the homepage uses paired school panels; journal articles use editorial dispatch layouts. Confirm repetition page by page rather than inferring it from the legacy `assets/css/site.css` stylesheet.
- Brand themes in `school.css` and `prospectus.css` approximate the requested palette families, but exact tokens and route-to-theme/image assignment need an authoritative audit. The parent page combines English and Portuguese in one hero, and some parent pages pair Brazil photography with an Ireland/Brazil story; the asset-to-page assignment needs a register and specific art direction.
- Baseline screenshot capture uses local Chromium headless, no new dependency. Some first-fold images may be affected by capture timing; verify image network/DOM readiness before using them as visual regression baselines.

## Initial route/content and asset findings

- At baseline, `pricing/` and `pt-br/pricing/` each exposed the rate and repeated `data-rate="25"`. They now load the approved rate from `assets/data/pricing.json`; live Chromium verifies both the hourly rate and calculation after CSP was updated to allow same-origin fetches. The older `/project002/original/` source directory retains superseded intensive-programme and US$250 claims; determine whether it is indexed or served by production.
- Current route files include `/portal/lessons/` and a public `/resources/exercises/` destination in the navigation inventory. Private access and the full set of public lesson/exercise/quiz destinations must be verified. Also inspect loose root `project002/lessons.py`, `project002/practice.py` and `project002/practice.txt` for exposure and deployment behavior.
- Search results from the first scan included only the supported IELTS and CELPE-Bras names in active school content; a definitive whole-site audit for TOEFL, Cambridge and other unsupported examinations remains open because giant one-line HTML files and archived/source materials need separate public/deployment classification.
- The current template includes substantive English and Portuguese pages, articles, search metadata, breadcrumbs and journey links. The full inventory and the 1,200 section-level decisions must remain the reconciliation source. A route existing is not proof that all brief sections are complete or approved.
- Existing `project002/original/` source pages and programme docs retain historical business terms. Do not assume they are current public copy. The earlier fact-reconciliation document identifies unresolved Portuguese schedule, capacity, fees, refunds and payment details.

## Phase 0 remaining checks

1. Confirm exact local and deployed route inventories, redirect/canonical behaviour, indexability and production configuration without touching student data.
2. Check all known exam/coursework file paths, generated assets, internal links and public deployment output rather than relying on broad `rg` matches.
3. Inspect actual navigation/accordion/search/form interactions at desktop and mobile, including keyboard and reduced motion.
4. Re-capture representative pages after explicit network/image/font readiness; create approved baselines only after the first milestone design system is approved.
5. Record exact logo variants, image provenance/credits and page asset dimensions in a machine-readable inventory.

