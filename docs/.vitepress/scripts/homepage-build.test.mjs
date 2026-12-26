import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist')

test('the homepage links the current framework version to the changelog above the headline', () => {
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')
  const { latest } = JSON.parse(fs.readFileSync(path.join(dist, '../data/release.json'), 'utf8'))
  const intro = html.slice(html.indexOf('class="foundry__intro"'), html.indexOf('id="foundry-title"'))
  const link = intro.match(/<a [^>]*href="\/versions\/changelog"[^>]*>(.*?)<\/a>/s)
  assert.ok(link?.[1].includes(latest))
  assert.match(link[1], /What’s new/)
})

test('the first paint defaults to light on marketing pages and follows the system in docs', () => {
  for (const [pathname, file, defaultsToDark] of [
    ['/', 'index.html', false],
    ['/index.html', 'index.html', false],
    ['/starter-kits', 'starter-kits.html', false],
    ['/starter-kits.html', 'starter-kits.html', false],
    ['/observability', 'observability.html', false],
    ['/observability.html', 'observability.html', false],
    ['/performance', 'performance.html', false],
    ['/libraries', 'libraries/index.html', false],
    ['/libraries/', 'libraries/index.html', false],
    ['/libraries/index.html', 'libraries/index.html', false],
    ['/blog/', 'blog/index.html', false],
    ['/blog/the-composable-stack-for-building-with-go', 'blog/the-composable-stack-for-building-with-go.html', false],
    ['/frontend/vue-starter-kit', 'frontend/vue-starter-kit.html', true],
    ['/web', 'web.html', true],
    ['/getting-started/quickstart', 'getting-started/quickstart.html', true]
  ]) {
    const html = fs.readFileSync(path.join(dist, file), 'utf8')
    const scripts = [...html.matchAll(/<script id="check-dark-mode">([\s\S]*?)<\/script>/g)]
    assert.equal(scripts.length, 1, file)
    for (const [saved, systemDark, expected] of [
      [null, true, defaultsToDark], ['auto', true, defaultsToDark],
      [null, false, false], ['dark', false, true], ['light', true, false]
    ]) {
      let dark = false
      runInNewContext(scripts[0][1], {
        location: { pathname },
        localStorage: { getItem: () => saved },
        matchMedia: () => ({ matches: systemDark }),
        document: { documentElement: { classList: { toggle: (name, value) => { if (name === 'dark') dark = value } } } }
      })
      assert.equal(dark, expected, `${pathname}, saved ${saved}, system dark ${systemDark}`)
    }
  }
})

test('the database chart groups supporting evidence without expanding it on first paint', () => {
  const page = fs.readFileSync(path.join(dist, 'performance.html'), 'utf8')
  const database = page.split('data-benchmark-category="database"')[1].split('data-benchmark-category="')[0]
  const disclosures = /<details\b[^>]*\bname="database-evidence"[^>]*>/g
  const panels = database.match(disclosures)
  assert.equal(panels.length, 5)
  for (const panel of panels) assert.doesNotMatch(panel, /\bopen\b/)
  const [chart, method, rounds, implementations, sqlite, history] = database.split(disclosures)
  assert.match(chart, /bench-table/)
  assert.doesNotMatch(chart, /bench-environment/)
  assert.match(method, /bench-environment/)
  assert.match(chart, /Median of 24 run averages/)
  assert.match(rounds, /Round times/)
  assert.equal(rounds.match(/scope="row"/g)?.length, 24)
  assert.match(implementations, /Captured SQL/)
  assert.match(sqlite, /SQLite read APIs/)
  assert.match(history, /history\.json/)
})

test('theme-dependent previews include both variants in the server-rendered page', () => {
  for (const [file, darkAsset, lightAsset] of [
    ['index.html', 'openapi-dark', 'openapi-light'],
    ['index.html', 'request-inspect', 'request-inspect-light'],
    ['starter-kits.html', 'account-login', 'account-login-light'],
    ['observability.html', 'platform-dark', 'platform-light'],
    ['operations/lighthouse.html', 'overview', 'overview-light']
  ]) {
    const html = fs.readFileSync(path.join(dist, file), 'utf8')
    const tags = html.match(/<img\b[^>]*>/g) ?? []
    for (const [theme, asset] of [['dark', darkAsset], ['light', lightAsset]]) {
      const image = tags.find(tag => tag.includes(`src="/assets/${asset}.`))
      assert.ok(image, `${file} is missing its ${theme} screenshot`)
      const classes = image.match(/\bclass="([^"]*)"/)?.[1].split(/\s+/) ?? []
      assert.ok(classes.includes('VPImage') && classes.includes(theme), image)
      assert.match(image, /loading="lazy"/, file)
    }
  }
})

test('both homepage bundles contain valid JavaScript', () => {
  const assets = path.join(dist, 'assets')
  const bundles = fs.readdirSync(assets).filter((file) => /^index\.md\..+\.js$/.test(file))
  assert.ok(bundles.some((file) => file.endsWith('.lean.js')), 'missing lean homepage bundle')
  assert.ok(bundles.some((file) => !file.endsWith('.lean.js')), 'missing full homepage bundle')
  for (const file of bundles) {
    execFileSync(process.execPath, ['--check', path.join(assets, file)], { stdio: 'pipe' })
  }
})

test('every homepage example includes code for lean-bundle hydration', () => {
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')
  for (const name of ['http', 'database', 'cache', 'storage', 'queue', 'events', 'schedule', 'command', 'feature', 'search', 'mail', 'notification']) {
    const start = html.indexOf(`id="home-example-panel-${name}"`)
    assert.ok(start >= 0, `missing ${name} panel`)
    const next = html.indexOf('id="home-example-panel-', start + 1)
    const panel = html.slice(start, next < 0 ? undefined : next)
    assert.match(panel, /<pre\b/, `${name} panel is missing its rendered example`)
  }
  for (const name of ['http-code-controller', 'http-code-test', 'events-code-event', 'events-code-subscriber']) {
    const start = html.indexOf(`id="home-${name}"`)
    assert.ok(start >= 0, `missing ${name} example`)
    const next = html.indexOf('id="home-', start + 1)
    const panel = html.slice(start, next < 0 ? undefined : next)
    assert.match(panel, /<pre\b/, `${name} example is missing its rendered code`)
  }
})
