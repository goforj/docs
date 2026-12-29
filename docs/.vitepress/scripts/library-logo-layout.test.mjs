import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { libraryArtworkURL, reserveLibraryLogoSpace } from '../library-logo-layout.mjs'

const source = 'https://raw.githubusercontent.com/goforj/mail/main/docs/assets/logo-envelope.png'
const artwork = { 'mail.webp': { source, width: 1280, height: 1200 } }

test('library logos reserve their displayed aspect ratio before decoding', () => {
  const markdown = `<img src="${source}" width="300" alt="Mail">`
  assert.equal(reserveLibraryLogoSpace(markdown, artwork), `<img src="${source}" width="300" alt="Mail" height="281.25">`)
})

test('existing dimensions, unrelated images and content images are preserved', () => {
  for (const markdown of [
    `<img src="${source}" width="300" height="280">`,
    '<img src="https://example.com/photo.png" width="300">',
    `<img src="${source}">`,
    `## Examples\n<img src="${source}" width="300">`
  ]) assert.equal(reserveLibraryLogoSpace(markdown, artwork), markdown)
  const unknownSize = { 'mail.webp': { source } }
  assert.equal(reserveLibraryLogoSpace(`<img src="${source}" width="300">`, unknownSize), `<img src="${source}" width="300">`)
})

test('every original catalog artwork records its intrinsic dimensions', () => {
  const manifest = JSON.parse(fs.readFileSync(new URL('../../public/assets/library-marks/sources.json', import.meta.url), 'utf8'))
  for (const [name, image] of Object.entries(manifest)) {
    assert.ok(image.width > 0 && image.height > 0, `${name} has no dimensions`)
    assert.ok(fs.existsSync(new URL(`../../public${image.header}`, import.meta.url)), `${name} has no local header artwork`)
  }
})

test('libraries with README artwork have catalog and header exports', () => {
  const pages = new URL('../../libraries/', import.meta.url)
  const manifest = JSON.parse(fs.readFileSync(new URL('../../public/assets/library-marks/sources.json', import.meta.url), 'utf8'))
  for (const name of fs.readdirSync(pages).filter(name => name.endsWith('.md') && name !== 'index.md')) {
    const markdown = fs.readFileSync(new URL(name, pages), 'utf8')
    const original = markdown.match(/<img[^>]+src="(https:\/\/raw\.githubusercontent\.com\/goforj\/[^\"]+)"/)?.[1]
    const mark = name.replace(/\.md$/, '.webp')
    if (!original) {
      assert.equal(manifest[mark], undefined, `${name} should retain the site fallback without upstream artwork`)
      continue
    }
    assert.equal(manifest[mark]?.source, original, `${name} has no matching artwork export`)
    assert.ok(fs.existsSync(new URL(`../../public/assets/library-marks/${mark}`, import.meta.url)), `${name} has no catalog artwork`)
    assert.ok(fs.existsSync(new URL(`../../public${manifest[mark].header}`, import.meta.url)), `${name} has no header artwork`)
  }
})


test('local header artwork preserves the original source and reserves its dimensions', () => {
  const images = { 'mail.webp': { ...artwork['mail.webp'], header: '/assets/library-marks/mail.header.webp' } }
  const markdown = `<img src="${source}" width="300">`
  assert.equal(reserveLibraryLogoSpace(markdown, images), `<picture><source srcset="/assets/library-marks/mail.header.webp" type="image/webp"><img src="${source}" width="300" height="281.25" style="aspect-ratio: 1280 / 1200"></picture>`)
  const sized = `<img src="${source}" width="300" height="280">`
  assert.ok(reserveLibraryLogoSpace(sized, images).includes('height="280"'))
  const styled = `<img src="${source}" width="300" style="opacity: 1">`
  assert.ok(reserveLibraryLogoSpace(styled, images).includes('style="opacity: 1; aspect-ratio: 1280 / 1200"'))
})


test('artwork revisions refresh header and catalog cache keys together', () => {
  const first = 'a'.repeat(64)
  const next = 'b'.repeat(64)
  const path = '/assets/library-marks/mail.webp'
  assert.equal(libraryArtworkURL(path, first), `${path}?v=aaaaaaaaaaaa`)
  assert.equal(libraryArtworkURL(path, next), `${path}?v=bbbbbbbbbbbb`)
  assert.equal(libraryArtworkURL(path), path)
  const images = { 'mail.webp': { ...artwork['mail.webp'], sourceSha256: next, header: '/assets/library-marks/mail.header.webp' } }
  const html = reserveLibraryLogoSpace(`<img src="${source}" width="300">`, images)
  assert.ok(html.includes('srcset="/assets/library-marks/mail.header.webp?v=bbbbbbbbbbbb"'))
})
