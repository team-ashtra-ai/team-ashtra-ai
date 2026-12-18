# AT01 — source recovery and reconciliation

Status: PARTIAL — remote baseline preserved; local candidate recovery required.
Date: 2026-12-18
Production baseline: 0cffbb3abd3d9433f2dfae4d666eee5771a4868c
Review branch: transformation/at01-reconciliation. Do not merge or deploy until reviewed.

## Observations
- Remote main and fix/ashtra-intake-readiness were observed. No remote branch matching project002 was found.
- HQ project #2 manifest records local candidate codex/project002-20261217 at /run/media/code/Storage1/GitHub/ashtra/team-ashtra-ai-project002, with 22 generated pages. This is historical evidence, not inspection of the local candidate.
- HQ recorded 354 tracked files and 82 HTML files; counts have not been independently reproduced from a full checkout here.
- Preserve all existing URLs, assets, reviews (private), form behaviour, SEO metadata and provider configuration. No deletions or merges are authorized by this checkpoint.
- The legacy fix branch requires ancestry and diff review before integration; do not merge wholesale.

## Protected URL baseline
Extracted from sitemap.xml at the pinned production commit: 79 unique entries (79 distinct). These are source declarations, not live HTTP verification. AT02 must retain each URL or document an explicit redirect.

- https://ash-tra.com/
- https://ash-tra.com/about/
- https://ash-tra.com/accessibility/
- https://ash-tra.com/apply/
- https://ash-tra.com/blog/
- https://ash-tra.com/blog/15-hour-language-study-week-brazil/
- https://ash-tra.com/blog/ask-for-help-solve-problems-portuguese/
- https://ash-tra.com/blog/atlantic-forest-parks-environmental-learning/
- https://ash-tra.com/blog/balanced-student-routine-brazil/
- https://ash-tra.com/blog/beginner-to-independent-portuguese-journey/
- https://ash-tra.com/blog/big-cities-interior-life-brazil/
- https://ash-tra.com/blog/brazil-chapter-enquiry-confident-participation/
- https://ash-tra.com/blog/brazil-five-regions-geography/
- https://ash-tra.com/blog/brazilian-conversation-social-connection/
- https://ash-tra.com/blog/brazilian-film-literature-art-language-study/
- https://ash-tra.com/blog/brazilian-food-language-belonging/
- https://ash-tra.com/blog/brazilian-hospitality-language-student/
- https://ash-tra.com/blog/brazilian-portuguese-listening-beyond-textbook/
- https://ash-tra.com/blog/carnival-history-music-community-brazil/
- https://ash-tra.com/blog/category/cities-regions/
- https://ash-tra.com/blog/category/culture-identity/
- https://ash-tra.com/blog/category/festivals-arts/
- https://ash-tra.com/blog/category/food-everyday-life/
- https://ash-tra.com/blog/category/future-growth/
- https://ash-tra.com/blog/category/history-heritage/
- https://ash-tra.com/blog/category/language-immersion/
- https://ash-tra.com/blog/category/nature-geography/
- https://ash-tra.com/blog/category/practical-integration/
- https://ash-tra.com/blog/category/student-life/
- https://ash-tra.com/blog/choose-brazilian-city-language-immersion/
- https://ash-tra.com/blog/community-belonging-through-language/
- https://ash-tra.com/blog/cultural-events-classroom-brazil/
- https://ash-tra.com/blog/daily-life-living-portuguese-language/
- https://ash-tra.com/blog/discover-parana-beyond-usual-itinerary/
- https://ash-tra.com/blog/documents-services-daily-systems-brazil/
- https://ash-tra.com/blog/eating-local-brazil-menus-markets/
- https://ash-tra.com/blog/festa-junina-language-food-tradition/
- https://ash-tra.com/blog/historic-cities-cultural-landscapes-brazil/
- https://ash-tra.com/blog/homework-exploration-brazil-language-programme/
- https://ash-tra.com/blog/independence-first-months-brazil/
- https://ash-tra.com/blog/indigenous-african-european-influences-brazil/
- https://ash-tra.com/blog/language-brazil-landscapes-climate/
- https://ash-tra.com/blog/language-emergencies-brazil/
- https://ash-tra.com/blog/language-study-investment-future/
- https://ash-tra.com/blog/learning-portuguese-brazilian-music/
- https://ash-tra.com/blog/learning-portuguese-culture-community-conversation/
- https://ash-tra.com/blog/living-brazil-adaptability/
- https://ash-tra.com/blog/making-friends-community-student-brazil/
- https://ash-tra.com/blog/migration-shaped-modern-brazil/
- https://ash-tra.com/blog/nature-activities-language-homework-brazil/
- https://ash-tra.com/blog/parana-coffee-culture-language/
- https://ash-tra.com/blog/portuguese-museums-memory-heritage/
- https://ash-tra.com/blog/portuguese-pharmacies-clinics-health-appointments/
- https://ash-tra.com/blog/portuguese-supermarket-bakery-street-market/
- https://ash-tra.com/blog/practical-portuguese-housing-transport-errands/
- https://ash-tra.com/blog/prepare-study-abroad-brazil/
- https://ash-tra.com/blog/regional-identity-brazil/
- https://ash-tra.com/blog/respectful-cultural-adaptation-brazil/
- https://ash-tra.com/blog/rivers-coastlines-geography-brazil/
- https://ash-tra.com/blog/student-introduction-history-brazil/
- https://ash-tra.com/blog/studying-portuguese-southern-brazil/
- https://ash-tra.com/blog/understanding-brazil-cultural-diversity/
- https://ash-tra.com/blog/why-study-live-londrina-brazil/
- https://ash-tra.com/blog/why-study-portuguese-in-brazil/
- https://ash-tra.com/blog/year-in-brazil-worldview/
- https://ash-tra.com/brazil/
- https://ash-tra.com/consultation/
- https://ash-tra.com/contact/
- https://ash-tra.com/cookies/
- https://ash-tra.com/faq/
- https://ash-tra.com/mission/
- https://ash-tra.com/payments/
- https://ash-tra.com/prices/
- https://ash-tra.com/privacy/
- https://ash-tra.com/process/
- https://ash-tra.com/study/
- https://ash-tra.com/support/
- https://ash-tra.com/terms/
- https://ash-tra.com/values/

