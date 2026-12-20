# Project 002 · Discovery audit

**Scope:** Current `main` at `33935766f0edd75a63a99e33fca6769854c31e23`, local repository and local static render, 20 December 2026.

## Repository and architecture

- Static HTML/CSS/JavaScript on Cloudflare Pages, with Supabase, Stripe and Resend integration surfaces. `main` is the production branch.
- `docs/ASH-TRA-Master-Navigation.md`, bilingual page registers and section-level content decisions already exist. The latest `main` has a broad bilingual route set and current public release work. The prior candidate branch started from an older base and produces extensive conflicts against current `main`; its full tree is not a safe wholesale migration.
- Global styling is concentrated in `assets/css/site.css`; navigation styling/behaviour also lives in `navigation.css` and `navigation.js`. The site stylesheet imports IBM Plex Mono, Manrope and Syne remotely from Google Fonts.
- Shared header/footer partials and broad navigation are present. Pages use a large static HTML inventory with reusable page metadata/IDs; retain that functioning architecture while improving common visual foundations.
- `assets/pages/` contains 276 SVGs and `assets/media/` contains 152 files. The SVG count includes numerous page-specific assets. Inventory, provenance, real dimensions, responsive behavior and actual usage still need classification.

## First visual baseline review

Captures: `baseline/{home,about,english,portuguese,pricing,journal}-{desktop,mobile}.png`. Desktop is 1440×1000; mobile is 390×844. These represent the current local `main`, not a proposed end state.

- The shared header provides announcement, utility row, school links, account access, primary menus and a conversion CTA. It is dense at mobile, with the announcement and utility links occupying several rows before page content.
- The parent hero uses a large serif display and a dark architectural stage. Desktop capture showed a nearly empty dark hero backdrop while mobile showed a landscape photograph. Treat this as an unresolved asset/loading/art-direction inconsistency.
- The About page uses a Brazilian festival-street hero and Paraná landscape section even though its lead story is about Ashlyn’s work in Dublin. The English School hero uses a dark Atlantic-coast photograph. Current page-to-brand asset assignment needs correction and an asset register.
- The pricing page uses a mountain landscape under a parent-level price offer. The global English/PT-BR masthead and school-specific nav both repeat announcements and school utilities at mobile sizes; review hierarchy and first-screen content.
- The Portuguese School hero uses a full-bleed street/festival photograph and a two-column desktop composition. It creates a strong place-led opening but crops text and image differently at small widths; review focal point, contrast, content order and first-screen CTA on all target widths.
- The stylesheet’s primary dark navy, blue, cyan and coral system, large radii, capsule controls, gradients and boxed cards read as a technology product. They conflict with the approved parent/Atlantic/Brazilian palettes and the mission’s restraint requirements. This requires foundations and composition changes, not palette swaps alone.
- The interface uses many boxes, pills, three-column card layouts, repeated chapter structures and gradients. Audit adjacent sections on flagship and representative long-form pages before redesigning.
- The current design has meaningful serif/sans contrast and a wordmark, shared slogan, breadcrumbs, full-width photography on some pages and extensive editorial imagery. Preserve those strengths while improving hierarchy, whitespace, cultural identity and page-specific rhythm.
- Baseline screenshot capture uses local Chromium headless, no new dependency. Some first-fold images may be affected by capture timing; verify image network/DOM readiness before using them as visual regression baselines.

## Initial route/content and asset findings

- `pricing/` and `pt-br/pricing/` each expose the rate, while their calculators repeat `data-rate="25"`. The older `/project002/original/` directory retains superseded intensive-programme and US$250 fee claims; determine whether it is linked, indexable or unintentionally public before removal/containment.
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

