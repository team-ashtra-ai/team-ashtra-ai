# Website governance review · 21 December 2026

The public English and Brazilian Portuguese policy pages describe the public site's current features and known service flow. They avoid asserting certification, complete WCAG conformance, a universal refund rule, a fixed retention schedule or an established transfer mechanism where the repository does not provide evidence.

## Founder confirmation needed before treating policies as final legal terms

- Confirm the full legal name, registered address and contracting entity for English and Portuguese services, and whether the Irish entity or establishment contracts with any learners.
- Confirm which consumer terms, withdrawal notices and cancellation/refund rules are actually supplied before each booking. Check the workflow for requests to begin teaching during a statutory withdrawal period and any express consent/acknowledgement required.
- Confirm actual lesson rescheduling, no-show, package expiry, deposit, refund timing, currency, payment processor and chargeback practices. The public site currently presents prices and enquiry/booking flows; its release notes say live Stripe is gated.
- Confirm record categories, retention periods, deletion process, access controls, backup retention and any safeguarding/educational record requirements.
- Confirm data controller/processor roles and current contractual locations and transfer mechanisms for Cloudflare Pages/Turnstile, Supabase intake, Resend, WhatsApp and any other service used in enrolment, teaching, payments or communications. Confirm how international transfer notices should describe those mechanisms.
- Confirm marketing and newsletter consent collection, proof of consent, unsubscribe operation and whether any operational or student communications use additional platforms.
- Confirm whether any learner under 18 is accepted, and the actual safeguarding, consent and guardian arrangements before describing services to minors.
- Confirm rights and permission records for course materials, photographs, testimonials, student work, recordings and the WhatsApp mark.
- Arrange a qualified review of the GDPR/LGPD, Irish ePrivacy, Brazilian Consumer Defence Code, EU consumer withdrawal, applicable Irish consumer rules and accessibility scope for the actual contracting structure.
- Complete an independent accessibility review across representative pages, keyboard and assistive technologies, and review Cloudflare Turnstile and other third-party controls. The public statement describes current checks and their limits; it does not claim full conformance.
- Recheck deployed network behavior for cookies, local storage, analytics, advertising, embeds and third-party form scripts before adopting any stronger cookie or privacy statement.

## Technical facts reflected in the current copy

- The public site is hosted through Cloudflare Pages. Protected requests use Cloudflare Turnstile and the dedicated Supabase intake service; approved school outbound messages use Resend. No public form relay or browser-side outbound email service is added by this change.
- The announcement dismissal uses `localStorage` key `ashtra.notice.dismissed`; the preferences control removes that key. The website does not currently expose optional analytics or advertising categories in its preference UI.
- The language switch preserves the corresponding English/Brazilian Portuguese route independently of the retired `/language/` page.
- `/status/` redirects to `/report/`; the Report page routes reports through the existing school contact intake and does not claim live uptime monitoring or a response-time guarantee.

This checklist is internal editorial and legal-review context, not a public certification or substitute for advice from a qualified adviser.
