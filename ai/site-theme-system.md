# Site Theme System

## Purpose

This file maps the visual layer of the docs site so future sessions can extend it without rediscovering structure, tokens, or hard-won gotchas. It covers the custom VitePress theme: landing page, docs view, search, 404, motion system, and analytics.

Read this before editing `docs/.vitepress/theme/custom.css` or `docs/.vitepress/theme/index.js`.

For the latest landing and starter showcase decisions, screenshot capture workflow, code-panel visibility fixes, and favicon exports, read the [2026-10-08 site refresh handoff](handoffs/2026-10-08-site-refresh.md). Its dated notes supersede older descriptions below where the implementation has changed.

## File Map

- `docs/.vitepress/theme/custom.css` - all theme styling (~3700 lines). Landing (`gf-home-*`), starter kit page (`gf-starter-*`), docs view refinements, code variants, search, 404, lightbox, banner.
- `docs/.vitepress/theme/starter-kits.css` - starter showcase rails, static hero preview, frontend choices, account and settings grids. Loaded after the landing stylesheet.
- `docs/.vitepress/theme/home.css` - landing-only connected panels, code explorer, starter-kit preview, and responsive overrides. Imported after `custom.css`; uses the existing theme tokens in both color modes.
- `docs/.vitepress/theme/index.js` - theme entry. Layout slots (preview banner, 404, motion/code pickers), lightbox, mermaid, outline/sidebar auto-scroll, hash-offset settle passes, page-enter replay, banner height measurement.
- `docs/.vitepress/theme/components/` - `GoForjHeroStack.vue` (isometric forge hero), `StarterKitHeroScreens.vue` (static dashboard preview with dimensions reserved before load), `MotionPicker.vue`, `CodeVariantPicker.vue`, `ApiIndexJump.vue`, `LibraryRepoHeader.vue`.
- `docs/index.md` - landing page sections and inline `<script setup>` (swap toggle, count-ups, section analytics).

## Landing Page Story

The public beta badge uses the `nav-bar-content-before` slot so its link is a sibling of the logo link. VitePress places both title slots inside its logo anchor; adding a link there creates invalid nested anchors and a visible position change during hydration. Verify navbar changes with JavaScript disabled as well as after hydration.

Use 4px corners on compact text badges. The Public Beta badge uses accent text and a thin neutral border on the navbar surface. Terminal previews use round status dots beside plain text labels.

The homepage, Starter Kits, Performance, Library Catalog, and Blog open in light mode when the reader has no saved theme. Framework guides, reference pages, and individual library docs follow the system color preference. A choice made with the appearance switch or the D shortcut applies across the site. Update `docs/.vitepress/theme-preference.mjs` when adding a marketing section so the first paint and client-side navigation use the same default.

In light mode, the page canvas, documentation sidebar, and code backgrounds are white. Use borders to separate cards and code blocks. Reserve pale gray for secondary surfaces such as callouts and hover states.

Keep the primary sequence: forge hero, code explorer, starter kits, development and Lighthouse, capabilities and evidence, then getting started. The full first-run transcript is optional; multi-app guidance belongs alongside deployment. Use the same primary action label, `Get started`, throughout.

The hero uses a static 48px background grid, masked toward the forge and away from the copy. Keep it low contrast in both color modes and behind the content.

Keep section rails and product screenshot frames square. Use thin, square borders for benchmark panels, category tiles, and homepage capability cards. Use 14px outer corners on configuration panels, frontend choices, and statistics. Give homepage example tabs square frames and mark the selected example with an accent along the bottom edge. Configuration selectors use inset pills with a visible keyboard focus ring. Configuration examples use a filename header and a single column of monospace lines, with the environment selector and startup explanation beside the panel. Avoid spreading code assignments into a dashboard-style grid.

The runtime section uses `RuntimeTopology.vue` to switch between one process containing all runtimes and separate process boundaries for HTTP, workers, schedules, and an illustrative custom Runtime. Label the custom Runtime as wired by the user and leave its CLI command user-defined. Keep source commands inside their process boundaries. The shared service node represents code, not shared in-memory state between processes. `ProjectAppsDiagram.vue` shows shared Go packages feeding independent Apps, each with its own wiring, source command, build command, and standalone binary. Framework and runtime icons use original outlined blocks that echo the forge, with brand marks from the existing icon subset.

