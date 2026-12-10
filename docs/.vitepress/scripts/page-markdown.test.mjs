import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer, resolveConfig } from 'vitepress'
import { pageMarkdown, markdownPath } from '../page-markdown.mjs'

test('exports prose without frontmatter or page-only scripts and styles', () => {
  assert.equal(pageMarkdown('---\ntitle: App\n---\n# App\n\n<script setup>\nconst app = 1\n</script>\n<style scoped>p { color: red }</style>\nText.'), '# App\n\nText.\n')
})

test('preserves script and style examples inside either Markdown fence', () => {
  const source = '# Example\n\n````html\n<script>example()</script>\n```\n````\n\n~~~html\n<style>example</style>\n~~~\n'
  assert.equal(pageMarkdown(source), source)
})

test('exports rewritten libraries and section indexes to distinct paths', () => {
  assert.equal(markdownPath('web.md'), 'markdown/web.md')
  assert.equal(markdownPath('apps/index.md'), 'markdown/apps/index.md')
})

test('the development server publishes the first route and returns 404 for retired scenario URLs', async (t) => {
  const docsRoot = fileURLToPath(new URL('../../', import.meta.url))
  const cacheDir = await mkdtemp(path.join(tmpdir(), 'goforj-docs-vite-'))
  const config = await resolveConfig(docsRoot)
  config.cacheDir = cacheDir
  let server
  t.after(async () => {
    await server?.close()
    await rm(cacheDir, { recursive: true, force: true })
  })
  server = await createServer(docsRoot, { host: '127.0.0.1', port: 0, ws: false, watch: null }, undefined, config)
  await server.listen()
  const { port } = server.httpServer.address()
  const base = `http://127.0.0.1:${port}`

  for (const route of [
    '/scenarios/',
    '/scenarios/file-upload-storage',
    '/scenarios/json-api-route',
    '/scenarios/json-api-route.md?import',
    '/markdown/scenarios/file-upload-storage.md'
  ]) {
    const response = await fetch(base + route)
    assert.equal(response.status, 404, route)
    await response.text()
  }

  const page = await fetch(`${base}/getting-started/first-route`)
  assert.equal(page.status, 200)
  await page.text()

  const module = await fetch(`${base}/getting-started/first-route.md?import`)
  assert.equal(module.status, 200)
  assert.match(module.headers.get('content-type'), /javascript/)
  assert.match(await module.text(), /Your First Route/)

  const markdown = await fetch(`${base}/markdown/getting-started/first-route.md`)
  assert.equal(markdown.status, 200)
  assert.match(await markdown.text(), /^# Your First Route\n/)
})