## Local recovery (read-only first)
Run on founder Ubuntu machine; do not reset, clean, stash, switch or delete any worktree.

```bash
cd /run/media/code/Storage1/GitHub/ashtra/team-ashtra-ai
git fetch origin
git worktree list --porcelain
git branch -avv
git log --left-right --oneline origin/main...origin/fix/ashtra-intake-readiness
cd ../team-ashtra-ai-project002
git status --short
git rev-parse HEAD
git diff --stat
git diff --cached --stat
git log --left-right --oneline origin/main...HEAD
git diff --name-status origin/main...HEAD
```

Review untracked files locally; never upload private reviews, credentials, student data or ignored environments. Preserve approved source edits in a reviewed commit on the existing local candidate, then publish that candidate only to a non-production branch after confirming preview access and noindex controls. Compare both candidates and the fix branch against current main; selectively reconcile useful changes, with explicit conflict and deletion decisions. Do not force push.

## Acceptance
- [x] Pinned remote baseline and protected sitemap inventory.
- [x] Separate non-production reconciliation branch.
- [ ] Recover local candidate including reviewed uncommitted source.
- [ ] Full tracked-file and asset inventory; compare candidate and fix branch.
- [ ] Resolve conflicts, duplicates and obsolete files without losing useful work.
- [ ] Run npm run check, node --check assets/js/site.js, node --check assets/js/site-config.js, npm run test:forms in isolated checkout.
- [ ] Verify candidate preview restrictions, routes, assets and redirects.
- [ ] Record exact accepted candidate SHA; designate one authoritative development candidate.

No production deployment, provider calls, live data or test execution performed by this checkpoint.
