// Published source dates can run backwards for retrospective tags.
export function compareVersion(a, b) {
  const left = a.replace(/^v/, '').split('.').map(Number)
  const right = b.replace(/^v/, '').split('.').map(Number)
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2]
}

export const changeTopics = ['Features', 'Performance', 'Fixes', 'Maintenance']

function validChanges(groups) {
  return groups && Object.keys(groups).length && Object.entries(groups).every(([topic, items]) =>
    changeTopics.includes(topic) && items && typeof items === 'object' && !Array.isArray(items) &&
    Object.keys(items).length && Object.entries(items).every(([area, text]) =>
      area.trim() && typeof text === 'string' && text.trim()))
}

// Reuse the same rendered Markdown, including highlighted examples and copy controls.
// Each page owns its own heading IDs, so qualify them when combining pages.
export function inlineRelease(html, version) {
  const byline = html.match(/<p><a href="\/versions\/changelog"[^>]*>All releases<\/a>.*?<\/p>/)
  if (!byline) throw new Error('Missing release byline for ' + version)
  const prefix = version.replaceAll('.', '-') + '-'
  return html.slice(byline.index + byline[0].length).trim()
    .replace(/(id="|href="#)([^"]+)"/g, (_, attr, id) => attr + prefix + id + '"')
    .replace(/<(\/?)h2(?=[ >])/g, '<$1h3')
}

export function inlineLibrary(html, anchor) {
  const start = html.indexOf('<h3 id="' + anchor + '"')
  if (start < 0) throw new Error('Missing library details for ' + anchor)
  const body = html.slice(html.indexOf('</h3>', start) + '</h3>'.length)
  return body.split(/<h[23] /, 1)[0].trim()
}

export function releaseIndex(pages) {
  const rows = pages.map(({ url, src, html = '', frontmatter: meta }) => {
    const steps = Object.entries(meta.upgrades || {})
    const version = url.split('/').pop()
    if (!/^v\d+\.\d+\.\d+$/.test(version) || !meta.title?.startsWith(version + ' · ') ||
        !meta.description || !/^\d{4}-\d{2}-\d{2}$/.test(meta.date) || !/^\d+\.\d+\.\d+$/.test(meta.go) ||
        meta.action || meta.impact || ((meta.breaking || meta.upgrades) && !steps.length) ||
        steps.some(([kind, text]) => !['Code', 'Configuration', 'Database', 'Operations'].includes(kind) ||
          typeof text !== 'string' || !text.trim()) || Boolean(meta.measurement) !== Boolean(meta.metric) || !['release', 'source'].includes(meta.provenance) ||
        meta.category || !validChanges(meta.changes) ||
        (meta.measurement && !meta.changes.Performance?.[meta.metricArea])) {
      throw new Error('Check release metadata in ' + url)
    }
    const changes = Object.fromEntries(changeTopics.filter(topic => meta.changes[topic]).map(topic => [topic, meta.changes[topic]]))
    const terms = Object.values(changes).flatMap(group => Object.entries(group).flat())
    const search = src.replace(/^---[\s\S]*?\n---/, '').replace(/<[^>]*>|\]\([^)]+\)/g, ' ')
    const anchors = [...html.matchAll(/<h2 id="([^"]+)"/g)].map(([, id]) => id)
    const examples = [...src.matchAll(/^```(?:go|sh|bash|dotenv)\b/gm)].length
    const standalone = [...src.matchAll(/^\| \*\*(\w+)\*\* \[v/gm)].map(([, name]) => name)
    const libraries = [...new Set([...(meta.libraries || []), ...standalone])].sort()
    return { ...meta, changes, version, url, anchors, examples, libraries, headline: meta.title.slice(version.length + 3),
      text: [meta.title, meta.description, ...terms, ...steps.flat(), ...libraries, search].join(' ').toLowerCase() }
  }).sort((a, b) => compareVersion(b.version, a.version))
  return rows.map((row, i) => {
    const older = rows[i + 1]
    const compiler = older && compareVersion(row.go, older.go) > 0 ? row.go : ''
    const upgrades = { ...(compiler && { Go: 'Use Go ' + compiler + ' or later.' }), ...row.upgrades }
    return { ...row, compiler, upgrades, hasSteps: Object.keys(upgrades).length > 0 }
  })
}

export function inRange(rows, from, to) {
  return rows.filter(r => compareVersion(r.version, from) > 0 && compareVersion(r.version, to) <= 0)
}

function matchesTerms(text, terms) {
  return terms.every(term => text.includes(term))
}

// A complete version is a lookup. A partial version or phrase is a text search.
export function releaseQuery(query, library, names) {
  const terms = query.toLowerCase().trim().split(/\s+/)
  const tag = terms.find(t => /^v?\d+\.\d+\.\d+$/.test(t))
  const name = tag && names.find(n => terms.includes(n.toLowerCase()))
  return {
    terms: terms.filter(t => t !== tag && t !== name?.toLowerCase()),
    tag: tag ? 'v' + tag.replace(/^v/, '') : '',
    namedLibrary: name,
    library: name || library,
    conflict: Boolean(name && library && name !== library)
  }
}

export function matching(rows, query, topic, library, names = [], packages = []) {
  const q = releaseQuery(query, library, names)
  if (q.conflict) return []
  // A badge narrows an existing framework lookup even when both projects share a tag.
  const frameworkMatch = q.tag && !q.namedLibrary && rows.some(r => r.version === q.tag && r.libraries.includes(q.library))
  const byPackage = q.tag && q.library && !frameworkMatch
  const periods = byPackage && new Set(packages.filter(p => p.name === q.library && p.version === q.tag).map(p => p.period))
  const group = changeTopics.includes(topic)
  const area = q.library
  return rows.filter(r => (!q.tag || (byPackage ? periods.has(r.version) : r.version === q.tag)) &&
    matchesTerms(r.text, q.terms) && (byPackage || !q.library || r.libraries.includes(q.library)) &&
    (!topic || (group && (area ? r.changes[topic]?.[area] : r.changes[topic])) ||
      (topic === 'Breaking changes' && r.breaking) || (topic === 'Upgrade steps' && r.hasSteps)))
    .map(r => {
      if (!group) return r
      const items = r.changes[topic]
      return { ...r, changes: { [topic]: area ? { [area]: items[area] } : items } }
    })
}

export function matchingLibraries(packages, query, library, names, topic = '') {
  const q = releaseQuery(query, library, names)
  if (q.conflict || (q.tag && !q.library) || (!query.trim() && !library)) return []
  return packages.filter(p => (!topic || p.topics.includes(topic)) && (!q.library || p.name === q.library) && (!q.tag || p.version === q.tag) &&
    matchesTerms([p.name, p.version, p.summary].join(' ').toLowerCase(), q.terms))
}

// Persist only expanded lists. A shared URL cannot request more rows than the archive holds.
export function restoredLimit(value, initial, total) {
  const shown = Number(value)
  return Number.isInteger(shown) && shown > initial ? Math.min(shown, total) : initial
}
