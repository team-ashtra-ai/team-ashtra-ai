# Frontend reconstruction

## Architecture

- Cloudflare Pages serves authored HTML from the repository root. Public pages contain their complete shared shell and page content before JavaScript runs.
- `partials/site/index.html` is the shared public shell source. `assets/data/pt-br.json` supplies the static Portuguese labels and destinations. Run `npm run sync:shell` after changing either source.
- `assets/css/site.css` and `assets/js/site.js` remain the single stylesheet and browser entry point. Campus authentication and Brand Studio behaviour stay scoped to their own surfaces.
- Page HTML remains directly editable in its URL folder. Layout primitives may be shared, but a reused stylesheet or `data-layout` value does not count as an individual page redesign.

## Current milestone — 2026-12-22

- Added a delayed desktop mega-menu close. Moving from a top-level link into its panel keeps the panel open; Chrome pointer movement and a submenu-link click were verified.
- Reworked the phone and ultrawide school landing compositions. The English hero no longer overflows at phone widths or breaks “with Ashlyn” into three lines on large monitors. The Portuguese school hero no longer retains an unused desktop-height gap when stacked.
- Authored section sequences in the Brazilian Portuguese English and Portuguese school landing pages, preserving their existing copy and adding translated equivalents for the associated English-page sections.
- Capped parent-home section gutters at the site shell width. At 2560px, school entrances and founder, review and contact columns retain useful widths.
- Corrected the odd final chapter rule on testimonial, success-story, benefits and directory compositions. Testimonial pages use three columns on wide desktop, two columns on tablet, and one column on phones.
- Added the missing `Search` translation and synchronized the static Portuguese shells.
- Rebuilt the four admissions compositions in English and Brazilian Portuguese. Restored the four missing Portuguese overview sections and the missing three-section application, entry and international guidance pages. Overview uses four compact cards on wide desktop; each specialist page uses three cards when there is room and a two-column layout at tablet widths.
- Recomposed the 13-page About family in English and Brazilian Portuguese around its distinct page layouts: the founder overview, story, method, mission, values, team, leadership, benefits, qualifications, responsibility, sustainability and vision. Restored the founder portrait in the opening, visually reviewed the English family at desktop width and checked bilingual overview, approach and phone views.
- Rebuilt the pricing, lesson-block, payment-plan, payment-information, written-quote, cancellation and refund page family in both languages. Restored the missing Portuguese sections while preserving the live tuition estimator and its existing input and output controls.
- Reworked the 122-page “Letters from Brazil” family in both languages: the journal index, ten topic pages and fifty illustrated stories per language. Restored four missing Portuguese index sections, centered story reading columns and balanced topic pages that have an odd final card.
- Restored the four missing Portuguese course catalogue guidance sections to match the English directory, and reviewed both catalogue compositions at 320, 390, 768, 1024, 1440, 1920, 2560 and 3440px.
- Removed the clipped decoration from final action sections and made their primary links use their label width. The public content shell grows to 128rem at 1920px and 160rem at 2560px; prose measures stay capped for reading.
- Checked all 472 sitemap routes in Chrome at 2560px and 3440px after the final ultrawide shell changes. The 26 About, 8 admissions, 14 financial and 122 journal routes were checked at 320, 390, 768, 1024, 1440, 1920, 2560 and 3440px. The 16 English and Brazilian Portuguese school routes and the two course directories received the same eight-width sweep; these checks found no missing main heading or horizontal overflow. Both live tuition estimators returned US$125 for a five-hour input.
- `npm test` passed after the shared, About, admissions, financial and journal changes: 513 served pages, shared shell copies, local links, assets, 472 sitemap entries and the bilingual intake handler all passed. The school-family sweep and tracker updates followed that test and did not change page code; the required suite is being rerun before publishing this batch.

## Route-by-route status

[`FRONTEND-PAGE-STATUS.csv`](FRONTEND-PAGE-STATUS.csv) records all 513 served HTML pages, their current `data-layout`, page-composition status and responsive-check status. About, admissions, financial, journal, school and course-directory compositions now have 188 route-level reviews; 12 additional routes have earlier responsive reflow or section-sequence reviews. All 472 public sitemap routes have current ultrawide checks at 2560px and 3440px; the remaining non-sitemap routes still need separate review. Most sitemap routes remain pending individual design work.

## Next work

Continue with one route family at a time. Review the actual HTML and section purpose, preserve the English/Brazilian Portuguese content relationship, and make page-level edits where composition needs to change. The width sweep establishes fit only; it does not count as an editorial visual review. For each family, inspect heading and lead placement, image relevance and crop, section alignment, card balance, section rhythm, action sizing, footer transition and Portuguese wrapping. Prioritise the English and Portuguese programme page families, then the remaining public route families. The course directory landing pages have been reviewed, but their 48 topic pages still need individual composition work. Keep a shared maximum shell width and reading measure, but reflow columns at phone, tablet, desktop and ultrawide widths based on the page content.

For every changed family, check links and assets with `npm test`, verify affected interactions in Chrome, and inspect at least 320/390px, 768/1024px, 1440/1920px and 2560/3440px. Before publishing, verify Cloudflare Pages and the live routes against `release.json`.

## Protected boundaries

- Preserve canonical and alternate URLs, image credits, privacy controls, bilingual destinations and content access boundaries.
- Keep private teaching materials, student records, environment files and service keys out of public changes.
- Public enquiries continue through protected Supabase intake with Turnstile. Only the approved-message function may send school email through Resend.
- Keep Stripe in test mode unless live activation is explicitly authorised. Do not apply historical SQL during website deployment.
