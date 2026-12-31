# How the school works

This guide describes code and ownership. [Status](STATUS.md) records what has actually been observed.

## Public website

URL folders contain the rendered page, metadata and localised copy. The two homepages, schools, programme pages, teacher directory, journal, search, support and transactional pages share the browser entry point. The public header and footer are copied into HTML by `scripts/sync-public-shell.mjs`. [The shell](../partials/site/index.html) owns the announcement rotation content, links and directory. [Shared translations](../assets/data/pt-br.json) supply Portuguese labels. Keep translated page content in its own URL folder. The reading language may change while the learner stays in the same school.

| Subject | Authority and boundary |
| --- | --- |
| Tuition | [pricing.json](../assets/data/pricing.json) supplies the display rate. Keep both static pricing fallbacks in sync. The server validates teacher, currency, amount, package and accepted terms independently. |
| Products | [Approved terms](COMMERCIAL-POLICY-20261229.md) cover USD 25 per 60 minutes, one or 5, 10, 15 or 20 lessons, manual renewal and 12 calendar months of validity. Preserve the accepted order snapshot when terms change. |
| Course descriptions and teachers | The [English](../english/), [Portuguese](../portuguese/) and [teacher](../school/teachers/) pages own public descriptions. School records own active assignments, eligibility, rates, schedules, exceptions and confirmed revisions. |
| Brand and contact | [Sender identity](../supabase/functions/send-approved-email/brand.json) supplies offline stationery, contact cards and email branding. Public contact and reply-to use ashtra.hq@gmail.com. Check both language versions, structured data, signatures and release contact when the inbox changes. |
| Assets | [Media](../media/) includes editorial photos, responsive sources, typefaces and licences. [Brand files](../assets/brand/) include public artwork, print, film and downloads. Use [ASSETS.csv](ASSETS.csv) for references and rights. |
| Routes | Folder HTML, [redirects and rewrites](../_redirects), [Pages API routes](../_routes.json) and [headers](../_headers) control delivery. [ROUTES.csv](ROUTES.csv) records purpose and evidence. Sitemap membership is a subset. |

## Public lesson preferences

Pass a supported school and programme to the calendar. The optional focus describes the study task and does not create a new programme. Only allowlisted focus and time zone values travel with the validated teacher, programme and start into registration. Campus rechecks eligibility. A preference never reserves a time or spends a credit.

The application, enquiry and quotation forms switch school service lists in place. Keep the bilingual option templates aligned with the two school forms. Package estimates use the public rate and provide a quotation request. Only Campus can display an eligible offer for purchase.

## From enquiry to class

1. [Public availability](../assets/js/lesson-availability.mjs) presents programme and timezone choices. The Google Calendar function checks external busy time against eligible school windows. A displayed time remains provisional until the protected booking operation rechecks eligibility and conflicts across both schools.
2. The public browser sends requests to `intake`. The verification adapter uses Turnstile. Enquiries, newsletter preferences and service requests have different consent and acknowledgement rules. An acknowledged request creates no entitlement.
3. Registration and reset begin under `/portal/`. [Account code](../assets/js/account.mjs), Supabase Auth and `campus-access` handle verification, recovery, invitations and access. `/api/session` handles remembered-device sessions. Profile and onboarding data belong to the verified account. Teacher access requires the assigned identity. Administration also requires the operator allowlist.
4. [Private navigation](../assets/js/private-navigation.mjs) selects the requested role view. [School Desk](../assets/js/school-desk.mjs) and the [administrator module](../assets/js/school-admin.mjs) use protected Supabase RPCs. The database checks every role and resource. The browser cannot authorise access by selecting a URL.
5. `lesson-checkout` separates public test booking, sandbox packages and live packages. Runtime switches, eligible offers and recipient scope all matter. Signed Stripe events and provider checks validate identity, mode, amount, currency and settlement before a credit grant. Never grant from a browser return URL. Preserve replay protection, reversal evidence and holds.
6. A reservation consumes an eligible credit. Database constraints protect overlapping reservations. Calendar jobs carry the reservation revision and use the matching calendar environment. Invitations, confirmations and reminders follow their own delivery rules. Reconcile the event and revision before retrying.
7. [Classroom code](../assets/js/lesson-room.mjs) uses the reservation to authorise teacher and learner entry. Native WebRTC is the primary classroom. A saved Google Meet choice requires a verified event link. The [relay endpoint](../functions/api/class-relay.js) validates short-lived tickets and provider scope. See [relay operation](ASH-TRA-CLASSROOM-RELAY.md).
8. After class the teacher records attendance, publishes feedback and assigns work. Learners submit private work and follow goals and progress. Respect ownership, publication and teacher assignment for every attachment. Private notes stay private. A teacher report is never a prerequisite for the next eligible booking or purchase.

## Providers and secrets

- **Cloudflare Pages** runs the four handlers in [functions/api](../functions/api/). Keep Turnstile, relay and optional analytics bindings in the appropriate environment. The public site must work without optional analytics. Clarity uses consent V2, excludes sensitive contexts and query strings, denies ad storage and clears consent on withdrawal. Keep [consent checks](../scripts/check-clarity.mjs) aligned with new routes. Both language paths use identical privacy exclusions. Search, noindex, account, private student and transactional routes never initialise the recorder; pages with non-search forms or query strings are excluded too. Fixed events on eligible public pages cover booking, quote, information, contact, availability, enrolment and registration **intent** only. They record no form contents, student identifiers or completed purchases. A completed purchase must remain separate and require verified settlement and deduplication. Provider dashboard acceptance and actual event delivery must be observed separately.
- **Supabase** owns Auth, PostgreSQL, private storage and scheduled work. [Migrations](../supabase/migrations/) define grants, RLS, constraints and server transactions. Keep private schemas outside the public Data API. Service credentials belong only in protected server environments. [Edge functions](../supabase/functions/) own provider calls. The separately deployed test handler has its source in [stripe-test](../scripts/backend/stripe-test/). Never point its test keys at live operations.
- **Stripe** owns checkout sessions, charges, disputes, refunds, fees and payouts. School ledgers track orders and credits. Keep keys and webhook signing secrets distinct by environment. A processor balance entry alone cannot establish a bank deposit. Follow [finance operations](ASH-TRA-FINANCE-OPERATIONS.md).
- **Google Calendar** owns provider events and busy intervals. Use the protected OAuth configuration and separate test calendar. Both schools share conflict protection. Check actual event revisions, attendee visibility and invitation delivery.
- **Resend** delivers approved school email through `send-approved-email`. Keep sender identity, scoped automation credentials and idempotency checks on the server. The catalogue is copy, never permission to send. Supabase Auth owns verification and recovery mail. See the [email guide](../scripts/backend/school/email-guide.md) for previews, delivery checks and suppression.

Use the function entry points and [example environment](../supabase/functions/.env.example) to identify required names. The example is a starting point. Store local values only in ignored settings. A binding name, deployed function or configured endpoint cannot prove delivery.
