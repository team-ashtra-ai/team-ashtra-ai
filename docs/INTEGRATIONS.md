# School services

Cloudflare Pages serves static files. The site talks to the ASH-TRA Supabase project `girhytnjqizlklfpynkk` through the browser configuration in `assets/js/site.js` and the destinations permitted by `_headers`. Only the public browser key and Turnstile site key belong on the website.

- [Intake and appointments](phase3/README.md) use the protected intake endpoint. General enquiries return an acknowledgement for staff review. A lesson request passes Turnstile and atomically creates a 30-minute hold with its lead through a service-role-only RPC; the random UUID checkout handle is stored as a digest. The first-lesson checkout endpoint and public teacher/availability journey are not connected yet, so the hold path is not presented on the website.
- [Campus](phase4/README.md) uses Supabase sign-in and the existing account and billing functions. The calendar download is a snapshot of upcoming appointments and planned lessons. It does not check external availability or update bookings.
- [Stripe testing](phase5/README.md) uses a test-only function. No production charge, automated receipt or live refund is enabled by publishing this site.

Backend references live in `scripts/backend/`, and deployed Supabase Edge Function source lives in `supabase/functions/`. Publishing them as part of a Git commit does not deploy migrations or Edge Functions. Migration `20261226210643_ashtra_school_booking_intake` is applied; it creates empty private tables, a service-role-only intake RPC and bidirectional no-overlap guards with the legacy calendar and Campus sessions. No teachers or booking records were seeded. Keep secrets in the appropriate provider environment. Keep real correspondence, database exports and private learning materials outside the checkout.

Optional local browser tests use Python with Playwright and Chromium. Install `requirements-test.txt`, then run `python scripts/test_requests.py` and `python scripts/test_campus.py` from the repository root. Both intercept the network and use synthetic data. Set `CHROMIUM_BIN` if your browser executable is outside Playwright’s default location.

## School booking pilot

Use Node 24 and run `npm run test:school` for the isolated tests or `npm run school:pilot` for the browser exercise. Open http://127.0.0.1:8391 in two tabs on the same computer. Restarting the process clears all data. Every local tab shares Alex, the teachers, the test inbox and the clock. Never expose this server through a tunnel or use real contact details. The six numbered teachers and their prices are fixtures.

For an automated two-browser rehearsal, start `npm run school:pilot` in one terminal and run `python scripts/test_school_pilot.py` in another. It uses two synthetic browser contexts, fake media devices, localhost-only requests and the disposable pilot store. Restart the pilot before each run so the first available lesson slot is clear. The pilot binds only to loopback and uses fixtures.

Inspect all eight school message types in both languages with `npm run school:email-preview`, then open http://127.0.0.1:8401. The preview server binds only to loopback, renders synthetic `.invalid` contacts through the pilot templates, and has no delivery adapter or provider credentials. Stop it with Ctrl+C. Preview coverage is included in `npm run test:school`.

1. Select a teacher and time. Test a declined payment, retry and simulate success. Check My lessons for the PDF and Test inbox for the calendar invitation.
2. Use Teacher to advance to ten minutes before class. Open the teacher room, then the latest student invitation from Test inbox. Test chat and, where permitted, microphone, camera and screen sharing. The local WebRTC exercise uses two peers without a relay. Reset by restarting if a peer disconnects.
3. Finish the lesson in Teacher, save a completed assessment with continue, share a document and inspect My lessons. Check that the private assessment is missing there.
4. Buy a ten-lesson pack under Book a lesson, simulate success, then redeem one credit. Check the remaining nine, change teachers and confirm the balance stays with the original teacher.
5. Request the optional newsletter email. Use the link in Test inbox and confirm. Unsubscribe in the booking screen.

The public site still uses protected intake. Local test payments, clock controls, staff impersonation and captured mail exist only in the loopback pilot. The server modules under scripts/backend/school are separate from the static deployment. No provider is activated by this change. The local 24-hour cancellation rule, dollar pricing and continued-study recommendation are test assumptions.

Before enabling the public booking journey, provision approved real teacher records and availability through an identity-checked admin path. Connect a test-mode Stripe checkout and signed webhook, then test real concurrent connections, late captures, refunds and failed jobs. Reconcile current Campus members and diary records before exposing student dashboards. Run delivery through the existing approved-message workflow. Approve templates, terms, pricing, currencies, fiscal documents and privacy. Rehearse two-party media, reconnects and outages on a private classroom service. The local in-memory mailbox and manual time controls do not run in production.

### Server boundaries

The local pilot modules remain separate from production. The production intake function accepts lesson requests only after Turnstile verification and calls the private service-role RPC. A random submission UUID is the checkout bearer handle; do not use email or a guessed reference to retrieve booking data. There is not yet a checkout session endpoint, signed lesson-payment webhook or authenticated student/teacher API. The browser return route must have no payment authority.

For optional account linking, issue one private claim after payment through the approved delivery process. Require both the unexpired claim and a verified Supabase session with the same email. Resolve duplicate accounts manually. Provision teacher roles in the private identity mapping and disable those mappings on departure. Never accept roles from user metadata. The optional local draft generator is disabled unless supplied to the Campus adapter. A student must grant permission per lesson, a teacher selects an already shared document, and only the teacher receives the draft. No recording or transcription is enabled.
