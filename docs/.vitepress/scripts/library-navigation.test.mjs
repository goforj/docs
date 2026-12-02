import assert from 'node:assert/strict'
import test from 'node:test'
import { createLibraryPagePreparer, createLibraryNavigationGuard } from '../library-navigation.mjs'

test('library page preparation waits for the module and reuses concurrent work', async () => {
  let calls = 0
  let finish
  const load = () => { calls++; return new Promise(resolve => { finish = resolve }) }
  const prepare = createLibraryPagePreparer({ '../../libraries/mail.md': load }, 'https://goforj.dev')
  const first = prepare('/mail')
  assert.equal(first, prepare('/mail#examples'))
  assert.equal(calls, 1)
  let finished = false
  first.then(() => { finished = true })
  await Promise.resolve()
  assert.equal(finished, false)
  finish({ default: {} })
  await first
  assert.equal(finished, true)
  await prepare('/mail')
  assert.equal(calls, 1)
})

test('external and non-library links are ignored while base paths and HTML routes work', async () => {
  let calls = 0
  const prepare = createLibraryPagePreparer({ '../../libraries/strings.md': async () => { calls++ } }, 'https://goforj.dev', '/docs/')
  await prepare('https://example.com/docs/strings')
  await prepare('/docs/getting-started/')
  assert.equal(calls, 0)
  await prepare('/docs/strings.html?source=catalog')
  assert.equal(calls, 1)
})

test('a failed preload can be retried', async () => {
  let calls = 0
  const prepare = createLibraryPagePreparer({ '../../libraries/mail.md': async () => {
    if (++calls === 1) throw new Error('temporary failure')
  } }, 'https://goforj.dev')
  await assert.rejects(prepare('/mail'), /temporary failure/)
  await prepare('/mail')
  assert.equal(calls, 2)
})


test('a newer click or browser history change cancels stale preparation', async () => {
  let finish
  const prepare = href => href === '/mail' ? new Promise(resolve => { finish = resolve }) : Promise.resolve()
  const guard = createLibraryNavigationGuard(prepare)
  const slow = guard('/mail')
  await Promise.resolve()
  assert.equal(await guard('/cache'), undefined)
  finish()
  assert.equal(await slow, false)
  const pending = guard('/mail')
  await Promise.resolve()
  guard.cancel()
  finish()
  assert.equal(await pending, false)
})

test('existing navigation guards and normal router error handling are preserved', async () => {
  let prepared = false
  const blocked = createLibraryNavigationGuard(async () => { prepared = true }, () => false)
  assert.equal(await blocked('/mail'), false)
  assert.equal(prepared, false)
  const failed = createLibraryNavigationGuard(async () => { throw new Error('offline') })
  assert.equal(await failed('/mail'), undefined)
})
