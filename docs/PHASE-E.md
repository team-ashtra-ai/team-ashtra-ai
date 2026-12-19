# ASH-TRA Project 002 · Phase E · 19 December 2026

**Release decision — HOLD.** The review branch has passed static acceptance and a fresh-directory recovery exercise. It is unpublished. The production branch automatically deploys. Never merge or push to main for testing. The original checkout root contains earlier pages and development files. Neither that root nor the HQ legacy static builder produces the new bilingual site.

## AT-18 · Search, accessibility and performance

The candidate includes 208 unique descriptions, 206 breadcrumb trails, 54 reciprocal English and Brazilian Portuguese pairs and 50 English readings with separate Portuguese exercises. The exercises have their own canonical addresses. Their cross-links are for study, outside the translation groups. The 50 RSS entries use the new headlines and descriptions. The earlier articles' publication dates were removed because the revised texts have no verified release dates.

Each page provides language metadata, structured data, social card metadata, a skip link and a named navigation structure. Tests cover labels, control references, image dimensions, table structure and selected colour pairs. Timer completion has a separate screen reader announcement. The connected build supports name and email autofill. Synthetic forms discourage real data. Tracking and third-party analytics remain off. Before any analytics activation agree on purpose, consent, retention and exclusions. Never send form text, email, query strings or student identifiers to analytics.

The local regression ceilings are 32,000 bytes per gzipped HTML document, 12,000 for CSS, 8,000 for JavaScript and 80,000 for the three WOFF files together. The measured maxima were 23,641, 6,356, 4,846 and 71,640 respectively. These are review build sizes, not network or Core Web Vitals measurements.

## Reproduce without touching local changes

From the existing website checkout use a new worktree and choose unused output names. The commands assume the original workstation directory layout, Python 3.12 and Node 24.

```sh
git fetch origin transformation/at01-reconciliation
git worktree add --detach ../ashtra-phase-e-review FETCH_HEAD
cd ../ashtra-phase-e-review
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r project002/requirements.txt
npm run phase-e:check
npm run phase-e:hq -- --hq ../ai-company-hq --output ../ashtra-review-bundle
python3 project002/compare_local.py ../team-ashtra-ai-project002
python3 -m pip install playwright
python3 -m playwright install chromium firefox webkit
npm run phase-e:browser
```

Skip compare_local only if the unpublished checkout does not exist. Investigate differences before combining work. A standalone archive without HQ can be built with `npm run phase-e:review -- --output ../standalone-review`. Review on loopback with `npm run phase-b:preview`. Use `npm run phase-d:preview` for synthetic workflow testing. See PHASE-C.md and PHASE-D.md for the distinction between intake, transactional drafts and actual email delivery.

## AT-19 · Recovery and launch

The review bundle contains review.zip, manifest.json, acceptance.json and, when run with HQ, hq-review.json. The nested archive has 238 files with no internal route register, local database or checkout contents. It retains noindex and blocked crawling. Keep review files private. These directives do not provide access control.

To verify an extracted bundle against the same source revision and dependencies, use a new target directory.

```sh
python3 project002/acceptance.py --restore-from ../ashtra-review-bundle --output ../recovered-review
```

Recovery checks the archive digest, the member list, every file against a fresh build and the restored directory. A modified archive was rejected during regression testing. Different image encoders can change bytes. Investigate any mismatch. This procedure does not recover a database or replace a verified Cloudflare deployment rollback.

### Remaining release evidence

1. Reconcile unpublished local work. Record founder decisions on commercial terms, delivery dates, rights, design and policy wording. Review sensitive records and document consent with the responsible staff member.
2. Run the browser matrix at 320, 390, 768 and 1440 pixels. Check keyboard focus, zoom, screen reader output, long names, review filters and real mobile devices. The cloud runner lacked a working browser binary and remote Chrome could not reach the loopback site. Measure loading, layout stability and interaction latency in staging and monitor field data when available.
3. Stage the connected candidate behind authorised access. The current origin checks permit only the production domains. Staging requires separately approved origin and verification configuration. Use isolated provider data. Verify consent, duplicates, downtime, stored leads, staff approval, Resend inbox receipt, suppression, and failed or uncertain delivery. No secondary form relay is permitted.
4. Verify authenticated roles, private document access, revocation, retention, backup restoration and payment sandbox reconciliation. Keep the local school desk, simulated ledger and unsigned documents outside production.
5. Record the last good Cloudflare deployment ID, build configuration, database recovery point and responsible operator privately. Test restoration. Obtain separate founder approval for the exact release revision, visible scope, provider configuration and rollback plan.
6. Only after approval prepare a separate release build. Start from the connected generator, exclude routes.json and all operational files, retain security headers and the noindex error page. Remove preview notices and crawler blocks from approved public routes only. Reference the canonical sitemap in robots.txt. Validate the exact deployment output and verify the configured Cloudflare output directory before cutover. This repository does not automatically perform the change.
7. Verify both domains, HTTPS, canonical and language links, redirects, feed, sitemap, indexing rules, response headers, media and customer journeys immediately after cutover. Use the existing search submission workflow only after reviewing it against the final generated sitemap. Do not submit the review archive.

If pages fail, a consent check breaks, submissions go missing, duplicate email appears or personal data becomes visible, stop intake and sending as appropriate. Restore the recorded previous deployment after checking it will not restore a retired sending path. Keep intake disabled if the previous version uses a retired handler. Preserve records and reconcile submission IDs and message statuses before replay. Recheck the affected journeys and record the incident. Database recovery is a separate operator decision.

## AT-20 · AI Company HQ

The advisory command checks the school domain, repo, provider, inbox, 11 existing task identifiers and their role assignments. It compares the 254 founder register entries to the local register and runs the HQ intake and sender sources with intercepted network calls. It writes a candidate-specific draft knowledge note and a review list keyed to existing tasks. Review this file in HQ before any import. It makes no database writes, no model dispatch and no automatic approvals.

- **Verified locally** — builds, route and inventory checks, provider contract regression, package recovery and HQ configuration checks.
- **Supervised** — review the aggregate school report, confirm programme and editorial changes, inspect delivery exceptions, review accessibility, authorise communications and decide releases.
- **Pending integration** — scheduled monitoring, authenticated production operations, live performance measurement, automatic incident escalation and continuous agent execution. No autonomous maintenance has been demonstrated.

The HQ files checked here matched repository revision 8ebc149d80bef4b7c8bc47b5dfe62244d56c32d4. Local unpublished HQ changes remain outside this evidence.
