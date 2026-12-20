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

## English-first publishing · 20 December 2026

Preserve existing Portuguese content. Until the founder resumes translation, author additions in English only. Keep Portuguese phrases used as lesson material. Add new text sections to project002/english.json using stable section IDs and brief numbers. See project002/TRANSLATION.md. Do not insert English fallback copy into Portuguese pages or claim a new translation exists in hreflang. Check the generated diff for unintended changes to pt-br/.
