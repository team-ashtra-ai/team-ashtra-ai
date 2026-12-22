# Historical visual transformation mission

> This earlier design brief is retained as creative history. Its implementation and completion claims are superseded by the active repository architecture in [the frontend reconstruction record](../FRONTEND-RECONSTRUCTION.md) and the rules in [AGENTS.md](../../AGENTS.md). Do not use old generated-build paths or CSS/JavaScript filenames below as implementation instructions.

**Project 002 | Codex implementation brief | Phases 0–15**

## Mission

Transform ASH-TRA into an internationally competitive digital educational institution with distinctive visual identity, sophisticated editorial design, immersive cultural storytelling, outstanding usability and a coherent brand ecosystem. Combine the sophistication of a prestigious university, the editorial quality of a cultural publication, the photography of a premium travel platform and the functionality of a modern educational business. The result must look authored and art-directed, not template-generated.

Act as creative director, art director, brand strategist, editorial designer, UX/UI specialist, frontend architect, typography specialist, motion designer, photography director, accessibility specialist, conversion strategist and performance engineer. Implement the mission in the repository; do not stop at recommendations or documentation.

## Brand ecosystem

- **ASH-TRA parent — A World of Knowledge:** intellectual curiosity, international education, timeless academic credibility. Palette: #17141C, #292330, #503D4D, #89768D, #C5A574, #E8DFCF, #F2EDE4.
- **ASH-TRA English — Atlantic Heritage:** Irish, Celtic, Atlantic and Hiberno-Norse heritage, landscapes, literature, historic architecture and scholarly traditions. Palette: #111D19, #1B3027, #304D3E, #71876A, #BE9266, #DDD8C8, #EFEEE4.
- **ASH-TRA Portuguese — Brazilian Vitality:** biodiversity, mountains, historic cities, architecture, cultural discovery and belonging. Reconcile its palette with approved project documentation.

Share structural DNA without creating identical templates with different colours. Approximate creative balance: educational professionalism 35%, cinematic editorial design 25%, cultural discovery 20%, digital interaction 15%, ornamentation 5%.

## Non-negotiable creative standards

Avoid generic AI or SaaS aesthetics, repetitive three-card grids, identical section structures, excessive rounded containers and pills, generic purple-blue gradients, glassmorphism, gratuitous shadows, stock photographs of smiling students, purposeless ornament, excessive animation and carousels, repetitive centred headings, predictable alternating image-text sections, uniform section heights and excessive symmetry. Never publish fabricated testimonials, qualifications, awards or institutional claims, or unintended placeholders.

Prioritise distinctive editorial compositions, sophisticated typography, intentional asymmetry, cinematic photography, architectural alignment, purposeful negative space, strong hierarchy, refined colour relationships, controlled visual density, layered compositions, authentic cultural references, restrained ornament, meaningful interactions, memorable visual moments, clear conversion paths and exceptional mobile experiences. Every page must feel intentionally designed.

## Phase 0 — Discovery and creative audit

- **0.1 Repository audit:** Inspect existing architecture, design documentation, briefs, CSS, JavaScript, components, assets, routes and production configuration. Identify strengths, duplication, inconsistencies, debt and incomplete implementation. Preserve functioning systems.
- **0.2 Visual baseline:** Capture representative mobile, tablet and desktop screenshots. Evaluate brand consistency, typography, layout, hierarchy, photography, navigation, accessibility, responsiveness, interaction, conversion and generic patterns.
- **0.3 Creative research:** Study exceptional editorial sites, cultural institutions, museums, universities and premium travel publications. Build an internal reference library of applicable principles; do not copy proprietary assets or layouts.
- **0.4 Roadmap:** Establish a dependency-aware plan and persistent tracker of progress, decisions, blockers, evidence and remaining work.

**Exit:** Existing implementation understood, baseline documented and coherent transformation strategy established.

## Phase 1 — Page structure, content and navigation

