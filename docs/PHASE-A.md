# ASH-TRA Project 002 • Phase A review

18 December 2026

**The GitHub candidate is ready for content and browser review. Local reconciliation and final acceptance are open.** Use `project002/` on `transformation/at01-reconciliation`. The baseline root still serves the earlier site. The historical AT01, AT03 and remote checkpoint describe earlier stages. The six-entry prototype remains for regression tests.

Do not merge to `main`. Its Git integration can publish to production. The new commands build locally with indexing disabled. Access controls still matter. Never serve the repository root as a preview. No generated output, personal records, provider settings or deployment changes belong in this commit.

## What is in the candidate

| Area | Evidence | Scope |
| --- | --- | --- |
| AT01 • Recovery | [Protected URLs](AT01-RECONCILIATION.md) | The 79 sitemap URLs all resolve in the new build. Eight existing redirect rules, the blog feed, 50 article bodies and referenced legacy fragments are retained. Only a local comparison can establish what remains unique to the unpublished worktree. |
| AT02 • Information architecture | [235 original items](phase-a/inventory.md) · [208 routes](phase-a/routes.md) · [Classification](AT02-INFORMATION-ARCHITECTURE.md) | 28 parent, 84 Portuguese and 123 English inventory items. They include sections, guides, actions, states and possible future offers. The build emits routes.json with audience, purpose, parent, language, partner and status. |
| AT03 • Shared foundation | [Builder](../project002/build.py) · [Styles](../project002/school.css) · [Interactions](../project002/school.js) | Responsive templates, school colours, independent language and school controls, breadcrumbs, footer, page directory, metadata, structured data, sitemap, bilingual recovery, calculators and draft forms. The timer starts on request. |
| AT04 • Organisation | [Shared content](../project002/content.py) · [Decision guides](../project002/pathways.py) · [Policies](../project002/policies.py) | 13 paths per language. Start with the two school choices, compare goals and costs, explore the teaching approach or find a practice task, contact channel or policy. The founder profile is shared with English. |
| AT05 • English School | [Lessons](../project002/lessons.py) | 16 paths per language. Individual online tuition for adults with some English. Six focuses cover IELTS Speaking, IELTS Writing, academic writing, university applications, interviews and advanced conversation. Workplace language sits within the relevant lessons. No children's or beginner course has been assumed. |
| AT06 • Portuguese School | [Programme](../project002/portuguese.py) · [Curriculum](../project002/curriculum.txt) · [Activities](../project002/reading.txt) | 75 paths per language including ten category directories and 50 article or exercise paths. Includes curriculum, entry discussion, classroom and cultural tasks, cost planning, admissions, eligibility enquiries, school documentation, support, and all 39 study lengths. |
| AT07 • Media | [Originals](phase-a/media.md) · [143 placement records and briefs](phase-a/placements.md) | 198 tracked assets, 196 unique file contents. Eight selected inputs provide the four illustrative scenes and shared branding. Three widths per scene. Filenames were unreliable, so selection uses the depicted subjects. Private portraits and the original review documents are excluded. |

The 104 paths in each language consist of **54 equivalent page pairs** plus **50 original English articles paired with 50 Brazilian Portuguese activities**. The latter have their own objectives, worked examples and explanations. They link to each other as learning companions and carry no translation metadata. The original English readings are preserved, including some repeated passages that warrant editorial work in Phase B.

The directory and school pages are public-site candidates. The five transactional states in the inventory have no public success screen. A09 and E006 use the approved English lesson reviews. A10 (separate student stories) and P06 (Portuguese lessons) still require permission. Four unconfirmed programme or scheduling items have no public promise. Nine future options stay off the menu. A context link describes the scope a student can ask about. It does not establish availability. The separate email and document registers belong to Phase C.

### Student reviews of Ashlyn’s English lessons