The starter-kit preview shows sign-in, dashboard, and profile surfaces together in a static grid with minimal bordered panels and no browser chrome. Sign-in leads the reading order and uses a close crop; no screenshot is hidden behind a selector. The preview uses screenshots from `docs/assets/starter-kits/`. Import assets used by dynamic Vue bindings so VitePress includes their hashed production files.

All 20 starter-kit screenshots were refreshed on 2026-10-07 from a newly rendered Vue starter with auth and the component library enabled, using the GoForj checkout at `9e6dc6fb`. The generator and app were built from current source in an isolated `/tmp` project. The app used SQLite, memory cache, local storage, log mail, and HTTP port 5194. A subsequent copy pass replaced generator terminology in the Vue, React, and templ + htmx templates with direct application language. Dashboard, profile, component overview, navigation, and command-menu screenshots were recaptured from a fresh SQLite app after rebuilding the Vue frontend. Full-screen images use a 1496 by 938 viewport at 2x resolution; account detail images are browser crops. The password-reset confirmation was captured after submitting the real form, and the invite dialog and command palette were opened through the UI. Refresh the complete set from a fresh rendered app when starter templates change, including images used by `/starter-kits` and `StarterKitHeroScreens.vue`.

The homepage and Lighthouse guide use `LighthouseImage.vue` to select captures from `docs/assets/lighthouse/` that match the site theme. Refresh the light and dark pairs together from a generated App running in an isolated temporary directory. The dashboard uses a 1280 by 848 viewport at 2x. The request inspector uses 1280 by 800 at 2x.

The sample App uses SQLite, memory cache, local storage, a workerpool queue, in-process events, log mail, and the Metrics component. Populate the request inspector with actual traffic from a disposable account and select `GET /api/v1/auth/sessions`. Its timeline shows cache calls, a SQLite query, and the HTTP exchange. Capture the app with sample data and use the UI theme switch for each pair.

## Starter Showcase

Use a flat white canvas for light-mode showcases. Rails and panel borders separate the sections.

Render theme-dependent screenshots with VitePress's `VPImage` so the initial page theme selects the visible image before hydration. Use lazy loading for both variants and high fetch priority for the hero screenshot.

`docs/starter-kits.md` shares the landing page's full-width rails, square orange intersection markers, and square screenshot frames. Hero and component screenshots extend below their blocks and clip at the following rail. `StarterKitOptions.vue` lists rendering choices once and copies the documented `forj new` command. Keep account screenshots captioned as Vue previews, and preserve the distinction between Vue/React authentication and the templ account pages.

`docs/observability.md` uses the same frame. Capture the bundled Grafana dashboard previews in `docs/assets/grafana/` as matching light and dark WebP pairs at 2160 by 1290 pixels, with a pinned 15-minute range. Use that range for the walkthrough. Expand a database span in Tempo, open the matching application log in Loki, and widen the Query Shape column in the Database dashboard to show readable SQL.

Refresh the captures from an isolated Uptime Gopher project with the Grafana profile, MariaDB, and Redis queues. Seed 1,000 monitor targets on a local HTTP fixture. Vary probe latency and status in two windows, and use the app's monitoring, favicon, sign-in, and password recovery routes to generate traffic. Keep a Lighthouse console connected for Inspect publishing metrics. Use the log mail driver with a disposable account. Check the captured range in each backend before refreshing the images.

## Social Artwork

Read [Foundry Social Artwork](social-artwork.md) before updating link previews or profile banners. It owns the source/export map, capture commands, resolution and transparency requirements, preserved originals, and metadata consumers. `SitePreview.vue` and `public/twitter-banner.html` compose the current Foundry artwork; `/social-preview-comparison.html` shows it beside the originals.

## Article Page Actions

The `doc-before` layout slot floats the article controls to the right of the title. `PageActions.vue` supplies the copy button and menu. On library pages, a compact GitHub link shares the same space. At widths of 360 pixels or less, the two controls stack to give the title more room. On narrow screens, the copy label remains accessible and the button shows its icon. The menu supports arrow keys, Home, End, Escape, outside clicks, and focus dismissal.

