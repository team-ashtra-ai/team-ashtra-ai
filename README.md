# ASH-TRA

[ASH-TRA](https://ash-tra.com/) offers adults private online lessons in English and Brazilian Portuguese, including IELTS and CELPE-Bras preparation. Visitors can explore courses, check availability and contact a school. Campus serves learners and teachers. School administrators use a separate workspace. See [current evidence](docs/STATUS.md) before assuming an integration or sales channel is open.

## Run locally

Use Node.js 24 (see `.nvmrc`), npm and Git. Start in the repository root.

```sh
npm ci
npm run clarity:build
npm run dev
```

Open [the English homepage](http://127.0.0.1:8081/) or [the Brazilian Portuguese homepage](http://127.0.0.1:8081/pt-br/). The preview serves static files. Cloudflare applies redirects, role subroutes, response headers and Pages Functions in production. The browser still has real service URLs. Use [intercepted browser tests or the local school pilot](docs/OPERATIONS.md) for exercises involving forms, accounts or payments.

## Find the source

| Change | Start here |
| --- | --- |
| Public page | Edit the URL folder's `index.html` and its `pt-br/` counterpart. The reading language and school are independent. |
| Announcements, navigation and footer | Edit [the shared partial](partials/site/index.html) and [Portuguese labels](assets/data/pt-br.json), then run `npm run sync:shell`. Commit the synchronised HTML. |
| Interactions and layout | [Shared JavaScript](assets/js/site.js), [stylesheet](assets/css/site.css) and [design and writing guidance](docs/DESIGN.md) |
| Sign-in, booking, teaching or administration | [Application modules](assets/js/), [Pages Functions](functions/api/), [Supabase functions](supabase/functions/) and [ordered migrations](supabase/migrations/) |
| Rates, branding, email and provider ownership | [How the school works](docs/INTEGRATIONS.md) |
| URLs, redirects, images and attribution | [Routes](docs/ROUTES.csv) and [assets](docs/ASSETS.csv) |
| Test harnesses and publication tools | [Scripts](scripts/) and [operations](docs/OPERATIONS.md) |

## Check and publish

`npm run test:all` checks public HTML, navigation, local references, forms, school behaviour, inventories and export rules. `npm run build:pages` includes these tests, assembles the installed Clarity SDK and validates the staged site. Review the relevant journeys in a browser as well.

Cloudflare Pages builds `main` and publishes **only `.pages-dist/`**. Push the reviewed commits together after the build passes. Verify the deployment commit, [release marker](https://ash-tra.com/release.json) and `npm run school:production`. Supabase changes have a [separate release process](docs/OPERATIONS.md).

[Working rules](AGENTS.md) · [Status](docs/STATUS.md) · [Outstanding work](docs/ROADMAP.md) · [Release history](CHANGELOG.md)
