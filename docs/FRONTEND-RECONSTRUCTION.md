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
- Restored the four missing Portuguese course catalogue guidance sections to match the English directory. Added page-specific Portuguese guidance beneath the hero on all 24 course detail routes, preserving each page’s dialogue, portrait, studio, steps, letter, passage and desk composition. Reviewed both language contact sheets and checked all 48 detail routes plus both catalogue directories at 320, 390, 768, 1024, 1440, 1920, 2560 and 3440px.
- Restored the missing Portuguese sections on the English School’s IELTS, academic, business, conversation, interview, university and writing programme pages. Reviewed the English and Portuguese programme page compositions and checked 42 routes, including both contact routes, at the same eight widths.
- Added Portuguese guidance beneath the hero on all 15 Portuguese School detail pages, with each section sequence matching its English page. Reviewed the bilingual page compositions and checked all 34 routes, including both contact pages, at the same eight widths.
- Restored the missing Portuguese student-service sections on all 18 bilingual policy, study-support, payment-record, certificate, attendance and technical-support routes. Reviewed the family compositions and checked all 36 routes at the same eight widths.
- Rebalanced the protected Campus sign-in composition above 2560px and removed the empty panel below its lock artwork. Reviewed all 20 portal entry routes and five protected confirmation, unsubscribe and payment-entry routes, checking them at the same eight widths without entering any accounts.
- Restored Portuguese sections on all 11 legal-information pages. Preserved each policy statement and browser preference control, reviewed the bilingual page family and checked all 22 routes at the same eight widths.
- Restored Portuguese sections on the enrolment and requirements pages and the newsletter landing page. Checked the six English and Portuguese content routes at the same eight widths; confirmation, unsubscribe and payment-result routes have separate gated-entry checks.
- Restored the Portuguese section content on 41 matched programme, booking, exam, enquiry, support and reference pages. Reviewed the English and Portuguese page families and checked all 82 routes at the same eight widths.
- Reviewed the home, school landing, reviews and testimonial compositions in both languages. The existing distinct hero, directory and story layouts hold their hierarchy and reading measure across the full page families.
- Completed the remaining error, contact, report, sitemap, case-study and protected-entry composition review. Restored missing Portuguese sections on the error, contact, report and sitemap pages; preserved specialist forms and sign-in gates. Checked all 26 routes at the same eight widths and visually inspected the final route set.
- Removed the clipped decoration from final action sections and made their primary links use their label width. The public content shell grows to 128rem at 1920px and 160rem at 2560px; prose measures stay capped for reading.
- Checked all 472 sitemap routes in Chrome at 2560px and 3440px after the final ultrawide shell changes. The 26 About, 8 admissions, 14 financial and 122 journal routes were checked at 320, 390, 768, 1024, 1440, 1920, 2560 and 3440px. The 16 English and Brazilian Portuguese school routes, two course directories and 48 course detail pages received the same eight-width sweep; these checks found no missing main heading or horizontal overflow. Both live tuition estimators returned US$125 for a five-hour input.
- The earlier recorded `npm test` pass covered shared shell copies, local links, assets, sitemap entries and the bilingual intake handler. This batch was not published and did not include an `npm test` run.

## Route-by-route status

[`FRONTEND-PAGE-STATUS.csv`](FRONTEND-PAGE-STATUS.csv) records all 513 served HTML pages, their current `data-layout`, page-composition status and responsive-check status. All 513 routes now have a visual composition review. The full eight-width sweep is recorded for 501 routes; the other 12 have documented 320–3440px sweeps. All 472 public sitemap routes also have 2560px and 3440px checks. The 12 home, school landing, review and testimonial routes received this final composition pass without requiring further page-code changes.

## Next work

The page-by-page visual composition and responsive review is complete for the current 513-route inventory. Future page work should begin from the tracker and preserve the English/Brazilian Portuguese content relationship. Use the shared maximum shell width and reading measure while reflowing columns at phone, tablet, desktop and ultrawide widths based on page content.

For future changes, check links and assets with `npm test`, verify affected interactions in Chrome, and inspect at least 320/390px, 768/1024px, 1440/1920px and 2560/3440px.

## Protected boundaries

- Preserve canonical and alternate URLs, image credits, privacy controls, bilingual destinations and content access boundaries.
- Keep private teaching materials, student records, environment files and service keys out of public changes.
- Public enquiries continue through protected Supabase intake with Turnstile. Only the approved-message function may send school email through Resend.
- Keep Stripe in test mode unless live activation is explicitly authorised. Do not apply historical SQL during website deployment.
