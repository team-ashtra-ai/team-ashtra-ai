# Master navigation reconciliation

The source is [ASH-TRA-Master-Navigation.md](ASH-TRA-Master-Navigation.md). It contains 227 distinct route strings plus `/`, for 228 route entries. The founder confirmed that route labels may serve as concise page briefs. [The route register](project002-navigation-reconciliation.csv) therefore records route labels and source groups as well as destination status. [The machine-readable config](../content/project002/navigation.json) drives the shared header and grouped footer, rendered by `scripts/render_shared_chrome.py`.

## Local disposition

- 95 routes resolve to concise noindex draft/preview pages: 88 were generated from the supplied labels and school/navigation context, and 7 were existing noindex drafts.
- 8 routes are existing candidate pages; 11 exact master paths redirect to preserved canonical routes.
- 50 routes are held because they require unverified claims, permissions, live functionality or a founder policy decision.
- 48 student, portal and transaction routes remain private/contextual.
- 14 public learning-material routes are excluded.
- 2 unsupported examination routes are excluded.

The 95 drafts are review copy, not approved production SEO content. They avoid invented schedules, fees, qualifications, teacher biographies, outcomes or official examination services. Unverified awards, accreditation, partnerships, testimonials, delivery formats, scholarships, booking availability and similar routes remain hidden. The route register also keeps student and transaction paths out of public navigation.

The shared header uses one configurable, dismissible, scheduled announcement, a school switcher, utility links and the primary menus. Native disclosures support keyboard and touch use; Escape closes open menus and arrow keys move through menu links. The footer renders the source directory by its section groups. The calculator exposes only the approved rate fields through generated [public pricing data](../assets/data/pricing.json); internal business-fact notes are not fetched by the browser.

The current Portuguese school and English-school candidate pages avoid unresolved Portuguese programme schedules and add-on charges. Those details and a native-language review remain release gates. See [future private Campus](future-private-campus.md) for the non-public outline; teaching materials are not placed in public static assets.
