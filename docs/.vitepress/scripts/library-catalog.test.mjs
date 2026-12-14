import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { libraryDrivers, libraryInstallCommand, libraryProofBadges, matchingLibraryDrivers } from '../library-catalog.mjs'

const docs = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const read = slug => fs.readFileSync(path.join(docs, 'libraries', `${slug}.md`), 'utf8')

test('catalog installs retain root module commands and standalone installs', () => {
  for (const [page, module] of [
    ['httpclient', 'httpclient'], ['storage', 'storage'], ['secret', 'secret'],
    ['command', 'command'], ['sqlite', 'sqlite'], ['strings', 'str/v3'], ['feature', 'feature'], ['workflow', 'workflow']
  ]) {
    const source = read(page)
    const install = libraryInstallCommand(source, module.split('/')[0])
    const expected = ['github.com/goforj', 'goforj.dev'].map(host => `go get ${host}/${module}`)
    assert.ok(expected.includes(install), `unexpected root install for ${page}: ${install}`)
    assert.ok(source.split('\n').some(line => line === install || line.startsWith(install + ' ')))
  }
  assert.equal(libraryInstallCommand(read('atlas'), 'atlas'), 'forj atlas:install --agent codex')
  assert.equal(libraryInstallCommand('go get github.com/goforj/storage/driver/localstorage github.com/goforj/storage/driver/s3storage', 'storage'), '')
})

test('catalog installs preserve the documented module path and version', () => {
  for (const host of ['github.com/goforj', 'goforj.dev']) {
    const root = `${host}/storage/v2@v2.1.0`
    const driver = `${host}/storage/driver/localstorage`
    for (const verb of ['get', 'install']) {
      const command = `go ${verb} ${root}`
      assert.equal(libraryInstallCommand(command, 'storage'), command)
    }
    assert.equal(libraryInstallCommand(`go get ${root} ${driver}`, 'storage'), `go get ${root}`)
    assert.equal(libraryInstallCommand(`go get ${driver} ${driver}`, 'storage'), '')
  }
})

test('Atlas installation preserves the documented agent selection', () => {
  assert.equal(libraryInstallCommand('forj atlas:install --agent codex\nforj atlas:doctor', 'atlas'), 'forj atlas:install --agent codex')
  assert.equal(libraryInstallCommand('forj atlas:install\nforj atlas:update', 'atlas'), 'forj atlas:install')
})

test('published compatibility, coverage and test badges retain their original scopes', () => {
  const cache = libraryProofBadges(read('cache'))
  assert.match(cache.find(item => item.kind === 'go').label, /^Go 1\.\d+\+$/)
  assert.match(cache.find(item => item.kind === 'unit_tests').label, /^\d[\d,]* unit tests$/)
  assert.match(cache.find(item => item.kind.endsWith('integration_tests')).label, /^\d[\d,]* (local )?integration tests$/)
  assert.deepEqual(libraryProofBadges('<img src="https://img.shields.io/badge/local_integration_tests-109-blue">'), [
    { kind: 'local_integration_tests', label: '109 local integration tests', image: 'https://img.shields.io/badge/local_integration_tests-109-blue' }
  ])
  assert.equal(cache.find(item => item.kind === 'coverage').image, 'https://codecov.io/gh/goforj/cache/graph/badge.svg')
  const search = libraryProofBadges(read('search'))
  assert.equal(search.filter(item => item.kind === 'coverage').length, 1)
  assert.match(search.find(item => item.kind === 'coverage').image, /goforj\/search\/main\/docs\/assets\/badges\/coverage\.svg$/)
  assert.equal(libraryProofBadges(read('notification')).find(item => item.kind === 'go').label, 'Go 1.24+')
  assert.equal(libraryProofBadges(read('atlas')).find(badge => badge.kind === 'version')?.image, 'https://img.shields.io/github/v/tag/goforj/goforj')
})

test('Console retains its published test workflow and the alternate Codecov badge URL', () => {
  const consoleBadges = libraryProofBadges(read('console'))
  assert.deepEqual(consoleBadges.find(item => item.kind === 'test_status'), {
    kind: 'test_status',
    label: 'Go Test',
    image: 'https://github.com/goforj/console/actions/workflows/test.yml/badge.svg'
  })
  assert.equal(consoleBadges.find(item => item.kind === 'coverage').image, 'https://codecov.io/github/goforj/console/graph/badge.svg')
  const validation = libraryProofBadges(read('validation'))
  assert.match(validation.find(item => item.kind === 'test_status').image, /workflows\/ci\.yml\/badge\.svg$/)
  assert.ok(!validation.some(item => item.image?.includes('/security.yml/')))
})