- **1.1 Page architecture:** Reconcile all approved briefs, existing routes and the planned page inventory. Every required page must exist, have a purpose and belong to the correct brand. Resolve duplication and obsolete routes with appropriate redirects.
- **1.2 Editorial content:** Write complete, persuasive, human-centred content from hero to final CTA. Address prospective students rather than describing sections. Use eyebrows, headings, introductions, contextual links, genuine trust elements and conversion opportunities.
- **1.3 Navigation:** Implement promotional/announcement utility bar, secondary utility navigation with login, search and language switching, primary navigation, mega menus, contextual school navigation, breadcrumbs, mobile navigation and comprehensive footer. Use concise labels and meaningful hierarchy; prioritise resources in the footer.
- **1.4 Validation:** Check internal and external links, canonical URLs, redirects, breadcrumbs, metadata, structured data and conversion journeys. Complete English content before translations unless instructed otherwise.

**Exit:** Every approved page is structurally complete, meaningful, discoverable, connected and ready for art direction.

## Phase 2 — Master design bible

- **2.1 Consolidation:** Reconcile existing design documents into one authoritative system; resolve contradictions and preserve approved decisions.
- **2.2 Specifications:** Cover brand architecture, art direction, colour, typography, photography, illustration, iconography, textures, patterns, ornamentation, CSS, JavaScript, motion, components, compositions, responsive design, accessibility, editorial presentation, page art direction, asset management and visual QA.
- **2.3 Boundaries:** Document approved examples, anti-patterns, acceptable variation and brand-specific characteristics.
- **2.4 Traceability:** Connect every important design decision to tokens, styles, components, assets or implementation rules. The bible must govern the actual website.

**Exit:** A coherent, implementable and authoritative design system.

## Phase 3 — Design tokens and CSS architecture

- **3.1 Tokens:** Centralise primitive and semantic colours, themes, typography, font sizes and weights, line heights, tracking, spacing, containers, grids, borders, radii, shadows, opacity, gradients, layering, z-index, motion duration and easing, responsive behaviour and interactive states. Avoid unnecessary hardcoded values.
- **3.2 CSS architecture:** Separate foundations, tokens, reset/base, typography, themes, layout, surfaces, components, compositions, effects, motion, utilities, responsive behaviour and accessibility. Adapt to the existing stack; avoid unnecessary frameworks.
- **3.3 Theming:** Implement three identities through shared semantic tokens while allowing distinct surfaces, typography treatments, ornamentation, imagery and compositions.
- **3.4 Foundations:** Establish consistent container widths, alignment, grids, vertical rhythm, spacing scales and surface relationships, supporting structured and intentionally asymmetric layouts.

**Exit:** Maintainable CSS expresses all three visual identities coherently.

## Phase 4 — Typography and editorial design

- **4.1 Fonts:** Select compatible editorial serif and contemporary sans-serif families, with restrained accents if justified. Evaluate licensing, performance, multilingual characters and readability.
- **4.2 Hierarchy:** Define display headings, H1–H6, eyebrows, introductions, body, quotations, captions, footnotes, navigation, buttons, forms, statistics, labels, articles and metadata.
- **4.3 Responsive typography:** Use fluid sizing with sensible bounds, line lengths, wrapping, line height, tracking and spacing.
- **4.4 Editorial refinement:** Develop selective treatments for pull quotes, numbered chapters, highlighted phrases, introductory paragraphs and metadata. Avoid making every heading oversized or decorative.

**Exit:** Typography communicates a premium institutional identity even without photography.

## Phase 5 — Component library

