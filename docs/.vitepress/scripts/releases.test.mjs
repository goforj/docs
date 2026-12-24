import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { releaseIndex, matching, inRange, compareVersion } from '../releases.mjs'

function page(version, fields = {}) {
  return {
    url: '/versions/releases/' + version,
    src: '## Typed Queue Jobs\nRun forj queue:work',
    frontmatter: {
      title: version + ' · Worker lifecycle', description: 'Run a worker.', go: '1.26.0',
      date: '2026-10-01', provenance: 'release', category: 'Features', ...fields
    }
  }
}

const releases = releaseIndex([page('v0.9.0'), page('v0.11.0', {
  go: '1.27.0', impact: 'Code', action: 'Update callers.', breaking: true, libraries: ['Queue']
}), page('v0.10.0', { go: '1.27.0', date: '2026-09-01' })])

test('upgrade range skips the installed version and records each Go increase once', () => {
  const range = inRange(releases, 'v0.9.0', 'v0.10.0')
  assert.deepEqual(range.map(r => r.version), ['v0.10.0'])
  assert.equal(range[0].compiler, '1.27.0')
  assert.equal(releases[0].compiler, '')
  assert.deepEqual(inRange(releases, 'v0.10.0', 'v0.9.0'), [])
})

test('combine command search with impact and library filters', () => {
  assert.equal(matching(releases, 'QUEUE:work update', 'Breaking changes', 'Queue').length, 1)
  assert.equal(matching(releases, '', 'Upgrade steps', '').length, 2)
  assert.equal(matching(releases, '', 'Fixes', 'Queue').length, 0)
  assert.ok(releases[0].anchors.includes('typed-queue-jobs'))
})

test('require paired migration instructions, evidence labels and preview text', () => {
  for (const fields of [{ breaking: true }, { impact: 'Code' }, { preview: 'demo' },
    { measurement: '32 ms' }, { provenance: 'guess' }, { go: 'latest' }]) {
    assert.throws(() => releaseIndex([page('v0.9.0', fields)]), /Check release metadata/)
  }
})

test('the current tag has a release page and each recording has a still', () => {
  const dir = new URL('../../versions/releases/', import.meta.url)
  const { latest } = JSON.parse(readFileSync(new URL('../data/release.json', import.meta.url)))
  const tags = readdirSync(dir).filter(f => f.endsWith('.md')).map(f => f.slice(0, -3))
  assert.equal(tags.sort(compareVersion).at(-1), latest)
  for (const tag of tags) {
    const src = readFileSync(new URL(tag + '.md', dir), 'utf8')
    assert.ok(src.includes('# ' + tag + ' · '), tag)
    const preview = src.match(/^preview: ["']?([\w-]+)/m)?.[1]
    if (preview) for (const ext of ['gif', 'png']) {
      assert.ok(readFileSync(new URL('../../public/assets/releases/' + preview + '.' + ext, import.meta.url)).length)
    }
  }
})
