import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { libraryProofBadges } from '../docs/.vitepress/library-catalog.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pages = path.join(root, 'docs/libraries')
const output = path.join(root, 'docs/.vitepress/data/library-badge-dimensions.json')
const urls = new Set()
for (const filename of (await fs.readdir(pages)).filter(name => name.endsWith('.md'))) {
  const source = await fs.readFile(path.join(pages, filename), 'utf8')
  for (const badge of libraryProofBadges(source)) if (badge.image) urls.add(badge.image)
}
const dimensions = {}
const failures = []
await Promise.all([...urls].sort().map(async url => {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(20000) })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const source = await response.text()
    const svg = source.match(/<svg\b[^>]*>/i)?.[0] || ''
    const width = Number(svg.match(/\bwidth="([\d.]+)(?:px)?"/)?.[1])
    const height = Number(svg.match(/\bheight="([\d.]+)(?:px)?"/)?.[1])
    if (!(width > 0 && height > 0)) throw new Error('Missing SVG dimensions')
    dimensions[url] = { width, height }
  } catch (error) {
    failures.push(`${url}: ${error.message}`)
  }
}))
if (failures.length) throw new Error(failures.join('\n'))
await fs.writeFile(output, JSON.stringify(Object.fromEntries(Object.entries(dimensions).sort()), null, 2) + '\n')
console.log(`Measured ${urls.size} library badge images.`)
