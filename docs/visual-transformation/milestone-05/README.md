# Milestone 05 · Bilingual pages and mobile controls

Local review of `ashtra-bilingual-20261220-5` on 20 December 2026. Use the [public build instructions](../../../project002/PUBLIC-SCHOOLS.md) to regenerate the edition and repeat the browser checks.

## Screens and decisions

| Page and viewport | Resting view | Interaction |
|---|---|---|
| Parent home in English, 390 × 844 | [Home](phone.jpg) | [Expanded menu](menu.jpg) and [EdBot](phone-edbot.jpg) |
| Portuguese school in Portuguese, 768 × 1024 | [School](tablet.jpg) | [EdBot](tablet-edbot.jpg) |
| English school in English, 1440 × 900 | [School](desktop.jpg) | [EdBot](desktop-edbot.jpg) |

The home page keeps both school choices together over the Mantiqueira ridgeline. The English school opens on the Atlantic coast. The Portuguese school uses the stronger colours of a Paraty street in a separate frame, above the title on a tablet. Framed profile pages use place images with a specific relationship to the story. The available collection contains no verified teacher portrait. Course, service, pricing and policy pages with no suitable photograph lead with their purpose and next action.

The [page register](../page-direction-register.csv) records 472 URLs, 1,297 content identifiers and 236 paired cover decisions. One hundred pages open with a photograph. The other 372 use text. The twenty topic index pages have story lists as their next step. They intentionally have no separate closing invitation.

The previous floating controls disappeared below the menu breakpoint. The three controls now scale from 44 to 56 CSS pixels, sit above the safe area and switch to a row on compact or short viewports. The middle button is the only EdBot launcher. Help, Verify and Search stay out of both compact header rows and expanded submenus. The desktop utility links remain available. WhatsApp and Contact remain in the compact menu.

EdBot uses the local school colours and type, a labelled native dialog, six topic shortcuts and language-specific answers. Matching runs in the browser. The dialog links out to existing pricing, booking and support pages. A short landscape test exposed an off-screen close button after choosing a topic. The compact sticky title bar now keeps it in reach. Escape or closing the dialog restores focus to the launcher.

## Verification

- A separate checkout copy omitted the 472 sitemap pages and 16 other outputs. Regeneration reproduced all 488 files byte for byte. The build compares staged output and preserves independent sign-in screens. The route registry covers system states, metadata, navigation, price, credits, file dimensions and protected exclusions.
- The local link checker resolved references in 516 HTML files. JavaScript syntax, form handlers, the interaction suite and both languages at 390 and 1366px passed. The browser journey used simulated verification and intake responses, including a failed request followed by a successful retry with the same identifier.
- Chromium 156 checked 472 pages across 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920px. It measured overflow and control geometry, decoded eager photographs and collected script errors. A narrow source link on the CEFR page needed a grid fix. A responsive image decode interrupted on resize was rechecked against the selected source. The follow-up covered 126 layouts. The repeat sweep passed all 4,248 checks. After reserving space for forms, another 72 form layouts passed.
- The paired first viewports at 390 and 1440px were compared on contact sheets during development. Selected pages, open menus and dialog states were inspected at larger sizes. The register gives capture names for regenerating those views with `test_public_layout.py --captures DIR`. Full-length manual editorial review is still open.
- `test_guide.py` passed 24 combinations of language and viewport, including both sides of the compact breakpoint and short landscape. Checks included touch targets, menu disclosures, the WhatsApp destination, typed and selected answers, focus, Escape and Back to top. The WhatsApp link was never followed.
- An additional Chromium run applied the public content security policy to local responses, emulated mobile touch at double pixel density and exercised all six topic links, typed input and an unmatched question. Sizes were 320 × 568, 360 × 800, 412 × 915, 800 × 360, 820 × 1180 and 1024 × 768. No external request occurred on these selected pages. Both pricing pages retained navigation and the hourly fee with JavaScript disabled.
- axe-core 4.14.1 reported no violations in the sampled WCAG A and AA rules through 2.2 after adjustments to contrast. The sample covered 32 pages and six open-dialog states including short landscape, a 640 × 450 viewport at double pixel density and a signed-out login page. Automated sampling leaves keyboard testing with assistive technology and real browser zoom open.

## Performance and remaining checks

Before the first menu script ran, a full navigation list could briefly push the page down. Deferring that list on compact screens with scripting enabled and preloading the heading and body fonts reduced the homepage shift in the local run. The sidebar on enquiry pages also moved when the form appeared. Reserving its space brought the measured shift below 0.001 on all eight form pages in a follow-up 390px run.

[Local performance sample](performance.csv) covers twelve paths at 390 and 1440 CSS pixels with a fresh browser context per visit, a loopback server and external calls blocked. Observers recorded the latest largest contentful paint and the sum of shifts without recent input through 350 ms after fonts were ready. Peak observed LCP was 644 ms and the maximum shift sum was 0.0133. The last two columns give the first input duration when opening EdBot and the encoded size of subresources excluding the HTML. This short lab sample cannot establish field Core Web Vitals or INP.

Firefox, WebKit, physical devices, screen readers, field performance, full editorial verification and separate logo and WhatsApp rights records remain open. No real enquiry, email, student sign-in, payment or subscription was performed. Use the Cloudflare Pages check for the exact commit to confirm deployment. The local captures provide no evidence of a particular production response.
