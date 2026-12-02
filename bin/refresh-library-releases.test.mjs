import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, copyFileSync, rmSync, readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

// fixture copies only the feed publisher inputs, without generated library pages.
function fixture(t) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'goforj-release-feed-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const file of ['bin/refresh-library-releases.mjs', 'docs/.vitepress/library-release-feed.mjs', 'docs/.vitepress/data/library-releases.json']) {
    const target = path.join(root, file)
    mkdirSync(path.dirname(target), { recursive: true })
    copyFileSync(new URL(`../${file}`, import.meta.url), target)
  }
  return root
}

test('feed publishing uses the complete inventory without requiring generated pages', t => {
  const root = fixture(t)
  const data = path.join(root, 'docs/.vitepress/data/library-releases.json')
  const original = readFileSync(data, 'utf8')
  const count = Object.keys(JSON.parse(original)).length
  const output = execFileSync(process.execPath, ['bin/refresh-library-releases.mjs', '--feed', '--offline'], { cwd: root, encoding: 'utf8' })
  assert.match(output, new RegExp(`Verified ${count} library release records; updated 0`))
  assert.equal(readFileSync(data, 'utf8'), original)
})

test('feed publishing rejects modes that would edit sibling READMEs or generated pages', t => {
  const root = fixture(t)
  for (const mode of ['--readmes', '--docs']) {
    assert.throws(() => execFileSync(process.execPath, ['bin/refresh-library-releases.mjs', '--feed', '--offline', mode], { cwd: root, stdio: 'pipe' }), error => {
      assert.match(error.stderr.toString(), /--feed cannot update README files/)
      return true
    })
  }
})
