# Frontend reconstruction audit and implementation path

## Current implementation

- The production frontend is static HTML on Cloudflare Pages. The 513 served pages use `assets/css/site.css` and `assets/js/site.js` as their only stylesheet and browser entry point.
- `assets/css/site.css` contains root-scoped Campus, public and Brand Studio systems plus shared component rules. It is 9,206 lines and contains 129 media queries. Public foundation tokens have moved beside the public base; the final public component-foundation block is still a consolidation target.
- The 513 pages use a substantial set of `data-layout` variants (including `record`, `desk`, `letter`, `steps`, `dialogue`, `portrait`, `directory` and `studio`). These variants are the current page composition API and should be mapped before replacement.
- `assets/js/site.js` is the single browser entry point (3,381 lines). It owns progressive enhancement and several independent features: public intake, Campus interfaces, calendar, downloads and Brand Studio. It has many DOM bindings and network boundaries, so changing its boot order or selectors has cross-feature risk.
- 481 public editorial and marketing pages include the complete shared header and footer in their initial HTML. `partials/site/index.html` is the canonical source; `npm run sync:shell` copies it into page documents, writes translated labels and local destinations, and removes the runtime partial preload. The three Campus pages retain their separate account and sign-in controls.
- `assets/data/pt-br.json`, the shared partial and bilingual page pairs are active architecture. Public requests and protected operational surfaces must retain their existing integrations and access controls.

## Verified defect and change

The terminal public typography rule sized every `summary` inside every `main[data-layout]` as a section heading. That selector included disclosure summaries used for FAQs and other interactions. It now targets `h2` only. The existing component rules continue to own disclosure typography. The fix is in commit `fee49d0b` on `main`.

## Phase 2 progress

- Public navigation is present before JavaScript runs and initializes directly from the document. Campus keeps its isolated asynchronous shell path and fallback controls.
- The unused `data-shell-pending` marker and its CSP-blocked inline error handler have been removed from all 513 pages. The static shell synchronizer and automated check keep the 481 public page copies aligned with the canonical partial.
- Local Chrome renders of the homepage at 1440px and 390px show the loaded shell and existing visual identity. Keyboard and blocked-network interaction checks remain part of this phase.
- The ribbon's successive conflicting overrides have been replaced with one scoped component rule set. The shared edge token now caps the header shell on ultrawide screens and drives page gutters; the homepage uses one section-rhythm token. The global late heading-size overrides were removed so editorial page compositions retain their own type scale.
- Browser rendering at 390px verified the open mobile menu and expanded control state. Rendering at 2560px showed the About page remains centred within the wide container. The announcement initializer also had an undeclared dismissal state that aborted subsequent menu setup; that stale branch is removed and empty announcement sets are guarded.
- Shared public tokens now live at the public foundation instead of the end-of-file correction block. Footer atlas/link sizing and icon rules were moved beside the footer composition, and the detached duplicate footer override section was removed.
- A 1259px screenshot/box measurement found a second inset inside the already gutter-aligned utility bar. Removing it aligns the utility links and account with the logo and booking action. The announcement item's inherited 1rem padding was also removed; its action now shares the same right edge at desktop and 390px.
- With the public JavaScript and partial URL blocked, Chrome confirmed the complete header, footer, menu links and page content remain in the initial English HTML. The Portuguese HTML is translated before deployment, and its navigation initializes without a partial request.

## Reconstruction plan

1. **Map and baseline the current contract.** Inventory each public route's layout variant, content structures, interactive controls, language pair, asset use and loaded behaviour. Capture the existing visual direction at agreed representative widths, including 320/390, tablet, 1280, 1440 and ultrawide; distinguish intentional art direction from defects.
2. **Create stable architecture inside the one stylesheet.** Introduce explicit internal cascade layers for tokens, reset/base, shared shell, public primitives, editorial compositions, Campus, Brand Studio and utilities. Move rules by subsystem without changing their declarations first. Keep Campus and Studio root isolation. Define named shell, wide, reading, gutter, type, spacing, colour, focus and control tokens; make component dimensions use local tokens where they need independent proportions.
3. **Rebuild shared shell contracts.** Document header/announcement/utility/navigation/footer/atlas DOM contracts and their breakpoints. Keep complete shell markup in initial HTML, use JavaScript for menu and announcement enhancement, preserve language destinations and native semantics, and keep Campus's isolated fallback. Remove only duplicate rules proven redundant by rendered comparisons.
4. **Normalize page compositions through representative templates.** Select a parent landing page, a complex school marketing page, a long editorial article, pricing, a form and each operational interface. Replace layout-specific arbitrary dimensions with composition primitives (cover, split, chapter, reading, feature, data/form) while preserving each page's content, photography, credits and distinct layout intent. Maintain bilingual parity.
5. **Roll out in route families.** Apply the proven primitives to matching pages in small batches. For each batch check local links, assets, language pair, interaction state, keyboard focus, overflow and screenshots at narrow, intermediate and wide widths. Keep Campus, payment, intake and private records unchanged unless their own isolated architecture is being migrated.
6. **Remove superseded architecture last.** Search route and component usage before removing selectors, wrappers, tokens or event listeners. Delete old rules only after every dependent page has migrated and screenshot/function checks pass. Retain one CSS file and one JS entry point, with clear internal sections and no cascading rescue layer.

## Completion gates

- No route depends on a retired layout selector or legacy override; all 513 served pages and active dynamic surfaces are accounted for.
- Desktop, mobile and intermediate screenshots preserve the established visual identity and show no clipping, overlap, overflow or lost content.
- Header and page interactions work with mouse, keyboard, touch, reduced motion and script/fetch failure where fallback is promised.
- Bilingual links, canonical/alternate URLs, image credits, privacy controls, forms, Campus permissions and test-mode payment boundaries remain intact.
- `npm test` passes at significant milestones; browser checks cover the interactions and viewports changed in that milestone. Production is checked against `release.json` after deployment.
