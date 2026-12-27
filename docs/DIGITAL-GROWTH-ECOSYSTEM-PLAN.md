# ASH-TRA digital growth ecosystem

Updated 27 December 2026. This plan starts from the checked-in implementation and provider evidence, not from the aspirational outcome list. Keep the plan current as work is verified. A local build, mocked browser journey or sandbox event does not prove a hosted integration.

## Milestones

| Milestone | Outcome and acceptance | Current evidence | Remaining work / owner gate |
|---|---|---|---|
| 0. Establish the release and source of truth | One checked-in release builds reproducibly; production serves the same release; discovery and integration status has one current handover. | `main` is clean at `ff1a30d2`. Local site contains 448 declared routes, English and Portuguese page pairs, canonical metadata, structured data, `robots.txt`, `sitemap.xml`, and the SEO sync utility. | Run the release build and reconcile it with production. The latest status record says local release 17 has not been confirmed live; Cloudflare API access was unavailable. Owner supplies or uses Cloudflare Pages access to deploy and verify. |
| 1. Search and AI discoverability | All eligible public routes return indexable HTML, correct language/canonical/hreflang/social metadata, valid structured data and useful internal links; protected and utility routes stay out of search; sitemap and redirect inventory match deployment. Search console and webmaster ownership are verified. | Large static bilingual corpus, sitemap, robots and per-page metadata are present. | Validate eligibility and paired locales, audit accidental indexation of private/transactional routes, check redirect behavior and submit the sitemap. Google Search Console, Bing Webmaster Tools and IndexNow need owner verification/API credentials. AI discovery is supported by clear authoritative public content; no platform can be guaranteed to cite it. |
| 2. Privacy and first-party measurement | A documented event dictionary and consent policy control analytics; one analytics source records agreed funnel events without duplicating scripts or exposing student data. Opt-in/out and deletion behavior are verified for LGPD/GDPR needs. | Intake has separate privacy and optional marketing consent fields; no GA4, GTM or Clarity IDs were found in the active site assets. | Decide whether to use GA4/GTM/Clarity or a privacy-first alternative, provide account IDs, approve cookie categories/retention and consent copy, and verify tags only after consent. No analytics account or consent behavior will be fabricated. |
| 3. Connected enquiry and customer lifecycle | Enquiry, consultation, booking, payment, onboarding, support and retention have a shared lead/customer identity, explicit stage transitions, deduplication and auditable attribution. | Protected Supabase intake, lead records, school services, booking readiness and HQ/desk components exist. Public booking currently falls back to an email request; real payment/teacher lifecycle remains gated. | Map existing tables and functions to the lifecycle and prove each transition in hosted staging/sandbox. Owner configures identities, approved operational roles, and any real booking/provider credentials. Never weaken RLS or use real learner data in tests. |
| 4. Reliable communications and marketing automation | Transactional messages and opted-in marketing are separate queues with unsubscribe/preferences, idempotency, deliverability and bounce tracking. | Approved-message flow and Resend integration exist; local approved delivery was tested, but hosted automation token and sender binding were reported missing. Marketing subscription is not active. | Provision the documented hosted secrets and sender identity, verify domain/authentication, then prove hosted receipt and preference handling. Owner approves campaign purpose, audience, copy and cadence before marketing sends. |
| 5. Advertising readiness | Search/social landing pages, campaign parameters, consent-aware conversion events and attribution are testable, with no spend or remarketing before approval. | Pages and forms provide a starting point; no ad account IDs or conversion configuration have been verified. | Complete consent/measurement first. Owner supplies verified ad accounts and explicitly approves any activation. Keep all spend disabled until then. |
| 6. Website Studio and business intelligence | One role-protected Studio view shows real, permission-checked funnel, source, response-time, booking, payment and retention data with freshness and failure states; settings are centrally managed and audited. | HQ and school administration exist, but the implementation status calls HQ partial and real provider lifecycle acceptance outstanding. The public Brand Studio is an artwork resource, not this management console. | Extend the authenticated HQ using existing backend APIs after defining event semantics and staff roles. Do not publish empty dashboards or duplicate data stores. Verify role separation and report totals against source records. |
| 7. Continuous operations | Scheduled checks identify broken public routes/assets, sitemap/indexation drift, failed integrations, tracking health and performance regressions; alerts have an owner and recovery steps. | Build checks, backend health checks and service runbooks exist. | Add only checks with a real signal and an operational recipient. Verify failure and recovery paths, backup/restore, deployment parity and monitoring ownership. |

## Order of work

1. Complete Milestone 0 locally and reconcile current production evidence.
2. Finish the public-route eligibility and metadata checks in Milestone 1 before submitting any indexation changes.
3. Agree event and consent definitions, then implement Milestone 2 before ad pixels or remarketing.
4. Map and prove the lifecycle in the existing Supabase model, resolving hosted booking/payment/email gates as separate owner actions.
5. Build Studio reporting from verified source events and only then finish campaign readiness and monitoring.

## Owner actions that block hosted activation

- Cloudflare Pages read/deploy access to verify the current `main` release.
- Search Console and Bing Webmaster ownership; optional IndexNow key placement.
- Decision and account identifiers for analytics and consent management.
- Hosted secret provisioning for the already documented protected workflows, without sharing secret values in this repo or chat.
- Verified staff/provider identities and approval of any public marketing, real booking, live sales, or paid advertising.

Until those are supplied, local code, tests, schema checks and sandbox-only flows can be completed, but hosted success must remain marked unverified. Stripe stays in test mode; no ad spend or outbound marketing is activated by this plan.
