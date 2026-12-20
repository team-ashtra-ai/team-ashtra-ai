# Website development and production deployment

This repository publishes ash-tra.com through the Cloudflare Pages Git integration.
The production branch is main. The founder wants pushes to main to deploy automatically.

- Do not put CI/deployment skip directives in website production commit messages.
  HQ's historical skip-CI convention does not apply to this website repository.
- Validate local links/assets, shared JavaScript syntax and `npm run test:forms`
  before publishing a website change.
- Verify the Cloudflare deployment and live content after a push. A successful
  Git push alone is not evidence that the website deployed.
- Preserve unrelated local files such as reviews/ and never commit private .env files.
- School contact and reply-to inbox: ashtra.hq@gmail.com. Resend's FROM must use
  a verified sending domain; the Gmail inbox is not a substitute sender domain.
- Use Resend exclusively for outbound school email, through the protected approved-message function. Route public submissions to the dedicated school intake only. Do not add third-party form relays, browser-side email calls or automatic messaging fallbacks.

## Public bilingual publishing · 20 December 2026

The founder resumed Brazilian Portuguese publication. Use project002/PUBLIC-SCHOOLS.md for the current build, content and test instructions. Keep both reading languages in sync, preserve canonical routes, and keep lesson materials out of the public output. Historical English-only notes apply to earlier releases.
