# Development, release and recovery

## Choose the right check

Run commands from the Git root with Node 24. Use `npm ci` to install the locked SDK. Keep credentials and all test output outside Git.

| Task | Command and scope |
| --- | --- |
| Preview | `npm run clarity:build`, then `npm run dev` serves local files on port 8081. Production API URLs remain in the browser. |
| Public content | `npm test` checks shell synchronisation, links, pricing, forms, consent and discovery. Use `npm run sync:shell` after changing the shared markup or translations. |
| Discovery | `npm run seo:build` uses Python 3 and local HTML, excludes exact redirects and writes sitemap, robots and llms files. Check the diff, update the sitemap count in `release.json` and keep both language destinations. The separate live sync can submit URLs. IndexNow has an explicitly allowlisted, public root verification file (b9c9784671d52eafa2bb617973eef1bc.txt). Set INDEXNOW_KEY from that file and use the matching canonical URL for INDEXNOW_KEY_LOCATION. Preserve the change baseline; for the first submission, notify only known changed URLs, not the full existing inventory. Provider acceptance does not establish indexing. |
| School | `npm run test:school` runs Node tests with fixtures. `npm run school:pilot` starts a synthetic school on loopback port 8391. `npm run school:email-preview` serves synthetic drafts on 8401. |
| PostgreSQL | `npm run test:school:postgres` uses a disposable Docker database. For native PostgreSQL 17 tools use `npm run test:school:postgres -- --native`. The recovery exercise also needs GnuPG, an agent socket and backup utilities. Never supply a hosted connection to this harness. |
| Browser | Install [the test dependencies](../requirements-test.txt) in a Python virtual environment. Set `CHROMIUM_BIN` to a Chromium executable. Run each relevant `scripts/test_*.py` file individually with `python3`. Start the pilot before `test_school_pilot.py`. |
| Full Pages build | `npm run build:pages` includes `npm run test:all`, the SDK build and validation of the isolated export. `npm run build` alone does not stage the Pages deployment. |
| Production | `npm run school:production` checks published assets, access denials, provider readiness and expected closed sales. It makes no purchase, booking, signup or email delivery. |

For classroom coverage run `python3 scripts/test_school_room.py` and repeat with `ASHTRA_ROOM_LEARNER=1`. Keep the devices synthetic. For accessibility set `AXE_JS` to a local copy of axe-core's `axe.min.js` before `python3 scripts/test_public_accessibility.py`. Without it the script checks layout and selected styles only. Review incomplete findings manually. Optional `AXE_DETAILS_OUT` and `PRIVATE_QA_DIR` must point outside the checkout.

The optional [Stripe SDK test](../scripts/backend/stripe-test/test_stripe.mjs) intercepts all provider requests. Use a temporary directory for its pinned SDK so the exercise leaves the website dependencies unchanged.

```sh
fixture="$(mktemp -d)"
cp scripts/backend/stripe-test/index.ts scripts/backend/stripe-test/test_stripe.mjs "$fixture/"
npm install --prefix "$fixture" --no-save --no-package-lock --ignore-scripts --no-fund --no-audit stripe@23.4.0
node "$fixture/test_stripe.mjs"
```

## Maintain the two inventories

- [ROUTES.csv](ROUTES.csv) has one row per HTML route, compatibility rule, clean HTML address, API handler and discovery file. A redirect may mask an existing HTML file. A 200 rewrite serves a shared role shell. Wildcards and named parameters record rules, with one sample tested per rule. Historical columns retain selected earlier layout observations. The `r91_r92` columns record matching results for releases 91 and 92. The browser and HTTP checks used signed-out sessions. Add new evidence with its scope and date. Do not infer usability from an HTTP status.
- [ASSETS.csv](ASSETS.csv) covers media, fonts, downloads, programme sources and related brand files. Paths are relative to the Git root, except generated aliases which name exported files. The build excludes `docs/`. Size is in bytes. Dimensions are pixel or SVG viewBox dimensions where applicable. The SHA-256 column identifies identical content. The page count records direct HTML references, including metadata. For heavily shared files search the exact path. Component references include generated exports and browser-rendered Brand Studio links.
- `review` means use is uncertain. Check public request history, external links, private data references, email, rights, downloads and offline generators before retiring a URL. Keep responsive variants and credits. `similar` records visual candidates from a 63-bit greyscale DCT comparison with at most four differing bits. Review the crops yourself. A 1 MiB size flag warrants inspection, particularly for page images. Downloads and film have different budgets.
- For a route or media change, stage the relevant paths and edit the corresponding rows. Keep the leading key fields unquoted and one record per line. Check purpose, dimensions, references, licences and aliases. `node scripts/check-inventories.mjs --refresh` refreshes bytes and digests after review. Review the diff. `npm run test:pages` verifies paths, rules, indexing, asset hashes and export exclusions.
- For older evidence use Git at `dd1ef5c`, for example `git show dd1ef5c:docs/ASH-TRA-COMMERCIAL-EXECUTION-MISSIONS.md`. That revision also contains the earlier page registers, design images, editorial briefs and deployment history. Do not restore old instructions as current requirements.

## Publish and verify

1. Confirm `main` and the latest remote commit. Review `git status` and the staged diff. Keep unrelated work separate. Bump the release marker for production changes. Run the build and the browser checks for the change. Review `.pages-dist-current/` locally. Cloudflare builds use `.pages-dist/` when `CF_PAGES=1`. An explicit `PAGES_DIST` takes precedence. Keep the generated-directory check in both cases. Never commit the export, generated SDK files or a review copy.
2. Cloudflare Pages project `pages-ashtra-ai` builds GitHub `main` with `npm run build:pages`, destination `.pages-dist`. [Public file rules](../scripts/public-files.mjs) restrict the export. The build sizes social images and versions the private module graph. Add any new private module to [the version list](../scripts/private-assets.mjs). Pages Functions deploy from [functions](../functions/) separately from static files.
3. Push the tested commits together. Check the canonical deployment commit and success state, then compare [release.json](https://ash-tra.com/release.json) with the checkout. Run the production checks. Test both homepages, navigation, language switching, a course, a form, a legacy redirect and signed-out role entries. Use scoped test identities for authenticated work. Check actual delivery independently.
4. A Pages push does not deploy Supabase. Compare migration versions and deployed functions with source before a separately authorised change. Review forward migrations, grants, RLS, rollback and compatible deployment order in isolation. Verify the affected RPCs and service boundaries afterwards. Keep secret values out of output and activity records.

## If a release fails

- For a website regression restore a known-good Pages deployment if necessary. Revert the affected commits on `main`, rebuild and check the canonical deployment again. Preserve newer user work. Never roll a database back by deleting migrations.
- For an unexpected sale pause live packages in administration, verify offer closure and check outstanding sessions. Preserve signed webhook processing. Reconcile funds, credits and notices before retries. Follow [finance operations](ASH-TRA-FINANCE-OPERATIONS.md).
- For a missed event compare lesson, environment, provider event and revision first. For missing mail compare queue, suppression, provider event and actual receipt before retrying. See [email operation](../scripts/backend/school/email-guide.md). For failed media use [the classroom runbook](ASH-TRA-CLASSROOM-RELAY.md).
- For a suspected data incident limit access, preserve restricted evidence and notify the responsible operator privately. Keep identifiers, addresses, tokens and customer records out of issues and commits. Follow the [privacy review](ASH-TRA-COMMERCIAL-POLICY-REVIEW.md) and [isolated recovery procedure](ASH-TRA-POSTGRES-BACKUP-RUNBOOK.md). Reconcile any provider events since the restore point before resuming writes.
