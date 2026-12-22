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
- Swept all 472 sitemap routes in Chrome at 320, 390, 768, 1280, 1920, 2560 and 3440px. None had horizontal overflow. A follow-up at 3440px found no visible long text in columns narrower than 260px after the testimonial correction. The changed pages were checked at intermediate widths as well.
- `npm test` passed after the latest responsive-family CSS adjustment: 513 served pages, shared shell copies, local links, assets, 472 sitemap entries and the bilingual intake handler all passed.

## Route-by-route status

[`FRONTEND-PAGE-STATUS.csv`](FRONTEND-PAGE-STATUS.csv) records all 513 served HTML pages, their current `data-layout`, page-composition status and responsive-check status. The 472 public sitemap routes passed the seven-width overflow sweep. The remaining non-sitemap routes still need separate review. The record distinguishes responsive fixes from individual content re-composition; most routes remain pending individual design work.

## Next work

Continue with one route family at a time. Review the actual HTML and section purpose, preserve the English/Brazilian Portuguese content relationship, and make page-level edits where composition needs to change. Prioritise institutional About pages, admissions, pricing, editorial articles, then the remaining public route families. Keep a shared maximum shell width and reading measure, but reflow columns at phone, tablet, desktop and ultrawide widths based on the page content.

For every changed family, check links and assets with `npm test`, verify affected interactions in Chrome, and inspect at least 320/390px, 768/1024px, 1440/1920px and 2560/3440px. Before publishing, verify Cloudflare Pages and the live routes against `release.json`.

## Protected boundaries

- Preserve canonical and alternate URLs, image credits, privacy controls, bilingual destinations and content access boundaries.
- Keep private teaching materials, student records, environment files and service keys out of public changes.
- Public enquiries continue through protected Supabase intake with Turnstile. Only the approved-message function may send school email through Resend.
- Keep Stripe in test mode unless live activation is explicitly authorised. Do not apply historical SQL during website deployment.
