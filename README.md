# ASH-TRA

[ash-tra.com](https://ash-tra.com/) runs directly from the HTML in this repository. Each folder matches a web address. Edit `about/index.html` to change the About page and `pt-br/about/index.html` for its Brazilian Portuguese counterpart. The display language and the choice of school are independent.

## Preview and publish

Use Node.js 22 or 24. Run `npm run dev` and open [the local website](http://127.0.0.1:8081/). No installation, Python environment or page generation is needed. The preview serves local files. Cloudflare applies the production headers and redirects.

Run `npm test` before publishing. Cloudflare Pages deploys the repository root from `main`. Verify [the release](https://ash-tra.com/release.json), both homepages, a school page and the shared navigation after each push. To roll back, revert the release commit and verify the resulting deployment.

## Where to edit

| Change | File |
| --- | --- |
| Announcements, header, menu, footer and directory | `partials/site/index.html` |
| Portuguese labels for shared controls | `assets/data/pt-br.json` |
| Styles for the schools, Campus and Brand Studio | `assets/css/site.css` |
| Page interactions, forms, sign-in, calendar and downloads | `assets/js/site.js` |
| Hourly rate | `assets/data/pricing.json` |
| Logos, artwork and downloads | `assets/brand/` |
| Photographs, fonts and credits | `media/` |
| Optional exports, tests and backend code | `scripts/` |
| Editorial sources, design references and operating notes | `docs/` |

Use canonical English destinations in the shared navigation. The script resolves the equivalent local address for Portuguese. The page itself contains its content, metadata and basic navigation, so readers can still reach the sitemap, contact and privacy links if the shared menu fails to load.

For a rate change, update both pricing pages’ static fallback text alongside the JSON. The test checks that they agree. For new pages, add the language pair, navigation links, sitemap entries and release count. The optional `npm run seo:build` refreshes discovery files locally.

See [service connections](docs/INTEGRATIONS.md) for the limits of booking, payment and school email. Never commit credentials, student records or private exports.
