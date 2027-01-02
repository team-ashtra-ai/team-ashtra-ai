# Release history

## Release 106 — A clearer path from choosing a class to returning

- Adds page-specific guidance and paired destinations across both reading languages, section indexes for longer pages and 44 topic diagrams per language. Keeps the existing homepage styling and course, account and payment services.
- Shows appointment counts, compares days and lets students skip empty periods. Preserves the selected topic for enquiries. Adds record search terms and account recovery guidance.

## Release 105 — Clearer links and reading contrast

- Restores contrast for the document filter, download links and the Portuguese mission heading. Gives links within paragraphs, agreements and programme choices a persistent visual cue. Aligns public search, journal summaries and the student handbook with private study access in both languages. Leaves the student quotations unchanged.

## Release 104 — Keep short links reachable

- Places all exact Cloudflare redirects ahead of wildcard rules. Adds an export check for the order after several later aliases returned 404 in production. Keeps the destinations and HTTP statuses unchanged.

## Release 103 — Choosing, booking and returning to class

- Gives Get Started, the document directory and record checks their own pages in both languages. Restores missing short addresses and updates the announcements, route register and sitemap.
- Pairs bilingual course copy with original diagrams, teacher and schedule links, accessible document filters and printable policies. Keeps account access, payment, booking and the classroom in their existing services.
- Both Get Started forms share an email-link request and a study language. A failed retry retains the prior verification attempt. No payment gate, calendar rule or role has changed.
- Keeps the registered identity and city public. Excludes the private street address and certificate from the public pages. Records the restricted PDF in the asset inventory and aligns the Cloudflare build with the configured output folder.

## Release 102 — Approved offer catalogue and registered business details

- Enables the approved USD 25 package offers for both schools while keeping the separate live checkout switch closed. Publishes the registered supplier identity and address from the current CNPJ certificate in English and Brazilian Portuguese. A real purchase and fulfilment acceptance are still required before opening general sales.

## Release 101 — Public engagement and consented campaign attribution

- Adds bounded campaign classification, bilingual page groups, intent, engagement depth, resource and contact events, and a deferred accepted-enquiry signal. No private/student tracking, live gate changes or unverified purchases. Tests cover campaign sanitisation, expiry, consent and deduplication.

## Release 100 — Separate opt-in Google Analytics

- Integrates the supplied GA4 stream through a single direct Google tag, with separate bilingual consent, fixed public-page and intent events, private-route exclusion, advertising disabled and scoped CSP. Updates cookie/privacy disclosures and metadata. GTM container remains unpublished/unverified; dashboard receipt and full funnel measurement remain outstanding.

See [verification status](docs/STATUS.md) for evidence and [outstanding work](docs/ROADMAP.md) for acceptance. The entries below describe changes. Earlier reports and their original permissions remain in Git at [the pre-cleanup revision](https://github.com/team-ashtra-ai/team-ashtra-ai/tree/dd1ef5c970e95c16c7b6d129fb12b0d66883f489).

## 99 · 31 December 2026

Restored explicit contact intent on the bilingual Portuguese enquiry links while retaining the lesson programme and topic. Release 98 passed the live scheduling journeys but six production checks flagged the missing intent.

## 98 · 31 December 2026

Reworked the bilingual timetable, teacher directory, course choices and protected enquiries. Lesson preferences carry the programme, teacher, selected time, display zone and recognised study focus through registration. Added a starting-point questionnaire, package estimates from the central rate, a shared application experience and language parity for FAQ search. Updated admissions, resource, payment and support actions. Public quotations remain estimates. No sales, permissions or payment settings changed.

## 97 · 31 December 2026

Added a dedicated public IndexNow ownership verification file to the explicit Pages export allowlist and route inventory. Regression checks prevent unreviewed root text files from being published and verify the key file content. Existing robots and sitemap rules remain unchanged.

## 96 · 31 December 2026

Normalised both language paths before checking Clarity exclusions and conversion intent. Excluded search and noindex pages, query-bearing or external conversion destinations, and prevented consent withdrawal races before recorder initialisation. Added regression checks for bilingual privacy and fixed-event intent, canonical HTTPS sitemap membership, exact language alternates and unique titles/descriptions. Improved the Portuguese homepage search and share title without changing its design; corrected both booking descriptions to cover both schools and removed the duplicated static rate from search snippets; regenerated discovery files. No payment or access switches changed.

## 95 · 31 December 2026

Connected the calendar and weekly planner to the shared scheduling service, added protected support and feedback forms and linked lesson management to Campus. Updated bilingual account guidance, newsletter preference links, handbook access and secondary-page contrast. Checks in the route register describe local browser observations before workspace recovery. The recovered source requires independent deployment verification.

## 94 · 30 December 2026

Updated course selection, teacher and newsletter titles and descriptions in both languages, including search, help, site directories and llms.txt. Removed duplicate search and timetable actions.

## 93 · 30 December 2026

Get started opens the bilingual programme chooser. The timetable groups calendar results by teacher and local date. The teacher directory uses published schedules. Enquiries and newsletter requests use protected intake. Pricing presets use the central rate. Search includes descriptions and categories. Public openings prioritise the task and journal covers use Brazilian photographs. Homepage HTML changes are limited to announcements.

See the release 93 columns in [the route register](docs/ROUTES.csv) for local observations and remaining review. Eight-width measurements cover 474 rendered entries. Auth, form and booking fixtures do not establish provider delivery or a real transaction. Sales settings are unchanged.

## 92 · 30 December 2026

Removed the tracked release 28 export and obsolete review material. Unified browser preview and publication file rules, generated six compatibility copies and both Clarity formats, and shared the sender identity with offline exports. Consolidated repeated layout declarations and form validation. Updated discovery to exclude the two consultation redirects. Added checked route and asset inventories.

## 81–91 · 30 December 2026

Added learner, teacher and administration routes, bilingual compatibility redirects, direct classroom access and saved platform choice. Improved public landmark, focus, label and contrast handling. Prior records document confirmations from both teachers, production sign-ins and a supervised Portuguese sandbox reservation. These observations predate the current review.

## 61–80 · 29–30 December 2026

Added contract snapshots, expiry and withdrawal handling, finance records, protected account recovery, progress, homework, role navigation and classroom support. The founder approved [school terms](docs/COMMERCIAL-POLICY-20261229.md), confirmed manual accountant issuance and withheld publication of the private address. Earlier isolated restore evidence covered database rows only. The commercial decision remains separate.

## Earlier releases

Established the bilingual site, Brand Studio, protected intake, Campus, isolated sandbox checkout, calendar reconciliation and approved email delivery. The original release records are available through Git history.
