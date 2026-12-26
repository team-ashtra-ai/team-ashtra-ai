# School services

Cloudflare Pages serves static files. The site talks to the ASH-TRA Supabase project `girhytnjqizlklfpynkk` through the browser configuration in `assets/js/site.js` and the destinations permitted by `_headers`. Only the public browser key and Turnstile site key belong on the website.

- [Intake and appointments](phase3/README.md) use the protected intake endpoint. HTTP 202 with an affirmative receipt means the request arrived. The school still confirms dates. Staff and student messages require approval in the protected Resend workflow.
- [Campus](phase4/README.md) uses Supabase sign-in and the existing account and billing functions. The calendar download is a snapshot of upcoming appointments and planned lessons. It does not check external availability or update bookings.
- [Stripe testing](phase5/README.md) uses a test-only function. No production charge, automated receipt or live refund is enabled by publishing this site.

Backend references live in `scripts/backend/`. Publishing them as part of a Git commit does not install migrations or deploy an Edge Function. Keep secrets in the appropriate provider environment. Keep real correspondence, database exports and private learning materials outside the checkout.

Optional local browser tests use Python with Playwright and Chromium. Run `python scripts/test_requests.py` and `python scripts/test_campus.py` from the repository root. Both intercept the network and use synthetic data. Set `CHROMIUM_BIN` if your browser executable is outside Playwright’s default location.

## School booking pilot

Use Node 24 and run `npm run test:school` for the isolated tests or `npm run school:pilot` for the browser exercise. Open http://127.0.0.1:8391 in two tabs on the same computer. Restarting the process clears all data. Every local tab shares Alex, the teachers, the test inbox and the clock. Never expose this server through a tunnel or use real contact details. The six numbered teachers and their prices are fixtures.

1. Select a teacher and time. Test a declined payment, retry and simulate success. Check My lessons for the PDF and Test inbox for the calendar invitation.
2. Use Teacher to advance to ten minutes before class. Open the teacher room, then the latest student invitation from Test inbox. Test chat and, where permitted, microphone, camera and screen sharing. The local WebRTC exercise uses two peers without a relay. Reset by restarting if a peer disconnects.
3. Finish the lesson in Teacher, save a completed assessment with continue, share a document and inspect My lessons. Check that the private assessment is missing there.
4. Buy a ten-lesson pack under Book a lesson, simulate success, then redeem one credit. Check the remaining nine, change teachers and confirm the balance stays with the original teacher.
5. Request the optional newsletter email. Use the link in Test inbox and confirm. Unsubscribe in the booking screen.

The public site still uses protected intake. Local test payments, clock controls, staff impersonation and captured mail exist only in the loopback pilot. The server modules under scripts/backend/school are separate from the static deployment. No provider is activated by this change. The local 24-hour cancellation rule, dollar pricing and continued-study recommendation are test assumptions.

Before connecting staging, reconcile existing Campus members and diary holds, provision the private Postgres schema on a disposable branch and restrict its owner. Test real concurrent database connections. Supply verified actor mappings, the test SDK and a separate signed webhook. Run the delivery worker with a durable, deduplicating approved-message adapter, never a second sender. Reconcile late captures, refunds and failed jobs. Approve templates, terms, pricing, currencies, fiscal documents, privacy and real teachers before launch. Rehearse two-party media, reconnects and outages on a private classroom service. The PDF acknowledges a payment only. The local in-memory mailbox and manual time controls do not run in production.
