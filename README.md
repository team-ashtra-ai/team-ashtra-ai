# ASH-TRA

[ash-tra.com](https://ash-tra.com/) runs directly from the HTML in this repository. Each folder matches a web address. Edit `about/index.html` to change the About page and `pt-br/about/index.html` for its Brazilian Portuguese counterpart. The display language and the choice of school are independent.

## Preview and publish

Use Node.js 22 or 24. Run `npm run dev` and open [the local website](http://127.0.0.1:8081/). No installation, Python environment or page generation is needed. The preview serves local files. Cloudflare applies the production headers and redirects.

Run `npm test` before publishing. Cloudflare Pages publishes the repository root from `main`. Set `CLARITY_PROJECT_ID` in the Cloudflare Pages production environment before enabling optional analytics; `/api/clarity-config` exposes only that public identifier to opted-in public pages. The Pages Functions route must remain included in `_routes.json`. See [Clarity configuration and privacy](docs/INTEGRATIONS.md#microsoft-clarity) for consent, exclusions and event rules. Verify [the release](https://ash-tra.com/release.json), both homepages, a school page and the shared navigation after each push. To roll back, revert the release commit and verify the resulting deployment.

## Where to edit

| Change | File |
| --- | --- |
| Announcements, header, menu, footer and directory | `partials/site/index.html`, synchronized into public page HTML with `npm run sync:shell` |
| Portuguese labels for shared controls | `assets/data/pt-br.json` |
| Styles for the schools, Campus and Brand Studio | `assets/css/site.css` |
| Page interactions, forms, sign-in, calendar and downloads | `assets/js/site.js` |
| Live lesson schedule and timezone display | `assets/js/lesson-availability.mjs` |
| Protected lesson intake and separately gated test/live checkout | `supabase/functions/intake/`, `supabase/functions/lesson-checkout/` |
| Hourly rate | `assets/data/pricing.json` |
| Logos, artwork and downloads | `assets/brand/` |
| Photographs, fonts and credits | `media/` |
| Optional exports, tests and local backend code | `scripts/` |
| Supabase migrations and Edge Functions | `supabase/` |
| Editorial sources, design references and operating notes | `docs/` |

Keep English destinations in the shared source partial. The synchronizer writes the equivalent Portuguese destinations into Brazilian Portuguese pages. Page content, metadata and the complete shared shell are present in each page document.

Public pages include the complete shared header and footer in their initial HTML. After editing `partials/site/index.html` or `assets/data/pt-br.json`, run `npm run sync:shell` to update the English and Brazilian Portuguese page copies before testing and publishing. Ordinary public navigation does not wait for a partial request. Campus sign-in retains its separate language and account controls.

For a rate change, update both pricing pages’ static fallback text alongside the JSON. The test checks that they agree. For new pages, add the language pair, navigation links, sitemap entries and release count. The optional `npm run seo:build` refreshes discovery files locally.

See [implementation status](docs/ASH-TRA-IMPLEMENTATION-STATUS.md) for the verified revisions, tests and remaining dependencies. See [service connections](docs/INTEGRATIONS.md) for the limits of booking, payment and school email. Never commit credentials, student records or private exports.