Individual Markdown exports live at `/markdown/<public-page-path>.md`, including rewritten library routes such as `/markdown/web.md` and section indexes such as `/markdown/apps/index.md`. The VitePress configuration generates these files during `buildEnd` and serves them through development middleware. `page-markdown.mjs` strips frontmatter and page scripts/styles while preserving fenced examples. Release tokens resolve before export. Update the source Markdown or generator, never the built exports.

ChatGPT and Claude links prefill a prompt containing the public canonical URL and Markdown URL. They rely on the external assistant to retrieve the published page. Local clipboard and Markdown viewing work before deployment. Clipboard writes use a promised `ClipboardItem` where available to preserve Safari's user-gesture requirement, with visible success and failure feedback. Run `npm run test:page-markdown` for focused export checks.

## Critical Scoping Rule

The home layout (`layout: home`) ALSO renders markdown inside `.vp-doc`. Any rule written against bare `.vp-doc` leaks onto the landing page. All docs-content styling (tables, link underlines) must be scoped to `.VPDoc .vp-doc ...`, which only the docs layout has.

Stricter still: showcase-style pages (Starter Kits, blog) use the docs layout WITHOUT a sidebar and carry their own display headings, so `.VPDoc` scoping is not enough for heading decorations. The h1 ember accent and the h2/hr gradient hairlines are scoped to `.VPDoc.has-sidebar`, which matches article pages only. Both leaks happened and were caught by the user: bare `.vp-doc` hairlines appeared on the landing page, then `.VPDoc`-scoped hairlines appeared on the Starter Kits closing section. Default to `.VPDoc.has-sidebar` for anything decorating prose headings.

## Design Tokens (informal, used by convention)

- Ember orange accent: `rgba(255, 154, 96, ...)` - kickers, h1 accent rule, hash-landing glow, code-group active tab, 404 rule. The forge identity color. Use sparingly.
- Indigo brand: `rgba(106, 125, 255, ...)` and `rgba(126, 146, 255, ...)` - primary buttons, selection, search highlights, TOC marker, link underlines, hover states.
- Hairline neutral: `rgba(148, 163, 204, 0.10-0.30)` - borders, dividers.
- Gradient hairline pattern: `linear-gradient(90deg, rgba(148,163,204,0.30), rgba(148,163,204,0.03))` applied via `border-image: ... 1` on h2/hr/footer rules. Left-weighted fade, used everywhere a flat rule would appear.
- Kicker pattern: uppercase, `font-size ~0.68-0.72rem`, `letter-spacing 0.12-0.16em`, muted or ember.
- Standard ease: `cubic-bezier(0.22, 1, 0.36, 1)` for entrances; `0.15-0.2s ease` for hovers.

## Motion System

Three states via `MotionPicker.vue`: Auto (follow OS), On (force), Reduced (force off). Stored in localStorage `goforjMotion`, applied as `data-gf-motion="on|reduced"` on `<html>` (absent = auto). Early-applied by an inline head script in `config.mts` to avoid flash.

Every animation/transform must be gated with this exact CSS pattern:

```css
@media (prefers-reduced-motion: no-preference) {
    html:not([data-gf-motion='reduced']) .thing { animation: ...; }
}
html[data-gf-motion='on'] .thing { animation: ...; }
```

(For transforms-on-hover, the inverse pattern: reset `transform: none` under `[data-gf-motion='reduced']` and under `reduce` + `:not([data-gf-motion='on'])`.)

In JS, check motion at call time (`isMotionReduced()` style helpers), never cache at mount.

Non-moving fades (opacity-only) are acceptable under reduced motion; translations and scaling are not.

## Docs View Refinements (three polish rounds, all verified live)

