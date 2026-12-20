# ASH-TRA master design bible

This is the Project 002 visual system. Read it with the [master transformation mission](master-visual-transformation-mission.md), [route reconciliation](previous-requirements-reconciliation.md) and [branding implementation register](branding-implementation-register.csv). The [public build](../../project002/PUBLIC-SCHOOLS.md) assembles `school.css`, `prospectus.css`, `navigation.css` and their scripts from the maintained sources in `project002/`.

## 1. Brand architecture

### Parent · A World of Knowledge

Role: an international education and culture institution that connects people, language and place. The parent brand should feel grounded, curious and composed. It provides a clear route to both schools and does not make them feel like themed product cards.

Approved palette (from mission):

| Token | Value | Use |
|---|---|---|
| `--brand-night` | `#17141C` | Deep parent ground |
| `--brand-deep` | `#292330` | Layered surface and quiet contrast |
| `--brand-plum` | `#503D4D` | Selective secondary plane |
| `--brand-mauve` | `#89768D` | Muted detail, not body text on deep ground |
| `--brand-brass` | `#C5A574` | Focused accent, rules and action emphasis |
| `--brand-linen` | `#E8DFCF` | Main reading colour |
| `--brand-chalk` | `#F2EDE4` | Bright text, paper and high contrast |

### English School · Atlantic Heritage

Role: Irish and Celtic/Atlantic heritage presented with scholarly care and present-day usefulness. Use literature, language, coast, landscape, historic architecture and documented cultural references. Do not reduce Irish identity to clover, knotwork or pub decoration.

Approved palette (from mission): `#111D19` (deep pine), `#1B3027` (pine surface), `#304D3E` (woodland), `#71876A` (sage), `#BE9266` (warm oak), `#DDD8C8` (stone), `#EFEEE4` (chalk). Deep backgrounds and pine surfaces should carry most of the visual weight; warm oak is an accent.

### Portuguese School · Brazilian Vitality

Role: language and belonging in Brazil through biodiversity, mountains, historic cities, architecture, everyday culture and real people/place. Avoid equating the whole country with beach imagery or flag colours.

Project 002’s existing approved school tokens are the current basis: `#101D27` (deep coastal ink), `#193441` (blue-green surface), `#F0E8D8` (warm paper/text) and `#D4AE68` (sunlit brass). Keep this restrained base while adding page-specific colour from verified photography and local place; do not add a green/yellow/blue generic overlay. Revisit only with explicit source evidence or founder direction.

### Shared structure, distinct expression

Share navigation, focus behavior, form semantics, type scale, spacing logic, border rules and component anatomy. Vary each school’s palette, imagery, writing, composition and page rhythm. A colour change alone is not a school identity.

## 2. Art direction and editorial rules

- Start each page with a visitor question, situation or place, then guide them through a clear narrative to an appropriate next step.
- Parent pages make the institution and the relationship between schools legible. English pages use Atlantic/Irish details only where specific and accurate. Portuguese pages reflect the distinct lived contexts represented in their subject matter.
- Use unposed place photography, architecture, landscape, streets, objects and cultural details with visible provenance. Human portraits of staff must be approved professional photographs. Never invent a classroom, student, partnership, award or event.
- Give every page a composition brief: audience, intent, emotional note, information priority, hero image and crop, narrative order, text rhythm, responsive sequence, interaction and final CTA.
- Vary chapter-led essays, text-first pages, cover stories, place-led features, indexes, profiles, practical guides, timelines, quiet information pages and conversion pages according to subject. Do not vary a template by changing colour alone.
- Use asymmetric alignments when they support the reading path. Maintain consistent outer grids and line lengths so the site still feels related.
- Avoid ornamental repetition. Lines, folios and small marks should connect content or orient the reader. Do not add generic Celtic or Brazilian motif packs.
- The 176 general page pairs use `project002/page-art-direction.csv`. Each row gives a composition, a reason and, where relevant, a place photograph. The [catalogue](component-catalogue.md) describes how each composition adapts to touch screens.
- Letters from Brazil uses a numbered 50-story sequence. Choose a credited place photograph when its subject supports the story. Otherwise give the title and opening line a text-led cover. `project002/story-art-direction.json` and `project002/category-art-direction.json` record the choices for the stories and ten topic pairs.

## 3. Colour and surfaces

Use semantic tokens in CSS. Page components must not create a new one-off palette. Implement all seven parent and English palette values from the mission, then the four Portuguese school values above; add derived semantic tokens for text, muted text, rule, focus, hover, scrim and overlay. The active `school.css` includes visible focus plus success, warning, danger and information tokens for all three school themes. `navigation.css` maps those themes into the masthead, announcement and utility controls.

