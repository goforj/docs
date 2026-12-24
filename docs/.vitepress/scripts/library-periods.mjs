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

// Drivers and tools can ship outside their parent library's tag sequence.
export function modulePeriods(archive) {
  const periods = new Map()
  const notes = archive.split('### Releases outside the root version sequence')[1] || ''
  for (const line of notes.split('\n').filter(line => line.startsWith('- '))) {
    const match = line.match(/^- \[GoForj (v[\d.]+)\]\(\/versions\/releases\/\1\) · (.+)$/)
    if (!match) throw new Error('Assign the independent module to a framework release: ' + line)
    const [, version, summary] = match
    if (!periods.has(version)) periods.set(version, [])
    periods.get(version).push(summary)
  }
  return periods
}

export function expandPeriod(source, groups, entries, modules = [], pending = false) {
  if (source.includes(marker) && !source.endsWith(end + '\n')) throw new Error('Keep the generated library section last')
  const body = source.split(marker)[0].trimEnd()
  const mentioned = pending && new Set(body.replaceAll(/[*`]/g, '').match(/\b\w+ v\d+\.\d+\.\d+\b/g))
  const rows = []
  for (const [name, tags] of Object.entries(groups)) {
    for (const tag of tags.split(' ')) {
      const key = name + ' ' + tag
      const entry = entries.get(key)
      if (!entry) throw new Error('Unknown or already assigned tag ' + key)
      entries.delete(key)
      // Pending releases have full examples above the archive. Closed periods always list every tag.
      if (pending && mentioned.has(key)) continue
      rows.push(`| **${name}** ${entry.link} | ${entry.date} | ${entry.summary} |`)
    }
  }
  if (!rows.length && !modules.length) return body + '\n'
  const section = [body, '', marker, '', '## Independent library releases', '',
    'These versions shipped during this release period. Check `go.mod` to see which ones your Project uses.', '']
  if (rows.length) section.push('| Library | UTC date | What changed |', '| --- | --- | --- |', ...rows, '')
  if (modules.length) section.push('**Drivers and tools**', '', ...modules.map(note => '- ' + note), '')
  return [...section, end, ''].join('\n')
}

export function syncPeriods(write) {
  const archive = fs.readFileSync(new URL('libraries.md', versions), 'utf8')
  const entries = archiveEntries(archive)
  const modules = modulePeriods(archive)
  const latest = JSON.parse(fs.readFileSync(new URL('../data/release.json', import.meta.url))).latest
  if (periods.sinceLatest) {
    const recent = archive.split('## Library Release Lines')[0]
    if (!recent.includes('## Since GoForj ' + latest + ' {#since-latest}')) {
      throw new Error('Review independent releases since the previous framework tag')
    }
    const summary = expandPeriod(recent, periods.sinceLatest, entries, [], true)
    if (summary.includes(marker)) throw new Error('Describe each pending release in the library introduction')
  }
  const updates = []
  for (const name of fs.readdirSync(new URL('releases/', versions)).filter(name => name.endsWith('.md'))) {
    const file = new URL('releases/' + name, versions)
    const source = fs.readFileSync(file, 'utf8')
    const tag = name.slice(0, -3)
    const expanded = expandPeriod(source, periods[tag] || {}, entries, modules.get(tag))
    modules.delete(tag)
    if (source !== expanded) updates.push({ file, expanded })
  }
  if (modules.size) throw new Error('Missing framework pages for independent modules: ' + [...modules.keys()].join(', '))
  if (entries.size) throw new Error('Assign library releases to framework periods in library-periods.json: ' + [...entries.keys()].join(', '))
  if (!write && updates.length) throw new Error('Run npm run release:sync to refresh ' + updates.length + ' release pages')
  for (const { file, expanded } of updates) fs.writeFileSync(file, expanded)
  console.log('Updated ' + updates.length + ' release pages.')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) syncPeriods(process.argv.includes('--write'))
