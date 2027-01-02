# Verification status

Checked 2 January 2027, São Paulo time. Use [the roadmap](ROADMAP.md) for open work and [the changelog](../CHANGELOG.md) for historical decisions.

## Public content scope — 2 January 2027

Release 106 covers the 191-entry list, including repeated links and redirects. Its 175 distinct source paths map to 174 destinations. Changes cover 164 pairs of English and Portuguese pages and four account screens. The review includes public information, document filtering, choosing a time and the handoff to Campus. No change to payment settings, classroom permissions or calendar availability.

## Public content checks — 1 January 2027

All 191 entries reached their intended destinations on release 104. The 174 different destinations each returned HTTP 200. Across 455 public and account paths, 331 page bodies matched the local main content after accounting for Cloudflare email formatting. The remaining 124 returned the expected redirect codes and targets.

The automated main-content accessibility review covered 332 screens with axe-core. A follow-up at 390 and 1440 CSS pixels on 24 screens found no remaining rule failures in the checked components after the release 105 changes to contrast and inline links. This scope excludes the shared shell and does not certify accessibility or assistive-technology support.

## Production follow-up — 1 January 2027

Release 103 served the expected site scripts and both school calendars returned checked times. Some short URLs below the first parameterised redirect returned 404. Release 104 groups exact matches above all parameterised rules and checks their order during validation.

The default production check reported 82 passes out of 83. The live package availability endpoint reported enabled while the default probe expected closed. Neither website release changed payment configuration. The response does not demonstrate an actual sale or settlement. Verify the intended setting with the owner before a financial test.

## Page content and journeys — 1 January 2027

The 191 supplied entries contain 175 distinct addresses. They reach 174 destinations because /login/ also opens /campus/. The revised main content covers 164 pairs of public pages and four shared account screens, including the separate portal login. The route register records current scope separately from previous HTTP observations. Six new public files and 118 compatibility rules include reading-language equivalents.

The local build checked 545 HTML pages, 452 sitemap entries and 190 school tests. A Chromium scan of the 332 screens at eight widths from 320 to 3440 CSS pixels found no horizontal overflow, missing main headings or failed visible images. Intercepted tests exercised the paired forms, retry after rate limiting, sign-in and recovery, availability, requests, Campus roles, document filtering and policy printing. These checks used simulated providers. They do not establish real mail delivery, payment, calendar writes, classroom access or full accessibility.

The public business notice retains the supplier identity and city. The street address is private. Keep the certificate out of the export and complete the service-address review before commercial opening.

## Commercial readiness check — 31 December 2026

The ten live offer records are enabled at USD 25 per lesson for the two active teachers. All ten pass the database's protected offer-access predicate. The public offer audience is configured, while the `ASHTRA_STRIPE_LIVE_PACKAGES_ENABLED` runtime switch remains off. Live sales therefore remain closed. Both assigned teacher accounts are enabled, each has four assigned programmes and each has a current confirmation for the schedule revision. The Portuguese schedule is weekdays 07:00–17:00. The English schedule is weekdays 07:00–18:00, except Wednesday 07:00–13:00.

The founder supplied the current Receita Federal CNPJ certificate on 31 December. Release 102 included the registered address in source. Release 103 limits the public location to the city and region. The restricted PDF is excluded from the site export. The Playwright MCP browser profile is still locked by another process; the founder showed an authenticated `/admin/` page in VS Code, but no live checkout or transaction was completed through that session.

## 31 December 2026 — Analytics administration

Authenticated Google Analytics account confirmed property 533540496 and stream 14388431914. Canonical stream URL changed from www to https://ash-tra.com. Enhanced measurement turned off to avoid auto-collected form/link data and duplicate manual events. Email redaction remained on; 17 URL keys added and saved. Search Console verified domain linked to the canonical stream; Google returned LINK CREATED. Four event-scoped definitions (site_locale, school, destination_group, lead_kind) were saved. generate_lead was created as a key event using code, once per event, with no default value. The provider still showed no stream data detected at configuration time. These settings are observed account state, not completed traffic, conversion or purchase evidence.

## Release 96 production checks

On 31 December the canonical Pages deployment `aa2f4efa-46c9-4c45-b244-e333a122def3` succeeded for `1b8e784513a5eeaf978cfc947784e32c29527d32`; the live release marker matched. The full Pages build passed 190 school tests, 539 HTML checks, 446 sitemap entries, 735 route records and 1,110 asset records. The post-deployment production command passed 82 probes without failures, including both Google-checked school schedules, anonymous access denials, release asset versions, relay configuration and the intentionally closed live and sandbox sales gates. An earlier probe during deployment compared the old release against the new build; the clean second run supersedes it.

A read-only crawl of all 446 published sitemap URLs on release 95 found 446 successful canonical responses with no duplicate titles or descriptions, incorrect language attributes, missing descriptions or H1 counts other than one. All had language alternates and social images; 444 provided parseable JSON-LD, and the two report forms had none. The release 96 build additionally checks exact reciprocal language alternates, duplicate canonicals and metadata, and canonical sitemap URLs. Live browser checks confirmed the updated Portuguese homepage title and both booking pages' bilingual options and pricing links; the English planner populated weekdays. Sampled learner entry pages returned `noindex, nofollow` and private/no-store caching. No new account, reservation, email, completed conversion or financial transaction was made. The local multi-width Chromium run could not start because its browser executable was unavailable.

The Cloudflare project has active `ash-tra.com` and `www.ash-tra.com` domains; www redirects to the apex. The unhyphenated domain is not in this account and served a separate landing page; do not use it in marketing. Google site-verification TXT and the public Bing verification file exist. Clarity configuration responds as enabled. The OpenSEO connection requires reauthentication; dashboard receipt, search-engine sitemap acceptance, indexing, GA4/GTM deployment at that release, Core Web Vitals and authenticated end-to-end commercial acceptance remain unverified. The public recorder privacy and bilingual intent regressions are locally tested, not observed third-party event delivery.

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
