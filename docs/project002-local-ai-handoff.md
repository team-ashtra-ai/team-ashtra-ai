# Project 002 local AI handoff

**Updated:** 18 December 2026
**Candidate branch:** `codex/project002-20261217`
**Candidate directory:** `/run/media/code/Storage1/GitHub/ashtra/team-ashtra-ai-project002`

## Resume safely

The approved candidate is saved on `codex/project002-20261217` in a local commit; it has not been pushed or deployed. Continue on this branch and preserve the worktree. Do not reset, stash, switch branches, push or deploy. The HQ transformation plan has a local uncommitted documentation update. Production data/configuration, Supabase writes, live messages and payments remain outside authorization.

The local preview server serves the candidate from `127.0.0.1:4173`. Open [the candidate website](http://127.0.0.1:4173/) and refresh after edits. The complete programme translation has a separate [local-only draft preview](http://127.0.0.1:4173/draft-previews/pt-br-study/); its alias is excluded through `.git/info/exclude` and must not be committed. To restart the server after a shutdown, run this from the candidate directory:

```bash
python3 -m http.server 4173 --bind 127.0.0.1
```

## Current candidate work

- Parent school chooser at `/` and `/pt-br/`, with independent school choice and locale links.
- English with Ashlyn at `/english/` and `/pt-br/english/`, six bilingual service areas, IELTS overview, pricing, FAQ, resources and About Ashlyn profile drafts.
- Institutional About pair at `/about/` and `/pt-br/about/`.
- Shared resources pair at `/resources/` and `/pt-br/resources/`, with links to existing destinations and explicit language availability.
- Portuguese-school resource pair at `/portuguese/resources/` and `/pt-br/portuguese/resources/`, linked from the shared resources directories and explicit about the Brazil blog's English language.
- Shared legacy navigation now links to `/resources/`; generated English-school pages link to About Ashlyn and the shared resources directory. The shared script cache key was bumped in 78 legacy HTML pages.
- New candidate pages retain `noindex,follow`; sitemap and production configuration are unchanged.
- The detailed Portuguese school page at `/study/` is 45 KB. The founder approved the translation preview on 18 December 2026, and the full 50-week PT-BR route is now integrated at `/pt-br/study/` in this noindex candidate.

## PT-BR programme translation draft

The exact source copy is `/home/code/.local/state/ai-company-hq/aider/project002-ptbr-study-20261217/source.html`. The complete translation is `/home/code/.local/state/ai-company-hq/aider/project002-ptbr-study-20261217/work/draft.html`. The structural verifier passes all 19 chunks, 7 sections and 50 week cards, and preserves IDs, classes, anchors, assets and visible numbers. Clear terminology and grammar problems were corrected after text review. The founder approved the current previews/drafts and the translation is integrated into the candidate. An independent native-language review and explicit confirmation of hours, availability, programme length and fees remain needed before production release.

Check the draft with:

```bash
python3 /home/code/.local/state/ai-company-hq/aider/project002-ptbr-study-20261217/verify_translation.py
```

The local candidate copy has been approved and integrated. Keep production release gated on the remaining native-language review and programme-fact confirmation.

## Current verification

- `npm run build:project002-services` rendered 22 generated pages.
- `npm run check` passed for 112 HTML files; local links and assets resolve.
- `npm run test:forms`, `node --check assets/js/site.js`, Python compilation and `git diff --check` passed.
- The route preview smoke check returned HTTP 200 for both school hubs, institutional About pair, shared resource hubs, English-school resource pair and the integrated PT-BR study route.
- Chrome rendered the legacy About language switch to `/pt-br/about/` as intended.

These are candidate checks, not independent acceptance. The founder approved the current previews/drafts; an independent native-language review has not been recorded.

## Remaining gates

Continue unblocked local Stage 1 route/navigation work against the grouped 235-ID disposition. Do not treat every ID as a standalone page. Preserve legacy route meanings and do not invent profile claims, testimonials, course availability, capacity, fees or refund terms.

Do not make forms appear operational until an isolated synthetic intake environment is verified. The current Contact/Formspree path is not proven end to end. Supabase operational readiness (secrets, billing, backup/restore, schema equivalence and test-path readiness), student lifecycle, payment, communications and production release remain open. No independent acceptance has been completed.

## Local AI command

To resume with the installed Aider/Ollama model in operator-led mode, run:

```bash
bash /home/code/.local/state/ai-company-hq/aider/project002-ptbr-study-20261217/continue-project002.sh
```

The launcher checks the candidate branch and local Ollama endpoint, disables auto-commits and shell suggestions, and supplies the current checkpoint and transformation plan to Aider.
