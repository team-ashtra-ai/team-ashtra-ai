# Verification status

Checked 30 December 2026, São Paulo time. Use [the roadmap](ROADMAP.md) for open work and [the changelog](../CHANGELOG.md) for historical decisions.

## Release 93 production checks

The release marker matched commit `22d19ba` and all 82 read-only production probes passed. Live English and Portuguese browser journeys opened the course chooser, selected CELPE-Bras, loaded calendar times, opened the selected lesson summary and found the protected contact form. No live signup, booking, email or financial transaction was made. The accessibility suite reported no violations across 52 scans with 57 incomplete rule results (contrast, arrow labels and silent films). See [route observations](ROUTES.csv) for the scope of local checks.

## Release 92 in production

Cloudflare Pages first published release 92 from `fa4483b`. The production marker and canonical deployment agreed. Release 91 at `dd1ef5c` was the comparison point. All 82 read-only production probes passed on each release. Live sales remain closed.

- All 731 [addresses and rule samples](ROUTES.csv) matched on HTTP status, redirect destination, indexing header and content type. There were 539 successful responses and 192 redirects. The four Pages API handlers are listed separately.
- On 17 routes in English and Brazilian Portuguese, signed-out Chromium checks at 390 and 1440 pixels found no horizontal overflow, failed images in the checked view or uncaught page errors. Four language switches worked. Mobile menus opened and closed with Escape. The two school enquiry forms advanced and accepted corrected email formats without submission.
- Production files matched the export for the private module graph, shared CSS and JavaScript, six legacy image URLs, both Clarity formats, the compressed photograph, `sitemap.xml`, `llms.txt` and the release marker.

## Hosted services

| Service | Observed in this review | Limit |
| --- | --- | --- |
| Scheduling | Google-checked availability returned for both schools. Six school scheduler jobs were active. | No new event, hold or reservation was created. |
| Backend | Hosted and repository migration versions matched across all 70 entries. Six Edge Functions reported active. No direct anonymous table privileges were found in the school schema for reads or writes. | Deployment presence does not establish source equality or authenticated behaviour. Supabase reported compromised-password screening disabled. |
| Payments | Live sales and both sandbox checkout gates were closed. Zero of ten live offers were enabled. No live package orders were recorded. | No payment, refund, bank transfer or payout was attempted. |
| Prior sandbox records | Aggregate readback found two settled packages and two confirmed test reservations. One package had both payment and calendar matching evidence. | These are existing records. There was no paired classroom observation, published lesson report or completed homework journey in the sandbox totals. |
| Mail and classroom | Verification and relay bindings responded. Anonymous access checks passed. | Inbox delivery, a real device call and authenticated role acceptance remain separate checks. |

## Local and simulated checks

The isolated export retained 1,671 public files. The build checked 539 pages and 446 sitemap entries. The two consultation addresses remain permanent redirects to the corresponding contact pages. The previous sitemap included both aliases.

- 190 school tests passed, plus form, shell, link, consent and Pages policy checks. The standalone Stripe SDK fixture passed with intercepted requests. The npm audit reported zero known dependency vulnerabilities.
- All nine browser scripts passed, including the local pilot. A second classroom run used the signed-in learner fixture. Before and after comparisons matched across 136 local layouts and 132 simulated private screenshots. The packaged files also passed account, Campus and administrator checks and classroom entry from the lesson page and list. Brand Studio resolved 216 assets across six language and school combinations.
- 560 public layout checks and 158 axe scans passed their assertions. Each run had 163 incomplete rule results, comprising 151 contrast, eight video caption and four label/name checks. These need human review.
- Disposable PostgreSQL 17 replayed all migrations and passed the concurrent booking and role checks. The standard encrypted recovery test stopped at GnuPG agent socket creation both before and after cleanup. A separate synthetic dump and restore stream matched rows, privileges, policies, RLS and foreign keys. Encryption and owner-managed recovery remain unverified in this run.

This review used signed-out production sessions and simulated accounts. It made no changes to customer records, sent no messages and moved no money.
