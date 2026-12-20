#!/usr/bin/env python3
"""Build the public-site branding implementation register from the brief."""
from csv import DictWriter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "docs/visual-transformation/branding-implementation-register.csv"

GROUPS = {
    "Hero": [
        "Hero brand mark", "Hero eyebrow", "Hero headline", "Hero subheading",
        "Hero slogan", "Hero value proposition", "Hero introduction",
        "Hero photography", "Hero video", "Hero overlay",
        "Hero typography composition", "Hero ornament", "Hero primary CTA",
        "Hero secondary CTA", "Hero trust indicators", "Hero scroll indicator",
        "Hero numbering", "Hero caption", "Hero transition",
    ],
    "Section": [
        "Section eyebrow", "Section heading", "Section subtitle",
        "Section introduction", "Section numbering", "Section identifier",
        "Section ornament", "Section background", "Section border",
        "Section divider", "Section watermark", "Editorial feature",
        "Highlight statement", "Pull quote", "Fact panel", "Statistic band",
        "Feature band", "Institutional band", "CTA band", "Transitional band",
        "Closing statement",
    ],
    "Component": [
        "Buttons", "Text links", "Programme cards", "School cards", "Service cards",
        "Article cards", "Testimonial cards", "Founder cards", "Statistic cards",
        "Feature cards", "Information panels", "Accordion panels", "FAQ components",
        "Tabs", "Tables", "Comparison components", "Timelines", "Carousels",
        "Galleries", "Modal windows", "Tooltips", "Badges", "Tags",
        "Progress indicators", "Pagination", "Notifications", "Loading components",
        "Empty states", "Form components", "Calculators",
    ],
    "Iconography": [
        "Primary icon family", "Navigation icons", "Educational icons",
        "Language icons", "Cultural icons", "Contact icons", "Social icons",
        "Functional icons", "Directional icons", "Trust icons", "Decorative icons",
        "Custom brand icons", "Examination icons", "Status icons",
        "Accessibility icons",
    ],
}

NOT_APPLICABLE = {
    "Hero video": "No approved school video is in the release asset record. Keep the cover photographic and avoid autoplay, bandwidth cost and motion barriers.",
    "Hero scroll indicator": "The cover is followed immediately by route choices or page content. A persistent prompt would repeat the next-step links and add a control with no destination label.",
    "Hero caption": "Photo source and licence are listed on the copyright route and asset register. Add a visible caption only when an approved image fact adds meaning to the page.",
    "Hero trust indicators": "There are no approved guarantees, ratings or trust marks to encode in the cover. Use attributed reviews and source-linked facts in the relevant page sections.",
    "Section subtitle": "The current copy uses a heading followed by a short paragraph. A second subtitle field would duplicate that opening on most pages.",
    "Section eyebrow": "The brief and lead paragraph identify each section. A second, repeated eyebrow would add noise to pages already using numbered folios.",
    "Section watermark": "Decorative text behind reading copy would reduce contrast. The brand mark is confined to the photographic cover.",
    "Fact panel": "No separate reusable fact panel is needed in the current release. Present qualifications, rules and business facts in their source sections, with their original context.",
    "Statistic band": "No cross-site outcome or student-count statistics have been independently approved. The register therefore avoids invented proof points.",
    "Institutional band": "Institutional identity belongs in the page narrative and shared footer. No standalone band is required by current content.",
    "Founder cards": "The founder has a dedicated profile route and attributed review context. A promotional card would flatten that biography into a credential tile.",
    "Statistic cards": "No verified quantitative claims are available for a reusable statistic-card treatment.",
    "Tabs": "Current public tasks work with links, filters and native disclosures. Tabs would duplicate navigation and require additional keyboard state.",
    "Comparison components": "The public pricing content can be read with its existing rate, package and calculator layout. The schools should not be positioned against each other.",
    "Carousels": "Stories, reviews and destinations are available as readable lists. No content needs a carousel or auto-advancing interaction.",
    "Tooltips": "Essential information is shown in text. No function depends on hover-only disclosure.",
    "Badges": "The school has no verified award or accreditation badges in the current release. Course identity stays in headings and navigation.",
    "Pagination": "The current public index and reading routes use direct destination links and filters, not paged result sets.",
    "Cultural icons": "Cultural identity is expressed through specific copy and credited place photography. Avoid generic national or Celtic/Norse symbol packs.",
    "Trust icons": "There are no approved guarantees, ratings or trust marks to encode. Use attributed reviews and source-linked facts as text.",
    "Examination icons": "IELTS and CELPE-Bras are named in text. A separate icon could imply an official examination relationship the school does not claim.",
    "Status icons": "Status messages retain visible words and semantic roles. Colour and an icon are not the only signal.",
    "Accessibility icons": "The public interface uses native controls, labels and focus indicators. The unused accessibility glyph is not presented as an accessibility feature.",
}

