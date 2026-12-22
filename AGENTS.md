# ASH-TRA website

- Cloudflare Pages publishes the repository root from main. Do not add skip-CI instructions to production commits.
- Edit page HTML directly in the corresponding URL folders. Preserve English and Brazilian Portuguese equivalents, canonical URLs, credits and privacy controls. Keep private teaching materials out of public pages.
- Design each route for its own content and journey. Shared CSS or a `data-layout` value alone does not count as a page redesign; keep `docs/FRONTEND-PAGE-STATUS.csv` accurate as route families are completed.
- Check changed page families at phone, tablet, desktop and ultrawide widths, including 320, 390, 768, 1024, 1440, 1920, 2560 and 3440px. Fix overflow, squeezed text columns, clipping and large empty gaps in the affected compositions.
- Keep public header and footer markup in the initial HTML. `partials/site/index.html` is their source; after changing it or `assets/data/pt-br.json`, run `npm run sync:shell` and commit the synchronized page HTML. Use the shared stylesheet and browser script described in README.md. Campus keeps its isolated sign-in controls, and Brand Studio keeps its scoped behaviour. The two CSS examples in the brand library are downloadable artwork resources.
- Run npm test for local links, assets, shared JavaScript syntax and the bilingual form handler before publishing. Check changed interactions in the browser. After pushing, verify Cloudflare deployment and live content against release.json.
- Preserve unrelated local files and reviews. Never commit private environment files, real student records or service keys.
- Public requests go only to the protected Supabase intake with Turnstile. Only the approved-message function may send school email through Resend. Use a verified sender domain. The contact and reply-to inbox is ashtra.hq@gmail.com.
- Keep Stripe in test mode unless live provider activation has been explicitly authorised. Do not apply historical SQL during website deployment.
