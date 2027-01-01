# Design and editorial decisions

## Public reading experience

The parent and school pages use dark backgrounds, warm gold accents, editorial type and credited photography. Keep school identity separate from reading language. Use [the shared CSS](../assets/css/site.css) for current tokens and responsive rules. Brand Studio's downloadable styles describe artwork. Keep Campus and administrative rules scoped to their own contexts.

The homepage keeps the Long Room cover and eight chapters. Preserve the sequence from choosing a language through course choices, goals, results, the teacher, journal and first contact. Give each section one clear job and at most two simultaneous focal points. A page should answer its own visitor question. A course needs an audience and a next step. A policy page needs searchable conditions and contacts. Transactional pages need an unambiguous outcome and a way to recover.

Change shared announcements, utility links, school navigation, language switch, footer and directory in the shared partial. Check each announcement destination. Keep mobile contact and booking actions reachable without obscuring content. Maintain keyboard operation, visible focus, disclosure state, return focus, skip links, meaningful headings, error associations and motion preferences. Aim for WCAG 2.2 AA. Review images behind text, zoom, orientation and long Portuguese labels by hand.

## Page coverage

Use the final column of [the route register](ROUTES.csv) to find the milestone, composition and page heading. Follow aliases to the destination before editing. Each illustrated page pairs a single message or tool with at most one other focal point. In narrow layouts keep them in reading order. Use the shared line illustrations with their parent, English or Portuguese tokens and keep meaningful labels in the HTML. A decorative drawing must never stand in for a real input, navigation link or status.

1. **Enrolment, availability and accounts.** Let visitors check fees and times first. Preserve the selected school, and distinguish a requested time, paid credit and a confirmed class. Put sign-up at both ends of Get Started.
2. **Schools, tuition and exams.** Relate the learner’s goal to the service, explain its scope and give a specific way to check times or ask. Keep official exam information distinct from ASH-TRA services.
3. **Students, records and assistance.** Connect the public explanation to the authorised account, records request or help route. Keep personal material inside the account.
4. **Help, forms and policy.** Lead with the applicable condition or task. Preserve notices, protected intake, consent and the route for correcting a problem.
5. **Organisation, discovery and home.** Retain the homepage cover and chapter order, attribution, approved quotations and source links. Make each route useful on its own.

## Language and sources

- Write for adults. Use natural Irish or British English and idiomatic Brazilian Portuguese. Translate the intent, preserve conditions and check local dates, time zones and currency labels.
- Use concrete examples and verified teacher details. Preserve actual quotes and permissions. Label illustrative cases. Avoid invented testimonials, guarantees, empty institutional language and repeated calls to action.
- Keep the journal substantive and public. Keep private lessons, assignments and personal feedback inside Campus. Exam preparation covers IELTS and CELPE-Bras.
- Check the [editorial sources](EDITORIAL_RESEARCH_SOURCES.md) before making factual updates. [Editorial working material](editorial/) preserves original bilingual copy, curriculum notes and correspondence identifiers. [Programme files](programme/) and the original academic programme document are curriculum sources. Published availability, offers and contracts have [separate owners](INTEGRATIONS.md).
- Preserve image credits, linked licences and distinct wide and mobile crops. Review the [asset register](ASSETS.csv) before reuse. Supplier permissions and source retention matter even when an image has no current route.

## Review a journey

Start from the actual menu, banner or internal link. Check the promised destination, heading, first useful action, errors, confirmation, return path and reading-language switch. Compare both schools on phone, tablet, desktop and ultrawide. Record the route, language, role, state, tested widths and remaining judgement in [the route register](ROUTES.csv). Keep simulated accounts distinct from signed-in production observations.