1. Title accent (52px ember rule under h1), gradient hairlines (h2/hr), page-enter fade+rise (`gf-doc-enter`), TOC glow marker + kicker title, sidebar hover nudge, code block top sheen.
2. Prev/next pager cards with arrow nudge, hash-landing ember glow (`.gf-hash-glow`, fired from `flashHashTarget()` on hashchange / mount / route change), indigo `::selection`, slim scrollbars, header-anchor fade, link underline offset shift, table polish (hairline frame, kicker th, row hover instead of zebra).
3. Search modal (`--vp-local-search-*` vars + `.VPLocalSearchBox` rules), custom 404 (`not-found` Layout slot in index.js, `gf-notfound__*` classes), code-group tabs (ember active bar, joined block), `::: details` disclosure (rotating chevron, gated content fade). Code groups and details are unused in content as of this writing - styled ahead of need.

## Page-Enter Replay Gotcha

`replayDocEnter()` restarts the `gf-doc-enter` animation by removing the class, forcing reflow (`void document.body.offsetHeight`), and re-adding it SYNCHRONOUSLY. Do not move the re-add into `requestAnimationFrame`: rAF never fires in background tabs and the class stays off. Same reason `StarterKitHeroScreens.vue` waits for image load then double-rAFs only for the initial reveal (page is foreground on load).

## Hash Offset Machinery

The sticky docs preview banner (`.gf-docs-preview-banner`, sticky below nav) must be accounted for in scroll offsets or hash targets hide behind it:

- `stickyOffset()` in index.js includes the banner's `getBoundingClientRect().bottom`.
- `updateBannerOffsetVar()` measures banner height into `--gf-banner-height` on `<html>` (on mount + resize); headings use `scroll-margin-top: calc(var(--vp-nav-height) + var(--gf-banner-height) + 16px)` for native anchor jumps (refresh, search navigation).
- Settle passes (`scheduleHashSettlePasses`) verify and correct alignment at 320/560/840/1200ms.

If the banner is ever removed, delete all three pieces together.

## Analytics (GA4, prod only)

`track()` helpers check `window.gtag` presence at call time (gtag only injected in prod via `GA_MEASUREMENT_ID`). Events: `section_view` (landing sections, IntersectionObserver with tall-section handling), `swap_toggle`, `install_copy` (hero chip), `forge_strike` (hero block click). Analytics observers are registered BEFORE the motion gate in `docs/index.md` onMounted so reduced-motion users still get tracked.

## Code Variant System

16 code block themes via `data-gf-code-variant` on `<html>`, localStorage `goforjCodeVariant`, default `ink`. Each variant defines `--gf-code-*` vars consumed by `.vp-doc div[class*='language-']` rules. Picker hidden on mobile (`.gf-code-variant-picker { display: none }` at <=640px).

## Working Practices (hard-won)

- `custom.css` is too large for full Read-tool loads and has been edited by parallel sessions: edit via exact-string replace (python) and verify the anchor string exists first.
- Verify visually in the user's live tab (he keeps one open, often in device emulation). HMR wipes injected styles/iframes between calls.
- Screenshots of a background tab can capture stale paints (full blank frames) and CSS animations pause while not rendering; confirm with computed-style JS probes before declaring a bug.
- MiniSearch duplicate-ID HMR overlay appears after long dev sessions; needs a dev-server restart, Escape dismisses per occurrence.
- Writing style for site copy: regular dashes only (no em dashes), no terminal periods on display headings, kickers uppercase, one quip max. See `ai/tone.md` and `ai/docs-style-guide.md`.

## Known Risks

- `docs/assets/starter-kits/*` screenshots are tracked in git and available to production builds.
- Landing page and docs share `.vp-doc`; re-read the Critical Scoping Rule before adding any content-element rule.

The development section uses `DevTerminalPreview.vue` with the result fully visible, without replay or an expandable transcript. Its preparation and App startup output was captured from the local framework CLI on 2026-10-07 in a fresh `/tmp` App using templ + htmx, SQLite, memory cache, workerpool, inproc events, local storage, and log mail. The isolated capture port 5196 is displayed as the default 3000; measured durations are capture details, not performance guarantees. The running App returned `{"status":"ok"}` from `/-/health`.

Landing preview frames use a single subtle border without an orange outer halo. Code and environment panels share the compact file-tab header. The Lighthouse screenshot uses its own navigation without an additional marketing title bar. Terminal grouping rails span the line spacing continuously while preserving the captured transcript text.

