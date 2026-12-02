import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { libraryReleaseFeed, validLibraryRelease } from '../docs/.vitepress/library-release-feed.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const pages = path.join(root, 'docs/libraries')
const output = path.join(root, 'docs/.vitepress/data/library-releases.json')
const run = promisify(execFile)
const args = new Set(process.argv.slice(2))
if ([...args].some(arg => !['--readmes', '--docs', '--offline', '--feed'].includes(arg))) {
  throw new Error('Usage: node bin/refresh-library-releases.mjs [--readmes | --docs | --feed] [--offline]')
}

// Feed-only refreshes use the published inventory even before new library pages deploy.
const feedInventory = args.has('--feed') ? JSON.parse(await readFile(output, 'utf8')) : null
if (feedInventory && (args.has('--readmes') || args.has('--docs'))) throw new Error('--feed cannot update README files')
const all = feedInventory ? [] : (await readdir(pages)).filter(name => name.endsWith('.md') && name !== 'index.md')
const libraryPages = new Map(await Promise.all(all.map(async name => {
  const filename = path.join(pages, name)
  const source = await readFile(filename, 'utf8')
  const repo = source.match(/^repoSlug: ([a-z0-9-]+)$/m)?.[1]
  if (!repo) throw new Error(`Missing repoSlug: ${name}`)
  return [repo, { filename, source }]
})))
const repos = (feedInventory ? Object.keys(feedInventory) : [...libraryPages.keys()]).sort()

async function github(endpoint, ...flags) {
  return JSON.parse((await run('gh', ['api', ...flags, `repos/goforj/${endpoint}`], { maxBuffer: 16 * 1024 * 1024 })).stdout)
}

async function releaseMetadata(repo) {
  const pages = await github(`${repo}/releases?per_page=100`, '--paginate', '--slurp')
  const publicReleases = pages.flat().filter(release => !release.draft)
  if (publicReleases.some(release => !release.prerelease)) {
    const latest = await github(`${repo}/releases/latest`)
    return { count: publicReleases.length, version: latest.tag_name, kind: 'release' }
  }
  const prerelease = publicReleases.find(release => release.prerelease)
  if (prerelease) return { count: publicReleases.length, version: prerelease.tag_name, kind: 'prerelease' }
  const tags = (await github(`${repo}/tags?per_page=100`, '--paginate', '--slurp')).flat()
  const rootTags = tags.map(tag => tag.name).filter(tag => /^v\d+\.\d+\.\d+$/.test(tag))
  rootTags.sort((a, b) => b.localeCompare(a, 'en', { numeric: true }))
  return { count: 0, version: rootTags[0] || null, kind: rootTags.length ? 'tag' : null }
}

function badge(repo, field, label) {
  const params = new URLSearchParams({ url: libraryReleaseFeed, query: `$.${repo}.${field}`, label, color: 'blue' })
  return `https://img.shields.io/badge/dynamic/json?${params.toString().replaceAll('&', '&amp;')}`
}

function readmeBlock(repo) {
  const base = `https://github.com/goforj/${repo}`
  return [
    '<!-- goforj:release-badges:start -->',
    '<p align="center">',
    `  <a href="${base}/releases"><img src="${badge(repo, 'count', 'releases')}" alt="Published GitHub release count"></a>`,
    `  <a href="${base}/releases"><img src="${badge(repo, 'display', 'latest')}" alt="Latest published release or module tag"></a>`,
    '</p>',
    '<!-- goforj:release-badges:end -->'
  ].join('\n')
}

let releases
if (args.has('--offline')) {
  releases = JSON.parse(await readFile(output, 'utf8'))
} else {
  releases = {}
  for (let start = 0; start < repos.length; start += 5) {
    const batch = repos.slice(start, start + 5)
    const results = await Promise.all(batch.map(releaseMetadata))
    batch.forEach((repo, index) => {
      const release = results[index]
      const suffix = release.kind === 'tag' ? ' (tag)' : release.kind === 'prerelease' ? ' (prerelease)' : ''
      releases[repo] = { ...release, display: release.version ? release.version + suffix : 'unreleased' }
    })
  }
}

function syncBadgeBlock(source, repo) {
  const block = readmeBlock(repo)
  const marker = /<!-- goforj:release-badges:start -->[\s\S]*?<!-- goforj:release-badges:end -->/
  if (marker.test(source)) return source.replace(marker, () => block)
  const header = source.search(/^##\s/m)
  const end = header < 0 ? source.length : header
  // Insert after the first branding paragraph and the summary badge groups that follow it.
  const paragraphs = [...source.slice(0, end).matchAll(/<p align="center">[\s\S]*?<\/p>/g)]
  const logo = paragraphs[0]
  const badgeGroup = paragraphs.find(match => /(?:img\.shields\.io|\/badge\.svg|assets\/badges\/)/.test(match[0]))
  const anchor = badgeGroup || logo
  if (!anchor) throw new Error(`Missing README artwork header: ${repo}`)
  const insertion = anchor.index + anchor[0].length
  return source.slice(0, insertion) + '\n\n' + block + source.slice(insertion)
}

const updates = []
for (const repo of repos) {
  if (!validLibraryRelease(releases[repo])) throw new Error(`Missing release data for ${repo}`)
  if (!args.has('--readmes') && !args.has('--docs')) continue
  const targets = [libraryPages.get(repo)]
  if (args.has('--readmes')) {
    const filename = path.join(root, '..', repo, 'README.md')
    targets.push({ filename, source: await readFile(filename, 'utf8') })
  }
  // Refresh only the managed region in each imported page to keep unrelated README changes out.
  for (const { filename, source } of targets) {
    const next = syncBadgeBlock(source, repo)
    if (next !== source) updates.push([filename, next])
  }
}

if (!args.has('--offline')) await writeFile(output, JSON.stringify(releases, null, 2) + '\n')
for (const [filename, content] of updates) await writeFile(filename, content)
console.log(`Verified ${repos.length} library release records; updated ${updates.length} README or library docs files.`)
