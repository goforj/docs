import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { releaseIndex, matching, inRange, compareVersion } from '../releases.mjs'

import { archiveEntries, expandPeriod } from './library-periods.mjs'
import { coverage, checkMinimum } from './audit-library-releases.mjs'

function page(version, fields = {}) {
  return {
    url: '/versions/releases/' + version,
    html: '<h2 id="typed-queue-jobs">Typed Queue Jobs</h2>',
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

const sample = [
  '## Web {#web}',
  '| [v0.1.10](https://example.org/web) | 2026-01-05 (source) | See [Web](#web). |',
  '| [v0.1.1](https://example.org/web) | 2026-01-02 (release) | Added middleware. |'
].join('\n')

test('period summaries preserve source attribution and omit only the exact tag covered in prose', () => {
  const entries = archiveEntries(sample)
  const groups = { Web: 'v0.1.1 v0.1.10' }
  const result = expandPeriod('Web v0.1.10 added a response helper.', groups, entries)
  assert.equal(entries.size, 0)
  assert.match(result, /Added middleware/)
  assert.doesNotMatch(result, /See \[Web\]/)
  assert.equal(expandPeriod(result, groups, archiveEntries(sample)), result)
  const full = expandPeriod('Notes', groups, archiveEntries(sample))
  assert.match(full, /2026-01-05 \(source\)/)
  assert.ok(full.includes('](/versions/libraries#web)'))
  assert.throws(() => expandPeriod(full + 'handwritten note', groups, archiveEntries(sample)), /last/)
  assert.throws(() => expandPeriod('Notes', groups, entries), /already assigned/)
  assert.throws(() => archiveEntries(sample + '\n' + sample), /Duplicate/)
  assert.throws(() => archiveEntries('| [v1] |'), /Invalid library/)
})

test('timeline links use rendered heading IDs and include independently released libraries', () => {
  const input = page('v0.1.0')
  input.src = '## Try a query\n```go\nrows, err := query.All(ctx)\n```\n| **ORM** [v0.3.0](url) |'
  input.html = '<h2 id="try-a-query" tabindex="-1">Try a query</h2>'
  const [row] = releaseIndex([input])
  assert.deepEqual(row.sections, [{ title: 'Try a query', id: 'try-a-query' }])
  assert.equal(row.examples, 1)
  assert.equal(matching([row], 'query', '', 'ORM').length, 1)
})

const archive = `| [Web](#web) | [v0.2.0](https://github.com/goforj/web/releases/tag/v0.2.0) | 1.26.0 | Routes |
## Reading the History
## Web {#web}
| [v0.2.0](https://github.com/goforj/web/releases/tag/v0.2.0) | 2026-01-01 (release) | Added routes. |
## Drivers and helpers
| [Web](#web) | v0.1.1 | 1.24.0 | [driver](https://github.com/goforj/web/tree/driver/v0.1.1) |`
const web = {
  repo: 'web', tags: ['v0.2.0', 'driver/v0.1.1', 'v1', 'v0.3.0-rc.1'],
  published: [{ tag_name: 'v0.2.0', published_at: '2026-01-01T12:00:00Z' }]
}
const cutoff = '2026-01-01T11:00:00Z'

test('compare live publications, module tags and independent minimum Go versions', () => {
  const result = coverage(archive, [web], cutoff, { Web: 'v0.2.0' })
  assert.deepEqual(result.errors, [])
  assert.deepEqual(result.counts, { libraries: 1, roots: 1, nested: 1 })
  assert.deepEqual(result.manifests.map(m => m.file), ['go.mod', 'driver/go.mod'])
  checkMinimum(result.manifests[1], 'module example.org/driver\n\ngo 1.24.0\n')
  assert.throws(() => checkMinimum(result.manifests[1], 'go 1.27.0'), /requires Go/)
  assert.ok(coverage(archive, [web], cutoff).errors.some(e => e.includes('framework period')))
})

test('discover a missing repository, newer driver and unrecorded independent patch', () => {
  const repos = [{ ...web, tags: [...web.tags, 'driver/v0.1.2', 'driver/v0.1.3'] },
    { repo: 'another', tags: ['v1.0.0'], published: [] }]
  const { errors } = coverage(archive, repos, cutoff, { Web: 'v0.2.0' })
  assert.ok(errors.includes('Missing root release another/v1.0.0'))
  assert.ok(errors.includes('Check independent module web/driver/v0.1.2'))
  assert.ok(errors.includes('Missing current module web/driver/v0.1.3'))
  assert.ok(coverage(archive, [], cutoff).errors.includes('No upstream tag for web/v0.2.0'))
  const changed = coverage(archive, [{ ...web, published: [] }], cutoff)
  assert.ok(changed.errors.includes('Check date and provenance for web/v0.2.0'))
})
