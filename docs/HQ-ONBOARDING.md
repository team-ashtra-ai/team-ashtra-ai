> **Latest verification:** Supabase now reports ACTIVE_HEALTHY; both school migrations and all eight RLS-enabled tables were checked. This supersedes the inactive observations below. Private credentials, Turnstile setup and delivery acceptance remain outstanding.

# ASH-TRA in AI Company HQ

Onboarded 17 December 2026 for local source analysis and advisory planning.
Canonical domain: `ash-tra.com`; `www.ash-tra.com` is the supplied public entry
point, not a second HQ project. Current website source baseline:
`8db3d7402c9581f35b62abcb9512c142c722d9f2`.

The HQ checkout is `/run/media/code/Storage1/GitHub/ashtra/ai-company-hq`.
Its running dashboard is http://127.0.0.1:8088. ASH-TRA is project #2, with
new advisory task IDs 3–13 and knowledge IDs 1–4 awaiting founder review.
The current worker is advisory-only and cannot read or edit this repository.
The local development agent/operator can work here using the supplied source
and the project-specific plan; inventory does not grant privileged tools.

Canonical inventory and backlog:
[project.json](../../ai-company-hq/integrations/ashtra/project.json).
Current assessment:
[project review](../../ai-company-hq/docs/PROJECT-REVIEW-2026-12-17.md).
Execution sequence:
[execution plan](../../ai-company-hq/docs/EXECUTION-PLAN-2026-12-17.md).
User instructions:
[founder guide](../../ai-company-hq/docs/FOUNDER-QUICKSTART.md).
These relative links refer to the sibling local HQ checkout.

## First implementation priorities

1. Review new task #13: connected-provider metadata confirms the dedicated
   ASH-TRA backend is INACTIVE. Owner-led recovery and revalidation must come
   before cutover. Also confirm actual timetable, capacity and intake year/date.
2. Verify dedicated backend and Turnstile readiness; the HQ host currently has
   no configured school database key or email operator token.
3. Review the existing HQ guarded five-form cutover for application, contact,
   consultation, quote and registration interest. Apply/Contact currently match
   two legacy handlers. Do not apply a placeholder site key: submissions would
   be disabled. Keep privacy consent distinct from disclaimers and marketing.
4. Exercise synthetic-only success, invalid consent/token, network failure,
   duplicate request and exactly-once delivery before publishing.
5. Build an allowlisted candidate; verify every route including Privacy,
   mobile/browser behavior and rollback. Preserve the original visual system.

## Working commands

From this website checkout:

```bash
python3 docs/setup/check_site.py
node --check assets/js/site.js
node --check assets/js/site-config.js
```

Use system Python here; HQ's virtualenv currently lacks BeautifulSoup. Local
link checks pass but do not establish form delivery or backend availability.
Do not run `seo:sync`, `postdeploy`, publish scripts or IndexNow submissions as
local checks: those can contact services or write SEO outputs.

From HQ, `python3 scripts/ashtra_readonly_audit.py --path ../team-ashtra-ai`
refreshes a local source inventory. `python3 scripts/onboard_ashtra_workspace.py`
is a dry-run; `--apply` imports reviewed draft records without dispatching.
The inventory includes the reviewed README documentation diff. It refuses
other tracked changes or a different commit/remote until the canonical
inventory has been reviewed. Existing historical records remain.

## Release boundaries

The website still uses legacy form flows. The public fetches in this review
returned HTTP 403 from the audit environment, so current production content and
indexing are unverified. Fresh provider metadata supersedes November healthy-project claims: the
dedicated backend is INACTIVE. Function metadata lists intake v3 and sender v1,
but service configuration and delivery remain unverified. Live school operations, email, attendance, official
certificates and autonomous website editing are not completed by onboarding.
No customer information, credential, deployment or sending action was used.
Keep this repository separate from Nexus Humano and all other businesses.

Service URLs, public key, CLI setup and GitHub connection are recorded in
[INTEGRATIONS.md](INTEGRATIONS.md).