The landing code section updates its description, benefits, guide link, and copyable commands with the selected example. Scaffold examples use the relevant make command; cache, storage, and mail show configuration values, and testing shows the package test command. Model scaffolding explains that its table must already exist. Its job, subscriber, schedule, and command examples retain the current make-template contracts with photo workflow logic added. The controller receives the concrete photo service. Testing uses `webtest.NewContext` with an explicitly App-owned test fixture helper that seeds photo 42; no HTTP server is required. Ten example tabs use a minimal grid with an ember-colored active indicator. Code frames size to their content without stretching to the copy column; long snippets scroll inside a bounded code panel and reset to the top on selection.

The starter kits showcase follows the landing page's thin preview borders, full section rails and square markers, restrained ember backgrounds, framework block icons, and compact command wrappers. Its hero leads with sign-in and layers a dashboard behind it, clipped at the page frame and the next section. The three first-party kits have individual cards; bringing an existing frontend remains a separate guide link. `forj new` and `forj dev` are individually copyable, with development run from the new project.

## Library Directory

The Libraries overview is an install-first directory. The package mark and title sit alongside the description, badges, and documented install command. Put the command below the badges, or link the module guide when installation depends on the driver. Published Go compatibility, coverage, and test evidence appear before the inline driver badges. Reuse badge values and graphics from the library summary and omit unpublished measurements. Search matches driver names and highlights their badges. Names and summaries live in `docs/libraries/index.md`, so search, page exports, and browsing without JavaScript share the same content. Library titles link directly to documentation.

`library-metadata.data.js` derives install commands and driver names from the library reference pages. `library-catalog.mjs` handles Markdown and HTML driver tables and excludes explicitly planned backends without excluding supported drivers whose notes mention deferred features. Keep capability comparisons in each library's driver matrix.

Release badges belong to each library repository. Its `.github/scripts/release-badges.mjs` reads its own public GitHub releases and root module tags; `.github/workflows/release-badges.yml` publishes `release.json` on that repository's `release-badges` branch after releases, root version tags, or a daily reconciliation. Drafts and tag-only versions do not count as releases. A repository with tags but no releases labels the version as a tag. The README and its authoritative template reference Shields images backed by that repository-owned feed. Generate library pages from those READMEs, then run `node bin/generate-library-badge-dimensions.mjs`. The catalog reuses the exact image URLs, including release badges. Do not maintain separate release counts, synthesize badges, or fetch a shared docs-owned release feed in the browser. The former shared feed branch remains only for older cached badge URLs; its publisher is retired.

Library READMEs include a centered navigation paragraph below the branding and badges, using four short section links separated by middle dots. Curate the links for the library: use Quick Start, Drivers, Behavior, Examples, Performance, and API when those sections exist; use the actual entry points for tools such as Atlas and Wire. Link to real README headings rather than inventing sections for consistency. Keep this region between `goforj:navigation` markers, update authoritative README templates where present, regenerate, and check every target. The site imports this navigation from the repository rather than maintaining its own version.

Run `node bin/generate-library-marks.mjs` with `cwebp` installed to refresh the 192-pixel WebP exports. The script reads the original artwork URLs from the generated library pages and records their source hashes in `docs/public/assets/library-marks/sources.json`. Keep the original artwork intact; the directory exports only change delivery size and encoding.


### White site icon (December 2026)

The browser favicon, touch icon, and installed app icons use the white GoForj glyph on the orange tile. The navbar uses the same rounded orange tile with the white mark in both themes (`favicon-tile.svg`). Bare navbar variants remain available as `logo-nav-dark.svg` and `logo-nav-light.svg`. The canonical drawing remains in `docs/public/logo-lab.html`; `bin/generate-site-icons.mjs` exports it with `fill: '#FFFFFF'` rather than changing the lab's other variants.

With the local preview running, regenerate from the repository root:

```sh
node bin/generate-site-icons.mjs
```

Set `SITE_PREVIEW_URL` if the preview uses a different origin. The exporter generates SVG, PNG, and multi-size ICO assets, including legacy favicon fallbacks. Maskable app icons use the lab's square avatar tile with its safe zone. When changing the artwork, update `faviconVersion` in the VitePress config and the icon query versions in `site.webmanifest`. Inspect the result at 16, 32, and 48 pixels against light and dark backgrounds.
