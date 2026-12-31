# School email

## In HQ

Open School operations and choose **Email centre**. Choose the audience’s language separately from the identity of the school. Search by subject or key. Desktop, mobile and plain text use the same synthetic data as the tests. Buttons in the preview cannot navigate. A separate confirmation sends a marked sample only to the signed-in administrator’s verified, unsuppressed inbox. One request per minute is allowed. Private links are inert in proofs.

Check **Scheduled notices** for upcoming lesson jobs. **Latest 50 messages** shows transactional queue records. A provider ID means Resend accepted a message. Use **Check delivery** for a fresh provider observation. A delivery event indicates the receiving server accepted the message. It cannot establish inbox placement or attendance. A bounce, complaint or suppression records an address block. Never replay an uncertain send. Reconcile the provider ID first. Use Reports for automation rules, Operations for available record actions and Campus for individual preferences.

## Change the design or wording

* Maintain school names, colours and contact details in `supabase/functions/send-approved-email/brand.json`. The local artwork and correspondence tools import this same file through `scripts/brand/catalog.py`. Regenerate changed cards with `python3 scripts/brand/brand_kit.py assets/brand/cards --public-cards`.
* In the same Edge folder, `template.mjs` builds HTML and text from validated facts. Add data only from verified records. Never place access codes, learning notes or private meeting links in a subject or preheader. The mail header uses the website masthead. Photography is limited to editorial mail with attribution.
* `catalogue.mjs` holds paired English and Brazilian Portuguese subjects and leads. `letters.json` keeps numbered correspondence IDs shared with the offline review kit. The vertical bar separates languages. Use the library rule for new drafts. A catalogue entry cannot schedule delivery. A live event also needs a server-selected recipient, consent check, idempotency key, approval, current-state guard and dispatcher test.
* Run `node scripts/backend/school/auth-email.mjs > assets/brand/email/auth-templates.json` after changing Auth copy or shared layout. This public brand asset contains only template markup with Supabase placeholders. Compare and update the corresponding subjects and bodies under Authentication → Emails. Preserve existing activation switches. Never publish user details, generated links, SMTP credentials or keys.
* Run `npm run test:all`. Test real inboxes separately. Check a narrow phone, dark mode, blocked images, signed action links, receipt totals, changed time zones and calendar cancellations. Use disposable database fixtures for the SQL acceptance suite.

## Delivery boundaries

Supabase owns Auth tokens and the timing of security messages. The school sender creates its own text alternative. Supabase controls its MIME parts. Google Calendar invitations and Stripe-hosted receipts use provider layouts. A Meet link is included only for an eligible live lesson after checking the matching provider event. A missing link leaves Campus access available. Sandbox drafts stay isolated. The catalogue does not enable marketing, payments or automatic renewal.

The delivery monitor checks up to two recent records every five minutes. It looks back 14 days, limits automated checks to seven per record and uses a short-lived read-only grant. A failed observation does not requeue an email. The latest 50 entries in HQ include a separate list of delivery problems. A manual check can refresh a record after automation stops.

Teachers select English or Brazilian Portuguese in Email preferences. Learners use their profile language. The choice affects new school drafts. Auth mail uses registration metadata with English fallback. Keep the custom invitation route through Campus registration and the same-browser verification step when editing the Auth export.
