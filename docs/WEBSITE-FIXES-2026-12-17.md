# Website fixes — 17 December 2026

The actual website checkout now contains these changes:

- AJAX-owned forms bypass the legacy smart-form handler, preventing a competing
  mailto/endpoint submission path. Other smart forms retain their current behavior.
- Shared JavaScript has revalidation headers and versioned HTML references,
  avoiding continued use of the previously immutable script URLs.
- The contradictory three-session hero label is removed. The 600-hour pathway
  is described as proposed pending school confirmation, not a verified capacity.
- Supabase public configuration and Resend-only email provider are recorded.
- HQ onboarding and integration setup documentation are included.

Validation: actual-handler regression checks, shared JavaScript syntax, local
link/asset resolution and Git whitespace checks pass. No customer form was
submitted. Live delivery and browser/provider acceptance remain outstanding.
The inactive backend, missing private server credentials, Turnstile setup,
confirmed timetable and permission-scoped model repository execution remain
separate work. No secure-intake cutover, backend activation, email or deployment
was performed. The unrelated local reviews folder is excluded from this commit.

Run `npm run test:forms` and `npm run check` before further website changes.
