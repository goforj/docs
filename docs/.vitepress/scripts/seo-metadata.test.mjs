import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const decode = (s) => s.replaceAll('&amp;', '&').replaceAll('&quot;', '"')
const urls = [...fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decode(m[1]))

test('navbar links are not nested in the server-rendered HTML', () => {
  for (const route of ['index.html', 'versions/index.html', 'getting-started/quickstart.html']) {
    const html = fs.readFileSync(path.join(root, route), 'utf8')
    const navbar = html.match(/<header\b[^>]*class="VPNav"[\s\S]*?<\/header>/)?.[0]
    assert.ok(navbar, route)
    assert.match(navbar, /class="gf-docs-version"/, route)
    let insideLink = false
    for (const [tag] of navbar.matchAll(/<\/?a\b[^>]*>/g)) {
      if (tag.startsWith('</')) insideLink = false
      else {
        assert.equal(insideLink, false, `${route}: nested navbar link`)
        insideLink = true
      }
    }
  }
})

test('versioned Go commands survive email protection without client JavaScript', () => {
  for (const route of ['security/authorization', 'forj', 'versions/libraries']) {
    const html = fs.readFileSync(path.join(root, route + '.html'), 'utf8')
    const markdown = fs.readFileSync(path.join(root, 'markdown', route + '.md'), 'utf8')
    const modules = markdown.match(/(?:goforj\.dev|github\.com\/goforj)\/[\w./-]+@v\d+\.\d+\.\d+(?:[-+][\w.+-]+)?/g)
    assert.ok(modules?.length, route)
    for (const module of modules) {
      assert.ok(html.includes(`<!--email_off-->${module}<!--/email_off-->`), module)
    }
    assert.doesNotMatch(markdown, /email_off/, route)
    assert.doesNotMatch(html, /@latest<!--\/email_off-->/, route)
  }
})

test('every sitemap URL matches its canonical and is indexable', () => {
  assert.ok(urls.length > 100)
  for (const url of urls) {
    const pathname = new URL(url).pathname
    const flat = path.join(root, `${pathname.slice(1)}.html`)
    const html = fs.readFileSync(fs.existsSync(flat) ? flat : path.join(root, pathname, 'index.html'), 'utf8')
    assert.equal(decode(html.match(/<link rel="canonical" href="([^"]+)"/)?.[1] || ''), url)
    assert.doesNotMatch(html, /<meta name="robots" content="[^"]*noindex/i, url)
  }
})

