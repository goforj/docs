const base = 'https://goforj.dev/versions'

function escapeXML(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

// Source-only dates belong to retrospective tags and cannot establish publication time.
export function releaseFeed(framework, libraries) {
  const published = libraries.filter(r => !r.source).map(r => ({ ...r, title: r.name + ' ' + r.version }))
  const items = [
    ...published.filter(r => r.period === 'sinceLatest'),
    ...framework.filter(r => r.provenance === 'release').map(r => ({
      title: 'GoForj ' + r.title, date: r.date, summary: r.description, url: base + '/releases/' + r.version
    })),
    ...published.filter(r => r.period !== 'sinceLatest')
  ].sort((a, b) => b.date.localeCompare(a.date))
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>GoForj releases</title>
<link>${base}/changelog</link>
<description>Published framework and standalone library releases</description>
<atom:link href="${base}/releases.xml" rel="self" type="application/rss+xml" />
${items.map(item => `<item>
<title>${escapeXML(item.title)}</title>
<link>${escapeXML(item.url)}</link>
<guid isPermaLink="true">${escapeXML(item.url)}</guid>
<pubDate>${new Date(item.date).toUTCString()}</pubDate>
<description>${escapeXML(item.summary)}</description>
</item>`).join('\n')}
</channel>
</rss>\n`
}
