import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pages = path.join(root, 'docs/libraries')
const output = path.join(root, 'docs/public/assets/library-marks')
const temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'goforj-library-marks-'))
const manifest = {}
await fs.mkdir(output, { recursive: true })
try {
  for (const name of (await fs.readdir(pages)).filter(name => name.endsWith('.md') && name !== 'index.md').sort()) {
    const source = await fs.readFile(path.join(pages, name), 'utf8')
    const url = source.match(/<img[^>]+src="(https:\/\/raw\.githubusercontent\.com\/goforj\/[^\"]+)"/)?.[1]
    // Libraries without their own artwork retain the catalog's site-icon fallback.
    if (!url) {
      console.log(`Skipped ${name} (no original library artwork)`)
      continue
    }
    const response = await fetch(url)
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`)
    const bytes = Buffer.from(await response.arrayBuffer())
    const input = path.join(temporary, name + '.png')
    const target = name.replace(/\.md$/, '.webp')
    await fs.writeFile(input, bytes)
    // Keep the README artwork intact; only its delivery size and encoding change.
    execFileSync('cwebp', ['-quiet', '-resize', '192', '0', '-q', '86', '-alpha_q', '100', '-metadata', 'none', input, '-o', path.join(output, target)])
    if (!bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
      throw new Error(`Expected original PNG artwork: ${url}`)
    }
    const headerTarget = name.replace(/\.md$/, '.header.webp')
    execFileSync('cwebp', ['-quiet', '-resize', '600', '0', '-q', '90', '-alpha_q', '100', '-metadata', 'none', input, '-o', path.join(output, headerTarget)])
    manifest[target] = {
      source: url,
      sourceSha256: createHash('sha256').update(bytes).digest('hex'),
      width: bytes.readUInt32BE(16),
      height: bytes.readUInt32BE(20),
      header: `/assets/library-marks/${headerTarget}`
    }
    console.log(target)
  }
  await fs.writeFile(path.join(output, 'sources.json'), JSON.stringify(manifest, null, 2) + '\n')
} finally {
  await fs.rm(temporary, { recursive: true, force: true })
}
