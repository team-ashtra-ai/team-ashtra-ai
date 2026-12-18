# Project 002 — Phase A checkpoint (18 December 2026)

**State: BLOCKED / PARTIAL. Do not merge or deploy.** This checkpoint verifies remotely available source; it does not claim Phase A acceptance.

## Milestone 1 — Remote reconciliation

- Protected production branch `main`: `0cffbb3abd3d9433f2dfae4d666eee5771a4868c` (GitHub comparison and pinned sitemap fetch).
- `fix/ashtra-intake-readiness`: zero commits ahead of main, two behind, merge base `6945d01bb503dea43348f417524f37f7d1dc2984`. No unique commits require merging.
- Existing non-production reconciliation branch was seven commits ahead, zero behind main at `cd7f3409696e3e834dcc40e8768ab3f7b0cc48cc`; its changes were limited to three planning documents and two isolated preview scripts.
- The existing Project 002 worktree named in HQ is not remotely visible as a branch. The cloud execution environment lacks the founder's Ubuntu paths; unpublished changes, source assets, ignored files and private reviews cannot be inspected here.
- Do not designate the reconciliation branch the authoritative website candidate until the actual local candidate is recovered and reconciled.

## Milestone 2 — Planning register regression

Verified pinned `sitemap.xml` (blob `f69f920d8782fee7f2681898f987e8b5408cbc95`): 79 distinct declared URLs; exactly the same 79 are protected in AT01. This is not live HTTP or indexing evidence.

AT02: 235 unique inventory IDs, 28 parent / 84 Portuguese / 123 English; 19 proposed destination pairs (38 localized routes), 102 sections, 5 links, 28 verification items, 9 later items, 16 protected items, 6 states, 42 guides, 8 actions. All declared classifications matched. Added read-only `scripts/check_project002_inventory.py`; executed successfully and additionally rejected a missing protected URL, missing/duplicated item ID, and invalid locale pair.

**Reconciliation required:** the proposed E003 pair `/about-ashlyn/` and `/pt-br/about-ashlyn/` conflicts with HQ's record of the local candidate routes `/english/about-ashlyn/` and `/pt-br/english/about-ashlyn/`. Preserve the implemented route unless evidence supports an intentional redirect. Latest founder mission defines parent ASH-TRA, ASH-TRA English School and ASH-TRA Portuguese School; legacy labels in the prototype are not final brand decisions. Earlier founder decisions restrict English teaching to adults and specialist services; do not advertise unsupported general beginner/children's programmes. No pricing, capacity, biography or policy claims newly approved by this checkpoint.

## Milestone 3 — Existing preview proof

Fetched both preview scripts from the reconciliation branch; Git blob hashes matched exactly:
- build: `3015eb67226036fd4dec8d5cea508e6640de75b3`
- tests: `6e363fe33e4b8a002645c81efd61539e5a18070c`

Executed in an isolated temporary workspace:
- `python3 scripts/test_foundation_preview.py -v`: **4/4 passed**.
- Python compilation: **passed**.
- `python3 scripts/check_project002_inventory.py`: **passed**.
- Negative planning fixtures: **3/3 rejected as expected**.

The preview only generates six brand/locale entry pages and optional sample pages. It is not a complete site, legacy content integration, browser acceptance, form acceptance or production readiness. The full site npm checks were not run, as no full repository checkout or local worktree was accessible.

## Remaining Phase A acceptance

1. Recover local candidate safely: inspect checkout/worktree/branch state and reviewed source changes without reset, clean, stash, secret exposure or lost work. Publish only to a separately confirmed non-production candidate branch if remote collaboration is required; do not push main. Establish one authoritative development candidate with exact SHA.
2. Reconcile the 235-item register and route pairs with the recovered implementation; preserve all legacy routes or approved redirects, add accurate audiences, section anchors, route status and locale pairs.
3. Finish shared architecture, reusable components, independent language/school switching, metadata, error handling, accessibility and asset organization in the authoritative candidate.
4. Complete all three public identities and equivalent approved content (AT04–AT06), including full translation of the existing Portuguese study programme; reconcile factual and policy uncertainties with founder decisions. Do not duplicate existing work.
5. Inventory assets, source/usage permission, optimization and missing production assets (AT07); omit unapproved testimonials and photos.
6. Run actual repository checks, rendered route and fragment crawl, browser/mobile and accessibility checks, review provider/legacy form regressions without invoking live customer endpoints. Complete milestone report before Phase B.

**No production branch write, public route modification, provider invocation, live messages, financial transaction or production deployment was performed.** Non-production branch source changes are limited to planning regression and checkpoint documentation. Preview deployments, if configured by Cloudflare for this branch, are not verified and must not be treated as access-controlled.

References: HQ `docs/ASH-TRA-PROJECT-002-TRANSFORMATION-PLAN-2026-12-17.md`, `integrations/ashtra/project.json`, `integrations/ashtra/founder-pack/01-founder-decisions.md`; website `AGENTS.md`, AT01–AT03. Local candidate facts are attributed to HQ's previous records, not fresh inspection.