LOCATIONS = {
    "Hero": "Public bilingual page covers using `.front`, `.mast`, `.rubric`, `.lead`, `.actions` and `.plate` (route family inventory in page-direction-register.csv).",
    "Section": "Public bilingual sections using `.chapter`, `.folio`, `.prose`, `.voice`, `.reader`, `.pathways` and `.finish`.",
    "Component": "Only routes containing the named live component; route families are listed in component-catalogue.md and page-direction-register.csv.",
    "Iconography": "Shared masthead/menu and utility controls, plus route-specific service, booking, review and information interfaces when an icon has a real task.",
}

IMPLEMENTATIONS = {
    "Modal windows": "EdBot uses a native labelled dialog opened exclusively from the floating dock. Escape or close restores focus to its button.",
    "Hero brand mark": "`.at-logo` plus the restrained cover signature in `.prospect .front::after` (`navigation.css`).",
    "Hero eyebrow": "`.rubric` in both reading languages; the shared line accent is restored in `navigation.css`.",
    "Hero headline": "One semantic `h1` in `.front`; Bodoni Moda display face and responsive wrap rules.",
    "Hero subheading": "The short visitor-facing `.lead p` beneath the page title.",
    "Hero slogan": "The approved “Education. Culture. Discovery.” signature on the parent opening and shared footer.",
    "Hero value proposition": "Page-specific `.lead p`, with no new outcomes or credentials added.",
    "Hero introduction": "Page-specific `.lead p`; one concise opening that leads into the route choices or detail.",
    "Hero photography": "Local `.plate` images use responsive source candidates. The 50 Letters from Brazil routes choose a cleared place photograph only where its subject supports the story; the rest use a text-led cover. Sources and licences are recorded on the copyright route.",
    "Hero numbering": "`.story-folio` numbers the 50 Letters from Brazil covers from 01 / 50 to 50 / 50. The paired English and Brazilian Portuguese editions keep the same sequence.",
    "Hero overlay": "School-token scrims in `navigation.css` with separate parent, English and Portuguese values.",
    "Hero typography composition": "Bodoni Moda display, Cormorant Garamond headings and Source Sans 3 reading text through local font faces.",
    "Hero ornament": "A subdued ASH-TRA logo signature and one hairline rubric rule; no cultural motif pack.",
    "Hero primary CTA": "`.invitation` links with visible focus, hover and active states.",
    "Hero secondary CTA": "A second `.invitation` is used where two real routes are equally relevant, including the parent home.",
    "Hero trust indicators": "Attributed review and verified institutional information appear on relevant routes; no rating or statistic badge is added.",
    "Hero transition": "`.pathways` and route-specific next links lead from the cover into the page.",
    "Section eyebrow": "The `.folio` is the section’s subject marker; route-specific section introductions supply context where needed.",
    "Section heading": "Semantic `.chapter h2` levels with editorial width and school-specific accent tokens.",
    "Section introduction": "The first `.prose` paragraph explains the heading in concrete visitor-facing language.",
    "Section numbering": "Two-digit `.folio` values already present in numbered chapter sequences.",
    "Section identifier": "Stable section anchors and `data-content-id` markers from the current release.",
    "Section ornament": "The folio rule, hairline borders and restrained image frame identify sections without obscuring copy.",
    "Section background": "Theme surface, low-contrast section wash and a separate treatment for photograph chapters.",
    "Section border": "Fine school-tinted rules separate chapters, image features and the closing action.",
    "Section divider": "Existing `.chapter` and `.reader-end` rules provide reading rhythm and preserve page hierarchy.",
    "Editorial feature": "`.feature` routes and photographic `.chapter` sections; blog articles keep their own editorial dispatch layout.",
    "Highlight statement": "Large heading and closing destination styles emphasize existing copy, without adding claims.",
    "Pull quote": "Semantic `.voice blockquote` with an oversized opening mark and visible attribution.",
    "Feature band": "Photographic chapter treatment on pages that already have a relevant, credited image.",
    "CTA band": "`.finish` and `.destination` form a low-contrast, school-tinted closing invitation.",
    "Transitional band": "`.pathways` and `.quick-route` organize the next relevant destinations.",
    "Closing statement": "The final `.destination` sentence stays route-specific and links to the appropriate next step.",
    "Buttons": "Shared `.invitation`, `.at-action`, form and calendar controls with focus, active, disabled and reduced-motion rules.",
    "Text links": "Underlined-on-focus/hover route links, readable labels and directional CSS marks; links remain native anchors.",
    "Programme cards": "Programme destinations use `.service` or `.results` rows where available; no parallel card system is introduced.",
    "School cards": "The parent opening uses the two `.choice` school destinations with each school’s image and palette.",
    "Service cards": "`.service` rows pair the service name with existing explanatory copy and a directional icon.",
    "Article cards": "Blog and search result entries use `.results` and index links with topic and title hierarchy.",
    "Testimonial cards": "`.voice` and review figures preserve the submitted quote and attribution as semantic content.",
    "Feature cards": "The page’s feature chapters use open layouts and images rather than repeated boxed cards.",
    "Information panels": "Existing `.lab`, `.notice` and study-information panels are styled as task-specific surfaces.",
    "Accordion panels": "Native `details/summary` disclosures retain keyboard behavior and visible open state.",
    "FAQ components": "FAQ routes use labelled question groups and native details, with direct contact routes after answers.",
    "Tables": "Pricing, schedule and policy tables keep semantic headers and responsive overflow behavior.",
    "Timelines": "`.chronology` uses numbered chapter sequence, rule and date hierarchy.",
    "Galleries": "The media route presents static, credited media; it does not auto-advance or hide controls.",
    "Tags": "Article category labels and filters retain text, clear focus and visible selected values.",
    "Progress indicators": "Article reading progress uses the semantic `progress#reading-progress` element.",
    "Notifications": "`.at-alert` and form status outputs retain named controls and readable message text.",
    "Loading components": "No separate loader is needed: existing forms show status text and disabled states. A decorative spinner would add no information.",
    "Empty states": "Search/review result text stays visible in its live region when a filter has no matches.",
    "Form components": "The approved school intake form keeps labels, validation, draft review and receipt states.",
    "Calculators": "The pricing calculator uses the central rate source and a live output; prices remain on the designated pricing route.",
    "Primary icon family": "Small consistent line icons from the locally stored Lucide-derived set; use is task-led.",
    "Navigation icons": "A CSS line chevron identifies native menu disclosure state; the reading-language control retains its flag SVG.",
    "Educational icons": "Book, exam and learning marks remain available in the local Lucide-derived set for relevant service entries.",
    "Language icons": "The flag SVG identifies reading-language switch; language names remain visible text in the menu.",
    "Contact icons": "The WhatsApp brand icon is paired with a visible accessible name; email remains a text link.",
    "Social icons": "The existing WhatsApp icon remains an outbound contact link with a labelled destination.",
    "Functional icons": "The help and back-to-top controls use small local line SVGs with labelled buttons.",
    "Directional icons": "CSS chevrons, the open menu arrow and `arrow-up.svg` share a restrained line weight.",
    "Decorative icons": "The existing brand mark appears once as a low-opacity cover signature and is hidden from assistive technology.",
    "Custom brand icons": "The owned ASH-TRA logo mark serves the shared header and restrained cover signature.",
}

