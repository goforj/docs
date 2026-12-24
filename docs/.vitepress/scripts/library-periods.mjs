import { changeTopics } from '../releases.mjs'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import periods from '../data/library-periods.json' with { type: 'json' }

const versions = new URL('../../versions/', import.meta.url)
const marker = '<!-- library-period:start -->'
const end = '<!-- library-period:end -->'

// Preserve the archive as the single source for dates, version links and summaries.
export function archiveEntries(markdown) {
  const entries = new Map()
  let name
  for (const line of markdown.split('## Drivers and helpers')[0].split('\n')) {
    const heading = line.match(/^## (\S+) \{#/)
    if (heading) name = heading[1]
    if (!line.startsWith('| [v')) continue
    const [, link, tag, date, summary, labels] = line.match(/^\| (\[(v[\d.]+)\]\([^)]+\)) \| (.+?) \| (.+) \| ([^|]+) \|$/) || []
    const topics = labels?.split(', ')
    if (!name || !tag || topics.some(topic => !changeTopics.includes(topic))) {
      throw new Error('Invalid library entry ' + line)
    }
    const key = name + ' ' + tag
    if (entries.has(key)) throw new Error('Duplicate ' + key)
    entries.set(key, { name, link, date, topics, summary: summary.replaceAll('](#', '](/versions/libraries#') })
  }
  return entries
}

export function libraryIndex(markdown) {
  const entries = archiveEntries(markdown)
  const items = []
  for (const [period, groups] of Object.entries(periods)) {
    for (const [name, tags] of Object.entries(groups)) {
      for (const version of tags.split(' ')) {
        const entry = entries.get(name + ' ' + version)
        if (!entry) throw new Error('Missing archive entry for ' + name + ' ' + version)
        const anchor = name.toLowerCase() + '-' + version.replaceAll('.', '-')
        items.push({
          detail: markdown.includes('{#' + anchor + '}') ? '/versions/libraries#' + anchor : '',
          name, version, period, topics: entry.topics, date: entry.date.slice(0, 10), source: entry.date.endsWith('(source)'),
          url: entry.link.slice(entry.link.indexOf('](') + 2, -1),
          summary: entry.summary.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[`*]/g, '')
        })
      }
    }
  }
  return items.reverse().sort((a, b) => b.date.localeCompare(a.date) ||
    Number(b.period === 'sinceLatest') - Number(a.period === 'sinceLatest'))
}

export function expandPeriod(source, groups, entries) {
  if (source.includes(marker) && !source.endsWith(end + '\n')) throw new Error('Keep the generated library section last')
  const body = source.split(marker)[0].trimEnd()
  const mentioned = new Set(body.replaceAll(/[*`]/g, '').match(/\b\w+ v\d+\.\d+\.\d+\b/g))
  const rows = []
  for (const [name, tags] of Object.entries(groups)) {
    for (const tag of tags.split(' ')) {
      const key = name + ' ' + tag
      const entry = entries.get(key)
      if (!entry) throw new Error('Unknown or already assigned tag ' + key)
      entries.delete(key)
      // Leave the detailed example in charge when the page already names this release.
      if (mentioned.has(key)) continue
      rows.push(`| **${name}** ${entry.link} | ${entry.date} | ${entry.summary} |`)
    }
  }
  if (!rows.length) return body + '\n'
  return [body, '', marker, '', '## Independent library releases', '',
    'These changes shipped separately. Check `go.mod` for the versions your Project uses.', '',
    '| Library | UTC date | What changed |', '| --- | --- | --- |', ...rows, '', end, ''].join('\n')
}

export function syncPeriods(write) {
  const archive = fs.readFileSync(new URL('libraries.md', versions), 'utf8')
  const entries = archiveEntries(archive)
  const latest = JSON.parse(fs.readFileSync(new URL('../data/release.json', import.meta.url))).latest
  if (periods.sinceLatest) {
    const recent = archive.split('## Library Release Lines')[0]
    if (!recent.includes('## Since GoForj ' + latest + ' {#since-latest}')) {
      throw new Error('Review independent releases since the previous framework tag')
    }
    const summary = expandPeriod(recent, periods.sinceLatest, entries)
    if (summary.includes(marker)) throw new Error('Describe each pending release in the library introduction')
  }
  const updates = []
  for (const name of fs.readdirSync(new URL('releases/', versions)).filter(name => name.endsWith('.md'))) {
    const file = new URL('releases/' + name, versions)
    const source = fs.readFileSync(file, 'utf8')
    const expanded = expandPeriod(source, periods[name.slice(0, -3)] || {}, entries)
    if (source !== expanded) updates.push({ file, expanded })
  }
  if (entries.size) throw new Error('Assign library releases to framework periods in library-periods.json: ' + [...entries.keys()].join(', '))
  if (!write && updates.length) throw new Error('Run npm run release:sync to refresh ' + updates.length + ' release pages')
  for (const { file, expanded } of updates) fs.writeFileSync(file, expanded)
  console.log('Updated ' + updates.length + ' release pages.')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) syncPeriods(process.argv.includes('--write'))