- **5.1 Inventory:** Audit components, consolidate duplication and establish reusable primitives and meaningful variants.
- **5.2 Interface:** Buttons, links, navigation, mega menus, search, breadcrumbs, forms, inputs, alerts, tabs, accordions, dialogues, tooltips, loading and validation states, pagination and footers.
- **5.3 Editorial:** Cinematic and editorial heroes, galleries, feature stories, quotations, captions, cultural discoveries, editorial lists, timelines, statistics, maps, illustrations, article previews, chapter introductions and dividers.
- **5.4 Educational/commercial:** Course presentations, pathways, pricing, comparisons, testimonials, profiles, qualifications, FAQs, enquiry forms, booking and conversion sections.
- **5.5 States:** Document responsive behaviour, accessibility, interaction states, brand variants and permitted configurations. Create an internal component showcase.

**Exit:** Flexible reusable components support the entire website without imposing repetitive layouts.

## Phase 6 — Composition and layout library

- **6.1 Vocabulary:** Develop approximately 30–50 useful patterns, or a justified alternative: cinematic full-width, asymmetric editorial, magazine mosaics, split-screen, overlapping photography, layered text and images, editorial indices, horizontal discovery, immersive quotations, full-bleed and framed photography, architectural grids, offset columns, chapter storytelling, timelines, cultural galleries, portrait-led and text-led features, minimal information and dramatic conversion sections.
- **6.2 Variants:** Meaningfully vary alignment, image placement, grids, density, backgrounds, intensity, aspect ratios, typography, decoration and responsive behaviour. Do not inflate counts with superficial variants.
- **6.3 Rhythm:** Alternate immersive, informational, editorial, quiet and conversion sections; allow breathing space and visual emphasis.
- **6.4 Repetition:** Analyse adjacent sections and related pages. Avoid repeated heroes, grids, cards or CTAs unless justified.

**Exit:** Genuinely different visual narratives within one coherent system.

## Phase 7 — Individual page art direction

- **7.1 Classification:** Classify every page by audience, purpose, narrative, importance and conversion objective: institutional, school, course, service, cultural, editorial, legal or functional.
- **7.2 Creative briefs:** For every public page define audience, visitor intention, emotional and commercial objectives, narrative progression, hero concept, typography, section compositions, imagery, colour relationships, rhythm, decoration, interaction, mobile requirements and final conversion.
- **7.3 Flagships:** Prioritise parent and school homepages and principal services. Explore alternatives and select the strongest based on rendered quality and usability.
- **7.4 Application:** Apply page-specific direction across the complete approved inventory. Related pages may share structure but must have appropriate storytelling and imagery.

**Exit:** Every page has deliberate visual identity and narrative, not merely a generic inherited template.

## Phase 8 — Asset inventory and asset bible

- **8.1 Audit:** Identify approved, missing, duplicate, unused, low-quality, inconsistent, incorrectly sized, unlicensed and placeholder assets.
- **8.2 Taxonomy:** Organise shared, parent, English, Portuguese, page-specific and section-specific assets, including photography, illustration, icons, logos, fonts, textures, patterns, ornaments, portraits, video, documents and social graphics.
- **8.3 Manifest:** Record unique ID, brand, page, section, purpose, filename, path, subject, art direction, grading, aspect ratio, dimensions, responsive variants, focal point, text-safe area, alt text, licensing/provenance, optimisation and implementation status in machine-readable form.
- **8.4 Placeholders:** Use dimensionally correct black placeholders with deterministic page-section-chronological filenames when final assets are unavailable. Replacement should not require redesign or unnecessary reference changes.

**Exit:** Every required asset is identified, organised, specified and traceable.

## Phase 9 — Photographic and graphical asset production

- **9.1 Direction:** Define brand-specific subject matter, composition, perspective, lighting, contrast, grading, atmosphere, depth of field, authenticity, focal points, negative space, cropping and editorial sequencing.
- **9.2 Photography:** Source or generate landscapes, architecture, historic locations, heritage, natural environments, botanical details, academic objects, literature, art, educational environments and textures. Human imagery must use approved professional photographs of Ashlyn. Do not fabricate students, staff, facilities, affiliations or evidence of real events. Do not present generated real-place imagery as documentary photography.
- **9.3 Graphics:** Develop coherent icons, illustrations, maps, engravings, linework, botanical and cultural motifs, geometric patterns, textures, ornaments and data visualisations.
- **9.4 Preparation:** Produce appropriate desktop, tablet and mobile crops; use modern formats, responsive delivery, intrinsic dimensions and compression.
- **9.5 Implementation:** Replace placeholders with approved final assets, review them in context and verify rights before publication. If asset generation or sourcing is unavailable, record the blocker rather than falsely marking completion.

