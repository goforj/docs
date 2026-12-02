import { createRequire } from 'node:module'
import { readFile, writeFile } from 'node:fs/promises'

const require = createRequire(new URL('../../package.json', import.meta.url))
const { chromium } = require('playwright')
const origin = process.env.SITE_PREVIEW_URL || 'http://127.0.0.1:5190'
const output = new URL('../../public/', import.meta.url)
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage()
  const lab = await readFile(new URL('../../public/logo-lab.html', import.meta.url), 'utf8')
  await page.route(`${origin}/logo-lab.html`, route => route.fulfill({
    contentType: 'text/html',
    body: lab.replace('</script>', `window.__avatarSource = rAvatarTile(1024, P_DARK, {
      seam: true, fill: '#FFFFFF', label: 'GoForj'
    }); </script>`)
  }))
  await page.goto(`${origin}/logo-lab.html`)
  await page.waitForFunction(() => window.__avatarSource)
  const assets = await page.evaluate(async () => {
    const svg = window.__avatarSource.replace(/pg\d+/g, 'x-avatar-glyph')
    const image = new Image()
    image.src = `data:image/svg+xml;base64,${btoa(svg)}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1024
    canvas.getContext('2d').drawImage(image, 0, 0, 1024, 1024)
    return { svg, png: canvas.toDataURL('image/png').split(',')[1] }
  })
  await writeFile(new URL('x-avatar-white.svg', output), `${assets.svg}\n`)
  await writeFile(new URL('x-avatar-white.png', output), Buffer.from(assets.png, 'base64'))
  console.log('Exported white GoForj avatar at 1024 by 1024.')
} finally {
  await browser.close()
}