Surfaces use paper/deep ground, one restrained adjacent layer and a purposeful image treatment. Prefer flat planes, fine rules, image crops and typography. Use gradients only to preserve legibility over an image or to establish a specific atmospheric transition. No glass effects, decorative neon, diffuse drop shadows or repeated rounded cards.

Do not use colour alone for link, status, school identity, validation or focus. Maintain readable contrast on the actual rendered image and at every theme. Recheck each foreground/surface pair when exact colours change.

## 4. Typography

### Licensed local families already in the repository

- Bodoni Moda: display voice, with its local OFL record under `media/edition/`.
- Cormorant Garamond: headings, quotations and selective editorial passages; local OFL record under `media/` and project design records.
- Source Sans 3: readable body, navigation, forms and utility labels; local font files are under `media/edition/`.
- Pinyon Script: exceptional short cultural or editorial accent only; never for navigation, forms, long copy or essential information.
- Charis SIL: multilingual support/fallback candidate for extended characters. Validate actual glyph coverage and layout in pt-BR before relying on it.

Use locally hosted, subsetted files. Keep the fallback stack close to the intended metrics. Verify all PT-BR accents and punctuation, names, long words, bold/italic variants, browser font loading and layout shift. Retain accompanying font license/provenance records when files change.

### Hierarchy

| Role | Direction |
|---|---|
| Display/H1 | Bodoni Moda, fluid `clamp`, tight but readable tracking, balanced wrap, usually 8–18 words per visual block |
| H2 | Cormorant Garamond; section/essay voice, moderate width |
| H3–H4 | Cormorant Garamond for editorial sections; Source Sans 3 for functional labels and dense information |
| Lead | Source Sans 3, 1.2–1.55rem, 45–60ch, relaxed line height |
| Body | Source Sans 3, 17–19px, 1.62–1.75 line height, 60–72ch |
| Eyebrow/folio | Source Sans 3, 0.72–0.85rem, medium/bold, restrained tracking and uppercase |
| Caption/metadata | Source Sans 3, no smaller than 0.78rem for essential context |
| Script accent | Pinyon Script only as a short decorative interruption; never the only heading or label |

Use sentence case for headings and navigation. Avoid all-caps paragraphs and widely tracked small body text. Do not scale every heading to display size. Keep line lengths, contrast and line height comfortable at 200% zoom.

## 5. Responsive foundations and tokens

The existing page stack already uses fluid type, clamps and grid changes. Consolidate primitives in the active `school.css` root and semantic school themes, and map compositions in `prospectus.css`. Keep navigation-specific layout in `navigation.css`. Avoid frameworks and duplicate sources of truth.

Tokens to maintain centrally:

- Palette primitives and semantic roles for parent, English and Portuguese.
- Display/serif/sans/script families, sizes, weights, line heights, tracking and line length.
- Spacing scale, page gutters, content widths, chapter spacing and grid gaps.
- Rules, border widths, radii (square and subtle by default), scrims, overlay, shadows (rare) and z-index layers.
- Motion duration/easing and reduced-motion behavior.
- Breakpoints for navigation, columns, image crop, type and conversion controls. Test exact widths from the mission: 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920px.

On small screens reconsider picture placement and crop, text order, chapter rhythm, utility navigation and CTA priority; do not just shrink desktop columns. Maintain no horizontal scroll, thumb-ready controls, visible keyboard focus, stable image dimensions and readable long words.

## 6. Component and composition rules

Use accessible native elements first: links for navigation, buttons for actions, `<details>` for simple disclosure, labels connected to fields, outputs for calculated/async feedback, and lists for grouped destinations. Shared components should define all school themes, states, keyboard behavior, 320px layout and reduced motion.

The root navigation styles and script cover the header, footer, menu disclosures, floating controls and EdBot. Account and language access share one row. At 74rem and below, omit Help, Verify and Search from both the utility strip and the menu. WhatsApp and Contact remain in the menu. Only the floating button can open EdBot.

Keep WhatsApp, EdBot and Back to top visible with 44–56px targets, visible focus, safe-area insets and sufficient footer space. Use a row on compact or short screens and a column at the desktop edge. Use the local school palette, emblem, serif title and ruled topic list in the native dialog. Keep the close control visible and the content scrollable on short screens. Restore focus to the launcher after closing. Keep typed questions on the device.

