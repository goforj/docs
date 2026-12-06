# Foundry Social Artwork

## Scope and Ownership

Use this workflow for GoForj link previews, Twitter/X profile banners, and the static Foundry capture they share. These are browser-rendered compositions of existing Three.js artwork, not AI-generated images. Preserve the live hero and its original counterpart unless the user requests changes to them.

The canonical capture command lives in `docs/.vitepress/scripts/capture-social-previews.mjs`. Edit the composition or scene source, then regenerate its PNG exports. Do not patch the exported images by hand.

## Sources and Exports

Paths below are relative to the repository root.

| Surface | Authoritative source | Export or route |
| --- | --- | --- |
| Foundry scene | `docs/.vitepress/theme/components/goforj-foundry-scene.js`, `GoForjHeroFoundry.vue` | `/hero-foundry` |
| Shared transparent artwork | Capture script with `--refresh-art` | `docs/public/assets/foundry-social.png`, 3000 by 2490 |
| Social preview | `docs/.vitepress/theme/components/SitePreview.vue` | `/site-preview`; `docs/public/assets/goforj-og-20261204-light.png`, 2400 by 1260 |
| Performance preview | `docs/.vitepress/theme/components/PerformancePreview.vue`, recorded `performance-stats.json` | `/performance-preview`; `docs/public/assets/goforj-performance-og-20261205-goravel-logo-light.png`, 2400 by 1260 |
| Profile banner | `docs/public/twitter-banner.html` | `docs/public/twitter-banner.png`, 3000 by 1000 |
| Comparison page | `docs/public/social-preview-comparison.html` | `/social-preview-comparison.html` |

The social preview uses a 1200 by 630 CSS viewport captured at device scale factor 2. Its larger physical export is deliberate: a 1200px PNG looked soft when enlarged. The banner uses a 1500 by 500 CSS viewport at device scale factor 2, exporting 3000 by 1000 pixels with the same composition and aspect ratio. Keep both exports at 2x so fine illustration edges and text have enough detail on high-density displays. The shared artwork is rendered directly at high resolution rather than enlarged from a smaller screenshot.

## Capture

Start the docs development server from `docs/` using `npm run dev`. Its default port is 5190. If another task owns that server, use a free port with `./node_modules/.bin/vitepress dev . --port 5193` from `docs/` and pass that origin explicitly below.

From the repository root:

```bash
node docs/.vitepress/scripts/capture-social-previews.mjs http://localhost:5190
```

This regenerates the two composed exports using the existing transparent artwork. When the illustration itself changed or needs a sharper capture:

```bash
node docs/.vitepress/scripts/capture-social-previews.mjs http://localhost:5190 --refresh-art
```

To regenerate only the shared link preview, run:

```bash
node docs/.vitepress/scripts/capture-social-previews.mjs http://localhost:5190 --preview
```

To regenerate only the performance page's preview, without changing the shared preview or banner:

```bash
node docs/.vitepress/scripts/capture-social-previews.mjs http://localhost:5190 --performance
```

This composition uses original library logos, Foundry typography and colors, and the recorded HTTP URL-ID workload. Its bars use a linear scale and show the same median timings as the page. After refreshing benchmark data, regenerate this export too. The performance page sets its own `ogImage`, alt text, and dimensions in `docs/performance.md`; update those and the capture output together when changing its filename. Keep this dedicated image separate from library-logo previews and the global site fallback. Retain earlier performance exports so existing shared image URLs remain available.

The refresh step loads `/hero-foundry`, selects reduced motion for a stable scene, renders it at 3000 by 2490, and captures transparency before composing the preview and banner. Playwright and Chrome must be available. The script waits for scene readiness, canvas dimensions, image decoding, and fonts.

## Visual Decisions to Preserve

- Keep the full board inside the frame with breathing room on the top, right, and bottom. Negative offsets previously cropped the right edge of the social preview.
- Keep the tagline left and the Foundry illustration right with a clear gap. Judge the composition at its intended display size as well as at full export resolution.
- Preserve the thin orange logo, white neon bevel, and steady glow. Do not alter live materials or bloom just to adjust a static composition.
- Capture actual alpha transparency, including the light bloom. A screenshot with the page background baked in produces a visible rectangular tint.
- Hide the navbar, controls, labels, and CSS pseudo-elements during the artwork capture. An element screenshot still includes other elements painted over it; the fixed navbar previously appeared inside the exported artwork.
- Use a flat white background for the site and performance link previews. Their compositions stay independent of the reader's theme. The profile banner has its own palette.
- The docs reading backdrop is a separate asset, `docs/public/assets/foundry-docs-background.png`, controlled by `.VPDoc.has-sidebar .content-container::before` in `custom.css`. A social-artwork update does not require changing that backdrop.

## Metadata and Cache Refresh

