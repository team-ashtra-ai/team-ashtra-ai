# Component and composition catalogue

This catalogue describes components present in the current public release. The companion [showcase fixture](component-showcase.html) loads the same production styles and local photographs; it is not in the sitemap and must stay out of the public route inventory.

## Shared component families

| Family | Live anatomy and source | States and accessibility | Review status |
|---|---|---|---|
| Announcement and masthead | `.at-alert`, `.at-util`, `.at-base`, `.at-logo`, `#at-menu` in `navigation.css` | Native links and `details/summary`; close/dismiss control has a visible name; keyboard focus is visible; parent, English and Portuguese themes inherit their own surface and accent | Theme integration and icon treatment implemented; full language and open-menu sweep remains |
| Directory menus | `.at-group`, `.at-panel`, `.at-dir`, mobile guide and contact actions in `navigation.css` and `navigation.js` | Native disclosure controls, labelled nav regions, links remain ordinary anchors; mobile help returns focus to its menu control | Mobile guide/WhatsApp and EdBot open/close/focus reviewed at 390px; full 320px and 200% zoom sweep remains |
| Breadcrumb | `.trail` in `prospectus.css` | Named navigation landmark, current item uses `aria-current="page"`, links exceed 44px minimum height | Ready for page sweep |
| Editorial cover | `.front` with `.rubric`, `h1`, `.lead`, `.actions` and `.plate` in `prospectus.css` and `navigation.css` | Copy is readable over a school-themed photo scrim; the cover signature is decorative; primary actions are links | Parent, English and Portuguese covers reviewed at 390px and 1440px; route-specific crop review remains |
| Letters from Brazil cover | `.story-cover--place`, `.story-cover--dialogue`, `.story-cover--essay`, `.story-folio` and `.plate` in `navigation.css` | The 01/50 sequence is language-neutral and decorative; body copy stays in normal flow; only reviewed, credited place images are used | Photo and text variants reviewed in both languages at desktop/mobile; 50 paired route decisions recorded |
| Topic index cover | `.category-cover--place`, `.category-cover--dialogue`, `.category-cover--essay` in `navigation.css` | Category title and introduction remain semantic text; no forced image where no cleared image fits | Photo-led and text-led variants reviewed in both languages; ten paired route decisions recorded |
| Chapter sequence | `.chapters`, `.chapter`, `.folio`, `.prose` | Folio text is real text; headings form the document outline; CSS grid collapses to one column | Chapter rhythm, photo panel and parent/mobile examples reviewed at 390px and 1440px |
| Photograph chapter | `.chapter:has(.plate)` | Image can be decorative; the text remains in normal flow; a school-tinted scrim protects legibility | Representative crop reviewed; each route’s image framing remains in the page sweep |
| Editorial voice | `.voice`, `blockquote`, `figcaption` | Quote is semantic; speaker/context remains in caption; opening mark is decorative | CSS treatment implemented; existing attributed review content remains unchanged |
| Service directory | `.services`, `.service`, `.index` | Whole row is a link; visual arrow is hidden from assistive technology | Three brand and topic contexts need route-level review |
| Primary invitation | `.invitation` in `.actions` | Native link; focus and hover states are visible | Current fixed-size touch target is at least 52px |
| Final conversion | `.finish`, `.destination`, `.connections` | Primary action precedes related routes in reading order | Reviewed in showcase; wording must remain route-specific |
| Forms and field states | `#request-desk`, shared labels, inputs and `output` in `school.css` and `prospectus.css` | Native labels, field errors and status regions; disabled and busy states remain textual; retain draft after failed transport | Form suite passes; assistive-technology review remains |
| Pricing calculator | `.lab[data-task="price"]`, `data-hourly-rate` | Rate comes from `/assets/data/pricing.json`; status uses a live output; unavailable data gets a contact fallback | 25/60 and four-hour total passed local and production checks |
| Search, FAQ and Atlas filters | `.finder`, `.filters`, `#atlas-list`, FAQ disclosure | Native input/select/details controls; no custom keyboard model | Interaction suite and 472-page registry pass |
| Footer | `.at-foot`, `.at-news`, `.at-dir`, `.at-social`, `.at-bottom` | Grouped navigation, explicit labels and consent control | 16 directory groups are checked on public pages; mobile visual sweep remains |

## Mission elements without a legitimate current use

The 85-row [branding implementation register](branding-implementation-register.csv) gives each listed element its own purpose, implementation, route, responsive and accessibility record. It marks video, hero scroll prompts, unsupported trust marks, duplicate section subtitles, statistic bands/cards, modal windows, tooltips, tabs, carousels and pagination as intentionally unused where current copy and visitor tasks do not support them. This keeps the site factual and avoids adding interactions to satisfy a checklist.

## Composition vocabulary in current production CSS

These patterns are identified by real structure and content order, not palette-only variants. Several use the same shared cover and chapter primitives.

1. **Institutional cover with paired school choices** — parent home, `coverstory`.
2. **Teacher profile with professional context and enquiry** — English teacher profile, `profile`.
3. **School introduction with pathway list** — English and Portuguese school pages.
4. **Course/service cover with action then practical detail** — `course`.
5. **Editorial feature with cover, narrative chapters and reading links** — blog stories, `feature`.
6. **Story index with category sequence** — blog home and category pages.
7. **Practical guide with numbered chapters** — student and admissions guidance, `reference`.
8. **Appointment journey with date/time request controls** — booking, `appointment`.
9. **Search/recovery layout with restrained utility controls** — search and account gates, `recovery`.
10. **Chronological sequence** — dates and process pages, `chronology`.
11. **Comparison and pricing layout with calculator** — pricing and package routes.
12. **Quiet institutional/legal information page** — privacy, terms, accessibility and operational policies.
13. **Place-led short story** — selected Brazilian setting images with a source record, title and lead in the photo composition.
14. **Dialogue-led short story** — title and opening scene share a two-column reading path, collapsing to one column on mobile.
15. **Text-led cultural essay** — a dark editorial plane gives subjects without a matching cleared image a distinct title and lead hierarchy.
16. **Topic index with a reviewed cover choice** — selected categories use place photography; the rest open with type before a ruled story directory.

The current set has sixteen distinct useful patterns. This is a starting library, below the mission’s suggested 30–50. Do not inflate it with superficial variants; add patterns when a page’s subject and visitor task require a different narrative shape.

## Rules for extending the library

- Keep focus, form semantics, spacing logic and component anatomy shared; express each school through its token values, verified photography, copy and section rhythm.
- A page brief must name the intended composition, not just its CSS class.
- Prefer square or minimally rounded controls, fine rules and one restrained layer. Avoid generic card grids and ornamental texture packs.
- Test each interactive state with keyboard input, reduced motion and text zoom before it enters the shared library.
- When a component changes, update this catalogue and capture parent, English and Portuguese examples at mobile and desktop widths.