**Exit:** Distinctive, optimised, rights-cleared asset library with no unresolved public-facing placeholders.

## Phase 10 — Visual layering and decorative refinement

- **10.1 Surfaces:** Develop solid colours, tonal variations, subtle gradients, paper and stone textures, grain, organic patterns and photographic backgrounds.
- **10.2 Layering:** Create depth through imagery, typography, graphics, overlays, framing and details; maintain readability and responsiveness.
- **10.3 Ornament:** Develop restrained brand-specific cultural and historical references without stereotypes.
- **10.4 Micro-design:** Refine borders, dividers, framing, captions, icon alignment, typography, buttons and section transitions; remove unnecessary decoration.

**Exit:** Rich, refined and professionally finished without clutter.

## Phase 11 — JavaScript, motion and interaction

- **11.1 Architecture:** Use maintainable interaction patterns, native browser capabilities and CSS where sufficient; JavaScript for state and coordination.
- **11.2 Motion language:** Define timing, easing, distance, intensity and brand-appropriate characteristics.
- **11.3 Meaningful motion:** Selectively implement editorial text and image reveals, hover states, decorative lines, subtle image movement, controlled parallax, galleries, mega menus, expandable content, learning pathways, contextual navigation, statistics and scroll progress.
- **11.4 Functional polish:** Refine search, navigation, forms, booking, login and menus.
- **11.5 Accessibility:** Respect reduced motion, avoid scroll hijacking and hover-only controls, minimise JavaScript, and preserve core content when nonessential animation fails.

**Exit:** Sophisticated, lively, fast and accessible interactions.

## Phase 12 — Mobile-first art direction

- **12.1 Independent compositions:** Reconsider image placement, narrative order, hierarchy, density and interaction rather than compressing desktop layouts.
- **12.2 Imagery:** Implement mobile crops, focal points and aspect ratios.
- **12.3 Navigation and conversion:** Refine menus, utilities, search, forms, CTAs and booking for touch, readability and efficiency.
- **12.4 Cross-device:** Test 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920px widths and wider displays where appropriate; landscape, zoom, long text, keyboard and varying device capabilities.

**Exit:** Mobile experiences feel independently art-directed and as sophisticated as desktop.

## Phase 13 — Visual regression and technical quality

- **13.1 Visual testing:** Establish browser-automated screenshots of representative pages, components and states at multiple widths; maintain approved baselines.
- **13.2 Compatibility:** Test Chromium, Firefox and WebKit; resolve layout, typography, image and interaction issues.
- **13.3 Accessibility:** Target WCAG 2.2 AA with automated and manual checks of keyboard, focus, contrast, semantics, forms and reduced motion.
- **13.4 Performance:** Optimise images, fonts, CSS, JS, rendering, caching, lazy loading, stability and critical resources. Target LCP ≤2.5s, INP ≤200ms, CLS ≤0.1; distinguish lab from field results.
- **13.5 Functional regression:** Verify navigation, forms, email, authentication, booking, payments, analytics, security, SEO and administration.

**Exit:** Demonstrable visual, technical, accessibility and performance quality.

## Phase 14 — Page-by-page editorial and visual review

- **14.1 Inspection:** Review every public page rendered on desktop and mobile, including relevant interactive states. Do not rely solely on source or automated tests.
- **14.2 Editorial:** Assess clarity, human tone, narrative, student relevance, credibility, headings, links, trust, conversion and factual accuracy.
- **14.3 Visual:** Assess first impression, brand, composition, typography, imagery, colour, alignment, spacing, rhythm, restraint, originality, responsiveness and interaction.
- **14.4 Generic detection:** Explicitly identify template-like sections and redesign weak compositions rather than merely adjusting colours or spacing.
- **14.5 Consistency:** Evaluate transitions between pages and brands as one coherent experience.