test('the first route is public and the scenario collection stays outside published output', () => {
  assert.ok(urls.some((url) => new URL(url).pathname === '/getting-started/first-route'))
  assert.ok(fs.existsSync(path.join(root, 'markdown/getting-started/first-route.md')))
  assert.equal(fs.existsSync(path.join(root, 'scenarios')), false)
  assert.equal(fs.existsSync(path.join(root, 'markdown/scenarios')), false)
  assert.ok(urls.every((url) => !/^\/scenarios(?:\/|$)/.test(new URL(url).pathname)))
  for (const file of ['llms.txt', 'llms-full.txt', 'llms-framework-full.txt', 'llms-libraries-full.txt']) {
    assert.doesNotMatch(fs.readFileSync(path.join(root, file), 'utf8'), /\/scenarios\//)
  }
})

test('Apps has canonical pages and the former core URLs redirect outside the indexes', () => {
  const routes = urls.map(url => new URL(url).pathname)
  const guides = ['app-lifecycle', 'dependency-injection', 'named-resources']
  assert.deepEqual(routes.filter(route => /^\/apps(?:\/|$)/.test(route)).sort(), [
    '/apps', ...guides.map(guide => `/apps/${guide}`)
  ])
  assert.ok(routes.every(route => !/^\/core(?:\/|$)/.test(route)))
  const index = fs.readFileSync(path.join(root, 'apps/index.html'), 'utf8')
  assert.match(index, /<h1 id="apps"/)

  const llms = fs.readFileSync(path.join(root, 'llms.txt'), 'utf8')
  assert.match(llms, /^## Apps$/m)
  assert.doesNotMatch(llms, /goforj\.dev\/core(?:\/|\))/)
  for (const guide of ['index', ...guides]) {
    assert.ok(fs.existsSync(path.join(root, `markdown/apps/${guide}.md`)), guide)
  }
  for (const route of ['apps', 'code-generation', 'drivers-and-adapters', 'local-first-development', 'provider-patterns', ...guides]) {
    const redirect = fs.readFileSync(path.join(root, `core/${route}.html`), 'utf8')
    assert.match(redirect, /<meta name="robots" content="noindex">/, route)
    if (guides.includes(route)) assert.ok(redirect.includes(`content="0; url=/apps/${route}"`), route)
  }
})

test('driver options are in the Environment Reference and the catalog has its title', () => {
  assert.ok(!urls.some(url => new URL(url).pathname === '/drivers'))
  const redirect = fs.readFileSync(path.join(root, 'drivers.html'), 'utf8')
  assert.match(redirect, /url=\/reference\/env-vars#driver-options"/)
  assert.match(redirect, /<meta name="robots" content="noindex">/)
  const reference = fs.readFileSync(path.join(root, 'reference/env-vars.html'), 'utf8')
  assert.match(reference, /<h2 id="driver-options"/)

  const catalog = fs.readFileSync(path.join(root, 'libraries/index.html'), 'utf8')
  assert.match(catalog, /<h1 id="libraries"[^>]*>Library Catalog/)
})

test('Operations opens on deployment and retired guides redirect outside the indexes', () => {
  const deployment = fs.readFileSync(path.join(root, 'operations/index.html'), 'utf8')
  assert.match(deployment, /<h1 id="deploy-an-app"/)

  const retired = [
    'operations/deployment-basics', 'operations/http-server', 'operations/queue-workers',
    'operations/scheduler-processes', 'operations/inspects', 'core/runtime-topology', 'applications/http-services'
  ]
  const indexed = new Set(urls.map(url => new URL(url).pathname))
  for (const route of retired) {
    assert.ok(!indexed.has(`/${route}`), route)
    const redirect = fs.readFileSync(path.join(root, `${route}.html`), 'utf8')
    assert.match(redirect, /<meta name="robots" content="noindex">/, route)
    assert.equal(fs.existsSync(path.join(root, `markdown/${route}.md`)), false, route)
  }
})

test('consolidated reference pages keep their redirects out of the indexes', () => {
  const retired = {
    'reference/errors': '/reference/#diagnose-an-error',
    'reference/generation-commands': '/reference/cli#build-and-generate',
    'reference/naming-conventions': '/reference/make-commands#naming-conventions'
  }
  const indexed = new Set(urls.map(url => new URL(url).pathname))
  for (const [route, destination] of Object.entries(retired)) {
    const redirect = fs.readFileSync(path.join(root, `${route}.html`), 'utf8')
    assert.ok(redirect.includes(`content="0; url=${destination}"`), route)
    assert.match(redirect, /<meta name="robots" content="noindex">/, route)
    assert.ok(!indexed.has(`/${route}`), route)
    assert.equal(fs.existsSync(path.join(root, `markdown/${route}.md`)), false, route)
  }
})

test('retired section overviews redirect to the first useful guide', () => {
  const sections = {
    'getting-started': '/getting-started/quickstart',
    core: '/apps/',
    applications: '/applications/routes',
    async: '/async/events-vs-queues',
    data: '/data/migrations',
    security: '/security/auth',
    testing: '/testing/unit-tests',
    'developer-tools': '/developer-tools/wiring-recipes'
  }
  const indexed = new Set(urls.map(url => new URL(url).pathname))
  for (const [section, guide] of Object.entries(sections)) {
    assert.ok(indexed.has(guide.replace(/\/$/, '')), guide)
    assert.ok(!indexed.has(`/${section}`), section)
    assert.equal(fs.existsSync(path.join(root, `markdown/${section}/index.md`)), false, section)
    for (const filename of [`${section}.html`, `${section}/index.html`]) {
      const redirect = fs.readFileSync(path.join(root, filename), 'utf8')
      assert.ok(redirect.includes(`content="0; url=${guide}"`), filename)
      assert.match(redirect, /<meta name="robots" content="noindex">/, filename)
    }
  }
})

test('each onboarding lesson links to the next action in the article', () => {
  const steps = [
    ['getting-started/quickstart', '/getting-started/first-route'],
    ['getting-started/first-route', '/applications/requests'],
    ['applications/requests', '/applications/requests-validation'],
    ['applications/requests-validation', '/testing/http-tests#route-tests'],
    ['data/database-strategy', '/data/migrations#create-a-migration'],
    ['data/migrations', '/data/repositories#generate-a-repository'],
    ['data/repositories', '/data/save-posts'],
    ['data/save-posts', '/data/migrations#add-comments-to-posts'],
    ['data/save-posts', '/async/post-job'],
    ['async/post-job', '/testing/job-queue-tests#dispatch-tests']
  ]
  for (const [page, next] of steps) {
    const html = fs.readFileSync(path.join(root, `${page}.html`), 'utf8')
    const article = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1]
    assert.ok(article?.includes(`href="${next}"`), `${page} should link to ${next}`)
  }
})

test('Local Development keeps its published title and section anchors', () => {
  const html = fs.readFileSync(path.join(root, 'developer-tools/forj-dev.html'), 'utf8')
  assert.match(html, /<h1 id="local-development-with-forj-dev"/)
  for (const id of [
    'start-the-development-loop', 'what-happens-when-you-save', 'what-forj-dev-owns',
    'default-app-lifecycle', 'choose-which-apps-participate', 'customize-an-app-lifecycle',
    'add-a-custom-watch', 'startup-and-shutdown', 'multi-app-projects',
    'environment-changes', 'transcript-and-controls', 'common-mistakes', 'next-steps'
  ]) {
    assert.ok(html.includes(`id="${id}"`), id)
  }
})

test('diagram source stays outside visible page text and remains available in Markdown', () => {
  const html = fs.readFileSync(path.join(root, 'security/sessions-cookies.html'), 'utf8')
  assert.match(html, /<div class="gf-mermaid" data-diagram="[^"]+"><\/div>/)
  assert.doesNotMatch(html, /<pre\b[^>]*class="[^"]*gf-mermaid/)

  const markdown = fs.readFileSync(path.join(root, 'markdown/security/sessions-cookies.md'), 'utf8')
  assert.match(markdown, /```mermaid\n/)
})

test('generated standalone library pages have one H1 and distinct titles', () => {
  const titles = new Set()
  for (const entry of fs.readdirSync(path.join(root, '..', '..', 'libraries'))) {
    if (!entry.endsWith('.md')) continue
    const source = fs.readFileSync(path.join(root, '..', '..', 'libraries', entry), 'utf8')
    if (!/^repoSlug:/m.test(source)) continue
    const route = entry.slice(0, -3)
    const html = fs.readFileSync(path.join(root, `${route}.html`), 'utf8')
    assert.equal([...html.matchAll(/<h1\b/g)].length, 1, route)
    const title = html.match(/<title>(.*?)<\/title>/)?.[1]
    assert.match(title, /Library for Go/, route)
    assert.ok(!titles.has(title), route)
    titles.add(title)
  }
})
