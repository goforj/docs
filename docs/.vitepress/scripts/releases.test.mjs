import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { inlineRelease, inlineLibrary, releaseIndex, matching, inRange, compareVersion, matchingLibraries, restoredLimit } from '../releases.mjs'
import { releaseFeed } from '../release-feed.mjs'
import { archiveEntries, expandPeriod, libraryIndex, modulePeriods } from './library-periods.mjs'
import { coverage, checkMinimum, frameworkTimeline } from './audit-library-releases.mjs'

function page(version, fields = {}) {
  return {
    url: '/versions/releases/' + version,
    html: '<h2 id="typed-queue-jobs">Typed Queue Jobs</h2>',
    src: '## Typed Queue Jobs\nRun forj queue:work',
    frontmatter: {
      title: version + ' · Worker lifecycle', description: 'Run a worker.', go: '1.26.0',
      date: '2026-10-01', provenance: 'release', changes: { Features: { Queue: 'Run workers.' } }, ...fields
    }
  }
}

const releases = releaseIndex([page('v0.9.0'), page('v0.11.0', {
  go: '1.27.0', upgrades: { Code: 'Update callers.', Database: 'Check rows.' }, breaking: true, libraries: ['Queue']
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

test('require paired migration instructions and evidence labels', () => {
  for (const fields of [{ changes: {} }, { changes: { Other: { CLI: 'New' } } }, { changes: { Features: {} } },
    { changes: { Features: ['CLI'] } }, { changes: { Fixes: { Web: ' ' } } }, { breaking: true }, { impact: 'Code' }, { upgrades: {} }, { upgrades: { Wrong: 'step' } }, { upgrades: { Code: ' ' } },

    { measurement: '32 ms' }, { measurement: '32 ms', metric: 'CLI startup' },
    { provenance: 'guess' }, { go: 'latest' }]) {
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
    for (const [, preview] of src.matchAll(/<img src="\/assets\/releases\/([\w-]+)\.gif"/g)) {
      assert.ok(src.includes('srcset="/assets/releases/' + preview + '.png"'), tag)
      for (const ext of ['gif', 'png']) {
        assert.ok(readFileSync(new URL('../../public/assets/releases/' + preview + '.' + ext, import.meta.url)).length)
      }
    }
  }
})

const sample = [
  '## Web {#web}',
  '| [v0.1.10](https://example.org/web) | 2026-01-05 (source) | See [Web](#web). | Maintenance |',
  '| [v0.1.1](https://example.org/web) | 2026-01-02 (release) | Added middleware. | Features |'
].join('\n')

test('period summaries include every tag even if the release prose names it', () => {
  const entries = archiveEntries(sample)
  const groups = { Web: 'v0.1.1 v0.1.10' }
  const result = expandPeriod('Web v0.1.10 added a response helper.', groups, entries)
  assert.equal(entries.size, 0)
  assert.match(result, /Added middleware/)
  assert.match(result, /See \[Web\]/)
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
  assert.deepEqual(row.anchors, ['try-a-query'])
  assert.equal(row.examples, 1)
  assert.equal(matching([row], 'query', '', 'ORM').length, 1)
})

const archive = `| [Web](#web) | [v0.2.0](https://github.com/goforj/web/releases/tag/v0.2.0) | 1.26.0 | Routes |
## Reading the History
## Web {#web}
| [v0.2.0](https://github.com/goforj/web/releases/tag/v0.2.0) | 2026-01-01 (release) | Added routes. | Features |
## Drivers and helpers
| [Web](#web) | v0.1.1 | 1.24.0 | [driver](https://github.com/goforj/web/tree/driver/v0.1.1) |`
const web = {
  repo: 'web', tags: ['v0.2.0', 'driver/v0.1.1', 'v1', 'v0.3.0-rc.1'],
  published: [{ tag_name: 'v0.2.0', published_at: '2026-01-01T12:00:00Z' }]
}
const cutoff = [{ tag: 'v0.1.0', time: '2026-01-01T11:00:00Z' }]
const pending = { sinceLatest: { Web: 'v0.2.0' } }

test('compare live publications, module tags and independent minimum Go versions', () => {
  const result = coverage(archive, [web], cutoff, pending)
  assert.deepEqual(result.errors, [])
  assert.deepEqual(result.counts, { libraries: 1, roots: 1, nested: 1 })
  assert.deepEqual(result.manifests.map(m => m.file), ['go.mod', 'driver/go.mod'])
  checkMinimum(result.manifests[1], 'module example.org/driver\n\ngo 1.24.0\n')
  assert.throws(() => checkMinimum(result.manifests[1], 'go 1.27.0'), /requires Go/)
  assert.ok(coverage(archive, [web], cutoff, {}).errors.some(e => e.includes('framework period')))
})

test('discover a missing repository, newer driver and unrecorded independent patch', () => {
  const repos = [{ ...web, tags: [...web.tags, 'driver/v0.1.2', 'driver/v0.1.3'] },
    { repo: 'another', tags: ['v1.0.0'], published: [] }]
  const { errors } = coverage(archive, repos, cutoff, pending)
  assert.ok(errors.includes('Missing root release another/v1.0.0'))
  assert.ok(errors.includes('Check independent module web/driver/v0.1.2'))
  assert.ok(errors.includes('Missing current module web/driver/v0.1.3'))
  assert.ok(coverage(archive, [], cutoff, {}).errors.includes('No upstream tag for web/v0.2.0'))
  const changed = coverage(archive, [{ ...web, published: [] }], cutoff, {})
  assert.ok(changed.errors.includes('Check date and provenance for web/v0.2.0'))
})

test('an exact version selects the framework tag even if another page mentions it', () => {
  const rows = releaseIndex([page('v0.47.1'), page('v0.47.10', { description: 'Since v0.47.1' })])
  for (const query of ['v0.47.1', '0.47.1']) {
    assert.deepEqual(matching(rows, query, '', '').map(r => r.version), ['v0.47.1'])
  }
  assert.equal(matching(rows, 'v0.47', '', '').length, 2)
})

test('a library tag can be found before a framework release adopts it', () => {
  const packages = [
    { name: 'ORM', version: 'v0.7.0', period: 'sinceLatest', summary: 'JSON fields' },
    { name: 'Web', version: 'v0.7.0', period: 'v0.9.0', summary: 'HTTP handlers' }
  ]
  const names = ['ORM', 'Web']
  assert.deepEqual(matchingLibraries(packages, 'orm 0.7.0', '', names), [packages[0]])
  assert.deepEqual(matchingLibraries(packages, 'v0.7.0', 'ORM', names), [packages[0]])
  assert.deepEqual(matchingLibraries(packages, 'ORM v0.7.0', 'Web', names), [])
  assert.deepEqual(matchingLibraries(packages, 'v0.7.0', '', names), [])
  assert.deepEqual(matching(releases, 'ORM v0.7.0', '', '', names, packages), [])
  assert.equal(matching(releases, 'web v0.7.0', '', '', names, packages)[0].version, 'v0.9.0')
})

test('preserve all migration areas alongside the derived Go requirement', () => {
  assert.deepEqual(releases[0].upgrades, { Code: 'Update callers.', Database: 'Check rows.' })
  assert.deepEqual(releases[1].upgrades, { Go: 'Use Go 1.27.0 or later.' })
  assert.equal(matching(releases, 'rows', 'Upgrade steps', '').length, 1)
})

test('RSS escapes text, orders by date and excludes retrospective source dates', () => {
  const xml = releaseFeed(releases, [
    { name: 'Web', version: 'v1.0.0', date: '2026-11-01', url: 'https://example.org/web', summary: 'A & B <tag>' },
    { source: true, name: 'Historical' }
  ])
  assert.ok(xml.includes('A &amp; B &lt;tag&gt;'))
  assert.ok(xml.indexOf('Web v1.0.0') < xml.indexOf('GoForj v0.11.0'))
  assert.ok(!xml.includes('Historical'))
})

test('each numbered library tag is searchable and has a publication or source link', () => {
  const source = readFileSync(new URL('../../versions/libraries.md', import.meta.url), 'utf8')
  const items = libraryIndex(source)
  assert.equal(items.length, archiveEntries(source).size)
  assert.ok(items.every(item => item.url.startsWith('https://github.com/goforj/')))
  for (const item of items.filter(item => item.detail)) {
    assert.ok(source.includes('{#' + item.detail.split('#')[1] + '}'))
  }
})

test('framework history detects missing, stale and misdated releases and orders retrospective tags by date', () => {
  const upstream = { tags: ['v0.1.0', 'v0.2.0', 'v1'], published: web.published }
  const pages = new Map([['v0.1.0', { date: '2026-01-01', provenance: 'source' }]])
  assert.throws(() => frameworkTimeline(upstream, pages), /Missing framework release v0.2.0/)
  pages.set('v0.2.0', { date: '2026-01-02', provenance: 'release' })
  assert.throws(() => frameworkTimeline(upstream, pages), /Check date and provenance/)
  pages.set('v0.2.0', { date: '2026-01-01', provenance: 'release' })
  const timeline = frameworkTimeline(upstream, pages)
  assert.deepEqual(timeline.map(r => r.tag), ['v0.2.0', 'v0.1.0'])
  assert.equal(timeline[1].time, '2026-01-01T23:59:59Z')
  pages.set('v0.3.0', {})
  assert.throws(() => frameworkTimeline(upstream, pages), /No upstream framework tag/)
})

test('a historical library release belongs to the first cutoff at or after publication', () => {
  const timeline = [...cutoff, { tag: 'v0.2.0', time: web.published[0].published_at },
    { tag: 'v0.3.0', time: '2026-01-01T23:59:59Z' }]
  const groups = tag => ({ [tag]: { Web: 'v0.2.0' } })
  assert.deepEqual(coverage(archive, [web], timeline, groups('v0.2.0')).errors, [])
  assert.match(coverage(archive, [web], timeline, groups('v0.3.0')).errors[0], /expected v0.2.0/)
  const source = archive.replace('(release)', '(source)')
  assert.deepEqual(coverage(source, [{ ...web, published: [] }], timeline, groups('v0.3.0')).errors, [])
})

test('a library badge preserves a numbered framework result even with a same-number library tag', () => {
  const rows = releaseIndex([page('v0.60.0', { libraries: ['ORM'] }), page('v0.59.0')])
  const tags = [{ name: 'ORM', version: 'v0.60.0', period: 'v0.59.0' }]
  const find = (query, packages) => matching(rows, query, '', 'ORM', ['ORM'], packages).map(r => r.version)
  assert.deepEqual(find('v0.60.0', []), ['v0.60.0'])
  assert.deepEqual(find('0.60.0', tags), ['v0.60.0'])
  assert.deepEqual(find('ORM v0.60.0', tags), ['v0.59.0'])
})

test('restore expanded library results from history within archive bounds', () => {
  assert.equal(restoredLimit('13', 3, 349), 13)
  assert.equal(restoredLimit('999', 3, 349), 349)
  for (const value of [null, '-2', '4.5', 'invalid']) assert.equal(restoredLimit(value, 3, 349), 3)
})

test('a mixed release shows only the selected changes and preserves the full release for other views', () => {
  const changes = { Features: { CLI: 'Watch render phases.' }, Performance: { ORM: 'Skip two round trips.' } }
  const rows = releaseIndex([page('v0.60.0', { changes })])
  assert.deepEqual(matching(rows, 'render', 'Features', '')[0].changes, { Features: changes.Features })
  assert.deepEqual(matching(rows, 'round trips', 'Performance', '')[0].changes, { Performance: changes.Performance })
  assert.deepEqual(matching(rows, '', 'Fixes', ''), [])
  assert.deepEqual(matching(rows, '', '', '')[0].changes, changes)
})

test('topic and library filters select the same change and include matching independent tags', () => {
  const changes = { Features: { Console: 'Build progress.', ORM: 'Typed rows.' }, Performance: { ORM: 'Reuse transactions.' } }
  const rows = releaseIndex([page('v0.60.0', { changes, libraries: ['Console', 'ORM'] })])
  assert.deepEqual(matching(rows, '', 'Performance', 'Console'), [])
  assert.deepEqual(matching(rows, '', 'Features', 'ORM')[0].changes, { Features: { ORM: 'Typed rows.' } })
  const packages = [{ name: 'ORM', version: 'v0.7.0', topics: ['Features', 'Fixes'] }]
  assert.deepEqual(matchingLibraries(packages, 'ORM v0.7.0', '', ['ORM'], 'Fixes'), packages)
  assert.deepEqual(matchingLibraries(packages, '', 'ORM', ['ORM'], 'Performance'), [])
  assert.throws(() => archiveEntries(sample.replace('Maintenance', 'Typo')), /Invalid library/)
})

test('inline release notes retain code controls and isolate repeated heading IDs', () => {
  const html = '<h1>Version</h1><p><a href="/versions/changelog">All releases</a> · Go 1.27+</p>' +
    '<h2 id="jobs">Jobs<a href="#jobs">#</a></h2><button class="copy"></button><pre>forj</pre>'
  assert.equal(inlineRelease(html, 'v0.1.0'),
    '<h3 id="v0-1-0-jobs">Jobs<a href="#v0-1-0-jobs">#</a></h3><button class="copy"></button><pre>forj</pre>')
  assert.throws(() => inlineRelease('<p>No byline</p>', 'v0.1.0'), /Missing release byline/)
})

test('inline standalone examples stop at the next library or archive heading', () => {
  const html = '<h3 id="api">API</h3><pre>example</pre><h3 id="web">Web</h3><p>Routes</p><h2 id="archive">Archive</h2>'
  assert.equal(inlineLibrary(html, 'api'), '<pre>example</pre>')
  assert.equal(inlineLibrary(html, 'web'), '<p>Routes</p>')
  assert.throws(() => inlineLibrary(html, 'missing'), /Missing library details/)
})

test('pending entries need an exact mention and closed periods include independent modules', () => {
  const groups = { Web: 'v0.1.1 v0.1.10' }
  const pending = expandPeriod('Web v0.1.10', groups, archiveEntries(sample), [], true)
  assert.match(pending, /Added middleware/)
  assert.doesNotMatch(pending, /See \[Web\]/)
  const heading = '### Releases outside the root version sequence\n'
  const notes = modulePeriods(heading + '- [GoForj v0.1.0](/versions/releases/v0.1.0) · New driver.')
  assert.match(expandPeriod('Notes', {}, new Map(), notes.get('v0.1.0')), /New driver/)
  assert.throws(() => modulePeriods(heading + '- Unassigned driver'), /Assign the independent module/)
})

test('every archived library tag appears once in its framework rollup', () => {
  const dir = new URL('../../versions/', import.meta.url)
  const items = libraryIndex(readFileSync(new URL('libraries.md', dir), 'utf8'))
  const pages = new Map()
  for (const item of items.filter(item => item.period !== 'sinceLatest')) {
    if (!pages.has(item.period)) {
      const page = readFileSync(new URL('releases/' + item.period + '.md', dir), 'utf8')
      pages.set(item.period, page.split('<!-- library-period:start -->')[1])
    }
    assert.equal(pages.get(item.period)?.split('](' + item.url + ')').length, 2, item.name + ' ' + item.version)
  }
})
