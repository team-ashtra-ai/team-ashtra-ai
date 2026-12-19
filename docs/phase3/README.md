# Phase 3 · Operating the two school inboxes

**Current public mode** · The visitor reviews a bilingual draft and sends it using their own mail application. The planner does not post or save anything remotely. The private staff calendar, offer register, admission decisions and transactional drafts are installed in the ASH-TRA Supabase project. Staff must enter commitments from any other calendar. No external calendar sync, automatic message dispatch, payment or enrolment is enabled.

[English requests](https://ash-tra.com/english/contact/) · [Portuguese requests](https://ash-tra.com/portuguese/contact/) · [Application](https://ash-tra.com/apply/) · [Consultation](https://ash-tra.com/consultation/)

## 1. Check the request

Use the [private SQL editor](https://supabase.com/dashboard/project/girhytnjqizlklfpynkk/sql/new) as an authorised project operator. There is no student-facing calendar API. Do not grant dashboard access to learners. Use named staff identifiers. Keep real personal data out of issue reports, saved query text and screenshots.

If an email arrives manually, first verify that the sender agreed to the processing notice. Use the private table editor for public.ashtra_leads, look for an existing submission, and reuse its lead ID when appropriate. For a new one assign a fresh UUID to external_submission_id and keep it stable for that request. Enter the full name and email. Record consent_privacy only with evidence. Keep consent_marketing false. Source is application or consultation for those topics and contact otherwise. For applications also require the accuracy declaration.

Use the following data object as a field guide. Keep only the necessary answers. Add accurate-information with the value Yes only for confirmed applications. Match the actual language, programme, consent and topic. Leave credentials, identity documents and medical details out.

```json
{
  "programme": "english_with_ashlyn/academic-writing",
  "topic": "lesson",
  "meeting-language": "en",
  "privacy-consent": "Yes",
  "goals": "Learner's own study objective",
  "preferred-start": "Requested date and time with zone"
}
```

English uses english_with_ashlyn and Portuguese uses ashtra_portuguese. Choose the actual service after the slash, or help when undecided. Topics are contact, lesson, consultation, quote, application, interest and support. Interest is a course enquiry only. Language is en or pt-BR. A manually entered lead with incomplete routing may need a manual reply.

## 2. Confirm an appointment

Check the latest request, existing classes, appointments and blocks. The same instructor calendar covers both schools. Stored times are absolute. The example below displays Brasília time. Substitute your own IDs and dates. SQL examples are templates.

```sql
select id, kind, starts_at at time zone 'America/Sao_Paulo' as begins,
       ends_at at time zone 'America/Sao_Paulo' as ends, lead_id
from ashtra_private.diary where ends_at > now() order by starts_at;

select ashtra_private.book('<staff>', '<lead-uuid>', 'lesson',
  '<YYYY-MM-DD> 09:00 America/Sao_Paulo', '<YYYY-MM-DD> 10:00 America/Sao_Paulo');
```

Use consultation instead of lesson for a meeting. To block holidays or outside commitments, use a null lead and kind block. Sessions must fit 07:00–17:00 Monday through Friday. Adjacent appointments are allowed. A preference does not hold time. Only book after staff review. Confirm the meeting method separately in the reviewed message.

```sql
-- Move only if the displayed start time still matches.
select ashtra_private.change_booking('<staff>', '<booking-uuid>',
  '<old-start-with-zone>', '<new-start-with-zone>', '<new-end-with-zone>');
-- Cancel by omitting BOTH new times.
select ashtra_private.change_booking('<staff>', '<booking-uuid>', '<current-start-with-zone>');
```

Check the resulting draft and the previous delivery history. Unsent booking drafts are superseded. If a previous email was already sending or sent, review whether a correction is needed.

## 3. Issue a time-limited written offer

Use the agreed terms in the learner's language and a specifically authorised expiry. Supply teaching hours for English (1–100) or weeks for intensive Portuguese (12–50, 15 hours per week). Tuition uses USD 25/hour. No document fee is added. An offer is subject to review and is separate from enrolment, payments and official documents.

```sql
select ashtra_private.offer('<staff>', '<lead-uuid>', 12,
  '<approved scope, dates, delivery format and terms>', '<expiry-with-zone>');
select id, lead_id, hours, tuition_usd, expires_at, decision,
       expires_at <= now() as expired from ashtra_private.offers;
select ashtra_private.decide('<staff>', '<offer-uuid>', 'admitted');
```

Other terminal decisions are declined and withdrawn. Expired offers cannot be approved. Withdraw a pending offer before revising it. Review any previously sent wording. Audit events are in public.ashtra_audit_events.

## 4. Review communications

Inspect public.ashtra_messages in the private dashboard. The intake trigger prepares one staff draft and one learner receipt with stable IDs. Changes to appointments and offers create learner drafts. No draft is automatically approved. Check the recipient, current appointment, conditions, language, suppression list and consent. Add lower-case bounced or blocked addresses to ashtra_private.suppressed with a reason before further approvals. This is a local blocklist. Provider bounce events are not automatically imported.

Only the existing protected send-approved-email function may send through Resend. A named approver must record approved_by and approved_at alongside approved status. Invoke it from the authorised operator environment with the message ID and its scoped authorisation. Never place that token in browser code. Check the delivery status and provider ID. Investigate failed or interrupted deliveries before any retry. No test or live email was dispatched in this release.

## 5. Activate protected intake later

1. Configure the matching Cloudflare Turnstile widget for ash-tra.com and www.ash-tra.com. Keep TURNSTILE_SECRET_KEY and private service credentials in Edge secrets. Confirm the verified Resend sender, staff inbox, reply address and operator token.
2. Set only the public site key in project002/requests.json and switch enableIntake to true in a local acceptance build. Run python3 project002/public_site.py --write. This builds the intake adapter, explicit Turnstile loader and limited CSP. Run npm run public:check, npm run check, npm run test:forms and node --check requests.js. Do not hand-edit generated files.
3. Before general activation verify a controlled request for each school on an authorised hostname, in each locale. Verify failed proof, outages, duplicate retry, persistence, draft counts, approved staff and learner delivery, replies, suppression, one confirmed booking and one written offer with designated test inboxes. The deployed intake allowlist accepts only the apex and www origins. A staging origin requires coordinated changes to the widget and intake allowlist.
4. Verify the deployed release and direct email fallback. To revert to the local planner set enableIntake to false and rebuild. Do not remove stored records, loosen the CSP, or replace Turnstile with test credentials.

## Evidence and scope

[Installed SQL](private_calendar.sql) · [Synthetic rollback test](acceptance.sql). The migration is already installed. Do not rerun the schema creation. The test uses a transaction sub-block and discards its synthetic case. Use an isolated environment for repeat tests where real calendar commitments may exist. Inbound browser acceptance used intercepted providers. No real inbox delivery or external booking was exercised.