On 18 December 2026 the founder confirmed student approval for website use of the supplied reviews. [The collection](../project002/english-reviews.json) retains the 309 HTML review IDs in source order. The names, stars and wording match the Word file entry by entry. The two files are editions of the same collection. The [renderer](../project002/testimonials.py) keeps the first occurrence of each identical name, language, rating and text combination. Three pairs repeat exactly, leaving 306 distinct reviews. A student can contribute more than one review.

- Open `/english/reviews/` or `/pt-br/english/reviews/` in the isolated build. Both versions preserve all eight original languages. The interface language changes the controls. Search runs in the browser.
- The organisation homepage, English School and Ashlyn’s profile each feature a complete review and link to the collection. Reviews written in Portuguese still describe English lessons.
- Keep private review PDFs and consent correspondence outside this repository. The review-text approval recorded here covers supplied review text, ratings and display names. The founder approved the portraits in `assets/profile-pictures/` for public website use on 21 December 2026; the build publishes responsive WebP derivatives with AVIF mobile versions.
- For a withdrawal, find the source ID and check for matching repeats. Remove affected rows, replace any featured selection, update the count checks and rebuild both languages and any offline editions.

| Supplied edition | SHA-256 |
| --- | --- |
| ASH-TRA-Student-Reviews.html | `fee826d88d615ed79314cbcb7ee93263d64d29d7033313e220bb257e659981dd` |
| ASH-TRA-Student-Reviews.docx | `4e674eca53a6df1f1df28df406bb65ecdf8fba735a446eb589d07fcec26f8dce` |

### Later private areas

| Reserved concept | Intended audience and entry | Required before activation |
| --- | --- | --- |
| Student area in both interface languages | Enrolled students via an authenticated invitation. Show their own schedule, learning tasks, feedback and school records. | Identity verification, enrolment and per-student access checks, retention and recovery tests |
| Staff workspace | Teachers and authorised staff via a separate authenticated entry. Use one intake record for enquiries, scheduling, applications and follow-up. | Role checks, access logs, protected document handling and approved integrations |
| Confirmation and onboarding | Return to the school and language of the original request. | Acknowledged durable submission, approved communication templates and retry handling |

These areas have no public routes or simulated accounts. Review drafts stay in the browser. Use fictional data. Language transfer holds draft fields temporarily in the current tab and requires fresh consent. Request review does not submit, send email, reserve a time, enrol a student, issue a document or take payment. The offline copy keeps drafts in memory only.

## Baseline and decisions

- The branch starts from production source `0cffbb3abd3d9433f2dfae4d666eee5771a4868c`. The intake readiness branch was two commits behind with no unique commits. The remote review at `dc49032` already supplied an isolated generator. The next foundation commit `4a01b58` expanded it to 206 routes. Use the current branch tip for the worked activities, offline exporter and local comparison tools.
- HQ Project 002, founder decisions, the original website inventory and blog references informed the checks. The 235 IDs and titles were reconciled against the founder register. The local worktree was described as containing 22 generated pages. Its reported service, pricing, FAQ, resource and biography routes are covered here. Its files, provider changes and unpublished edits remain unexamined. Keep them intact.
- Use the current three school and organisation names. “English with Ashlyn” remains the personal teaching introduction. The original owner brief supplies the Dublin teaching history and training wording. Confirm qualifications against records before public release. Avoid teaching-hour totals and examiner claims. Obtain approval for each image, excerpt and attribution.
- Both schools use the founder rate of US$25 per 60 minutes. The English quote is an hours estimate. The weekday window of 07:00–17:00 São Paulo time is a planning reference only. Confirm current availability and written terms before release.
- The intensive Portuguese example assumes five three-hour meetings, 15 teaching hours per week, 40 core weeks and up to ten extension weeks. A separate historical three-meeting schedule would give 360 hours over 40 weeks. It cannot substantiate the 600-hour model. Confirm the active timetable, attendance and assessment conditions before enrolment. Homework is additional. The separate US$250 scenario needs confirmation of applicability and refund rules. Immigration outcomes rest with the relevant authorities.
- Do not activate payment methods, new packages, claims of capacity or binding policy terms on the strength of this preview. Provider, privacy and legal review remain release tasks.

