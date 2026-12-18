# Project 002 implementation checkpoint

**Date:** 18 December 2026
**Branch:** `codex/project002-20261217`
**Base:** `0cffbb3abd3d9433f2dfae4d666eee5771a4868c`
**Worktree:** `/run/media/code/Storage1/GitHub/ashtra/team-ashtra-ai-project002`
**Founder preview approval:** all current previews and drafts approved on 18 December 2026. The candidate remains local and has not been pushed or deployed.

## Authorization and boundaries

Founder approved transformation plan v2, then instructed that Project 002 continue if HQ readiness cannot be completed. Isolated local implementation is authorized while HQ readiness remains a parallel workstream. This candidate has not been pushed or deployed. Production data/configuration, Supabase writes, live communications, payments, push to `main`, and production release remain outside this authorization.

## Implemented slice

- Replaced the local candidate's old root landing with the bilingual parent-school chooser. The existing Portuguese programme route `/study/` remains intact.
- Added a translated PT-BR parent at `/pt-br/`.
- Added English with Ashlyn school hubs at `/english/` and `/pt-br/english/`, with reciprocal canonical/hreflang declarations.
- Added the complete 50-week PT-BR programme at `/pt-br/study/` in the local candidate after the founder approved all previews and drafts on 18 December 2026. The route is `noindex,follow`, has reciprocal English/PT-BR hreflang metadata and has not been deployed. The previous concise overview is backed up outside the repo at `/home/code/.local/state/ai-company-hq/aider/project002-ptbr-study-20261217/ptbr-study-overview-before-integration.html`.
- Added the IELTS overview plus all six approved English service destinations and their PT-BR draft equivalents under `/english/` and `/pt-br/english/`. Copy is stored in `content/project002/english-services.json`; `npm run build:project002-services` renders the static routes. Translation review is pending.
- Added English-school pricing routes in both locales. They use the approved US$25/60-minute rate, show 1/5/10-hour arithmetic as examples rather than packages, and state that requests require human confirmation.
- Added bilingual English-school FAQs covering audience, six specialist areas, rate, booking confirmation, IELTS scope, academic-work authorship and the absence of guaranteed outcomes.
- Added a bilingual English resources directory grouping existing IELTS, academic, applications, interview and advanced communication service pages. The draft says standalone editorial guides remain in development; it does not imply a finished blog library.
- Added shared English and PT-BR resource hubs at `/resources/` and `/pt-br/resources/`. They separate the two schools, link to existing destinations, and label the Brazil blog as English-language content.
- Added school-specific Portuguese resource hubs at `/portuguese/resources/` and `/pt-br/portuguese/resources/`, linked from the shared resource directories. They identify the language of each existing programme/blog destination and do not imply unpublished practice guides.
- Added `/english/about-ashlyn/` and `/pt-br/english/about-ashlyn/` as bilingual school-profile drafts. The pages explain the approved adult learner scope and link the six service areas. Biography, qualifications, portrait and testimonial details are deliberately omitted pending source verification and publication permission.
- Added the PT-BR institutional About route at `/pt-br/about/`, paired to the existing `/about/` with reciprocal canonical/hreflang metadata and a page-specific language switch. It translates only the existing company and programme information. The founder approved the current preview copy; independent native-language review remains open for production release.
- The 19/19-chunk PT-BR translation source remains in private scratch at `/home/code/.local/state/ai-company-hq/aider/project002-ptbr-study-20261217/work/draft.html`; its structural verifier passes for metadata, all 7 sections, 50 week cards, IDs, classes, links, assets and visible numeric tokens. Clear terminology and grammar issues were corrected after text review. The founder approved the preview and the translation is installed in the candidate. The source programme's hours, price, duration, timetable, capacity and documentation-fee/refund policy still need explicit fact confirmation before production release.
- Updated the shared header and its JavaScript fallback so existing English Portuguese-school pages expose both school destinations and the PT-BR overview. Bumped the shared script cache key in 78 existing HTML pages and the fetched header partial URL.
- New candidate routes are `noindex,follow`; the existing sitemap and production deployment were not changed. The shared legacy header now points Resources to the new bilingual hub, and its script cache key was bumped in 78 existing HTML files.
- The approved shared rate is US$25 per 60-minute teaching hour for both schools. Current Mon–Fri 07:00–17:00 São Paulo availability remains a planning baseline until capacity is checked; candidate copy says a request is not a confirmed booking. Current Portuguese pages calculate consistently at 15 hours/week and US$375/week, with a proposed 40-week/600-hour core plus a ten-week extension. The founder still needs to confirm those offer terms, actual timetable/capacity/intake, and the US$250 documentation fee/refund policy before new Portuguese sales copy or form logic uses them.
- Did not add enquiry forms or links that imply a working English-school intake; existing Portuguese forms remain untouched.

## Remaining work and gates

1. Continue the Stage 1 route audit against the full 235-ID disposition. Parent/school entry, English services, About Ashlyn, English-school resources, the shared resource hubs and Portuguese-school resource hubs now exist in the candidate; verify remaining eligible destinations and collisions without turning the 235 mixed inventory entries into 235 pages.
2. Provider metadata, Edge Function source parity and migration-history version pairing are verified read-only. The two existing HQ SQL sources are now exact-copied into this candidate's standard `supabase/migrations/` path, and a remote CLI listing reports both local and remote versions as matching. This does not prove the SQL bodies match the deployed schema. Continue provider readiness work (billing, backups/restore, schema-equivalence and safe synthetic test path), then reconcile Portuguese programme facts before any form integration. No schema dump was attempted because CLI help says a remote dump may require `database_write`; the schema remains uninspected.
3. Obtain independent native PT-BR review and confirm the exact Portuguese-school offer, timetable, capacity and fee/refund facts before production release. The founder approved the current previews/drafts on 18 December 2026.
4. Add school-specific enquiry flows only after a safe synthetic intake environment is established.
5. Complete the student lifecycle, communication, document, payment, operations and monitoring requirements with synthetic data and approved boundaries.
6. Complete bilingual route coverage, independent QA and project-specific acceptance before any separate release decision.
7. Preserve the untracked private `reviews/` directory in the original checkout; it is not copied to this candidate.

## Latest candidate verification

- `npm run build:project002-services` rendered 22 bilingual service, profile, pricing, FAQ and resource pages.
- `npm run check` passed for 112 HTML files; all local links and assets resolve.
- `npm run test:forms`, `node --check assets/js/site.js`, Python compilation and `git diff --check` passed after integrating the PT-BR programme. The 14-pair bilingual route audit confirmed canonical/hreflang metadata and noindex on all new routes.
- Chrome screenshots at 320px and 1440px were reviewed for the English/PT-BR About Ashlyn routes; content stays within the viewport width. Pricing, FAQ and resources routes were also visually reviewed in the prior slice. These are local visual spot-checks, not full accessibility or release acceptance.
- A read-only Supabase CLI migration-history listing from the candidate worktree matched local and remote versions `20261122165528` and `20261122171345`. Source hashes match the existing HQ SQL files exactly; remote schema/body equivalence is still unverified.
- A local preview server is running at `http://127.0.0.1:4173/` from this candidate directory; it is bound to localhost and is not a public or production deployment. The integrated programme is at `/pt-br/study/`. The Git-excluded `/draft-previews/pt-br-study/` alias remains a preview-only copy with submission controls removed. Refresh the browser to see current files. The same computer can start the server again with `python3 -m http.server 4173 --bind 127.0.0.1` from the candidate worktree.
- No form cutover, live intake test, Supabase write, main push or deployment occurred.