ASSETS = {
    "Hero": "Local brand mark, `/media/edition` licensed fonts, current credited `/media` photography; no new video asset.",
    "Section": "Existing local fonts, route images and semantic HTML; no decorative texture dependency.",
    "Component": "Shared local CSS/JS and current route HTML; `/assets/data/pricing.json` for pricing.",
    "Iconography": "`/assets/icons/*.svg`, the inline Brazilian/Irish flag SVGs and the ASH-TRA logo mark.",
}

def status(name):
    if name in NOT_APPLICABLE:
        return "Not used by design"
    if name in IMPLEMENTATIONS:
        return "Integrated in the active site"
    return "Existing where relevant; no standalone variant"

def actual(name, category):
    if name in NOT_APPLICABLE:
        return "None in this release. " + NOT_APPLICABLE[name]
    if name == "Hero brand mark":
        return "All current public routes: shared `.at-logo` plus every photographic `.front` cover."
    if name == "Hero video":
        return "None in this release. " + NOT_APPLICABLE[name]
    if name in {"Buttons", "Text links", "Notifications", "Navigation icons", "Functional icons", "Directional icons"}:
        return "Shared header, footer and route UI wherever the component is present; both English and Brazilian Portuguese editions."
    if name == "Calculators":
        return "`/pricing/` and `/pt-br/pricing/`."
    if name == "Progress indicators":
        return "Public journal/article reading routes in both languages."
    if name == "School cards":
        return "`/` and `/pt-br/`."
    if name in {"Educational icons", "Language icons", "Contact icons", "Social icons", "Primary icon family"}:
        return "Shared interactive utility controls and relevant service/contact interfaces; no icon-only meaning."
    if name == "Hero photography":
        return "Public bilingual covers; the 50 story choices and text-only exceptions are recorded in `project002/story-art-direction.json`."
    if name == "Hero numbering":
        return "All 50 Letters from Brazil stories in both languages, using `.story-folio` and the shared editorial cover rules."
    return LOCATIONS[category]