test('driver matching highlights the search term without treating the package name as a driver', () => {
  for (const slug of ['cache', 'storage', 'queue', 'events', 'search']) {
    const { names } = libraryDrivers(read(slug), slug)
    const matching = matchingLibraryDrivers(slug, names, 'redis')
    assert.equal(matching.length, 1)
    assert.match(matching[0], /redis/i)
  }
  assert.deepEqual(matchingLibraryDrivers('cache', libraryDrivers(read('cache'), 'cache').names, 'redis cache'), ['Redis'])
  assert.deepEqual(matchingLibraryDrivers('collection', [], ''), [])
})

test('planned Events SQS is excluded while the supported Redis driver remains included', () => {
  const { names } = libraryDrivers(read('events'), 'events')
  assert(names.includes('Redis'))
  assert(names.includes('NATS JetStream'))
  assert(!names.includes('SQS'))
  assert.equal(names.length, 8)
})

test('queue and cache retain their actual driver inventories', () => {
  const queue = libraryDrivers(read('queue'), 'queue')
  assert.equal(queue.names.length, 11)
  assert(queue.names.includes('Temporal'))
  const cache = libraryDrivers(read('cache'), 'cache')
  assert.equal(cache.names.length, 10)
  assert(cache.names.some(name => /^Postgres(?:ql)?$/i.test(name)))
})

test('HTML tables and Markdown badges retain readable provider names', () => {
  const secret = libraryDrivers(read('secret'), 'secret')
  assert.equal(secret.names.length, 5)
  assert(secret.names.includes('AWS Secrets Manager'))
  assert(secret.names.includes('Vault KV v2'))
  const notification = libraryDrivers(read('notification'), 'notification')
  assert(notification.names.includes('Slack'))
  assert(notification.names.includes('Twilio'))
  assert.equal(new Set(notification.names).size, notification.names.length)
  assert(libraryDrivers(read('search'), 'search').names.includes('PostgreSQL FTS'))
  assert(libraryDrivers(read('mail'), 'mail').names.includes('Amazon SES'))
  assert.deepEqual(libraryDrivers(read('web'), 'web'), { kind: 'adapter', anchor: 'choose-an-entry-point', names: ['Echo'] })
  assert.deepEqual(libraryDrivers(read('collection'), 'collection').names, [])
})


test('Web recognizes Echo under either documented module path', () => {
  for (const host of ['github.com/goforj', 'goforj.dev']) {
    const source = `[Echo](https://pkg.go.dev/${host}/web/adapter/echoweb)`
    assert.deepEqual(libraryDrivers(source, 'web').names, ['Echo'])
  }
})

test('every generated library appears in the catalog', () => {
  const pages = fs.readdirSync(path.join(docs, 'libraries'))
    .filter(name => name.endsWith('.md') && name !== 'index.md')
    .map(name => name.slice(0, -3)).sort()
  const entries = [...read('index').matchAll(/<LibraryEntry name="([^"]+)">/g)]
    .map(match => match[1]).sort()
  assert.deepEqual(entries, pages)
  assert.ok(read('index').includes('https://github.com/goforj/null'))
})

test('Feature retains both SDK drivers', () => {
  assert.deepEqual(libraryDrivers(read('feature'), 'feature').names, ['LaunchDarkly', 'OpenFeature'])
})

test('Workflow exposes its driver badges and unit coverage', () => {
  const source = read('workflow')
  assert.deepEqual(libraryDrivers(source, 'workflow'), {
    kind: 'driver',
    anchor: 'drivers',
    names: ['Memory', 'SQLite', 'PostgreSQL', 'MySQL', 'Temporal', 'GoForj Queue']
  })
  assert.equal(libraryProofBadges(source).find(badge => badge.kind === 'coverage')?.image,
    'https://codecov.io/gh/goforj/workflow/graph/badge.svg?flag=unit')
})

test('library go get instructions omit version suffixes', () => {
  for (const name of fs.readdirSync(path.join(docs, 'libraries')).filter(name => name.endsWith('.md'))) {
    const source = fs.readFileSync(path.join(docs, 'libraries', name), 'utf8')
    const commands = source.split('\n').filter(line => /^go get /.test(line))
    assert.ok(commands.every(command => !command.includes('@')), `${name} contains a versioned go get command`)
  }
})


test('every published image badge reserves its measured aspect ratio', () => {
  const dimensions = JSON.parse(fs.readFileSync(path.join(docs, '.vitepress/data/library-badge-dimensions.json'), 'utf8'))
  for (const name of fs.readdirSync(path.join(docs, 'libraries')).filter(name => name.endsWith('.md'))) {
    const source = fs.readFileSync(path.join(docs, 'libraries', name), 'utf8')
    for (const badge of libraryProofBadges(source).filter(badge => badge.image)) {
      const size = dimensions[badge.image]
      assert.ok(size?.width > 0 && size?.height > 0, `${name}: missing dimensions for ${badge.image}`)
    }
  }
})


