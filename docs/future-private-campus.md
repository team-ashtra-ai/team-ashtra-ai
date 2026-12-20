# Future private Campus: implementation outline

**Status:** planning only. Campus is not a public product or a working student portal. The public website must not expose lesson plans, exercises, quizzes, answer keys, teaching materials, student records or staff workflows.

## Product boundary

Campus is a future authenticated, paid service for enrolled learners and authorised staff. Public pages may explain that private learning support is planned only after a launch decision. Do not advertise a price, promise availability, collect payments or accept student data through a placeholder.

## Roles and access

- **Learner:** sees only their own enrolment, timetable, attendance, feedback, approved materials, document requests and invoices.
- **Teacher:** sees assigned learners and the minimum academic records needed for delivery.
- **Admissions:** reviews applications and enrolment documents; cannot edit finance records.
- **Finance:** manages invoices, recorded payments, refunds and reconciliation; cannot edit academic records.
- **Support:** handles requests and routing without unrestricted academic or payment access.
- **Founder administrator:** assigns access and reviews sensitive actions. Require MFA and a separate recovery path.

Apply least privilege on every server request. Hiding a button is not access control. Record access to sensitive documents and material changes in an audit trail. Require staff approval for enrolment decisions, certificate issue, refunds and outbound messages.

## Proposed learning lifecycle

1. A public enquiry is reviewed by a person and is not an account.
2. An approved application creates a pending enrolment.
3. Enrolment becomes active only after the written terms and required payment state are verified.
4. Staff assign a course, teacher and confirmed schedule.
5. Teachers record attendance and private feedback against the assigned learner.
6. Learners access only approved materials attached to their course and current enrolment.
7. Requests for documents, schedule changes and support enter explicit review states.
8. Completion evidence and certificates require human approval and a durable record.
9. Access is suspended or removed under a documented retention and account-closure policy.

## Technical direction

Prefer the existing static public site plus a separately deployed, self-hosted application using free, open-source components with reviewed licences. Keep the portal origin and database separate from the public site. Use a relational database, server-side authorization, encrypted backups, key rotation and tested restoration. Do not add a dependency, model, payment provider or hosted service until its licence, ongoing cost, data location and exit path are documented. The founder's existing Codex subscription is not an application runtime.

Do not reuse public website form handlers or browser storage for student records. Never put private content in public static assets, source maps, sitemap files or search indexes. Keep production and synthetic acceptance data separate. No real student data is suitable for local demos or tests.

## Release gates

Before implementation, approve a data inventory, retention schedule, privacy notice, threat model, accessibility plan, vendor and cost register, backup/restore evidence and incident procedure. Before pilot, complete role-isolation tests, account recovery checks, export/deletion workflow, staff training and synthetic end-to-end acceptance. A separate founder decision is required for live student data, payment processing, production configuration and launch.
