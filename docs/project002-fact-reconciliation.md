# Project 002 business-fact reconciliation

**Snapshot:** ASH-TRA `main` base `0cffbb3abd3d9433f2dfae4d666eee5771a4868c`, reviewed 17 December 2026. This is an internal working record, not publication approval.

## Approved shared fact

The founder decision source in HQ `integrations/ashtra/founder-pack/01-founder-decisions.md` sets **US$25 per 60-minute teaching hour for both schools**. It records weekday 07:00–17:00 America/Sao_Paulo as a planning baseline and says to verify current capacity before publishing. A request is not a confirmed lesson; candidate pages state that a human must confirm availability. The candidate stores this fact in `content/project002/business-facts.json` and renders it only on the local `noindex` English-school drafts.

## Current Portuguese-school page claims

The baseline source contains these claims:

- `/study/`: 15 scheduled hours each week, five scheduled classes, a proposed 40-week/600-hour core, and an optional extension to 50 weeks. The page itself asks learners to confirm the current timetable and availability.
- `/prices/`: US$25 per scheduled hour, 15 scheduled hours/US$375 each week, quote range 12–50 weeks, and a tuition calculator. Its metadata calls the US$250 documentation/administration fee optional; the calculator includes it as a separately selectable amount.
- `/faq/`: 12–50 week quotations, 40-week core plus ten-week extension, and the US$250 fee when school documents are required.
- `/terms/`: the US$250 fee applies when the school-document route is required and describes the fee as non-refundable once work begins, subject to mandatory law.
- `/process/` and `/payments/`: the school-document workflow and payment currencies/terms are described; this source review did not verify current provider acceptance or settlement operations.

The current source calculation is internally consistent: 15 × US$25 = US$375/week; 40 × 15 = 600 hours; the ten-week extension is 150 scheduled hours; 12 and 50 weeks calculate to 180 and 750 scheduled hours. A 360-hour row in the price calculator is a 24-week calculation, not a separate core-programme length. A search of tracked public HTML on the reviewed `main` found no 9-hour programme claim. These checks establish what the site currently says and that the arithmetic aligns; they do not confirm that the timetable, fee policy, intake or capacity remains the founder's current offer.

## Open founder confirmation

Before adding new Portuguese sales copy, translated offer terms, or form calculations, confirm:

1. Whether the published 12–50 week range and 40-week/600-hour core remain current.
2. The actual class schedule, delivery format, intake date and available teaching capacity.
3. Which learners require the school-document route and when the US$250 fee is charged.
4. The currently approved refund/cancellation language and payment currencies/methods.
5. Whether the existing quotation calculator remains valid for new enquiries.

Preserve current Portuguese routes and existing signed/paid commitments while these decisions are pending. Do not create new public claims from the unresolved items. No existing Portuguese pricing, application or payment content was changed in this candidate slice.
