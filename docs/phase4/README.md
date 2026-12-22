# Campus operations

[Implementation and acceptance tests](../../scripts/backend/campus/)

[Sign in](https://ash-tra.com/campus/) · [Entrar](https://ash-tra.com/campus/?lang=pt) · [Calendar and offers](../phase3/README.md)

The campus is a private application with a public sign-in page. The browser uses a publishable key, Supabase password authentication and the authenticated ashtra_campus RPC. It stores no session in local storage. The page clears after 30 minutes or on navigation. Refreshing requires sign-in. All access checks occur in the database. Keep the ashtra_private schema out of exposed schemas. Never use a service key in website code.

## Provision and recover

There is no self-registration. A trusted operator verifies identity and creates the Auth account in the ASH-TRA Supabase project without sending an automatic invitation. Keep the authentication UUID distinct from the enquiry UUID. Provide credentials only by an agreed secure channel. Use the SQL editor with an authorised operator, substituting actual UUIDs below. Run only the statements for the role being provisioned. Confirm that each Auth UUID belongs to the intended person before binding. These templates do not create an Auth identity.

```sql
insert into ashtra_private.members(uid,role) values ('<staff-auth-uuid>','staff');
insert into ashtra_private.ownership(lead,owner_id) values ('<lead-uuid>','<staff-auth-uuid>');
insert into ashtra_private.members(uid,role,learner)
values ('<learner-auth-uuid>','learner','<lead-uuid>');
```

Disable access immediately before recovery or offboarding. End active sessions at the identity provider. Verify identity independently and reset the password through the authorised operator channel. Re-enable only after the reset, with a new login required after the cutoff. Leave former staff disabled and transfer ownership separately. Existing on-screen data may remain until refresh, logout or timeout. No recovery mail is sent by this integration.

```sql
update ashtra_private.members set enabled=false where uid='<auth-uuid>';
-- After completing identity verification and resetting credentials
update ashtra_private.members set enabled=true,
 since_epoch=floor(extract(epoch from clock_timestamp()))::bigint+1 where uid='<auth-uuid>';
```

## Supervised journey

1. Assign an existing enquiry. Review it, prepare an offer with an explicit expiry, and record a decision. Review transactional drafts separately in the existing approved-message queue. No automatic fees or messages are authorised.
2. Only activate an individual course after confirming the signed agreement. Give the learner a separately provisioned account. A single accepted offer cannot activate two courses.
3. Schedule a future class in Brasília time, respecting existing commitments. The appointment calendar and academic sessions share availability. Cancel or move an existing provisional appointment before allocating the same interval. Record attendance only after the lesson ends.
4. Assign work, collect a submission, return teacher feedback and respond to support. Learners can print their own summary. Document requests create draft records only. Keep evidence, authorised review, signatures and secure delivery separate. The student view shows issued record metadata only.
5. Review unanswered cases and expired offers with staff. Check changes against ashtra_audit_events and ashtra_private.campus_actions. Do not treat submitted interest as marketing consent.

## Privacy and recovery

For a verified data request, use the scoped learner view and a controlled operator export for any other applicable records. Do not export a full class list to a learner. On closure disable access, review retention and outstanding obligations, remove access bindings and dispose of data only after the school approves the retention decision. No automatic purge has been scheduled. Before deleting records verify a restricted backup and a restore in a separate project with delivery disabled. Compare counts and relationships and rerun the isolation test there. Production export, deletion and backup recovery require an actual authorised case or restore environment and remain unverified.

## Checks

The migration in campus.sql is installed. The synthetic acceptance.sql uses transaction-local claims and rolls back. Run on an isolated database with phase 3 installed and an empty test calendar. Run python3 scripts/test_campus.py with Playwright from the repository root. The browser test intercepts every request. No provider delivery, actual learner, certificate issue or real account reset is simulated as a completed production event.