test('test counts display the repository badge image without creating catalog counts', () => {
  const unit = 'https://img.shields.io/badge/unit_tests-37-brightgreen'
  const integration = 'https://img.shields.io/badge/integration_tests-98-blue'
  const source = `<img src="${unit}" alt="Unit tests (executed count)"><img src="${integration}" alt="Integration tests (executed count)">`
  assert.deepEqual(libraryProofBadges(source).map(badge => badge.image), [unit, integration])
  assert.deepEqual(libraryProofBadges('We run 100 unit tests and 500 integration tests.'), [])
})


test('release badges come from repository-owned README images, with no catalog counts', () => {
  const feed = 'https://raw.githubusercontent.com/goforj/httpclient/release-badges/release.json'
  const image = `https://img.shields.io/badge/dynamic/json?url=${encodeURIComponent(feed)}&query=%24.count&label=releases&color=blue`
  const badges = libraryProofBadges(`<img src="${image.replaceAll('&', '&amp;')}" alt="Published GitHub release count">`)
  assert.deepEqual(badges, [{ kind: 'release_count', label: 'Published GitHub release count', image }])
  const central = image.replace(encodeURIComponent(feed), encodeURIComponent('https://raw.githubusercontent.com/goforj/docs/library-release-badges/library-releases.json'))
  assert.deepEqual(libraryProofBadges(`<img src="${central}" alt="Releases">`), [])
})


test('independently released libraries pair version and release count, and framework packages use the host version', () => {
  for (const file of fs.readdirSync(path.join(docs, 'libraries')).filter(name => name.endsWith('.md') && name !== 'index.md')) {
    const source = read(file.slice(0, -3))
    const repo = source.match(/^repoSlug: ([a-z0-9-]+)$/m)[1]
    const releases = libraryProofBadges(source).filter(badge => ['version', 'release_count'].includes(badge.kind))
    const owner = source.match(/^repoUrl: https:\/\/github\.com\/goforj\/([a-z0-9-]+)$/m)[1]
    if (owner !== repo) {
      assert.deepEqual(releases.map(badge => badge.kind), ['version'], repo)
      assert.equal(releases[0].image, `https://img.shields.io/github/v/tag/goforj/${owner}`, repo)
      continue
    }
    assert.equal(releases.length, 2, repo)
    assert.ok(!source.includes('label=latest'), `${repo} duplicates the version badge`)
    const proof = libraryProofBadges(source).map(badge => badge.kind)
    assert.equal(proof.indexOf('release_count'), proof.indexOf('version') + 1, repo)
    const [version, count] = releases
    assert.equal(version.kind, 'version', repo)
    assert.equal(count.kind, 'release_count', repo)
    assert.equal(new URL(count.image).searchParams.get('url'), `https://raw.githubusercontent.com/goforj/${repo}/release-badges/release.json`)
    assert.ok(version.image && !('value' in version), `${repo} duplicates version metadata`)
  }
})

test('repository summary badges survive a migration notice above the badge paragraph', () => {
  const version = 'https://img.shields.io/github/v/tag/goforj/execx?label=version'
  const count = 'https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fgoforj%2Fexecx%2Frelease-badges%2Frelease.json&query=%24.count'
  const source = [
    '# Execx',
    '## Execx has moved to Process',
    'See the migration guide.',
    '<p align="center">',
    '<img src="https://img.shields.io/badge/tests-137-brightgreen">',
    '<!-- goforj:release-badges:start -->',
    `<img src="${version}"><img src="${count}">`,
    '<!-- goforj:release-badges:end -->',
    '</p>',
    '## Integration Tests',
    '<p><img src="https://img.shields.io/badge/tests-3-blue"></p>'
  ].join('\n')
  assert.deepEqual(libraryProofBadges(source).map(({ kind, image }) => [kind, image]), [
    ['version', version],
    ['release_count', count],
    ['tests', 'https://img.shields.io/badge/tests-137-brightgreen']
  ])
})

test('original version badge formats are reused beside release counts', () => {
  for (const image of [
    'https://img.shields.io/github/v/tag/goforj/mail?label=version&sort=semver&filter=%21mailses%2A',
    'https://img.shields.io/github/v/release/goforj/mail?label=version',
    'https://img.shields.io/badge/version-v0.2.0-blue.svg',
    'https://raw.githubusercontent.com/goforj/search/main/docs/assets/status.svg',
    'https://raw.githubusercontent.com/goforj/secret/main/docs/assets/badges/summary-status.svg?v=version-label'
  ]) {
    const feed = encodeURIComponent('https://raw.githubusercontent.com/goforj/mail/release-badges/release.json')
    const counter = `https://img.shields.io/badge/dynamic/json?url=${feed}&query=%24.count&label=releases&color=blue`
    const source = `<img src="${image.replaceAll('&', '&amp;')}" alt="Version"><img src="${counter}" alt="Releases">`
    const badges = libraryProofBadges(source)
    assert.deepEqual(badges.map(badge => badge.kind), ['version', 'release_count'])
    assert.equal(badges[0].image, image)
  }
})