A dated export filename avoids reusing an old cached social image URL. If changing the filename or dimensions, update all consumers together:

- capture outputs in `capture-social-previews.mjs`
- the default `socialImage` and fallback dimensions in `docs/.vitepress/config.mts`
- `ogImage`, `ogImageWidth`, and `ogImageHeight` in `docs/index.md`, `docs/starter-kits.md`, and `docs/libraries/index.md`
- the comparison page and the export paths documented here

The homepage, Starter Kits, and Library Catalog set their preview images in frontmatter. Update those entries whenever you change the shared `socialImage` export.

## Preserve Originals

Keep these existing originals intact, alongside the Foundry versions:

- `GoForjHeroStack.vue` and `/hero-original`
- `SitePreviewOriginal.vue` and `/site-preview-original`
- `docs/public/assets/goforj-og-20260731.png`
- `docs/public/assets/goforj-og-20261016.png`, the earlier dark Foundry preview
- `docs/public/twitter-banner-original.html` and `twitter-banner-original.png`

Do not recapture or overwrite the preserved originals as part of an ordinary Foundry revision. The comparison page shows both generations side by side.

## Verification and Delivery

Open the comparison page and inspect the actual exported PNGs. Confirm transparency in the source artwork, no navbar or controls, full-board framing, clear text, and correct physical dimensions. Check the original preview route still renders.

Run `npm run build` from `docs/`, then inspect the Open Graph and Twitter metadata for the homepage, Starter Kits, and Library Catalog. The built-link and search audits run through the normal build hooks. Report any unrelated build blocker rather than silently treating a partial build as a complete pass.

Local capture does not publish the assets, deploy the site, or upload a banner to a social account. Carry out those actions only within the user's requested scope. Report which files were prepared and whether they are committed, deployed, or uploaded.

## Logo Lab Avatar Downloads

The logo lab at `/logo-lab` is maintained in `docs/public/logo-lab.html`. Its Tile and Avatar tile cards provide **GitHub dark PNG 460** and **GitHub light PNG 460** downloads. These render the current preview's vector artwork at 460 by 460 pixels, using supersampling before reduction, and preserve the selected glyph size, palette and seams. Tile retains its rounded corners; Avatar tile is full bleed for platform cropping.

The preset matches the avatar dimensions observed from GitHub during the November 2026 image-quality investigation. GitHub can still process uploads and serve smaller variants; matching this size reduces the need to resize but does not guarantee unchanged pixels. Upload the complete image without zooming or recropping. The existing SVG, 1024px avatar and Alt-click PNG exports remain available.

When changing these controls, use an isolated browser to download both palettes from both cards. Check the actual PNG dimensions, alpha behavior, smooth edges and slider changes. Also check an existing Alt-click export. Preserve the frozen mark geometry and generate images through the vector renderer rather than editing exported rasters.

## Library Release Posts

Library posts can use a focused code comparison instead of the Foundry scene.
The source lives in `docs/public/social-posts/<name>.html`, with a `.social-post`
root at 1200 by 1050 CSS pixels. Use the live design-system CSS, its display/body/mono
fonts, and the original library logo. Preserve the logo file unchanged.

Capture a post without regenerating the site preview or banner:

```bash
node docs/.vitepress/scripts/capture-social-previews.mjs http://localhost:5190 --post=wire-v1.3.0
```

This launches a separate headless browser, waits for fonts and images, and exports
`docs/public/social-posts/wire-v1.3.0.png` at 2400 by 2100. Inspect the complete
export and a 375px-wide rendering before attaching it. Keep post copy, source
links, schedule, and alt text in `ai/social-posts.md`.

## X White Avatar

The GoForj X account is `@goforjdev`: https://x.com/goforjdev. Its white avatar
uses the Logo Lab `rAvatarTile` renderer with `seam: true`, `fill: '#FFFFFF'`,
and the default 0.58 glyph safe zone. The orange background is a full square,
so X supplies the circular mask without a second rounded tile edge.

Regenerate from the repository root while the docs server is running:

```bash
node docs/.vitepress/scripts/export-x-avatar.mjs
```

The script exports `docs/public/x-avatar-white.svg` and the 1024 by 1024
`docs/public/x-avatar-white.png`. Set `SITE_PREVIEW_URL` to select a different
local docs origin. It launches an isolated browser and renders the current
Logo Lab vector source without changing the lab or existing site icons.

Uploaded the PNG to the verified GoForj account on 2026-12-01 (America/Chicago),
with the complete image and no additional zoom. Checked circular crops at
180px and 48px, then reloaded the live profile and confirmed the new avatar.
The verified served image is
https://pbs.twimg.com/profile_images/2127919594845224960/u67GrQMW_400x400.jpg.
This update changed only the avatar. The profile banner and posts were untouched.
