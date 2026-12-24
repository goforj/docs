// Published source dates can run backwards for retrospective tags.
export function compareVersion(a, b) {
  const left = a.replace(/^v/, '').split('.').map(Number)
  const right = b.replace(/^v/, '').split('.').map(Number)
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2]
}

export function releaseIndex(pages) {
  const rows = pages.map(({ url, src, html = '', frontmatter: meta }) => {
    const version = url.split('/').pop()
    if (!/^v\d+\.\d+\.\d+$/.test(version) || !meta.title?.startsWith(version + ' · ') ||
        !meta.description || !/^\d{4}-\d{2}-\d{2}$/.test(meta.date) || !/^\d+\.\d+\.\d+$/.test(meta.go) ||
        (meta.breaking && !meta.action) || Boolean(meta.measurement) !== Boolean(meta.metric) || !['release', 'source'].includes(meta.provenance) ||
        !['Features', 'Fixes', 'Performance'].includes(meta.category) ||
        Boolean(meta.action) !== Boolean(meta.impact) || Boolean(meta.preview) !== Boolean(meta.previewAlt)) {
      throw new Error('Check release metadata in ' + url)
    }
    const search = src.replace(/^---[\s\S]*?\n---/, '').replace(/<[^>]*>|\]\([^)]+\)/g, ' ')
    const titles = [...src.matchAll(/^## (.+)$/gm)].map(([, title]) => title)
    const anchors = [...html.matchAll(/<h2 id="([^"]+)"/g)].map(([, id]) => id)
    const sections = anchors.map((id, index) => ({ id, title: titles[index] }))
    const examples = [...src.matchAll(/^```(?:go|sh|bash|dotenv)\b/gm)].length
    const standalone = [...src.matchAll(/^\| \*\*(\w+)\*\* \[v/gm)].map(([, name]) => name)
    const libraries = [...new Set([...(meta.libraries || []), ...standalone])].sort()
    return { ...meta, version, url, anchors, sections, examples, libraries, headline: meta.title.slice(version.length + 3),
      text: [meta.title, meta.description, meta.action, ...libraries, search].join(' ').toLowerCase() }
  }).sort((a, b) => compareVersion(b.version, a.version))
  return rows.map((row, i) => {
    const older = rows[i + 1]
    const compiler = older && compareVersion(row.go, older.go) > 0 ? row.go : ''
    return { ...row, compiler }
  })
}

export function inRange(rows, from, to) {
  return rows.filter(r => compareVersion(r.version, from) > 0 && compareVersion(r.version, to) <= 0)
}

export function matching(rows, query, topic, library) {
  const terms = query.trim().toLowerCase().split(/\s+/)
  return rows.filter(r => terms.every(term => r.text.includes(term)) &&
    (!library || r.libraries?.includes(library)) &&
    (!topic || r.category === topic || (topic === 'Breaking changes' && r.breaking) || (topic === 'Upgrade steps' && (r.action || r.compiler))))
}