**Exit:** Every page individually reviewed; deficiencies corrected or explicitly documented.

## Phase 15 — Final polish, production and governance

- **15.1 Creative review:** Evaluate as an independent senior creative director; implement meaningful final refinements.
- **15.2 Readiness:** Validate approved pages, assets, styles, scripts, integrations and functionality. Remove unintended placeholders, debug elements, broken references and obsolete implementation files.
- **15.3 Deployment:** Follow main-only repository and deployment governance with recoverability and release checks. Do not expose secrets or weaken security.
- **15.4 Verification:** Inspect the deployed website and verify critical routes, forms, navigation, responsive layouts, assets, performance and functionality; correct deployment issues.
- **15.5 Governance:** Maintain documentation, tokens, component references, manifests and visual baselines for future pages, assets, translations and interactions.

**Exit:** Deployed, visually outstanding, reliable and maintainable website.

## Visual quality assessment

Score applicable pages using the following proposed weights (total 100):

| Criterion | Weight |
|---|---:|
| Originality and distinctive art direction | 15 |
| Composition and visual storytelling | 15 |
| Photography and graphical assets | 15 |
| Typography and editorial hierarchy | 10 |
| Brand identity and coherence | 10 |
| Responsive and mobile experience | 10 |
| Usability and conversion | 10 |
| Accessibility | 5 |
| Motion and interaction | 5 |
| Visual refinement and detail | 5 |

Target 90/100 or higher, with flagship pages held to an even higher standard. Self-assigned scores are not objective proof; support them with screenshots, test results, observations and improvements. Critical accessibility, security, factual accuracy or functional failures prevent acceptance regardless of score.

## Existing business and technical requirements

Preserve the parent and both schools; IELTS and CELPE-Bras only; ASH-TRA institutional identity and Ashlyn or Ash teacher identity; approved pricing and availability; genuine approved testimonials; booking and administrative architecture; Resend exclusively for email (no FormSubmit or Formspree); security, authentication and anti-spam controls; existing Supabase, Cloudflare and Stripe architecture; production data; SEO and structured data; main-only repository policy. Do not activate real financial transactions without authorisation. Consult authoritative project documentation before assuming unclear requirements.

## Execution methodology

Execute autonomously through phases and milestones. For each milestone: inspect, establish outcome, make creative and technical decisions, implement, inspect rendered results, test, correct weaknesses, record evidence, commit validated work and update the persistent tracker. Parallelise independent work where appropriate without conflicting writes. Avoid unnecessary rewrites of functioning systems. Continue until applicable criteria are met or a genuine blocker requires founder intervention. Do not conceal incomplete work or mark milestones complete without evidence.

## Persistent project records

Maintain the master design bible, brand specifications, tokens, CSS and JS architecture, component and composition catalogues, page art direction register, asset bible and machine-readable manifest, page completion register, visual assessments, screenshots, accessibility and performance results, regression baselines, decision log, milestone tracker, known issues and deployment records. Keep them aligned with actual implementation.

## Final definition of success

ASH-TRA should feel like entering a distinctive international educational and cultural institution with its own visual universe. Visitors should perceive professionalism, intellectual depth, cultural authenticity, trustworthiness, creative sophistication, educational expertise, attention to detail and a welcoming path towards becoming a student.

The website must remain visually impressive without animation, distinctive without photography and usable on small mobile devices. Quality must come from the integration of typography, composition, imagery, colour, interaction, content and functionality—not one visual effect. Optimise for the complete experience, not the number of pages, components or assets produced. The result must feel authored, art-directed, culturally grounded, professionally engineered and unmistakably ASH-TRA.
