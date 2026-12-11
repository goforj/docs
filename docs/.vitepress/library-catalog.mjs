// sectionText finds a named section of the library reference.
function sectionText(source, heading) {
  const sections = [...source.matchAll(/^## (.+)\n([\s\S]*?)(?=^## |$(?![\s\S]))/gm)]
  return sections.find(match => heading.test(match[1]))
}

// libraryBenchmarkLink prefers recorded comparisons, then the library's published results.
export function libraryBenchmarkLink(source, slug, evidence) {
  if (slug === 'web' && evidence.web.scenarios.some(scenario => scenario.rows.length)) {
    return '/performance#bench-http'
  }
  if (evidence.driverStories.some(story => story.id === slug && story.rows.length)) {
    return `/performance#bench-${slug}`
  }
  const section = source.match(/^#{2,3} (?:Benchmarks|Performance(?: Benchmarks)?|Generation Performance) \{#([a-z0-9-]+)\}$/im)
  return section ? `/${slug}#${section[1]}` : ''
}

// libraryInstallCommand returns the documented standalone command or root module install.
export function libraryInstallCommand(source, repo) {
  const command = source.match(/^(?:go (?:get|install) (?:github\.com\/goforj|goforj\.dev)\/\S+|forj atlas:install(?:[ \t]+--agent[ \t]+[a-z][a-z0-9-]*)?)[ \t]*$/m)?.[0]
  if (command) return command.trim()

  // The catalog copies the root module. The reference explains how to select a driver.
  const roots = [`github.com/goforj/${repo}`, `goforj.dev/${repo}`]
  const combined = source.matchAll(/^go get (\S+)[ \t]+(?:github\.com\/goforj|goforj\.dev)\/\S+/gm)
  for (const [, module] of combined) {
    const root = module.replace(/@[^/]+$/, '').replace(/\/v\d+$/, '')
    if (roots.includes(root)) return `go get ${module}`
  }
  return ''
}

// plainLabel reads both badge-based Markdown tables and HTML driver tables.
function plainLabel(cell) {
  return (cell.match(/!\[([^\]]+)\]/)?.[1] || cell.match(/alt="([^"]+)"/)?.[1] || cell.replace(/<[^>]+>/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '')).trim()
}

const driverLabels = { mailsmtp: 'SMTP', mailresend: 'Resend', mailpostmark: 'Postmark', mailmailgun: 'Mailgun', mailsendgrid: 'SendGrid', mailses: 'Amazon SES', maillog: 'Log', mailfake: 'Fake' }

export function libraryDrivers(source, slug) {
  if (slug === 'web') {
    const packages = sectionText(source, /^Package map\b/i)?.[2] || source
    const names = [...new Set([...packages.matchAll(/(?:github\.com\/goforj|goforj\.dev)\/web\/adapter\/([a-z0-9-]+)/g)].map(match => match[1] === 'echoweb' ? 'Echo' : match[1]))]
    return { kind: 'adapter', anchor: 'choose-an-entry-point', names }
  }
  const section = [...source.matchAll(/^## (.+)\n([\s\S]*?)(?=^## |$(?![\s\S]))/gm)]
    .find(match => /^(Drivers|Driver Matrix|Driver Capabilities|SDK drivers)\s*(?:\{|$)/i.test(match[1]) && /\|[^\n]*Driver|<th\b[^>]*>\s*Driver/i.test(match[2]))
  if (!section) return { kind: 'driver', anchor: '', names: [] }
  const anchor = section[1].match(/\{#([^}]+)\}/)?.[1] || 'drivers'
  const names = []
  for (const row of section[2].split('\n').filter(line => line.startsWith('|'))) {
    if (row.split('|').slice(1, -2).some(cell => /^(planned|deferred)$/i.test(cell.trim()))) continue
    const cell = row.split('|')[1]?.trim()
    if (!cell || /^[:\s-]+$/.test(cell) || /^(Driver|Backend)/i.test(cell)) continue
    const label = plainLabel(cell)
    if (label) names.push(driverLabels[label] || label)
  }
  for (const row of section[2].matchAll(/<tr>\s*<td[^>]*>([\s\S]*?)<\/td>/g)) {
    const label = plainLabel(row[1])
    if (label) names.push(label)
  }
  return { kind: 'driver', anchor, names: [...new Set(names)] }
}

// matchingLibraryDrivers highlights the relevant badges without hiding other supported drivers.
export function matchingLibraryDrivers(slug, names, query) {
  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(term => term && term !== slug)
  return names.filter(name => terms.some(term => name.toLocaleLowerCase().includes(term)))
}

// libraryProofBadges reuses published summary badges and preserves the scope of their measurements.
export function libraryProofBadges(source) {
  const releaseMarker = '<!-- goforj:release-badges:start -->'
  let header = source.split(/^## /m, 1)[0]
  if (!header.includes(releaseMarker)) {
    // A migration notice can precede the repository's badge paragraph.
    const badgeParagraph = [...source.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
      .find(([, paragraph]) => paragraph.includes(releaseMarker))
    header = badgeParagraph?.[1] ?? header
  }
  const badges = new Map()
  for (const [tag] of header.matchAll(/<img\b[^>]+>/gi)) {
    const src = tag.match(/\bsrc="([^"]+)"/i)?.[1]
    const alt = tag.match(/\balt="([^"]*)"/i)?.[1] || ''
    if (!src?.startsWith('https://') || !URL.canParse(src)) continue
    const url = new URL(src.replaceAll('&amp;', '&'))
    if (url.hostname === 'img.shields.io' && url.pathname === '/badge/dynamic/json') {
      const feed = url.searchParams.get('url') || ''
      const field = url.searchParams.get('query')
      if (/^https:\/\/raw\.githubusercontent\.com\/goforj\/[\w-]+\/release-badges\/release\.json$/.test(feed)) {
        const kind = field === '$.count' ? 'release_count' : field === '$.display' ? 'version' : null
        if (kind) badges.set(kind, { kind, label: alt || (kind === 'release_count' ? 'Published releases' : 'Version'), image: src.replaceAll('&amp;', '&') })
      }
      continue
    }
    if (url.hostname === 'img.shields.io' && (/^\/github\/v\/(?:tag|release)\/goforj\/[\w-]+(?:\.svg)?$/.test(url.pathname) || /^\/badge\/version[-/]/.test(url.pathname))) {
      badges.set('version', { kind: 'version', label: alt || 'Version', image: url.href })
      continue
    }
    const badge = url.hostname === 'img.shields.io'
      ? decodeURIComponent(url.pathname).match(/^\/badge\/(go|unit_tests|integration_tests|local_integration_tests|tests)-([\d.+/]+)-[a-z]+(?:\.svg)?$/)
      : null
    if (badge) {
      const [, kind, value] = badge
      const labels = { unit_tests: 'unit tests', integration_tests: 'integration tests', local_integration_tests: 'local integration tests', tests: 'tests' }
      if (kind === 'go') badges.set(kind, { kind, label: `Go ${value}`, image: src })
      else if (/^\d+$/.test(value)) badges.set(kind, { kind, label: `${Number(value).toLocaleString('en-US')} ${labels[kind]}`, image: src })
      continue
    }

    if (url.hostname === 'github.com' && /^\/goforj\/[\w-]+\/actions\/workflows\/(?:ci|go|tests?)\.ya?ml\/badge\.svg$/.test(url.pathname)) {
      badges.set('test_status', { kind: 'test_status', label: alt || 'Test workflow status', image: src })
      continue
    }
    if (url.hostname === 'codecov.io' && /^\/(?:gh|github)\/goforj\/[\w-]+\/graph\/badge\.svg$/.test(url.pathname)) {
      url.searchParams.delete('token')
      if (!badges.has('coverage')) badges.set('coverage', { kind: 'coverage', label: 'Coverage', image: url.href })
      continue
    }
    if (url.hostname !== 'raw.githubusercontent.com' || !/^\/goforj\/[\w-]+\/main\/docs\/assets\//.test(url.pathname)) continue

    const file = url.pathname.split('/').at(-1)
    if (/^(?:summary-)?status\.svg$/.test(file)) {
      badges.set('version', { kind: 'version', label: alt || 'Version', image: url.href })
    } else if (/^(?:summary-)?go\.svg$/.test(file)) {
      const version = alt.match(/\bGo:? (\d+(?:\.\d+)+)(?:\+| or newer)/)?.[1]
      if (version) badges.set('go', { kind: 'go', label: `Go ${version}+`, image: src })
    } else if (/^(?:summary-)?coverage\.svg$/.test(file)) {
      const value = alt.match(/\d+(?:\.\d+)?%/)?.[0]
      badges.set('coverage', { kind: 'coverage', label: value ? `${value} unit coverage` : alt || 'Coverage', image: src })
    } else if (/^(?:summary-|unit-|integration-)?tests\.svg$/.test(file) && /tests/i.test(alt)) {
      const kind = /integration/i.test(alt) ? 'integration_tests' : /unit tests/i.test(alt) ? 'unit_tests' : 'tests'
      badges.set(kind, { kind, label: alt, image: src })
    }
  }
  return ['go', 'test_status', 'version', 'release_count', 'coverage', 'tests', 'unit_tests', 'integration_tests', 'local_integration_tests'].flatMap(kind => badges.has(kind) ? [badges.get(kind)] : [])
}
