import { execFileSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { compareVersion } from '../releases.mjs'

const tag = process.argv[2]
if (!/^v\d+\.\d+\.\d+$/.test(tag)) throw new Error('Usage: npm run release:prepare -- vX.Y.Z')
const root = process.env.GOFORJ_ROOT || fileURLToPath(new URL('../../../../goforj/', import.meta.url))
const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' })
const tags = git('tag', '--list', 'v*').split('\n').filter(t => /^v\d+\.\d+\.\d+$/.test(t)).sort(compareVersion)
const previous = tags[tags.indexOf(tag) - 1]
if (!previous) throw new Error('Fetch framework tags and select a numbered release with a predecessor.')
const pages = readdirSync(new URL('../../versions/releases/', import.meta.url))
const missing = tags.filter(t => compareVersion(t, tag) < 0 && !pages.includes(t + '.md'))
if (missing.length) console.warn('Check undocumented earlier tags', missing.join(', '))

const repo = 'goforj/goforj'
const url = 'https://github.com/' + repo
const api = endpoint => JSON.parse(execFileSync('gh', ['api', 'repos/' + repo + '/' + endpoint], { encoding: 'utf8' }))
const release = api('releases/tags/' + tag)
console.log('#', tag, release.published_at, release.html_url)
console.log(release.body)
const documents = git('ls-tree', '--name-only', tag, 'UPGRADING.md')
if (documents.trim()) {
  const upgrade = git('show', tag + ':UPGRADING.md')
  const section = upgrade.split(/^## /m).find(part => part.startsWith(tag + '\n'))
  if (section) console.log('\n## Upgrade instructions at the tag\n' + section.slice(tag.length).trim())
  else console.log('Review the headings in ' + url + '/blob/' + tag + '/UPGRADING.md')
}
console.log('\n## Framework and generated Project requirements')
console.log(url + '/compare/' + previous + '...' + tag)
for (const file of ['go.mod', 'internal/coredeps/modules.go']) {
  const diff = git('diff', '-U0', previous, tag, '--', file)
  const pins = diff.split('\n').filter(line => /^[+-]/.test(line) && /^(?:[+-]go )|(?:goforj\.dev|github\.com\/goforj\/).*?v\d+\./.test(line))
  if (pins.length) console.log('\n' + file + '\n```diff\n' + pins.join('\n') + '\n```')
}
console.log('\n## Upgrade documents')
for (const file of git('diff', '--name-only', previous, tag).split('\n').filter(f => /upgrad.*\.md$/i.test(f))) {
  console.log(url + '/blob/' + tag + '/' + file)
}
console.log('\n## Commits and PR media')
const commits = git('log', '--format=%s', previous + '..' + tag)
for (const subject of commits.trim().split('\n')) {
  const number = subject.match(/\(#(\d+)\)$/)?.[1]
  console.log('\n' + subject)
  if (!number) continue
  console.log(url + '/pull/' + number)
  const body = api('pulls/' + number).body || ''
  for (const line of body.split('\n')) {
    if (/\.gif\b|user-attachments\//i.test(line)) console.log(line)
  }
}
