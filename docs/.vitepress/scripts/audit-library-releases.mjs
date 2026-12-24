import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { compareVersion } from '../releases.mjs'
import { archiveEntries, syncPeriods } from './library-periods.mjs'

const run = promisify(execFile)
const version = /^v\d+\.\d+\.\d+$/
// Sites, an application and a temporary test repository do not publish library APIs.
const excluded = new Set(['.github', 'docs', 'goforj', 'harbor', 'regexp-native-test'])
// These imported tags point to the original Execx and HTTPX modules.
const inherited = new Map([['httpclient/httpclient', 'httpx'], ['process/process', 'execx']])

async function pages(path) {
  const { stdout } = await run('gh', ['api', '--paginate', '--slurp', path], { maxBuffer: 32 * 1024 * 1024 })
  return JSON.parse(stdout).flat()
}

// Tags cover modules without release pages. GitHub release times resolve same-day publications.
async function inventory(repo) {
  const base = 'repos/goforj/' + repo
  const tags = (await pages(base + '/tags?per_page=100')).map(tag => tag.name)
  const published = (await pages(base + '/releases?per_page=100')).filter(r => !r.draft && !r.prerelease)
  return { repo, tags, published }
}

export function coverage(archive, repos, latestTime, pending) {
  const errors = []
  const expected = new Map()
  const modules = new Map()
  const manifests = []
  const counts = { libraries: 0, roots: 0, nested: 0 }
  for (const [key, entry] of archiveEntries(archive)) {
    const match = entry.link.match(/github\.com\/goforj\/([^/]+)\/(?:releases\/tag|commits)\/(v[\d.]+)\)/)
    if (!match || !key.endsWith(' ' + match[2])) throw new Error('Check archive URL for ' + key)
    expected.set(match[1] + '/' + match[2], entry)
  }
  for (const { repo, tags, published } of repos) {
    const dates = new Map(published.map(r => [r.tag_name, r.published_at]))
    // Process retracted the old GitHub v1 line. Its current module uses v0.
    const roots = tags.filter(tag => version.test(tag) && !(repo === 'process' && ['v1.0.0', 'v1.0.1'].includes(tag)))
    if (roots.length) {
      counts.libraries++
      const tag = roots.sort(compareVersion).at(-1)
      const line = archive.split('## Reading the History')[0].split('\n').find(row =>
        row.startsWith('| [') && row.includes('/' + repo + '/') && row.includes('[' + tag + ']('))
      if (!line) errors.push('Check current version for ' + repo + '/' + tag)
      else manifests.push({ repo, tag, file: 'go.mod', minimum: line.split(' | ')[2] })
    }
    for (const tag of new Set([...tags, ...dates.keys()])) {
      const name = repo + '/' + tag
      if (version.test(tag)) {
        counts.roots++
        const entry = expected.get(name)
        if (!entry) errors.push('Missing root release ' + name)
        else {
          const time = dates.get(tag)
          if (time ? entry.date !== time.slice(0, 10) + ' (release)' : !entry.date.endsWith('(source)')) {
            errors.push('Check date and provenance for ' + name)
          }
          if (time && (time > latestTime) !== Boolean(pending?.[entry.name]?.split(' ').includes(tag))) {
            errors.push('Check framework period for ' + name)
          }
          expected.delete(name)
        }
        continue
      }
      const [path, number] = [tag.slice(0, tag.lastIndexOf('/')), tag.split('/').at(-1)]
      if (!version.test(number) || !tag.includes('/')) continue
      const legacy = inherited.get(repo + '/' + path)
      if (legacy) {
        if (!repos.some(r => r.repo === legacy && r.tags.includes(number))) errors.push('Check inherited tag ' + name)
        continue
      }
      if (['docs', 'docs/bench', 'examples', 'integration'].includes(path)) continue
      counts.nested++
      const id = repo + '/' + path
      if (!modules.has(id) || compareVersion(modules.get(id).number, number) < 0) {
        modules.set(id, { repo, path, number })
      }
      if (!tags.includes(number) && !archive.includes('/' + repo + '/releases/tag/' + tag + ')') &&
          !archive.includes('/' + repo + '/tree/' + tag + ')')) errors.push('Check independent module ' + name)
    }
  }
  for (const key of expected.keys()) errors.push('No upstream tag for ' + key)
  for (const { repo, path, number } of modules.values()) {
    const link = '/' + repo + '/tree/' + path + '/' + number + ')'
    const line = archive.split('## Drivers and helpers')[1]?.split('\n').find(row => row.startsWith('| [') && row.includes(link))
    if (!line || line.split(' | ')[1] !== number) errors.push('Missing current module ' + repo + '/' + path + '/' + number)
    else manifests.push({ repo, tag: path + '/' + number, file: path + '/go.mod', minimum: line.split(' | ')[2] })
  }
  return { errors, modules, counts, manifests }
}

export function checkMinimum({ repo, tag, minimum }, source) {
  const actual = source.match(/^go\s+([\d.]+)/m)?.[1]
  if (!actual || actual !== minimum) throw new Error(`${repo}/${tag} requires Go ${actual}, archive says ${minimum}`)
}

async function audit() {
  syncPeriods(false)
  const archive = readFileSync(new URL('../../versions/libraries.md', import.meta.url), 'utf8')
  const { latest } = JSON.parse(readFileSync(new URL('../data/release.json', import.meta.url)))
  const { sinceLatest } = JSON.parse(readFileSync(new URL('../data/library-periods.json', import.meta.url)))
  const { stdout } = await run('gh', ['api', 'repos/goforj/goforj/releases/latest'])
  const framework = JSON.parse(stdout)
  if (framework.tag_name !== latest) throw new Error('Update the framework archive for ' + framework.tag_name)
  const org = await pages('orgs/goforj/repos?type=public&per_page=100')
  const queue = org.map(r => r.name).filter(name => !excluded.has(name))
  const repos = []
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (queue.length) repos.push(await inventory(queue.shift()))
  }))
  const { errors, modules, counts, manifests } = coverage(archive, repos, framework.published_at, sinceLatest)
  if (errors.length) throw new Error(errors.sort().join('\n'))
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (manifests.length) {
      const item = manifests.shift()
      const endpoint = `repos/goforj/${item.repo}/contents/${item.file}?ref=${encodeURIComponent(item.tag)}`
      const { stdout } = await run('gh', ['api', endpoint, '-H', 'Accept: application/vnd.github.raw+json'])
      checkMinimum(item, stdout)
    }
  }))
  console.log(`Checked ${repos.length} public library repositories, ${counts.roots} root tags and ${counts.nested} nested tags across ${modules.size} driver, tool and helper modules.`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await audit()
