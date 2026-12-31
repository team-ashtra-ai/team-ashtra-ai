# Verification status

Checked 30 December 2026, São Paulo time. Use [the roadmap](ROADMAP.md) for open work and [the changelog](../CHANGELOG.md) for historical decisions.

## Hosted baseline

Release 91 was served by Cloudflare Pages from `dd1ef5c`. The release marker and canonical deployment agreed. All 82 read-only production probes passed. The baseline included 731 HTTP checks covering pages, discovery, rewrites and redirect samples. The four Pages API handlers are recorded separately. The 17 browser routes in [ROUTES.csv](ROUTES.csv) were checked without logging in.

| Service | Observed in this review | Limit |
| --- | --- | --- |
| Scheduling | Google-checked availability returned for both schools. Six school scheduler jobs were active. | No new event, hold or reservation was created. |
| Backend | Hosted and repository migration versions matched across all 70 entries. Six Edge Functions reported active. No direct anonymous table privileges were found in the school schema for reads or writes. | Deployment presence does not establish source equality or authenticated behaviour. Supabase reported compromised-password screening disabled. |
| Payments | Live sales and both sandbox checkout gates were closed. Zero of ten live offers were enabled. No live package orders were recorded. | No payment, refund, bank transfer or payout was attempted. |
| Prior sandbox records | Aggregate readback found two settled packages and two confirmed test reservations. One package had both payment and calendar matching evidence. | These are existing records. There was no paired classroom observation, published lesson report or completed homework journey in the sandbox totals. |
| Mail and classroom | Verification and relay bindings responded. Anonymous access checks passed. | Inbox delivery, a real device call and authenticated role acceptance remain separate checks. |

## Release 92 local evidence

The isolated export retained 1,671 public files. The build checked 539 pages and 446 sitemap entries. The two consultation addresses remain permanent redirects to the corresponding contact pages. The previous sitemap included both aliases.

- 190 school tests passed, plus form, shell, link, consent and Pages policy checks. The standalone Stripe SDK fixture passed with intercepted requests. The npm audit reported zero known dependency vulnerabilities.
- All nine browser scripts passed, including the local pilot. A second classroom run used the signed-in learner fixture. Browser comparisons found matching pixels and layout measurements on 17 representative routes at eight widths. Brand Studio resolved 216 assets across six language and school combinations.
- 560 public layout checks and 158 axe scans passed their assertions. The 163 incomplete rule results comprise 151 contrast, eight video caption and four label/name checks. These need human review.
- Disposable PostgreSQL 17 replayed all migrations and passed the concurrent booking and role checks. The standard encrypted recovery test stopped at GnuPG agent socket creation both before and after cleanup. A separate synthetic dump and restore stream matched rows, privileges, policies, RLS and foreign keys. Encryption and owner-managed recovery remain unverified in this run.

No fresh authenticated production sign-in, customer mutation, real delivery or live financial activity was part of this review.
