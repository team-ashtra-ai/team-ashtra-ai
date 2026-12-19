# Project 002 · Phase B review · 19 December 2026

The review branch keeps the existing production site separate. Build the candidate locally. Forms prepare drafts and do not send customer details. Do not deploy this preview.

## AT-08 · Teaching and student voices

The 208 routes include 104 per language. The 50 English readings have related Brazilian Portuguese practice activities. They serve different learning tasks and should not be advertised as literal translations. The English programme pages include six worked examples. Keep school choice independent from interface language.

The approved English lesson archive retains 309 source records. The display groups three exact repeats, leaving 306 distinct reviews in eight languages. Both interfaces preserve the original wording. The 22 featured placements across 11 page pairs also refer to English teaching. No student photographs were added. Keep reviews separate from Portuguese programme claims.

## AT-09 and AT-10 · Visual review

Edit shared typography, spacing, motion and colour variables in project002/school.css. Warm paper and copper identify the organisation, pine green identifies English and ocean blue identifies Portuguese. Local Manrope and Cormorant Garamond subsets and Lucide icons have licence files in project002/design. The design reference includes 24 examples across email, documents, social media and learning materials. These are reference layouts only.

## Reproduce from a local checkout

Use a fresh worktree so any unpublished changes stay in place.

```sh
git fetch origin transformation/at01-reconciliation
git worktree add --detach ../ashtra-phase-b-review FETCH_HEAD
cd ../ashtra-phase-b-review
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r project002/requirements.txt
npm run phase-b:check
python3 project002/offline.py --output ../ASH-TRA-Phase-B.html
python3 project002/brand.py --output ../ASH-TRA-Design-System.html
npm run phase-b:preview
```

Stop the preview with Ctrl+C before running the browser suite.

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 project002/test_browser.py --all
```

## Evidence and remaining decisions

Automated checks covered 79 protected URLs, 12,588 link and asset references, 235 inventory items, 278 fee cases, review filtering, draft isolation and offline navigation. The palette checks cover selected text pairs only. Chromium installation was blocked in the cloud workspace. Browser rendering, keyboard operation, zoom, narrow screens and real device testing remain open. Inspect long reviews and accented text in both interfaces. Compare any unpublished local changes before integration. Founder approval of the visual direction and a separate production decision are pending.
