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
    const [, link, tag, date, summary] = line.match(/^\| (\[(v[\d.]+)\]\([^)]+\)) \| (.+?) \| (.+) \|$/) || []
    if (!name || !tag) throw new Error('Invalid library entry ' + line)
    const key = name + ' ' + tag
    if (entries.has(key)) throw new Error('Duplicate ' + key)
    entries.set(key, { name, link, date, summary: summary.replaceAll('](#', '](/versions/libraries#') })
  }
  return entries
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
  const entries = archiveEntries(fs.readFileSync(new URL('libraries.md', versions), 'utf8'))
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