Use a composition register rather than a target count. Meaningful options include: parent destination opening, cinematic cover story, full-width place plate with compact copy, offset image/text chapter, text-first editorial chapter, profile with portrait and credentials, subject index with a strong directory, timeline, quotation with attribution, quiet legal/reference structure, working calculator, question-led enquiry, bookable next-step panel and a full-width final invitation. Audit neighboring sections for rhythm and change repeated compositions where they lack a reason.

Every card-like panel must have a clear function and content relationship. Use open lists, rules, large type, photography, chapters and whitespace before introducing another bordered container. No mandatory 3-card section pattern.

## 7. Motion and interaction

Motion explains navigation state, progress or a direct relationship in content. Use CSS for small transitions and native controls for menus/accordions. Keep transitions short and low distance; avoid autoplay, scroll hijacking, hover-only information and parallax. Respect `prefers-reduced-motion: reduce` at the root and on every animated component.

Every interactive control needs a visible focus state, keyboard operation, touch size, clear state announcement and a no-script or failure path when the content is essential. Test announcement dismiss, menu open/close, language mapping, search, filter, calculator, enquiry form, newsletter and Campus links without sending real enquiries or opening payments.

## 8. Image and asset governance

The [asset manifest](asset-manifest.csv) maps image files, public route uses, dimensions, variants, focal and crop notes, current alt values, attribution and source links. `project002/test_registry.py` verifies the source and licence links on the two copyright pages. Logo ownership, usage records for the WhatsApp mark and disposition of older unreferenced files still require review.

Do not use images with unverified provenance. Preserve credits and licence links. A placeholder must be clearly private/internal, visually neutral and never shipped on a public route. Replace unresolved art direction with a documented real blocker, not generated documentary imagery.

Serve responsive AVIF/WebP where already available and supported, with suitable fallback, explicit intrinsic dimensions, correct fetch priority and lazy loading below the fold. Avoid loading both desktop and mobile full-resolution alternatives unnecessarily.

## 9. Content, credibility, conversion and SEO

Use approved route/section briefs, current business facts and genuinely supported evidence. Never state that the school administers an official exam, guarantees a score or visa, has credentials/partners/awards, or offers unconfirmed Portuguese schedules, teachers or policies. IELTS and CELPE-Bras are the only supported examination pathways.

The visible eyebrow identifies the page’s school/subject, not generic campaign language. The H1 says what the visitor came for. Supporting copy is human and concrete. Link labels describe their destination. Every public page has a fitting next step without forcing an enquiry on legal/reference pages. Preserve genuine reviews, their original language and source.

Retain canonical URLs, language alternates, valid structured data, unique descriptions, redirects, sitemap/robots behavior, noindex/private distinctions and visible breadcrumbs. Do not make draft, private, transactional or unavailable offerings indexable.

## 10. Visual QA and traceability

Each page assessment links a route to its art-direction brief, token/theme, composition, chosen assets, responsive captures, interaction states, accessibility/performance observations, factual checks and outcome. `page-direction-register.csv` is the first complete inventory of current page structures and route labels; it is not a substitute for page-specific creative decisions or rendered review. `branding-implementation-register.csv` covers every item in the supplied lists and records explicit non-use reasons. The brief says 83 items, but its four enumerated lists contain 85; all 85 are recorded. A self-score is only a prompt for critique, never evidence by itself.

The machine-readable image register exists at `asset-manifest.csv`; logo ownership, focal-point, crop approval and page completion records remain incomplete. Capture no less than the nine mission widths; use the same browser, font/image readiness and state for matching comparisons. Document tool and test limits. A browser image is not a screen-reader or physical-device test.

### Code mapping and required refinement

| System | Current code | Required governance |
|---|---|---|
| Font files/fallbacks, base type, core school colors, gutters | `school.css` | Keep one token definition and add explicit semantic/interaction tokens; verify every used glyph and contrast pair. |
| Editorial patterns, page art direction hooks, cover/chapter behavior | `prospectus.css` | Move repeated values to semantic tokens; keep page-specific compositions in named classes, not global overrides. |
| Shared announcement, primary/utility menus and footer | `navigation.css`, `navigation.js`, `partials/site-header/`, `partials/site-footer/` | Keep behavior and visual rules in sync across every public language route; protect the currently working native disclosure/navigation structure. |
| Page styles/scripts and media | route HTML, `school.js`, `prospectus.js`, `/media` | Reconcile route inventory and asset register before touching page-specific files. |
| Legacy `assets/css/site.css` | not loaded by sampled current public pages | Do not use it as the active visual-system baseline; confirm whole-site references before retiring it. |