## Review on the local computer

Run from the existing website checkout. Fetching and opening a new detached worktree keeps unpublished checkouts in place. Choose a fresh directory if this review path already exists. Python 3.10 or newer and Node 18 or newer are required.

```bash
git fetch origin transformation/at01-reconciliation
git worktree add --detach ../ashtra-phase-a-review FETCH_HEAD
cd ../ashtra-phase-a-review
git rev-parse HEAD
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r project002/requirements.txt
npm run phase-a:check
npm run phase-a:preview
```

Open [the loopback preview](http://127.0.0.1:8090/) or [the Brazilian Portuguese home](http://127.0.0.1:8090/pt-br/). Stop with Ctrl+C. The temporary server serves only the isolated build and blocks form traffic. The normal start command serves the older root.

To inspect the unpublished website, run this from the detached review checkout after activating the environment.

```bash
python3 project002/compare_local.py ../team-ashtra-ai-project002
```

The command reports the local head, ancestry, change counts and differences at known public HTML paths. It skips symlinks and oversized files. It does not open unrelated untracked content, print private filenames or write to either checkout. It was tested against a synthetic worktree only. Inspect meaningful content, system configuration and migration differences locally. Preserve new local work before selecting or combining versions. Do not reset, clean, overwrite, publish or remove either checkout.

For Chromium testing on a computer with browser installation access, use the same virtual environment. The two setup steps are optional if the browser is installed.

```bash
python3 -m pip install playwright
python3 -m playwright install chromium
python3 project002/test_browser.py --all
```

The test checks 320, 390, 768 and 1440 pixel widths, images, overflow, language and school choices, fee-to-request handoff, draft consent, keyboard skip link and week links. Manually inspect focus order, text zoom, image crops, small screens, keyboard and screen-reader behaviour in target browsers. Browser launch here was blocked by the missing executable. No browser, device or accessibility certification is implied.

## Reproducible checks

| Check | Observed result in cloud workspace |
| --- | --- |
| `npm run phase-a:check` | Both languages reachable independently. 9,790 references including 105 legacy fragment uses. 50 readings and 50 activity pairs, 50 curriculum weeks per language, 78 price table rows, eight draft form instances. All 235 inventory dispositions and source asset hashes checked. |
| Actual loopback HTTP within that suite | All 208 routes, media, eight redirects, bilingual 404s and refusal of both school POSTs passed. |
| JavaScript controls within that suite | 278 valid fee calculations plus invalid input, selected service, timer, anchor expansion, review search and filtering, consent, draft display and transfer checks passed using instrumented controls. |
| Offline edition within that suite | Generated document, bundled script syntax, link targets, 208 pages and five embedded images passed structural checks. |
| `npm run check` and `npm run test:forms` | All 82 original HTML files resolved their local links and assets. Original form ownership regression passed. |
| `python3 scripts/check_project002_inventory.py` and `python3 scripts/test_foundation_preview.py` | Planning counts, 19 declared pairs and four historical prototype tests passed. |

Rebuild the documentation after an intentional inventory or content change with `python3 project002/check.py --update-reports`. Check the diff before committing. Source edits to the pinned asset library require review of the tracked hashes. Generate a standalone local reading and interaction copy with `python3 project002/offline.py --output ../ASH-TRA-Phase-A.html`. The destination must be new. The phone edition uses one medium image per scene, replaces email links with text and omits the RSS download. Open the file in a browser with JavaScript enabled.

The candidate is isolated. To stop reviewing, close the browser and stop the preview process. For comparison, open the earlier review commit in another detached worktree. No production rollback or provider change is needed for this work.