def verification(name):
    if name in NOT_APPLICABLE:
        return "Route inventory and live markup reviewed; no artificial control or content added."
    if name == "Hero numbering":
        return "Desktop/mobile English and Portuguese story-cover captures reviewed; registry verifies all 50 paired folios and their order."
    if name == "Hero photography":
        return "Photo-led and text-led story covers reviewed at desktop/mobile; the registry verifies each mapped image and no-photo exception."
    return "Chromium visual review on parent, English and Portuguese representative pages; route-wide checks recorded in mission-tracker.md."

def build():
    rows = []
    for category, names in GROUPS.items():
        for name in names:
            if name in NOT_APPLICABLE:
                purpose = NOT_APPLICABLE[name]
                creative = "Intentionally omitted where the current content and visitor task do not support it."
                visual = "No public component or asset."
                variants = "None; do not fabricate a placeholder."
                relationship = "Keeps the shared school system factual, quiet and accessible."
                implementation = "Not applicable in the current public route inventory."
                assets = "None."
                responsive = "No layout because no control or content is presented."
                accessibility = "Avoids redundant, misleading or inaccessible decoration."
            else:
                purpose = name.removeprefix("Hero ").removeprefix("Section ").removeprefix("Primary ").removeprefix("Custom ").removeprefix("Decorative ")
                purpose = f"Help visitors understand or use {purpose.lower()} within the page’s reading or decision path."
                creative = IMPLEMENTATIONS.get(name, f"Use the existing {name.lower()} only when supported by real page content.")
                visual = "Editorial type, warm foil accent, fine rules, deep themed surfaces and square control edges."
                variants = "Parent plum/brass; English pine/oak; Portuguese coastal blue/sunlit brass; mobile layout follows content order."
                relationship = "Shared component anatomy and type system; school expression comes from verified colour, copy and imagery."
                implementation = IMPLEMENTATIONS.get(name, "Existing semantic route markup and shared component CSS; see component-catalogue.md.")
                assets = ASSETS[category]
                responsive = "Fluid type and spacing; one-column reflow where needed; touch targets at least 44px; no horizontal scroll target."
                accessibility = "Native HTML, visible keyboard focus, readable text, named controls and reduced-motion support where interactive."
            rows.append({
                "category": category,
                "element": name,
                "purpose": purpose,
                "creative_definition": creative,
                "visual_identity": visual,
                "available_variants": variants,
                "brand_relationship": relationship,
                "reusable_implementation": implementation,
                "associated_assets": assets,
                "appropriate_locations": LOCATIONS[category],
                "actual_locations": actual(name, category),
                "responsive_behaviour": responsive,
                "accessibility_considerations": accessibility,
                "implementation_status": status(name),
                "verification_status": verification(name),
            })
    assert len(rows) == 85, f"Expected all 85 listed elements; got {len(rows)}"
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT.open("w", encoding="utf-8", newline="") as file:
        writer = DictWriter(file, fieldnames=rows[0].keys(), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    print(f"Wrote {len(rows)} implementation records to {OUTPUT.relative_to(ROOT)}")

if __name__ == "__main__":
    build()
