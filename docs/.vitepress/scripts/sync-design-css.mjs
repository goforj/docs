/*
  Copies the live theme stylesheet next to the standalone design system page.

  The point of the design system page is that its swatches and plane readouts
  are computed from the ACTUAL tokens the site runs on, not from a table of
  hexes someone typed. To do that from a standalone file in public/, the file
  needs to be able to link the real stylesheet — and public/ is served flat,
  so the theme CSS has to be copied in.

  Version the stylesheet URL with a hash of the CSS so the standalone page
  loads the new styles immediately after a deployment.

  Runs on predev and prebuild. If it ever fails, the page will render without
  the theme and the failure is obvious rather than silent.
*/
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const src = resolve(here, '../theme/custom.css')
const dest = resolve(here, '../../public/design-system.css')
const page = resolve(here, '../../public/design-system.html')
const css = readFileSync(src)
const revision = createHash('sha256').update(css).digest('hex').slice(0, 12)
const html = readFileSync(page, 'utf8')
const stylesheetLink = /href="\/design-system\.css(?:\?v=[a-f0-9]+)?"/
if (!stylesheetLink.test(html)) throw new Error('Missing design-system.css link in design-system.html')

const updatedHtml = html.replace(stylesheetLink, `href="/design-system.css?v=${revision}"`)

mkdirSync(dirname(dest), { recursive: true })
writeFileSync(dest, css)
if (updatedHtml !== html) writeFileSync(page, updatedHtml)
console.log(`[design-system] synced public/design-system.css?v=${revision}`)
