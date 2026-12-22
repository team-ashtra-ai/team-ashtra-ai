# School services

Cloudflare Pages serves static files. The site talks to the ASH-TRA Supabase project `girhytnjqizlklfpynkk` through the browser configuration in `assets/js/site.js` and the destinations permitted by `_headers`. Only the public browser key and Turnstile site key belong on the website.

- [Intake and appointments](phase3/README.md) use the protected intake endpoint. HTTP 202 with an affirmative receipt means the request arrived. The school still confirms dates. Staff and student messages require approval in the protected Resend workflow.
- [Campus](phase4/README.md) uses Supabase sign-in and the existing account and billing functions. The calendar download is a snapshot of upcoming appointments and planned lessons. It does not check external availability or update bookings.
- [Stripe testing](phase5/README.md) uses a test-only function. No production charge, automated receipt or live refund is enabled by publishing this site.

Backend references live in `scripts/backend/`. Publishing them as part of a Git commit does not install migrations or deploy an Edge Function. Keep secrets in the appropriate provider environment. Keep real correspondence, database exports and private learning materials outside the checkout.

Optional local browser tests use Python with Playwright and Chromium. Run `python scripts/test_requests.py` and `python scripts/test_campus.py` from the repository root. Both intercept the network and use synthetic data. Set `CHROMIUM_BIN` if your browser executable is outside Playwright’s default location.
