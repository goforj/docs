import { createRequire } from 'node:module'
import { readFile, writeFile } from 'node:fs/promises'

const require = createRequire(new URL('../docs/package.json', import.meta.url))
const { chromium } = require('playwright')
const origin = process.env.SITE_PREVIEW_URL || 'http://127.0.0.1:5190'
const output = new URL('../docs/public/', import.meta.url)
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage()
  const lab = await readFile(new URL('../docs/public/logo-lab.html', import.meta.url), 'utf8')
  await page.route(`${origin}/logo-lab.html`, route => route.fulfill({
    contentType: 'text/html',
    body: lab.replace('</script>', `window.__siteIconSource = {
      tile: rTile(128, P_DARK, { seam: true, fill: '#FFFFFF', label: 'GoForj' }),
      square: rAvatarTile(128, P_DARK, { seam: true, fill: '#FFFFFF', label: 'GoForj' }),
      navDark: rSeamCut(128, P_DARK, { fill: '#FFFFFF', label: 'GoForj' }),
      navLight: rSeamCut(128, P_LIGHT, { label: 'GoForj' })
    }; </script>`)
  }))
  await page.goto(`${origin}/logo-lab.html`)
  await page.waitForFunction(() => window.__siteIconSource)
  const assets = await page.evaluate(async () => {
    const { tile, square, navDark, navLight } = window.__siteIconSource
    // Stable IDs make repeated exports identical even if the lab adds more previews.
    const normalize = svg => svg.replace(/(?:pg|sc)\d+/g, 'site-glyph')
    const rasterize = async (svg, size) => {
      const image = new Image()
      image.src = `data:image/svg+xml;base64,${btoa(svg)}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      canvas.getContext('2d').drawImage(image, 0, 0, size, size)
      return canvas.toDataURL('image/png').split(',')[1]
    }
    const png = {}
    for (const size of [16, 32, 48, 96, 180, 192, 512]) png[size] = await rasterize(tile, size)
    const maskable = {}
    for (const size of [192, 512]) maskable[size] = await rasterize(square, size)
    return { svg: normalize(tile), navDark: normalize(navDark), navLight: normalize(navLight), png, maskable }
  })
  for (const name of ['favicon-tile.svg', 'favicon.svg']) await writeFile(new URL(name, output), `${assets.svg}\n`)
  await writeFile(new URL('logo-nav-dark.svg', output), `${assets.navDark}\n`)
  await writeFile(new URL('logo-nav-light.svg', output), `${assets.navLight}\n`)
  const files = {
    'favicon-16.png': 16, 'favicon-32.png': 32, 'favicon-tile-32.png': 32,
    'favicon-96x96.png': 96, 'favicon.png': 96, 'icon-tile.png': 192,
    'apple-touch-icon.png': 180, 'web-app-manifest-192x192.png': 192,
    'web-app-manifest-512x512.png': 512
  }
  for (const [name, size] of Object.entries(files)) await writeFile(new URL(name, output), Buffer.from(assets.png[size], 'base64'))
  for (const size of [192, 512]) await writeFile(new URL(`web-app-manifest-maskable-${size}x${size}.png`, output), Buffer.from(assets.maskable[size], 'base64'))
  const sizes = [16, 32, 48]
  const images = sizes.map(size => Buffer.from(assets.png[size], 'base64'))
  const header = Buffer.alloc(6 + sizes.length * 16)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(sizes.length, 4)
  let offset = header.length
  sizes.forEach((size, index) => {
    const entry = 6 + index * 16
    header[entry] = header[entry + 1] = size
    header.writeUInt16LE(1, entry + 4)
    header.writeUInt16LE(32, entry + 6)
    header.writeUInt32LE(images[index].length, entry + 8)
    header.writeUInt32LE(offset, entry + 12)
    offset += images[index].length
  })
  for (const name of ['favicon-tile.ico', 'favicon.ico']) await writeFile(new URL(name, output), Buffer.concat([header, ...images]))
  console.log('Generated white-on-orange site icons from Logo Lab.')
} finally {
  await browser.close()
}
