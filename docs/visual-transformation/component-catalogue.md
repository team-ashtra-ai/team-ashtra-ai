# Component and composition catalogue

This catalogue describes components present in the current public release. The companion [showcase fixture](component-showcase.html) loads the same production styles and local photographs; it is not in the sitemap and must stay out of the public route inventory.

## Shared component families

| Family | Live anatomy and source | States and accessibility | Review status |
|---|---|---|---|
| Announcement and masthead | `.at-alert`, `.at-util`, `.at-base`, `.at-logo`, `#at-menu` in `navigation.css` | Account and language share one row. The announcement is dismissible. Help, Verify and Search are available in the desktop header. | Both languages checked at the breakpoint and on either side |
| Directory menus | `.at-group`, `.at-panel`, `.at-dir` and compact WhatsApp and Contact links | Native disclosure controls support keyboard navigation and Escape. Compact submenus omit the three desktop utilities. | Touch and keyboard regression in `test_guide.py` and `test_bilingual.py` |
| Floating controls | `.ashtra-tools` in `project002/guide.css` | WhatsApp, EdBot and Back to top use accessible names, visible focus and 44–56px targets. Horizontal at widths up to 74rem or heights up to 32rem. | Bounds, icons and touch targets checked in Chromium |
| EdBot | `#edbot` in `project002/student-site.js` | Only the floating control opens the native dialog. Six topic buttons and local keyword matches display a live answer with a link. Sticky close control, Escape and focus return. | [Three school themes and both reading languages](milestone-05/README.md) |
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
| Footer | `.at-foot`, `.at-news`, `.at-dir`, `.at-social`, `.at-bottom` | Grouped navigation, contact and reading links. Additional lower padding clears the controls on compact screens. | 16 directory groups checked on public pages |

## Mission elements without a legitimate current use

The [branding implementation register](branding-implementation-register.csv) covers the 85 items in the brief. It documents where the current content supports video, scroll prompts, trust marks, subtitles, statistics, dialogs, tooltips, tabs, carousels and pagination.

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

### Cover choices for institutional, school and service pages

The page register combines those structures with thirteen cover choices. These choices overlap with the larger page patterns. A short list gives related courses a familiar reading order and leaves practical tools easy to find. The eight cleared photographs place a natural limit on how far image-led variation can go.

| `data-layout` | Desktop and compact treatment |
|---|---|
| `horizon` | Broad panorama with paired choices at the base. Shorten the landscape above the title on phones. |
| `atlantic` | Set the English introduction and invitation low on the cliffs, then stack them over a deeper contrast gradient. |
| `street` | Open the Portuguese school with Paraty to the left and copy to the right. Move the photograph above the title on narrow screens. |
| `portrait` | Pair the introduction with a framed place on the right. Show the place first on compact screens. |
| `passage` | A shallower place photograph leads into narrative chapters. Keep the opening line in the lower part of the image. |
| `letter` | Set the opening voice in a larger serif and keep the invitation close to it as the columns stack. |
| `testimony` | Introduce the testimony with a vertical rule and italic text. Preserve the original reviews below. |
| `dialogue` | Set the prompt opposite a conversational lead. Stack the two in speech order. |
| `studio` | Give a focused course a ruled opening and short numbered sections. Preserve the folio when the column contracts. |
| `steps` | Connect sequential chapters with a line and markers that remain in view at phone widths. |
| `directory` | Lead into filters or a list from a short, inset introduction. Prioritise the first actionable entry. |
| `record` | Set terms and student records in a measured column with a compact heading. Keep the rule at the end of the introduction. |
| `desk` | Bring the form, search or calculator forward. The wide price controls stack into the normal reading order on phones. |

## Rules for extending the library

- Keep focus, form semantics, spacing logic and component anatomy shared; express each school through its token values, verified photography, copy and section rhythm.
- A page brief must name the intended composition, not just its CSS class.
- Prefer square or minimally rounded controls, fine rules and one restrained layer. Avoid generic card grids and ornamental texture packs.
- Test each interactive state with keyboard input, reduced motion and text zoom before it enters the shared library.
- When a component changes, update this catalogue and capture parent, English and Portuguese examples at mobile and desktop widths.
