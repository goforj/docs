import { defineConfig, type DefaultTheme } from 'vitepress'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import release from './data/release.json'
import { releaseFeed } from './release-feed.mjs'
import { libraryIndex } from './scripts/library-periods.mjs'
import { compareVersion } from './releases.mjs'
import { pageMarkdown, markdownPath } from './page-markdown.mjs'
import { libraryArtworkURL, reserveLibraryLogoSpace } from './library-logo-layout.mjs'
import { themePreferencePlugin } from './theme-preference.mjs'
import libraryArtwork from '../public/assets/library-marks/sources.json'

const lucideIconKeys = [
  'cpu',
  'circle-off',
  'route',
  'activity',
  'app-window',
  'bell',
  'blocks',
  'brain-circuit',
  'chevron-left',
  'chevron-right',
  'clock',
  'database',
  'database-zap',
  'file',
  'flag',
  'git-branch',
  'globe',
  'gauge',
  'hard-drive',
  'key-round',
  'mail',
  'package-2',
  'pause',
  'play',
  'radar',
  'radio',
  'rows-3',
  'scan-line',
  'search',
  'server',
  'shield-check',
  'terminal',
  'whole-word',
  'zap'
]

const simpleIconKeys = [
  'go',
  'github',
  'gin',
  'laravel',
  'mysql',
  'amazons3',
  'amazonwebservices',
  'googlepubsub',
  'googlecloudstorage',
  'vuedotjs',
  'react',
  'htmx',
  'openai',
  'anthropic',
  'claude',
  'googlegemini',
  'githubcopilot',
  'resend',
  'mailgun',
  'sendgrid',
  'amazonsimpleemailservice',
  'redis',
  'natsdotio',
  'apachekafka',
  'rabbitmq',
  'amazonsqs',
  'buffer',
  'sqlite',
  'postgresql',
  'mariadb',
  'amazondynamodb',
  'files',
  'googlecloud',
  'dropbox',
  'rclone',
  'filezilla',
  'gnubash',
  'ollama',
  'temporal',
  'meilisearch',
  'opensearch',
  'elasticsearch',
  'vault',
  'apple',
  'firebase',
  'discord',
  'slack',
  'telegram',
  'expo',
  'googlechat',
  'matrix',
  'mattermost',
  'homeassistant',
  'ifttt',
  'jira',
  'line',
  'nextcloud',
  'opsgenie',
  'pagerduty',
  'rocketdotchat',
  'signal',
  'twilio',
  'vonage',
  'wechat',
  'whatsapp',
  'zulip',
  'ntfy'
]

type IconCollection = {
  icons: Record<string, { body: string }>
}

const iconSubset = (source: IconCollection, keys: string[]) => Object.fromEntries(
  keys.flatMap((key) => source.icons[key] ? [[key, source.icons[key].body]] : [])
)

const iconSubsetPlugin = {
  name: 'goforj-icon-subset',
  resolveId(id: string) {
    if (id === 'virtual:goforj-marks') return '\0virtual:goforj-marks'
    return id === 'virtual:goforj-icons' ? '\0virtual:goforj-icons' : undefined
  },
  load(id: string) {
    if (id === '\0virtual:goforj-marks') {
      const source = new URL('../public/assets/goforj-marks.js', import.meta.url)
      this.addWatchFile(fileURLToPath(source))
      return fs.readFileSync(source, 'utf8')
    }
    if (id !== '\0virtual:goforj-icons') return undefined

    const lucide = JSON.parse(fs.readFileSync(new URL('../node_modules/@iconify-json/lucide/icons.json', import.meta.url), 'utf8')) as IconCollection
    const simple = JSON.parse(fs.readFileSync(new URL('../node_modules/@iconify-json/simple-icons/icons.json', import.meta.url), 'utf8')) as IconCollection
    return [
      `export const lucideIconBodies = ${JSON.stringify(iconSubset(lucide, lucideIconKeys))}`,
      `export const simpleIconBodies = ${JSON.stringify(iconSubset(simple, simpleIconKeys))}`
    ].join('\n')
  }
}

const headingRegex = /<h(\d*).*?>(.*?<a.*? href="#.*?".*?>.*?<\/a>)<\/h\1>/gi
const headingContentRegex = /(.*?)<a.*? href="#(.*?)".*?>.*?<\/a>/i
const h1Regex = /<h1[^>]*>(.*?)<\/h1>/i

const clearHtmlTags = (value: string) => value
  .replace(/<[^>]*>/g, '')
  .replace(/&ZeroWidthSpace;/gi, '')
  .replace(/\u200b/g, '')
const normalizeTitle = (value: string) => clearHtmlTags(value).trim().toLowerCase()
const escapeHtml = (value: string) => value
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
const decodeHtmlEntities = (value: string) => value
  .replace(/&nbsp;/gi, ' ')
  .replace(/&amp;/gi, '&')
  .replace(/&lt;/gi, '<')
  .replace(/&gt;/gi, '>')
  .replace(/&quot;/gi, '"')
  .replace(/&#39;/gi, "'")
  .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
  .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
const normalizeText = (value: string) => decodeHtmlEntities(clearHtmlTags(value))
  .replace(/\s+/g, ' ')
  .trim()
const truncateDescription = (value: string, max = 180) => {
  const text = normalizeText(value)
  if (text.length <= max) return text
  const trimmed = text.slice(0, max + 1)
  const sentence = trimmed.match(/^(.+?[.!?])\s/)
  if (sentence && sentence[1].length >= 72) return sentence[1]
  const wordBoundary = trimmed.lastIndexOf(' ')
  return `${trimmed.slice(0, wordBoundary > 100 ? wordBoundary : max).trim()}...`
}

const expandReleaseTokens = (value: string) => value
  .replaceAll('%%LATEST_RELEASE%%', release.latest)

const getPageTitle = (path: string, html: string) => {
  const h1Match = h1Regex.exec(html)
  let pageTitle = h1Match ? clearHtmlTags(h1Match[1]).trim() : ''
  if (!pageTitle) {
    const file = path.replace(/\\/g, '/').split('/').pop() || ''
    const base = file.replace(/\.md$/, '')
    pageTitle = base === 'index' ? '' : base
  }
  return pageTitle ? pageTitle.charAt(0).toUpperCase() + pageTitle.slice(1) : ''
}

const splitIntoSections = (path: string, html: string) => {
  const pageTitle = getPageTitle(path, html)
  const normalizedPath = path.replace(/\\/g, '/')
  // Keep historical APIs in the release explorer. Global searches should find current guides.
  if (normalizedPath.includes('/versions/releases/')) {
    const version = normalizedPath.split('/').pop()!.replace(/\.md$/, '')
    return [{ anchor: '', titles: ['Framework', 'Release ' + version], text: version }]
  }
  const searchMode = normalizedPath.includes('/libraries/') ? 'Library' : 'Framework'
  const result = html.split(headingRegex)
  result.shift()
  let parentTitles: string[] = []
  let hasPageTitleSection = false
  const sections: { anchor: string; titles: string[]; text: string }[] = []
  for (let i = 0; i < result.length; i += 3) {
    const level = parseInt(result[i], 10) - 1
    const heading = result[i + 1]
    const headingResult = headingContentRegex.exec(heading)
    let title = clearHtmlTags(headingResult?.[1] ?? '').trim()
    const anchor = decodeHtmlEntities(headingResult?.[2] ?? '')
    // Onboarding searches use task names while the page keeps its sequential headings.
    if (normalizedPath.endsWith('/getting-started/quickstart.md')) {
      if (anchor === 'create-the-app') title = 'Create a Project'
      if (anchor === 'run-the-app') title = 'First App'
    }
    const content = result[i + 2]
    if (!title || !content) continue

    if (level === 0 && pageTitle && normalizeTitle(title) === normalizeTitle(pageTitle)) {
      sections.push({ anchor: '', titles: [searchMode, pageTitle], text: clearHtmlTags(content) })
      parentTitles = [title]
      hasPageTitleSection = true
      continue
    }

    let titles = parentTitles.slice(0, level)
    titles[level] = title
    titles = titles.filter(Boolean)
    if (pageTitle && normalizeTitle(titles[0] || '') !== normalizeTitle(pageTitle)) {
      titles = [pageTitle, ...titles]
    }
    titles = [searchMode, ...titles]
    const seen = new Set<string>()
    titles = titles.filter((value) => {
      const key = normalizeTitle(value)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    sections.push({ anchor, titles, text: clearHtmlTags(content) })
    if (level === 0) {
      parentTitles = [title]
    } else {
      parentTitles[level] = title
    }
  }

  if (pageTitle && !hasPageTitleSection) {
    sections.unshift({
      anchor: '',
      titles: [pageTitle],
      text: clearHtmlTags(html)
    })
  }

  return sections
}

const gaMeasurementId = (process.env.GA_MEASUREMENT_ID || '')
  .trim()
  .replace(/^['"]+|['"]+$/g, '')
const isProd = process.env.NODE_ENV === 'production'
const siteUrl = (process.env.SITE_URL || 'https://goforj.dev').replace(/\/+$/, '')
const siteDescription = 'The composable stack for building with Go. Build Go applications with one cohesive application model, explicit wiring, local-first drivers, and production-ready primitives.'
const docsVersion = 'Public beta'
const faviconVersion = '20261201-white'
const socialImage = process.env.SOCIAL_IMAGE_URL || `${siteUrl}/assets/goforj-og-20261204-light.png`
const socialIcon = process.env.SOCIAL_ICON_URL || `${siteUrl}/apple-touch-icon.png?v=${faviconVersion}`
const faviconHref = (path: string) => `${path}?v=${faviconVersion}`
const analyticsHead = (isProd && gaMeasurementId)
  ? [
      ['script', { async: '', src: `https://www.googletagmanager.com/gtag/js?id=${gaMeasurementId}` }],
      ['script', {}, `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${gaMeasurementId}');`]
    ]
  : []

const deferredHashHead: [string, Record<string, string>, string] = ['script', {}, `(function(){try{if(!location.hash||location.pathname==='/versions/changelog')return;var key='__goforjDeferredHash';var path=location.pathname+location.search;sessionStorage.setItem(key,JSON.stringify({path:path,hash:location.hash}));history.replaceState(history.state||{},'',path);}catch(e){}})();`]
const searchHydrationHead: [string, Record<string, string>, string] = ['style', {}, `html:not(.gf-search-ready) .VPNavBarSearch{opacity:0}html.gf-search-ready .VPNavBarSearch{opacity:1;transition:opacity .12s ease}`]

const noindexPages = new Set<string>()

const pageUrl = (page: string) => {
  const cleanPath = page
    .replace(/(^|\/)index\.md$/, '$1')
    .replace(/\.md$/, '')
    .replace(/\/+$/, '')

  return `${siteUrl}${cleanPath ? `/${cleanPath}` : '/'}`
}

const absoluteUrl = (value: string, page: string) => {
  if (!value) return ''
  if (/^(https?:)?\/\//i.test(value)) {
    return value.startsWith('//') ? `https:${value}` : value
  }
  if (value.startsWith('/')) return `${siteUrl}${value}`

  const cleanPage = page.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '')
  const basePath = cleanPage.includes('/') ? cleanPage.split('/').slice(0, -1).join('/') : ''
  const resolved = path.posix.normalize(`/${basePath}/${value}`)
  return `${siteUrl}${resolved}`
}

const socialImageType = (value: string) => {
  const clean = value.split(/[?#]/, 1)[0].toLowerCase()
  if (clean.endsWith('.png')) return 'image/png'
  if (clean.endsWith('.webp')) return 'image/webp'
  if (clean.endsWith('.gif')) return 'image/gif'
  if (clean.endsWith('.svg')) return 'image/svg+xml'
  return 'image/jpeg'
}

const frontmatterString = (frontmatter: Record<string, unknown>, names: string[]) => {
  for (const name of names) {
    const value = frontmatter[name]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}

const frontmatterNumber = (frontmatter: Record<string, unknown>, names: string[]) => {
  for (const name of names) {
    const value = frontmatter[name]
    if (typeof value === 'number' && Number.isFinite(value)) return value
    if (typeof value === 'string' && /^\d+$/.test(value.trim())) return Number(value.trim())
  }
  return undefined
}

const deriveDescription = (content: string) => {
  const withoutNoise = content
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[\s\S]*?<\/style>/gi, '')
    .replace(/<pre\b[\s\S]*?<\/pre>/gi, '')
    .replace(/<table\b[\s\S]*?<\/table>/gi, '')
    .replace(/<nav\b[\s\S]*?<\/nav>/gi, '')
  const paragraphMatches = withoutNoise.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/gi)
  for (const match of paragraphMatches) {
    const text = truncateDescription(match[1])
    if (text.length >= 50 && !/^documentation preview$/i.test(text)) return text
  }
  const fallback = truncateDescription(withoutNoise)
  return fallback.length >= 50 ? fallback : ''
}

const imageAltRegex = /alt=(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i
const imageClassRegex = /\sclass=(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i
const imageSrcRegex = /src=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i
const imageWidthRegex = /width=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i
const imageHeightRegex = /height=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i
const ignoredImagePattern = /(?:favicon|apple-touch-icon|web-app-manifest|goforj-v7|goforj-full|goforj-letters|goforj-hammer)/i
const badgeImagePattern = /(?:shields\.io|pkg\.go\.dev\/badge|codecov\.io\/[^\s)"']*badge|github\.com\/[^\s)"']*\/actions\/workflows\/[^\s)"']*badge)/i

const imageDimensions = (html: string) => {
  const width = html.match(imageWidthRegex)?.slice(1).find(Boolean)
  const height = html.match(imageHeightRegex)?.slice(1).find(Boolean)
  return {
    width: width && /^\d+$/.test(width) ? Number(width) : undefined,
    height: height && /^\d+$/.test(height) ? Number(height) : undefined
  }
}

const deriveImage = (content: string, page: string) => {
  const imageMatches = content.matchAll(/<img\b[^>]*>/gi)
  for (const match of imageMatches) {
    const img = match[0]
    const classes = img.match(imageClassRegex)?.slice(1).find(Boolean)?.split(/\s+/) ?? []
    if (classes.includes('VPImage') && classes.includes('dark')) continue
    const rawSrc = img.match(imageSrcRegex)?.slice(1).find(Boolean)?.trim() || ''
    if (!rawSrc || rawSrc.startsWith('data:')) continue
    const src = decodeHtmlEntities(rawSrc)
    const imagePath = src.replace(/[?#].*$/, '')
    if (ignoredImagePattern.test(imagePath) || badgeImagePattern.test(imagePath)) continue

    const rawAlt = img.match(imageAltRegex)?.slice(1).find(Boolean)?.trim() || ''
    return {
      url: absoluteUrl(src, page),
      alt: normalizeText(rawAlt) || 'GoForj documentation preview',
      ...imageDimensions(img)
    }
  }

  return { url: socialImage, alt: 'GoForj, the composable stack for building with Go', width: 2400, height: 1260 }
}

const resolvePageSocialMetadata = (context: { page: string; description: string; content: string; pageData: { frontmatter?: Record<string, unknown> } }) => {
  const frontmatter = context.pageData.frontmatter || {}
  const frontmatterDescription = frontmatterString(frontmatter, ['description'])
  const socialDescription = frontmatterDescription || deriveDescription(context.content) || context.description || siteDescription
  const frontmatterImage = frontmatterString(frontmatter, ['image', 'ogImage', 'socialImage'])
  const image = frontmatterImage
    ? {
        url: absoluteUrl(frontmatterImage, context.page),
        alt: frontmatterString(frontmatter, ['imageAlt', 'ogImageAlt', 'socialImageAlt']) || 'GoForj documentation preview',
        width: frontmatterNumber(frontmatter, ['imageWidth', 'ogImageWidth', 'socialImageWidth']),
        height: frontmatterNumber(frontmatter, ['imageHeight', 'ogImageHeight', 'socialImageHeight'])
      }
    : deriveImage(context.content, context.page)

  return {
    description: socialDescription,
    image
  }
}

const libraryRewrites: Record<string, string> = {
  'libraries/collection.md': 'collection.md',
  'libraries/strings.md': 'strings.md',
  'libraries/web.md': 'web.md',
  'libraries/httpclient.md': 'httpclient.md',
  'libraries/mail.md': 'mail.md',
  'libraries/notification.md': 'notification.md',
  'libraries/search.md': 'search.md',
  'libraries/feature.md': 'feature.md',
  'libraries/secret.md': 'secret.md',
  'libraries/validation.md': 'validation.md',
  'libraries/metrics.md': 'metrics.md',
  'libraries/process.md': 'process.md',
  'libraries/command.md': 'command.md',
  'libraries/console.md': 'console.md',
  'libraries/godump.md': 'godump.md',
  'libraries/env.md': 'env.md',
  'libraries/scheduler.md': 'scheduler.md',
  'libraries/queue.md': 'queue.md',
  'libraries/workflow.md': 'workflow.md',
  'libraries/events.md': 'events.md',
  'libraries/cache.md': 'cache.md',
  'libraries/crypt.md': 'crypt.md',
  'libraries/storage.md': 'storage.md',
  'libraries/sqlite.md': 'sqlite.md',
  'libraries/wire.md': 'wire.md',
  'libraries/atlas.md': 'atlas.md'
}

const pageRewrites = libraryRewrites

// Return a real 404 for retired guide URLs before Vite serves its development fallback.
const retiredScenariosPlugin = {
  name: 'goforj-retired-scenario-urls',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const pathname = new URL(req.originalUrl || req.url || '/', 'http://localhost').pathname
      if (!/^\/(?:markdown\/)?scenarios(?:\/|$)/.test(pathname)) return next()
      res.statusCode = 404
      res.setHeader('Content-Type', 'text/plain; charset=utf-8')
      res.end('Page not found')
    })
  }
}

// Preview servers bound to different addresses must not replace each other's optimized modules.
const devDependencyCachePlugin = {
  name: 'goforj-dev-dependency-cache',
  apply: 'serve' as const,
  config(config) {
    const host = String(config.server?.host ?? 'default').replace(/[^a-z0-9.-]/gi, '_')
    const port = config.server?.port ?? 'default'
    return {
      cacheDir: path.join(config.cacheDir, `${host}-${port}`),
      optimizeDeps: { include: ['mermaid'] }
    }
  }
}

const resolvePreloadImageUrl = (value: string, page: string) => {
  const src = decodeHtmlEntities(value.trim())
  if (!src || src.startsWith('data:')) return ''
  if (/^https?:\/\//i.test(src)) return src
  if (src.startsWith('//')) return `https:${src}`
  if (src.startsWith('/')) return src

  const route = page.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '')
  const routeDir = route.includes('/') ? route.split('/').slice(0, -1).join('/') : ''
  return path.posix.normalize(`/${routeDir}/${src}`)
}

const firstLibraryPreloadImage = (source: string, page: string) => {
  const file = new URL(`../${source}`, import.meta.url)
  if (!fs.existsSync(file)) return ''

  const markdown = fs.readFileSync(file, 'utf8')
  const firstSection = markdown.search(/^##\s/m)
  const intro = firstSection === -1 ? markdown : markdown.slice(0, firstSection)
  const candidates: { index: number; src: string }[] = []

  for (const match of intro.matchAll(/<img\b[^>]*>/gi)) {
    const src = match[0].match(imageSrcRegex)?.slice(1).find(Boolean)?.trim() || ''
    if (src) candidates.push({ index: match.index, src })
  }
  for (const match of intro.matchAll(/!\[[^\]]*\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g)) {
    candidates.push({ index: match.index, src: match[1] })
  }

  candidates.sort((left, right) => left.index - right.index)
  for (const candidate of candidates) {
    const src = resolvePreloadImageUrl(candidate.src, page)
    if (src && !badgeImagePattern.test(src.replace(/[?#].*$/, ''))) {
      const artwork = Object.values(libraryArtwork).find(artwork => artwork.source === src)
      return artwork?.header ? libraryArtworkURL(artwork.header, artwork.sourceSha256) : src
    }
  }
  return ''
}

const pageImagePreloads = Object.fromEntries(
  Object.entries(libraryRewrites).flatMap(([source, page]) => {
    const src = firstLibraryPreloadImage(source, page)
    if (!src) return []
    const route = `/${page.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '').replace(/^\/+|\/+$/g, '')}`
    return [[route === '/' ? route : route.replace(/\/+$/, ''), [src]]]
  })
)

// --- llms.txt generation (https://llmstxt.org) ---
// Emits llms.txt (a linked index) and llms-full.txt (the full docs corpus)
// into the build output so AI tools can consume the docs directly.

const llmsSectionOrder = [
  'about.md',
  'versions/',
  'getting-started/',
  'cookbook.md',
  'apps/',
  'applications/',
  'data/',
  'async/',
  'security/',
  'frontend/',
  'starter-kits.md',
  'observability.md',
  'performance.md',
  'testing/',
  'operations/',
  'developer-tools/',
  'libraries/',
  'reference/',
  'blog/'
]

const llmsSectionTitles: Record<string, string> = {
  'about.md': 'About',
  'versions/': 'Versions',
  'getting-started/': 'Getting Started',
  'cookbook.md': 'Cookbook',
  'apps/': 'Apps',
  'applications/': 'The Basics',
  'data/': 'Database',
  'async/': 'Background Work',
  'security/': 'Security',
  'frontend/': 'Frontend',
  'starter-kits.md': 'Starter Kits',
  'observability.md': 'Observability',
  'performance.md': 'Performance',
  'testing/': 'Testing',
  'operations/': 'Operations',
  'developer-tools/': 'Developer Tools',
  'libraries/': 'Libraries',
  'reference/': 'Reference',
  'blog/': 'Blog'
}

const llmsOrderIndex = (rel: string) => {
  const index = llmsSectionOrder.findIndex((prefix) => rel === prefix || rel.startsWith(prefix))
  return index === -1 ? llmsSectionOrder.length : index
}

const collectMarkdownFiles = (dir: string, base = ''): string[] => {
  const files: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue
    const rel = base ? `${base}/${entry.name}` : entry.name
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...collectMarkdownFiles(full, rel))
    } else if (entry.name.endsWith('.md')) {
      files.push(rel)
    }
  }
  return files
}

const llmsFrontmatterField = (raw: string, field: string): string => {
  const match = raw.match(/^---\n([\s\S]*?)\n---/)
  if (!match) return ''
  const line = match[1].split('\n').find((entry) => entry.startsWith(`${field}:`))
  if (!line) return ''
  return line.slice(field.length + 1).trim().replace(/^['"]+|['"]+$/g, '')
}

const llmsPageTitleFromBody = (raw: string): string => {
  const heading = raw.match(/^# (.+)$/m)
  return heading ? heading[1].trim() : ''
}

const llmsStripContent = (raw: string): string => {
  let out = raw.replace(/^---\n[\s\S]*?\n---\n?/, '')
  out = out.replace(/<script\b[\s\S]*?<\/script>\n?/gi, '')
  out = out.replace(/<style\b[\s\S]*?<\/style>\n?/gi, '')
  return out.trim()
}

const llmsPageUrl = (rel: string): string => {
  const rewritten = pageRewrites[rel] || rel
  return pageUrl(rewritten)
}

// Markdown readers need the same permanent links as the interactive timeline.
function exportSource(root: string, rel: string) {
  const raw = fs.readFileSync(path.join(root, rel), 'utf8')
  if (rel !== 'versions/changelog.md') return raw
  const directory = path.join(root, 'versions/releases')
  const links = fs.readdirSync(directory).filter(name => name.endsWith('.md'))
    .map(name => name.slice(0, -3)).sort((a, b) => compareVersion(b, a))
    .map(tag => {
      const source = fs.readFileSync(path.join(directory, tag + '.md'), 'utf8')
      return `- [${llmsFrontmatterField(source, 'title')}](/versions/releases/${tag})`
    })
  return raw.replace('<ReleaseExplorer />', [
    '# Release notes', '', '[Library releases](/versions/libraries)', '', ...links
  ].join('\n'))
}

// pageMarkdownPlugin serves the same exports in development that the build writes to disk.
const pageMarkdownPlugin = {
  name: 'goforj-page-markdown',
  configureServer(server) {
    const docsRoot = fileURLToPath(new URL('..', import.meta.url))
    server.middlewares.use((req, res, next) => {
      const pathname = new URL(req.url || '/', 'http://localhost').pathname
      if (!pathname.startsWith('/markdown/')) return next()
      const files = collectMarkdownFiles(docsRoot)
      const source = files.find((rel) => `/${markdownPath(pageRewrites[rel] || rel)}` === pathname)
      if (!source) return next()
      res.setHeader('Content-Type', 'text/plain; charset=utf-8')
      res.end(pageMarkdown(expandReleaseTokens(exportSource(docsRoot, source))))
    })
  }
}

// generatePageMarkdown publishes individual pages without coupling clipboard use to rendered HTML.
function generatePageMarkdown(siteConfig: { srcDir: string; outDir: string }) {
  for (const rel of collectMarkdownFiles(siteConfig.srcDir)) {
    const output = path.join(siteConfig.outDir, markdownPath(pageRewrites[rel] || rel))
    fs.mkdirSync(path.dirname(output), { recursive: true })
    fs.writeFileSync(output, pageMarkdown(expandReleaseTokens(exportSource(siteConfig.srcDir, rel))))
  }
}

async function generateLlmsFiles(siteConfig: { srcDir: string; outDir: string }) {
  const files = collectMarkdownFiles(siteConfig.srcDir)
    .filter((rel) => rel !== 'index.md')
    .sort((a, b) => {
      const orderDelta = llmsOrderIndex(a) - llmsOrderIndex(b)
      if (orderDelta !== 0) return orderDelta
      const aKey = a.endsWith('index.md') ? '' : a
      const bKey = b.endsWith('index.md') ? '' : b
      return aKey.localeCompare(bKey)
    })

  const preamble = [
    '# GoForj',
    '',
    `> ${siteDescription}`,
    '',
    'GoForj gives Go applications one consistent way to serve HTTP, run commands and background work, schedule tasks, use database, cache, storage, mail, auth, and metrics, and operate in production. Dependencies remain explicit through compile-time wiring, and every first-party library also works independently. Code created by GoForj is ordinary Go with clear application or framework ownership.',
    ''
  ].join('\n')

  const indexLines: string[] = [preamble]
  const fullChunks: string[] = [preamble]
  const frameworkChunks: string[] = [preamble]
  const libraryChunks: string[] = [
    '# GoForj Libraries',
    '',
    '> Standalone Go libraries maintained by GoForj. Each library can be used without the GoForj framework.',
    ''
  ]
  let currentSection = ''

  for (const rel of files) {
    const raw = exportSource(siteConfig.srcDir, rel)
    const title = llmsFrontmatterField(raw, 'title') || llmsPageTitleFromBody(raw) || rel
    const description = llmsFrontmatterField(raw, 'description')
    const url = llmsPageUrl(rel)

    const sectionKey = llmsSectionOrder[llmsOrderIndex(rel)] || 'other'
    if (sectionKey !== currentSection) {
      if (currentSection) indexLines.push('')
      currentSection = sectionKey
      indexLines.push(`## ${llmsSectionTitles[sectionKey] || 'Other'}`, '')
    }
    indexLines.push(`- [${title}](${url})${description ? `: ${description}` : ''}`)

    const body = llmsStripContent(expandReleaseTokens(raw))
    if (body) {
      const chunk = `---\n\n# ${title}\n\nURL: ${url}\n\n${body}\n`
      fullChunks.push(chunk)
      if (rel.startsWith('libraries/')) {
        libraryChunks.push(chunk)
      } else {
        frameworkChunks.push(chunk)
      }
    }
  }

  fs.writeFileSync(path.join(siteConfig.outDir, 'llms.txt'), indexLines.join('\n') + '\n')
  fs.writeFileSync(path.join(siteConfig.outDir, 'llms-full.txt'), fullChunks.join('\n') + '\n')
  fs.writeFileSync(path.join(siteConfig.outDir, 'llms-framework-full.txt'), frameworkChunks.join('\n') + '\n')
  fs.writeFileSync(path.join(siteConfig.outDir, 'llms-libraries-full.txt'), libraryChunks.join('\n') + '\n')
}

type ConsolidatedPageRedirect = {
  to: string
  fragments?: Record<string, string>
}

const namingConventionsRedirect: ConsolidatedPageRedirect = {
  to: '/reference/make-commands',
  fragments: {
    '': 'naming-conventions',
    'naming-conventions': 'naming-conventions',
    'convention-map': 'naming-conventions',
    commands: 'naming-commands',
    jobs: 'naming-jobs',
    schedules: 'naming-schedules',
    events: 'naming-events',
    routes: 'naming-routes',
    'named-resources': 'naming-resources',
    'common-mistakes': 'naming-mistakes',
    'next-steps': 'next-steps'
  }
}

const sectionRedirects: Record<string, ConsolidatedPageRedirect> = {
  core: { to: '/apps/' },
  'getting-started': {
    to: '/getting-started/quickstart',
    fragments: {
      'getting-started': 'quickstart',
      'recommended-path': 'quickstart',
      'next-practical-steps': 'next-steps',
      'related-sections': 'next-steps'
    }
  },
  applications: {
    to: '/applications/routes',
    fragments: {
      applications: 'routes',
      'choose-a-task': 'follow-the-complete-users-route',
      'manage-browser-state': 'route-groups',
      'diagnose-requests': 'listing-routes',
      'digging-deeper': 'next-steps',
      'related-sections': 'next-steps'
    }
  },
  async: {
    to: '/async/events-vs-queues',
    fragments: {
      'async-and-workflows': 'events-versus-queues',
      'recommended-path': 'default-recommendation',
      'all-async-pages': 'operational-differences',
      'related-sections': 'next-steps'
    }
  },
  data: {
    to: '/data/migrations',
    fragments: {
      'data-and-persistence': 'migrations',
      'enable-sqlite': 'enable-sqlite',
      'choose-a-data-task': 'create-a-migration',
      'related-sections': 'next-steps'
    }
  },
  security: {
    to: '/security/auth',
    fragments: {
      security: 'auth',
      pages: 'what-auth-provides',
      'assurance-and-review': 'next-steps',
      'related-sections': 'operations'
    }
  },
  testing: {
    to: '/testing/unit-tests',
    fragments: {
      testing: 'unit-tests',
      'choose-a-test-layer': 'choose-a-test-layer',
      'keep-domain-behavior-direct': 'keep-domain-behavior-direct',
      'maintainer-workflows': 'maintainer-workflows',
      'related-sections': 'related-sections'
    }
  },
  'developer-tools': {
    to: '/developer-tools/wiring-recipes',
    fragments: {
      'developer-tools': 'wiring-recipes',
      pages: 'quick-map',
      'related-sections': 'next-steps'
    }
  }
}

const consolidatedPageRedirects: Record<string, ConsolidatedPageRedirect> = {
  ...sectionRedirects,
  ...Object.fromEntries(Object.entries(sectionRedirects).map(([route, redirect]) => [`${route}/index`, redirect])),
  'async/photo-job': {
    to: '/async/post-job',
    fragments: {
      'run-a-photo-job': 'count-words-in-a-blog-post',
      'enable-jobs': 'enable-jobs',
      'load-the-saved-photo': 'load-the-saved-post',
      'queue-from-a-separate-endpoint': 'queue-from-a-separate-endpoint',
      'verify-the-worker': 'verify-the-worker',
      'observe-one-retry': 'observe-one-retry',
      'next-steps': 'next-steps'
    }
  },
  'core/app-lifecycle': { to: '/apps/app-lifecycle' },
  'core/dependency-injection': { to: '/apps/dependency-injection' },
  'core/named-resources': { to: '/apps/named-resources' },
  'core/naming-conventions': namingConventionsRedirect,
  'reference/naming-conventions': namingConventionsRedirect,
  'reference/generation-commands': {
    to: '/reference/cli',
    fragments: {
      '': 'build-and-generate',
      'generation-commands': 'build-and-generate',
      'full-build-pipeline': 'build-and-generate',
      'focused-generation': 'focused-generation',
      'creation-and-removal-workflows': 'creation-and-removal-workflows',
      render: 'render',
      'when-to-regenerate': 'when-to-regenerate',
      'related-pages': 'related-pages'
    }
  },
  'reference/errors': {
    to: '/reference/',
    fragments: {
      '': 'diagnose-an-error',
      errors: 'diagnose-an-error',
      'generation-errors': 'generation-errors',
      'wire-errors': 'wire-errors',
      'runtime-readiness-errors': 'runtime-readiness-errors',
      'api-index-and-openapi-errors': 'api-index-and-openapi-errors',
      'backup-and-restore-errors': 'backup-and-restore-errors',
      'dev-watcher-errors': 'dev-watcher-errors'
    }
  },
  httpx: {
    to: '/httpclient',
    fragments: {
      'httpx-library-for-go': 'httpclient-library-for-go',
      'what-is-httpx': 'httpclient-library-for-go',
      'quick-start': 'quick-start',
      'installation': 'installation',
      'design-principles': 'httpclient-library-for-go',
      'when-to-use-httpx': 'httpclient-library-for-go',
      'debugging-and-tracing': 'debugging-and-tracing',
      'documentation': 'api-index',
      'v2-status': 'development',
      'development': 'development',
      'api-index': 'api-index',
      'auth-2': 'authentication',
      'auth': 'client-auth',
      'basic': 'client-basic',
      'bearer': 'client-bearer',
      'browser-profiles': 'installation',
      'aschrome': 'installation',
      'asfirefox': 'installation',
      'asmobile': 'installation',
      'assafari': 'installation',
      'client': 'client',
      'client-raw': 'client-transport',
      'client-req': 'client-transport',
      'default': 'default',
      'new': 'new',
      'client-options-2': 'configure-a-shared-client',
      'baseurl': 'client-baseurl',
      'cookiejar': 'client-cookiejar',
      'errormapper': 'responses',
      'middleware': 'configure-a-shared-client',
      'proxy': 'configure-a-shared-client',
      'proxyfunc': 'configure-a-shared-client',
      'redirect': 'client-redirect',
      'transport': 'client-transport',
      'debugging': 'debugging-and-tracing',
      'dump': 'debugging-and-tracing',
      'dumpall': 'debugging-and-tracing',
      'dumpeachrequest': 'debugging-and-tracing',
      'dumpeachrequestto': 'client-dumpto',
      'dumpto': 'client-dumpto',
      'dumptofile': 'client-dumpto',
      'enabledump': 'debugging-and-tracing',
      'trace': 'client-trace',
      'traceall': 'debugging-and-tracing',
      'download-options': 'status-and-headers',
      'outputfile': 'status-and-headers',
      'errors': 'responses',
      'httperror-error': 'httperror-error',
      'request-composition': 'request-data',
      'body': 'client-body',
      'form': 'client-form',
      'header': 'client-header',
      'headers': 'client-headers',
      'json': 'client-json',
      'path': 'client-path',
      'paths': 'client-path',
      'queries': 'client-query',
      'query': 'client-query',
      'useragent': 'client-useragent',
      'request-control': 'context-and-retries',
      'before': 'client-before',
      'timeout': 'client-timeout',
      'requests': 'requests',
      'client-delete': 'client-delete',
      'client-get': 'client-get',
      'client-head': 'client-head',
      'client-options': 'client-options',
      'client-patch': 'client-patch',
      'client-post': 'client-post',
      'client-put': 'client-put',
      'delete': 'client-delete',
      'do': 'client-send',
      'get': 'client-get',
      'head': 'client-head',
      'options': 'client-options',
      'patch': 'client-patch',
      'post': 'client-post',
      'put': 'client-put',
      'requests-(context)': 'context-and-retries',
      'client-deletectx': 'client-delete',
      'client-getctx': 'client-get',
      'client-headctx': 'client-head',
      'client-optionsctx': 'client-options',
      'client-patchctx': 'client-patch',
      'client-postctx': 'client-post',
      'client-putctx': 'client-put',
      'deletectx': 'client-delete',
      'getctx': 'client-get',
      'headctx': 'client-head',
      'optionsctx': 'client-options',
      'patchctx': 'client-patch',
      'postctx': 'client-post',
      'putctx': 'client-put',
      'retry-2': 'retries',
      'retrybackoff': 'client-retrybackoff',
      'retrycondition': 'client-retrycondition',
      'retrycount': 'client-retrycount',
      'retryfixedinterval': 'client-retryfixedinterval',
      'retryhook': 'retries',
      'retryinterval': 'retries',
      'retry-(client)': 'retries',
      'retry': 'retries',
      'upload-options': 'request-data',
      'file': 'client-file',
      'filebytes': 'client-file',
      'filereader': 'client-file',
      'files': 'client-file',
      'uploadcallback': 'client-file',
      'uploadcallbackwithinterval': 'client-file',
      'uploadprogress': 'client-file',
      'advanced': 'installation',
      'tlsfingerprint': 'installation',
      'tlsfingerprintandroid': 'installation',
      'tlsfingerprintchrome': 'installation',
      'tlsfingerprintedge': 'installation',
      'tlsfingerprintfirefox': 'installation',
      'tlsfingerprintios': 'installation',
      'tlsfingerprintrandomized': 'installation',
      'tlsfingerprintsafari': 'installation',
    }
  },
  drivers: {
    to: '/reference/env-vars',
    fragments: {
      '': 'driver-options',
      drivers: 'driver-options',
      queue: 'queue',
      events: 'events',
      cache: 'cache',
      storage: 'file-storage',
      mail: 'mail',
      database: 'database',
      'how-selection-works': 'driver-options'
    }
  },
  execx: {
    to: '/process',
    fragments: {
      'execx-library-for-go': 'process-library-for-go',
      'what-execx-is': 'what-process-is',
      'installation': 'installation',
      'quick-start': 'quick-start',
      'basic-usage': 'basic-usage',
      'output-handling': 'output-handling',
      'pipelining': 'pipelining',
      'context-&-cancellation': 'context-&-cancellation',
      'environment-&-i/o-control': 'environment-&-i/o-control',
      'advanced-features': 'advanced-features',
      'kitchen-sink-chaining-example': 'kitchen-sink-chaining-example',
      'error-handling-model': 'error-handling-model',
      'security-and-logging': 'security-and-logging',
      'compatibility-notes': 'compatibility-notes',
      'non-goals-and-design-principles': 'non-goals-and-design-principles',
      'api-index': 'api-index',
      'arguments': 'arguments',
      'arg': 'arg',
      'construction': 'construction',
      'command': 'command',
      'context': 'context',
      'withcontext': 'withcontext',
      'withdeadline': 'withdeadline',
      'withtimeout': 'withtimeout',
      'debugging': 'debugging',
      'args': 'args',
      'shellescaped': 'shellescaped',
      'string': 'string',
      'decoding': 'decoding',
      'as': 'as',
      'decode': 'decode',
      'decodejson': 'decodejson',
      'decodewith': 'decodewith',
      'decodeyaml': 'decodeyaml',
      'fromcombined': 'fromcombined',
      'fromstderr': 'fromstderr',
      'fromstdout': 'fromstdout',
      'into': 'into',
      'trim': 'trim',
      'environment': 'environment',
      'env': 'env',
      'envappend': 'envappend',
      'envinherit': 'envinherit',
      'envlist': 'envlist',
      'envonly': 'envonly',
      'errors': 'errors',
      'error': 'error',
      'unwrap': 'unwrap',
      'execution': 'execution',
      'combinedoutput': 'combinedoutput',
      'onexeccmd': 'onexeccmd',
      'output': 'output',
      'outputbytes': 'outputbytes',
      'outputtrimmed': 'outputtrimmed',
      'run': 'run',
      'start': 'start',
      'input': 'input',
      'stdinbytes': 'stdinbytes',
      'stdinfile': 'stdinfile',
      'stdinreader': 'stdinreader',
      'stdinstring': 'stdinstring',
      'os-controls': 'os-controls',
      'creationflags': 'creationflags',
      'hidewindow': 'hidewindow',
      'pdeathsig': 'pdeathsig',
      'setpgid': 'setpgid',
      'setsid': 'setsid',
      'pipelining-2': 'pipelining-2',
      'pipe': 'pipe',
      'pipebesteffort': 'pipebesteffort',
      'pipestrict': 'pipestrict',
      'pipelineresults': 'pipelineresults',
      'process': 'process',
      'gracefulshutdown': 'gracefulshutdown',
      'interrupt': 'interrupt',
      'killafter': 'killafter',
      'send': 'send',
      'terminate': 'terminate',
      'wait': 'wait',
      'results': 'results',
      'isexitcode': 'isexitcode',
      'issignal': 'issignal',
      'ok': 'ok',
      'shadow-print': 'shadow-print',
      'shadowoff': 'shadowoff',
      'shadowon': 'shadowon',
      'shadowprint': 'shadowprint',
      'withformatter': 'withformatter',
      'withmask': 'withmask',
      'withprefix': 'withprefix',
      'streaming': 'streaming',
      'onstderr': 'onstderr',
      'onstdout': 'onstdout',
      'stderrwriter': 'stderrwriter',
      'stdoutwriter': 'stdoutwriter',
      'withpty': 'withpty',
      'workingdir': 'workingdir',
      'dir': 'dir',
      'development': 'development'
    }
  },
  'applications/openapi': {
    to: '/applications/api-index',
    fragments: {
      'generate-the-document': 'generate-the-contract',
      'api-reference-routes': 'serve-openapi',
      configuration: 'serve-openapi',
      'improve-generated-metadata': 'what-goforj-infers',
      'ci-policy': 'diagnostics-and-strict-ci',
      'current-limits': 'current-limits',
      'common-mistakes': 'common-mistakes',
      'next-steps': 'next-steps'
    }
  },
  'core/app': {
    to: '/apps/',
    fragments: {
      'default-app': 'the-default-app',
      'named-apps': 'add-another-app',
      'app-versus-runtime': 'apps-and-runtimes',
      'app-versus-project': 'what-belongs-where',
      'extension-points': 'what-belongs-where',
      'common-mistakes': 'common-mistakes',
      'next-steps': 'next-steps'
    }
  },
  'core/apps': {
    to: '/apps/',
    fragments: Object.fromEntries([
      'apps', 'apps-and-runtimes', 'why-apps-exist', 'the-default-app',
      'what-belongs-where', 'app-owned-composition', 'add-a-named-app',
      'add-another-app', 'when-to-add-another-app', 'app-identity-and-command-selection',
      'discovery-and-stable-ordering', 'common-mistakes', 'runtime-and-resource-boundaries',
      'next-steps', 'related-concepts'
    ].map(fragment => [fragment, fragment]))
  },
  'core/code-generation': {
    to: '/apps/',
    fragments: {
      '': 'build-the-app',
      'code-generation': 'build-the-app',
      'why-goforj-generates-code': 'build-the-app',
      'build-and-refresh-generated-code': 'build-the-app',
      'the-normal-path': 'build-the-app',
      'choose-the-project-shape': 'build-the-app',
      'inputs-and-outputs': 'build-the-app',
      'inputs-that-require-a-rebuild': 'build-the-app',
      'rebuild-boundaries': 'build-the-app',
      'one-resource-from-input-to-app-api': 'build-the-app',
      'use-generated-resources': 'build-the-app',
      'app-apis': 'build-the-app',
      'compile-driver-support': 'build-the-app',
      'driver-support-and-selection': 'build-the-app',
      'app-code-versus-framework-code': 'build-the-app',
      'decide-whether-to-change-the-app-or-framework': 'build-the-app',
      'choose-a-safe-extension-point': 'app-owned-composition',
      'ownership-models': 'app-owned-composition',
      'common-mistakes': 'build-the-app',
      'related-concepts': 'related-concepts',
      'next-steps': 'next-steps'
    }
  },
  'core/generated-components': {
    to: '/apps/',
    fragments: {
      '': 'build-the-app',
      'why-they-exist': 'build-the-app',
      'project-rendering': 'build-the-app',
      'build-time-generation': 'build-the-app',
      'focused-generation': 'build-the-app',
      'generated-managers': 'build-the-app',
      'named-resources': 'build-the-app',
      'driver-support': 'build-the-app',
      'render-once-files': 'app-owned-composition',
      'when-to-regenerate': 'build-the-app',
      'common-mistakes': 'build-the-app',
      'next-steps': 'next-steps'
    }
  },
  'core/generated-extension-points': {
    to: '/apps/',
    fragments: {
      '': 'app-owned-composition',
      'ownership-model': 'app-owned-composition',
      'lifecycle-hooks': 'app-owned-composition',
      routes: 'app-owned-composition',
      commands: 'app-owned-composition',
      schedules: 'app-owned-composition',
      'jobs-and-events': 'app-owned-composition',
      'lighthouse-and-operator-glue': 'app-owned-composition',
      'when-to-change-the-framework': 'build-the-app',
      'common-mistakes': 'build-the-app',
      'next-steps': 'next-steps'
    }
  },
  'core/drivers-and-adapters': {
    to: '/apps/named-resources',
    fragments: {
      '': 'drivers-and-http-adapters',
      'drivers-and-adapters': 'drivers-and-http-adapters',
      driver: 'drivers-and-http-adapters',
      adapter: 'drivers-and-http-adapters',
      'where-selection-happens': 'know-which-change-needs-a-build',
      'application-boundary': 'drivers-and-http-adapters',
      'next-steps': 'local-shared-and-durable-resources'
    }
  },
  'core/local-first-development': {
    to: '/apps/named-resources',
    fragments: Object.fromEntries([
      '', 'local-first-development', 'default-path', 'run-one-app-directly',
      'local-drivers', 'upgrade-path', 'development-workflow', 'production-shape',
      'what-local-first-avoids', 'next-steps'
    ].map(fragment => [fragment, 'local-shared-and-durable-resources']))
  },
  'core/provider-patterns': {
    to: '/developer-tools/wiring-recipes',
    fragments: {
      '': 'provide-the-usable-value',
      'provider-patterns': 'provide-the-usable-value',
      'provide-the-usable-value': 'provide-the-usable-value',
      'optional-implementations': 'optional-implementations',
      'shared-configuration': 'shared-configuration',
      'multiple-integrations': 'multiple-integrations',
      'when-a-dedicated-provider-helps': 'when-a-dedicated-provider-helps',
      'organize-your-own-injector-sets': 'organize-your-own-injector-sets',
      'share-a-service-between-apps': 'share-a-service-between-apps',
      'common-mistakes': 'common-mistakes',
      'next-steps': 'next-steps'
    }
  },
  'core/organizing-generated-code': {
    to: '/reference/make-commands',
    fragments: {
      'what-package-scope-means-in-go': 'organize-by-package-ownership',
      'the-mental-model': 'organize-by-package-ownership',
      'why-this-shape': 'organize-by-package-ownership',
      'names-become-packages': 'organize-by-package-ownership',
      'a-complete-package-example': 'organize-by-package-ownership',
      'commands-are-slightly-different': 'package-placement',
      'bare-commands-stay-in-internal-cmd': 'package-placement',
      'package-names-are-go-names': 'package-placement',
      'what-each-make-command-adds': 'command-map',
      'removing-generated-package-entries': 'removing-generated-resources',
      'a-good-package-shape': 'organize-by-package-ownership',
      'common-mistakes': 'ownership-and-verification',
      'next-steps': 'next-steps'
    }
  },
  'core/providers': {
    to: '/apps/dependency-injection',
    fragments: {
      shape: 'providers',
      'what-providers-build': 'providers',
      'what-they-should-not-do': 'provider-boundaries',
      'required-dependencies': 'providers',
      'golden-path': 'providers',
      'when-a-dedicated-provider-helps': 'when-a-dedicated-provider-helps',
      boundaries: 'provider-boundaries',
      verify: 'providers',
      'next-steps': 'next-steps'
    }
  },
  'data/database-shell': {
    to: '/data/database-strategy',
    fragments: {
      'open-a-connection': 'open-the-default-connection',
      'named-connections': 'named-connections',
      'launch-method': 'shell-options',
      'non-interactive-sql': 'shell-options',
      'client-arguments': 'shell-options',
      notes: 'shell-options'
    }
  },
  'developer-tools/editor-open': {
    to: '/reference/make-commands',
    fragments: {
      'supported-commands': 'opening-generated-files',
      'automatic-opening': 'opening-generated-files',
      'editor-resolution': 'opening-generated-files',
      'related-pages': 'shared-options'
    }
  },
  'operations/deployment-basics': {
    to: '/operations/',
    fragments: Object.fromEntries([
      'deploy-an-app', 'before-you-start', 'build-the-release', 'apps-with-web-ui',
      'additional-apps', 'keep-configuration-outside-the-artifact', 'choose-the-processes-to-run',
      'give-the-process-to-a-supervisor', 'prepare-data-before-traffic-moves', 'activate-the-release',
      'verify-before-sending-traffic', 'roll-back-safely', 'use-maintenance-mode', 'failure-modes',
      'production-checklist', 'next-steps'
    ].map(fragment => [fragment, fragment]))
  },
  'operations/production-checklist': {
    to: '/operations/',
    fragments: {
      'build-and-configuration': 'production-checklist',
      'runtime-topology': 'production-checklist',
      data: 'production-checklist',
      observability: 'production-checklist',
      async: 'production-checklist',
      'final-check': 'production-checklist',
      'next-steps': 'next-steps'
    }
  },
  'core/runtime-topology': {
    to: '/operations/runtime-processes',
    fragments: {
      '': 'common-processes',
      'runtime-topology': 'common-processes',
      'start-with-one-process': 'common-processes',
      'split-only-the-process-boundary': 'choose-the-processes-to-supervise',
      'choose-shared-infrastructure-deliberately': 'supervise-split-runtimes',
      'runtime-defaults': 'runtime-defaults',
      'observability-identity': 'observability-identity',
      'next-steps': 'next-steps'
    }
  },
  'operations/http-server': {
    to: '/operations/runtime-processes',
    fragments: {
      '': 'http',
      'http-server': 'http',
      'process-model': 'http',
      'startup-and-shutdown': 'shutdown',
      configuration: 'http',
      'framework-routes': 'http',
      'route-visibility': 'http',
      'health-readiness-and-verification': 'verify-runtime-work',
      'logs-metrics-and-inspects': 'observability-identity',
      'failure-modes': 'failure-modes',
      'production-checklist': 'verify-runtime-work',
      'next-steps': 'next-steps'
    }
  },
  'applications/http-services': {
    to: '/operations/runtime-processes',
    fragments: {
      '': 'http',
      'http-services': 'http',
      'build-one-endpoint': 'http',
      ownership: 'http',
      'run-the-http-runtime': 'http',
      'configure-the-server': 'http',
      'compose-and-inspect-routes': 'http',
      'verify-runtime-health': 'verify-runtime-work',
      'observe-http-behavior': 'observability-identity',
      'related-pages': 'next-steps'
    }
  },
  'operations/queue-workers': {
    to: '/operations/runtime-processes',
    fragments: {
      '': 'workers',
      'queue-workers': 'workers',
      'process-commands': 'workers',
      configuration: 'workers',
      'startup-verification': 'verify-runtime-work',
      shutdown: 'shutdown',
      scaling: 'workers',
      'queue-control': 'workers',
      'failure-modes': 'failure-modes',
      'production-checklist': 'verify-runtime-work',
      'next-steps': 'next-steps'
    }
  },
  'operations/scheduler-processes': {
    to: '/operations/runtime-processes',
    fragments: {
      '': 'scheduler',
      'scheduler-processes': 'scheduler',
      'process-commands': 'scheduler',
      'startup-behavior': 'scheduler',
      'singleton-behavior': 'scheduler',
      shutdown: 'shutdown',
      'maintenance-mode': 'scheduler',
      'verify-a-deployment': 'verify-runtime-work',
      'failure-modes': 'failure-modes',
      'production-checklist': 'verify-runtime-work',
      'next-steps': 'next-steps'
    }
  },
  'operations/inspects': {
    to: '/operations/metrics',
    fragments: {
      '': 'inspects',
      inspects: 'inspects',
      'product-naming': 'inspects',
      'what-inspects-capture': 'what-inspects-capture',
      'retention-model': 'retention-model',
      'safe-capture-and-sampling': 'safe-capture-and-sampling',
      'reading-an-inspect': 'reading-an-inspect',
      'failure-modes': 'failure-modes',
      'common-mistakes': 'common-mistakes',
      'production-checklist': 'production-checklist',
      'next-steps': 'next-steps'
    }
  },
  'operations/standalone-vs-distributed': {
    to: '/operations/runtime-processes',
    fragments: {
      standalone: 'choose-the-processes-to-supervise',
      distributed: 'choose-the-processes-to-supervise',
      'choosing-the-topology': 'choose-the-processes-to-supervise',
      'common-mistakes': 'choose-the-processes-to-supervise',
      'next-steps': 'next-steps'
    }
  },
  'testing/overview': {
    to: '/testing/unit-tests',
    fragments: {
      'testing-layers': 'choose-a-test-layer',
      'local-test-command': 'choose-a-test-layer',
      'test-services-directly': 'keep-domain-behavior-direct',
      'test-http-behavior': 'choose-a-test-layer',
      'test-events': 'keep-domain-behavior-direct',
      'test-queues-and-jobs': 'keep-domain-behavior-direct',
      'test-scheduler-work': 'keep-domain-behavior-direct',
      'rendered-app-smoke-tests': 'maintainer-workflows',
      'integration-tests': 'maintainer-workflows',
      'common-mistakes': 'choose-a-test-layer',
      'next-steps': 'related-sections'
    }
  }
}

function consolidatedRedirectPage({ to, fragments }: ConsolidatedPageRedirect) {
  const canonicalURL = `${siteUrl}${to.replace(/\/$/, '')}`
  // A moved page keeps its headings. Consolidated pages map headings to the new guide.
  const hashScript = fragments
    ? `const fragments=${JSON.stringify(fragments)};const old=location.hash.slice(1);const fragment=Object.hasOwn(fragments,old)?fragments[old]:fragments[""];const hash=fragment?"#"+fragment:"";`
    : 'const hash=location.hash;'
  const fallback = escapeHtml(fragments?.[''] ? `${to}#${fragments['']}` : to)
  return [
    '<!doctype html>',
    '<html lang="en-US">',
    '<head>',
    '<meta charset="utf-8">',
    `<meta http-equiv="refresh" content="0; url=${fallback}">`,
    `<link rel="canonical" href="${canonicalURL}">`,
    '<meta name="robots" content="noindex">',
    '<title>Redirecting… | GoForj</title>',
    '</head>',
    '<body>',
    `<script>${hashScript}location.replace(${JSON.stringify(to)}+location.search+hash)</script>`,
    `<p>This guide moved to <a href="${fallback}">${fallback}</a>.</p>`,
    '</body>',
    '</html>',
    ''
  ].join('\n')
}

const consolidatedRedirectPlugin = {
  name: 'goforj-consolidated-page-redirects',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const pathname = new URL(req.originalUrl || req.url || '/', 'http://localhost').pathname
      const from = pathname.replace(/^\//, '').replace(/(?:\.html|\/)$/, '')
      if (!Object.hasOwn(consolidatedPageRedirects, from)) return next()
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      res.end(consolidatedRedirectPage(consolidatedPageRedirects[from]))
    })
  }
}

// generateConsolidatedPageRedirects preserves published URLs after overlapping guides move to one canonical page.
function generateConsolidatedPageRedirects(outDir: string) {
  for (const [from, redirect] of Object.entries(consolidatedPageRedirects)) {
    const outputPath = path.join(outDir, `${from}.html`)
    fs.mkdirSync(path.dirname(outputPath), { recursive: true })
    fs.writeFileSync(outputPath, consolidatedRedirectPage(redirect))
  }
}

// validateConsolidatedPageRedirects makes renamed headings a build failure instead of a broken published deep link.
function validateConsolidatedPageRedirects(outDir: string) {
  for (const { to, fragments } of Object.values(consolidatedPageRedirects)) {
    const route = to.replace(/^\/|\/$/g, '')
    const targetPath = to.endsWith('/')
      ? path.join(outDir, route, 'index.html')
      : path.join(outDir, `${route}.html`)
    const targetHTML = fs.readFileSync(targetPath, 'utf8')
    for (const fragment of new Set(Object.values(fragments ?? {}))) {
      const attribute = fragment.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
      if (!targetHTML.includes(`id="${attribute}"`)) {
        throw new Error(`consolidated redirect target is missing: ${to}#${fragment}`)
      }
    }
  }
}

const releaseDirectory = fileURLToPath(new URL('../versions/releases/', import.meta.url))
const releasePages = fs.readdirSync(releaseDirectory)
  .filter(file => /^v\d+\.\d+\.\d+\.md$/.test(file))
  .map(file => file.slice(0, -3)).sort(compareVersion).map(version => {
    const source = fs.readFileSync(path.join(releaseDirectory, version + '.md'), 'utf8')
    const field = (name: string) => llmsFrontmatterField(source, name)
    return { version, title: field('title'), description: field('description'), date: field('date'), provenance: field('provenance') }
  })

// finishBuild produces the machine-readable corpus and compatibility routes from one finalized page graph.
async function finishBuild(siteConfig: { srcDir: string; outDir: string }) {
  await generateLlmsFiles(siteConfig)
  generatePageMarkdown(siteConfig)
  const archive = fs.readFileSync(path.join(siteConfig.srcDir, 'versions/libraries.md'), 'utf8')
  const feed = releaseFeed([...releasePages].reverse(), libraryIndex(archive))
  fs.writeFileSync(path.join(siteConfig.outDir, 'versions/releases.xml'), feed)
  generateConsolidatedPageRedirects(siteConfig.outDir)
  validateConsolidatedPageRedirects(siteConfig.outDir)
}

// https://vitepress.dev/reference/site-config
/* ------------------------------------------------------------------
   Ember — the Go syntax theme.

   The site had NO theme configured, which resolves to github-dark.
   Ember is a transposition of github-dark rather than a new palette:
   it preserves that theme's luminance profile — every token a
   high-luminance pastel, hues far apart, plain text near-white,
   comments the only dim element — and shifts hue into the Temper
   family. Where tokens differ they are brighter, because Temper's
   code well is darker than GitHub's ground.

   Two Go fidelity details, confirmed against live output and easy
   to get wrong:
     - built-in types (error, string) take the KEYWORD colour
     - nil is a CONSTANT, not a keyword

   Comments are lifted from github-dark's #6A737D (3.9:1) to
   #8A8196 (5.1:1) — comments are content people actually read.

   Palette + scope mapping: ai/design/handoff.md
   ------------------------------------------------------------------ */
const EMBER = {
  plain: '#E4DDE8',
  comment: '#8A8196',
  keyword: '#FF8A6B',
  builtin: '#FFAB8F',
  type: '#9BD7C4',
  func: '#FFC24D',
  string: '#D9CE7A',
  number: '#FFAB8F',
  verb: '#B8D96B',
  punct: '#9089A0'
} as const

/* Light-mode Ember. Not a tint of the dark palette — light needs
   genuinely different hues to clear AA on a near-white ground, so
   the cool anchor moves to a deep teal and the warm tokens darken
   into brick and bronze. Values from the prototype, where all of
   them were contrast-checked against the light code surface. */
const EMBER_LIGHT = {
  plain: '#24202B',
  comment: '#6E6579',
  keyword: '#B3350F',
  builtin: '#A8452B',
  type: '#0F6E62',
  func: '#8A5A00',
  string: '#5C5A14',
  number: '#A8452B',
  verb: '#3F6B14',
  punct: '#6E6579'
} as const

const emberSettings = (p: typeof EMBER | typeof EMBER_LIGHT) => [
  { scope: ['variable.other', 'source.go', 'meta.embedded'], settings: { foreground: p.plain } },
  { scope: ['comment', 'comment.line', 'comment.block', 'punctuation.definition.comment'], settings: { foreground: p.comment, fontStyle: 'italic' } },
  { scope: ['keyword', 'keyword.control', 'keyword.other', 'keyword.operator.new', 'storage.type.function', 'storage.modifier'], settings: { foreground: p.keyword } },
  { scope: ['storage.type.built-in', 'support.type', 'storage.type.go', 'keyword.type'], settings: { foreground: p.builtin } },
  { scope: ['entity.name.type', 'entity.name.class', 'entity.other.inherited-class', 'support.class'], settings: { foreground: p.type } },
  { scope: ['entity.name.function', 'support.function', 'meta.function-call', 'entity.name.function.method'], settings: { foreground: p.func } },
  { scope: ['string', 'string.quoted.double', 'string.quoted.single', 'string.quoted.raw', 'string.template'], settings: { foreground: p.string } },
  { scope: ['constant.other.placeholder', 'constant.character.escape'], settings: { foreground: p.verb } },
  { scope: ['constant.numeric', 'constant.language.numeric'], settings: { foreground: p.number } },
  { scope: ['constant.language', 'constant.language.go', 'variable.language'], settings: { foreground: p.number } },
  { scope: ['meta.struct-tag entity.name.tag', 'entity.name.tag', 'support.type.property-name'], settings: { foreground: p.verb } },
  { scope: ['punctuation', 'punctuation.definition', 'punctuation.separator', 'punctuation.terminator', 'meta.brace', 'keyword.operator'], settings: { foreground: p.punct } },
  { scope: ['entity.name.package', 'entity.name.namespace', 'entity.name.import'], settings: { foreground: p.type } },
  { scope: ['variable.parameter', 'meta.parameter'], settings: { foreground: p.plain } },
  { scope: ['markup.inserted', 'markup.inserted.diff'], settings: { foreground: '#5FCFA8' } },
  { scope: ['markup.deleted', 'markup.deleted.diff'], settings: { foreground: '#FF6B85' } }
]

const emberLightTheme = {
  name: 'temper-ember-light',
  type: 'light' as const,
  colors: {
    'editor.background': '#F2EFF5',
    'editor.foreground': EMBER_LIGHT.plain
  },
  settings: emberSettings(EMBER_LIGHT)
}

const emberTheme = {
  name: 'temper-ember',
  type: 'dark' as const,
  colors: {
    'editor.background': '#0C0A0E',
    'editor.foreground': EMBER.plain
  },
  settings: [
    { scope: ['variable.other', 'source.go', 'meta.embedded'], settings: { foreground: EMBER.plain } },
    { scope: ['comment', 'comment.line', 'comment.block', 'punctuation.definition.comment'], settings: { foreground: EMBER.comment, fontStyle: 'italic' } },
    { scope: ['keyword', 'keyword.control', 'keyword.other', 'keyword.operator.new', 'storage.type.function', 'storage.modifier'], settings: { foreground: EMBER.keyword } },
    // Go paints built-in types with the keyword colour, not a type colour.
    { scope: ['storage.type.built-in', 'support.type', 'storage.type.go', 'keyword.type'], settings: { foreground: EMBER.builtin } },
    { scope: ['entity.name.type', 'entity.name.class', 'entity.other.inherited-class', 'support.class'], settings: { foreground: EMBER.type } },
    { scope: ['entity.name.function', 'support.function', 'meta.function-call', 'entity.name.function.method'], settings: { foreground: EMBER.func } },
    { scope: ['string', 'string.quoted.double', 'string.quoted.single', 'string.quoted.raw', 'string.template'], settings: { foreground: EMBER.string } },
    { scope: ['constant.other.placeholder', 'constant.character.escape'], settings: { foreground: EMBER.verb } },
    { scope: ['constant.numeric', 'constant.language.numeric'], settings: { foreground: EMBER.number } },
    // nil / true / false / iota are constants.
    { scope: ['constant.language', 'constant.language.go', 'variable.language'], settings: { foreground: EMBER.number } },
    { scope: ['meta.struct-tag entity.name.tag', 'entity.name.tag', 'support.type.property-name'], settings: { foreground: EMBER.verb } },
    { scope: ['punctuation', 'punctuation.definition', 'punctuation.separator', 'punctuation.terminator', 'meta.brace', 'keyword.operator'], settings: { foreground: EMBER.punct } },
    { scope: ['entity.name.package', 'entity.name.namespace', 'entity.name.import'], settings: { foreground: EMBER.type } },
    { scope: ['variable.parameter', 'meta.parameter'], settings: { foreground: EMBER.plain } },
    { scope: ['markup.inserted', 'markup.inserted.diff'], settings: { foreground: '#5FCFA8' } },
    { scope: ['markup.deleted', 'markup.deleted.diff'], settings: { foreground: '#FF6B85' } }
  ]
}

const sectionSidebar = (text: string, items: DefaultTheme.SidebarItem[]) => [{
  text,
  items
}]

const gettingStartedSidebar = sectionSidebar('Getting Started', [
  { text: 'Quickstart', link: '/getting-started/quickstart' },
  { text: 'Your First Route', link: '/getting-started/first-route' },
  { text: 'Local Development', link: '/developer-tools/forj-dev' },
  { text: 'Project Structure', link: '/getting-started/project-structure' },
  { text: 'Configuration', link: '/getting-started/configuration' },
  { text: 'Choose a Starter Kit', link: '/getting-started/starter-kits' },
  { text: 'Upgrading', link: '/getting-started/upgrading' }
])

const appsSidebar = sectionSidebar('Apps', [
  { text: 'Apps', link: '/apps/' },
  { text: 'Dependency Injection', link: '/apps/dependency-injection' },
  { text: 'App Lifecycle', link: '/apps/app-lifecycle' },
  { text: 'Resources', link: '/apps/named-resources' }
])

const applicationsSidebar = sectionSidebar('The Basics', [
  { text: 'Routing', link: '/applications/routes' },
  { text: 'Handlers', link: '/applications/controllers' },
  { text: 'Application Services', link: '/applications/services' },
  { text: 'Middleware', link: '/applications/middleware' },
  { text: 'Requests', link: '/applications/requests' },
  { text: 'Validation', link: '/applications/requests-validation' },
  { text: 'Responses', link: '/applications/responses-errors' },
  { text: 'URL Generation', link: '/applications/url-generation' },
  { text: 'Session', link: '/security/sessions-cookies' },
  { text: 'Cookies', link: '/applications/cookies' },
  { text: 'CSRF Protection', link: '/applications/csrf-protection' },
  { text: 'Error Handling', link: '/applications/error-handling' },
  { text: 'Logging', link: '/operations/logging' },
  { text: 'Tracing', link: '/applications/tracing' }
])

const diggingDeeperSidebar = sectionSidebar('Digging Deeper', [
  { text: 'Cache', link: '/data/cache-patterns' },
  { text: 'Console Commands', link: '/applications/commands' },
  { text: 'Events', link: '/async/events' },
  { text: 'Feature Flags', link: '/applications/feature-flags' },
  { text: 'File Storage', link: '/data/storage-patterns' },
  { text: 'HTTP Client', link: '/applications/http-clients' },
  { text: 'Jobs, Events, and Schedules', link: '/async/events-vs-queues' },
  { text: 'Mail', link: '/applications/mail' },
  { text: 'Notifications', link: '/applications/notifications' },
  { text: 'Queues', link: '/async/queues' },
  { text: 'Rate Limiting', link: '/applications/rate-limiting' },
  { text: 'Search', link: '/applications/search' },
  { text: 'Task Scheduling', link: '/async/scheduler' },
  { text: 'WebSockets', link: '/applications/websockets' }
])

const securitySidebar = sectionSidebar('Security', [
  { text: 'Auth', link: '/security/auth' },
  { text: 'Authorization', link: '/security/authorization' },
  { text: 'OAuth', link: '/security/oauth' },
  { text: 'Encryption', link: '/security/encryption' },
  { text: 'Production Hardening', link: '/security/production-hardening' },
  { text: 'Security Assurance', link: '/security/assurance' },
  { text: 'Security Controls', link: '/security/controls' },
  { text: 'Threat Model', link: '/security/threat-model' },
  { text: 'Repository Coverage', link: '/security/repository-coverage' },
  { text: 'Vulnerability Management', link: '/security/vulnerability-management' },
  { text: 'Source and Build Integrity', link: '/security/source-build-integrity' },
  { text: 'Enterprise Assessment', link: '/security/enterprise-assessment' }
])

const frontendSidebar = sectionSidebar('Frontend', [
  { text: 'Build Frontend Assets', link: '/frontend/' },
  { text: 'Vue Starter Kit', link: '/frontend/vue-starter-kit' },
  { text: 'React Starter Kit', link: '/frontend/react-starter-kit' },
  { text: 'templ + htmx Starter Kit', link: '/frontend/templ-htmx-starter-kit' }
])

const dataSidebar = sectionSidebar('Database', [
  { text: 'Database Connections', link: '/data/database-strategy' },
  { text: 'Migrations', link: '/data/migrations' },
  { text: 'Repositories', link: '/data/repositories' },
  { text: 'Save and List Posts', link: '/data/save-posts' },
  { text: 'Transactions', link: '/data/transactions' },
  { text: 'Driver Selection', link: '/data/driver-selection' }
])

const testingSidebar = sectionSidebar('Testing', [
  { text: 'Unit Tests', link: '/testing/unit-tests' },
  { text: 'HTTP Tests', link: '/testing/http-tests' },
  { text: 'Command Tests', link: '/testing/command-tests' },
  { text: 'Job and Queue Tests', link: '/testing/job-queue-tests' },
  { text: 'Event Tests', link: '/testing/event-tests' },
  { text: 'Cache and Storage Tests', link: '/testing/cache-storage-tests' },
  { text: 'Integration Tests', link: '/testing/integration-tests' },
  { text: 'Rendered App Smoke Tests', link: '/testing/rendered-app-smoke-tests' }
])

const operationsSidebar = sectionSidebar('Operations', [
  { text: 'Deploy an App', link: '/operations/' },
  { text: 'Run the App', link: '/operations/runtime-processes' },
  { text: 'Health Checks', link: '/operations/health-readiness' },
  { text: 'Monitoring', link: '/operations/metrics' },
  { text: 'Lighthouse', link: '/operations/lighthouse' },
  { text: 'Backup and Restore', link: '/operations/backups' }
])

const developerToolsSidebar = sectionSidebar('Developer Tools', [
  { text: 'Wiring Recipes', link: '/developer-tools/wiring-recipes' },
  { text: 'Reading Wire Errors', link: '/developer-tools/reading-wire-errors' },
  { text: 'Cookbook', link: '/cookbook' },
  { text: 'Atlas', link: '/developer-tools/atlas' },
  { text: 'Atlas Evaluation Program', link: '/developer-tools/atlas-evaluations' },
  { text: 'Atlas Debug Recipes', link: '/developer-tools/atlas-debug-recipes' }
])

const flatLibrarySidebarItems = [
  { text: 'Library Catalog', link: '/libraries/' },
  { text: 'Web', link: '/web' },
  { text: 'Cache', link: '/cache' },
  { text: 'Storage', link: '/storage' },
  { text: 'SQLite', link: '/sqlite' },
  { text: 'Queue', link: '/queue' },
  { text: 'Workflow', link: '/workflow' },
  { text: 'Events', link: '/events' },
  { text: 'Mail', link: '/mail' },
  { text: 'Notification', link: '/notification' },
  { text: 'Search', link: '/search' },
  { text: 'Feature', link: '/feature' },
  { text: 'Scheduler', link: '/scheduler' },
  { text: 'Metrics', link: '/metrics' },
  { text: 'Wire', link: '/wire' },
  { text: 'Atlas', link: '/atlas' },
  { text: 'Env', link: '/env' },
  { text: 'Crypt', link: '/crypt' },
  { text: 'Secret', link: '/secret' },
  { text: 'Validation', link: '/validation' },
  { text: 'httpclient', link: '/httpclient' },
  { text: 'Process', link: '/process' },
  { text: 'Command', link: '/command' },
  { text: 'Console', link: '/console' },
  { text: 'Collection', link: '/collection' },
  { text: 'Strings', link: '/strings' },
  { text: 'GoDump', link: '/godump' }
]

// Set this to false to restore the original flat library list.
const groupLibrarySidebar = true
const librarySidebarGroups = [
  { label: 'Infrastructure', routes: ['/web', '/cache', '/storage', '/sqlite', '/queue', '/workflow', '/events', '/mail', '/notification', '/search', '/feature', '/scheduler', '/metrics'] },
  { label: 'Foundation', routes: ['/env', '/crypt', '/secret', '/validation', '/wire'] },
  { label: 'Go utilities', routes: ['/httpclient', '/process', '/command', '/console', '/collection', '/strings', '/godump'] },
  { label: 'Developer tooling', routes: ['/atlas'] }
]
const librariesSidebar = sectionSidebar('Libraries', groupLibrarySidebar
  ? [
      flatLibrarySidebarItems[0],
      ...librarySidebarGroups.flatMap(group => [
        { text: `<span class="gf-library-sidebar-label" role="heading" aria-level="3">${group.label}</span>` },
        ...group.routes.map(route => flatLibrarySidebarItems.find(item => item.link === route)!)
      ])
    ]
  : flatLibrarySidebarItems)

const referenceSidebar = sectionSidebar('Reference', [
  { text: 'Reference Home', link: '/reference/' },
  { text: 'CLI', link: '/reference/cli' },
  { text: 'Make Commands', link: '/reference/make-commands' },
  { text: 'Environment Variables', link: '/reference/env-vars' },
  { text: 'Project Configuration', link: '/reference/configuration' },
  { text: 'File Ownership', link: '/reference/generated-files' },
  { text: 'API Index and OpenAPI', link: '/applications/api-index' },
  { text: 'Version Policy', link: '/versions/' },
  { text: 'Changelog', link: '/versions/changelog' }
])

const versionsSidebar = sectionSidebar('Versions', [
  { text: 'Public beta', link: '/versions/' },
  { text: 'Library releases', link: '/versions/libraries' },
  { text: `Release ${release.latest}`, link: `/versions/releases/${release.latest}` },
  { text: 'Changelog', link: '/versions/changelog' }
])

const aboutSidebar = sectionSidebar('About', [
  { text: 'What is GoForj?', link: '/about' }
])

const blogSidebar = sectionSidebar('Blog', [
  { text: 'All posts', link: '/blog/' },
  { text: 'The Composable Stack', link: '/blog/the-composable-stack-for-building-with-go' }
])

const documentationSidebars = [
  gettingStartedSidebar,
  appsSidebar,
  applicationsSidebar,
  frontendSidebar,
  diggingDeeperSidebar,
  dataSidebar,
  securitySidebar,
  testingSidebar,
  operationsSidebar,
  developerToolsSidebar,
  librariesSidebar,
  referenceSidebar
]

// hybridSidebar keeps the documentation map visible while expanding only the
// section the reader is currently using.
const hybridSidebar = (activeSidebar: typeof gettingStartedSidebar) =>
  documentationSidebars.map(([section]) => ({
    ...section,
    collapsed: section.text !== activeSidebar[0].text
  }))

const libraryRoutes = [
  '/atlas',
  '/cache',
  '/collection',
  '/command',
  '/console',
  '/crypt',
  '/env',
  '/events',
  '/process',
  '/godump',
  '/httpclient',
  '/mail',
  '/metrics',
  '/notification',
  '/queue',
  '/scheduler',
  '/search',
  '/feature',
  '/secret',
  '/storage',
  '/sqlite',
  '/strings',
  '/validation',
  '/web',
  '/wire',
  '/workflow'
]

const pathScopedSidebar = {
  // VitePress tries same-depth prefixes in order, so page overrides come first.
  '/developer-tools/forj-dev': hybridSidebar(gettingStartedSidebar),
  '/applications/api-index': hybridSidebar(referenceSidebar),
  '/security/sessions-cookies': hybridSidebar(applicationsSidebar),
  '/operations/logging': hybridSidebar(applicationsSidebar),
  ...Object.fromEntries(diggingDeeperSidebar[0].items.flatMap(({ link }) =>
    link ? [[link, hybridSidebar(diggingDeeperSidebar)]] : []
  )),
  '/getting-started/': hybridSidebar(gettingStartedSidebar),
  '/cookbook': hybridSidebar(developerToolsSidebar),
  '/apps/': hybridSidebar(appsSidebar),
  '/applications/': hybridSidebar(applicationsSidebar),
  '/security/': hybridSidebar(securitySidebar),
  '/frontend/': hybridSidebar(frontendSidebar),
  '/async/': hybridSidebar(diggingDeeperSidebar),
  '/data/': hybridSidebar(dataSidebar),
  '/testing/': hybridSidebar(testingSidebar),
  '/operations/': hybridSidebar(operationsSidebar),
  '/developer-tools/': hybridSidebar(developerToolsSidebar),
  '/libraries/': hybridSidebar(librariesSidebar),
  '/reference/': hybridSidebar(referenceSidebar),
  '/versions/': versionsSidebar,
  '/about': aboutSidebar,
  '/blog/': blogSidebar,
  ...Object.fromEntries(libraryRoutes.map((route) => [route, hybridSidebar(librariesSidebar)]))
}

export default defineConfig({
  title: "GoForj",
  titleTemplate: "GoForj - The composable stack for building with Go",
  description: siteDescription,
  cleanUrls: true,
  // Give the switch the same initial state on the server and during hydration.
  appearance: { initialValue: 'dark', storageKey: null, attribute: 'data-vitepress-appearance' },
  transformPageData(pageData) {
    const relativePath = pageRewrites[pageData.filePath] || pageData.filePath
    if (relativePath.startsWith('versions/releases/')) {
      const index = releasePages.findIndex(r => relativePath === 'versions/releases/' + r.version + '.md')
      const neighbor = (i: number) => releasePages[i]
        ? { text: releasePages[i].title, link: `/versions/releases/${releasePages[i].version}` }
        : false
      pageData.frontmatter.prev = neighbor(index - 1)
      pageData.frontmatter.next = neighbor(index + 1)
    }
    const robots = pageData.frontmatter.head?.filter((entry: any[]) => entry[0] === 'meta' && entry[1]?.name?.toLowerCase() === 'robots') || []
    if (robots.some((entry: any[]) => /\bnoindex\b/i.test(entry[1]?.content || ''))) {
      noindexPages.add(new URL(pageUrl(relativePath)).pathname)
    }
    return { markdownUrl: `/${markdownPath(relativePath)}`, canonicalUrl: pageUrl(relativePath) }
  },
  vite: {
    server: {
      allowedHosts: ['.trycloudflare.com'],
      // Built Markdown exports must not enter the development search watcher.
      watch: { ignored: ['**/.vitepress/dist/**'] }
    },
    plugins: [iconSubsetPlugin, devDependencyCachePlugin, retiredScenariosPlugin, consolidatedRedirectPlugin, pageMarkdownPlugin, themePreferencePlugin],
    build: {
      // The generated local-search index is intentionally the largest chunk; this budget still flags growth beyond the current corpus.
      chunkSizeWarningLimit: 1600
    }
  },
  scrollOffset: {
    selector: '.VPNav',
    padding: 8
  },
  markdown: {
    lineNumbers: true,
    // Dual theme so light mode does not render dark-mode pastels
    // on a near-white ground. Shiki emits both and CSS vars pick.
    theme: { light: emberLightTheme, dark: emberTheme },
    config(md) {
      md.core.ruler.before('normalize', 'goforj-release-metadata', (state) => {
        state.src = reserveLibraryLogoSpace(expandReleaseTokens(state.src), libraryArtwork)
      })

      const defaultFence = md.renderer.rules.fence
      md.renderer.rules.fence = (tokens, idx, options, env, self) => {
        const token = tokens[idx]
        const info = token.info.trim().split(/\s+/)[0]
        if (info === 'mermaid') {
          return `<div class="gf-mermaid" data-diagram="${escapeHtml(token.content)}"></div>`
        }
        return defaultFence ? defaultFence(tokens, idx, options, env, self) : self.renderToken(tokens, idx, options)
      }

      const defaultTableOpen = md.renderer.rules.table_open
      const defaultTableClose = md.renderer.rules.table_close
      md.renderer.rules.table_open = (tokens, idx, options, env, self) => {
        let headerColumn = 0
        let variableColumn = 0
        let commandColumn = 0
        for (let tokenIndex = idx + 1; tokenIndex < tokens.length; tokenIndex += 1) {
          const candidate = tokens[tokenIndex]
          if (candidate.type === 'thead_close' || candidate.type === 'table_close') break
          if (candidate.type !== 'th_open') continue
          headerColumn += 1
          const content = tokens[tokenIndex + 1]
          if (content?.type === 'inline' && /\bvariables?\b/i.test(normalizeText(content.content))) {
            variableColumn = headerColumn
          }
          if (content?.type === 'inline' && normalizeText(content.content).trim().toLowerCase() === 'command') {
            commandColumn = headerColumn
          }
        }
        const table = defaultTableOpen
          ? defaultTableOpen(tokens, idx, options, env, self)
          : self.renderToken(tokens, idx, options)
        const variableColumnClass = variableColumn > 0 ? ` gf-table-variable-column-${variableColumn}` : ''
        const commandColumnClass = commandColumn > 0 ? ` gf-table-command-column-${commandColumn}` : ''
        return `<div class="gf-table-scroll${variableColumnClass}${commandColumnClass}" tabindex="0">\n${table.replace(' tabindex="0"', '')}`
      }
      md.renderer.rules.table_close = (tokens, idx, options, env, self) => {
        const table = defaultTableClose
          ? defaultTableClose(tokens, idx, options, env, self)
          : self.renderToken(tokens, idx, options)
        return `${table}</div>\n`
      }

      const defaultHtmlBlock = md.renderer.rules.html_block
      md.renderer.rules.html_block = (tokens, idx, options, env, self) => {
        const html = defaultHtmlBlock
          ? defaultHtmlBlock(tokens, idx, options, env, self)
          : tokens[idx].content
        // Imported README tables need the same width and scrolling as Markdown tables.
        return html.replace(
          /^(\s*)(<table(?:\s[^>]*)?>[\s\S]*?<\/table>)/i,
          '$1<div class="gf-table-scroll" tabindex="0">\n$2\n</div>'
        )
      }
    }
  },
  rewrites: pageRewrites,

  sitemap: {
    hostname: siteUrl,
    transformItems(items) {
      return items.map((item) => ({ ...item, url: item.url === '/' ? '/' : item.url.replace(/\/+$/, '') }))
        .filter((item) => !noindexPages.has(new URL(item.url, siteUrl).pathname))
    }
  },

  transformHtml(html) {
    // Cloudflare reads forj@v0.59.0 as an email address. Exempt only module versions in rendered code.
    if (!html.includes('@v')) return
    const moduleVersion = /(?<=[>\s])(?:goforj\.dev|github\.com\/goforj)\/[\w./-]+@v\d+\.\d+\.\d+(?:[-+][\w.+-]+)?/g
    return html.replace(/<code\b[^>]*>[\s\S]*?<\/code>/g, code =>
      code.replace(/>[^<]+/g, text => text.replace(moduleVersion, '<!--email_off-->$&<!--/email_off-->'))
    )
  },

  buildEnd: finishBuild,

  head: [
    ['link', { rel: 'alternate', type: 'application/rss+xml', title: 'GoForj releases', href: '/versions/releases.xml' }],
    /* Temper typography. Space Grotesk carries the display voice at 700
       and -0.045em; JetBrains Mono replaces the system ui-monospace
       fallback that every code block was landing on. Inter was already
       loaded and stays as the body face.
       display=swap so a slow font never blocks first paint. */
    ['link', { rel: 'preconnect', href: 'https://fonts.googleapis.com' }],
    ['link', { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' }],
    ['link', {
      rel: 'stylesheet',
      href: 'https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap'
    }],
    searchHydrationHead,
    deferredHashHead,
    ['link', { rel: 'icon', type: 'image/x-icon', sizes: '16x16 32x32 48x48', href: faviconHref('/favicon-tile.ico') }],
    ['link', { rel: 'icon', type: 'image/png', sizes: '32x32', href: faviconHref('/favicon-tile-32.png') }],
    ['link', {
      rel: 'icon',
      type: 'image/svg+xml',
      href: faviconHref('/favicon-tile.svg')
    }],
    ['link', { rel: 'apple-touch-icon', sizes: '180x180', href: socialIcon }],
    ['link', { rel: 'manifest', href: faviconHref('/site.webmanifest') }],
    ...analyticsHead
  ],

  transformHead(context) {
    const { page, title } = context
    const socialTitle = title || 'GoForj'
    const socialMeta = resolvePageSocialMetadata(context)
    const socialDescription = socialMeta.description
    const socialImageUrl = socialMeta.image.url
    const socialImageAlt = socialMeta.image.alt
    const preloadRoute = `/${page.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '').replace(/^\/+|\/+$/g, '')}`
    const preloadImage = pageImagePreloads[preloadRoute]?.[0]
    const imageHead = [
      ['meta', { property: 'og:image', content: socialImageUrl }],
      ['meta', { property: 'og:image:secure_url', content: socialImageUrl }],
      ['meta', { property: 'og:image:type', content: socialImageType(socialImageUrl) }]
    ]

    if (socialMeta.image.width) {
      imageHead.push(['meta', { property: 'og:image:width', content: String(socialMeta.image.width) }])
    }

    if (socialMeta.image.height) {
      imageHead.push(['meta', { property: 'og:image:height', content: String(socialMeta.image.height) }])
    }

    return [
      ['link', { rel: 'canonical', href: pageUrl(page) }],
      ...(preloadImage ? [['link', { rel: 'preload', as: 'image', href: preloadImage, fetchpriority: 'high' }]] : []),
      ['meta', { property: 'og:type', content: 'website' }],
      ['meta', { property: 'og:site_name', content: 'GoForj' }],
      ['meta', { property: 'og:title', content: socialTitle }],
      ['meta', { property: 'og:description', content: socialDescription }],
      ['meta', { property: 'og:url', content: pageUrl(page) }],
      ...imageHead,
      ['meta', { property: 'og:image:alt', content: socialImageAlt }],
      ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
      ['meta', { name: 'twitter:title', content: socialTitle }],
      ['meta', { name: 'twitter:description', content: socialDescription }],
      ['meta', { name: 'twitter:image', content: socialImageUrl }],
      ['meta', { name: 'twitter:image:alt', content: socialImageAlt }]
    ]
  },

  themeConfig: {
    docsVersion,
    pageImagePreloads,
    // https://vitepress.dev/reference/default-theme-config
    editLink: {
      pattern: 'https://github.com/goforj/docs/edit/main/docs/:path',
      text: 'Edit this page on GitHub'
    },
    search: {
      provider: 'local',
      options: {
        _render: (src, env, md) => {
          const frontmatterMatch = src.match(/^---\n[\s\S]*?\n---\n?/)
          let title = ''
          let searchTitle = ''
          let description = ''
          let noAutoTitle = false
          if (frontmatterMatch) {
            noAutoTitle = /^noAutoTitle:\s*true\s*$/m.test(frontmatterMatch[0])
            const titleMatch = frontmatterMatch[0].match(/^title:\s*(.+)$/m)
            if (titleMatch) {
              title = titleMatch[1].trim().replace(/^['"]+|['"]+$/g, '')
            }
            const searchTitleMatch = frontmatterMatch[0].match(/^searchTitle:\s*(.+)$/m)
            if (searchTitleMatch) {
              searchTitle = searchTitleMatch[1].trim().replace(/^['"]+|['"]+$/g, '')
            }
            const descriptionMatch = frontmatterMatch[0].match(/^description:\s*(.+)$/m)
            if (descriptionMatch) {
              description = descriptionMatch[1].trim().replace(/^['"]+|['"]+$/g, '')
            }
            src = src.slice(frontmatterMatch[0].length)
          }
          if (!title) {
            const file = (env?.relativePath || '').replace(/\\/g, '/').split('/').pop() || ''
            const base = file.replace(/\.md$/, '')
            title = base === 'index' ? '' : base
          }
          if (title && !noAutoTitle) {
            title = title.charAt(0).toUpperCase() + title.slice(1)
          }
          if (searchTitle) {
            title = searchTitle
          }

          let html = md.render(src, env)
          const renderedH1 = h1Regex.exec(html)
          const renderedTitle = renderedH1 ? clearHtmlTags(renderedH1[1]).trim() : ''
          if (title && (!renderedTitle || (!noAutoTitle && normalizeTitle(renderedTitle) !== normalizeTitle(title)))) {
            src = `# ${title} {#search-page-title}\n\n${src}`
            html = md.render(src, env)
          }
          if (description) {
            const descriptionHtml = `<p>${escapeHtml(description)}</p>`
            const h1End = html.search(/<\/h1>/i)
            if (h1End >= 0) {
              const insertAt = h1End + '</h1>'.length
              html = `${html.slice(0, insertAt)}\n${descriptionHtml}${html.slice(insertAt)}`
            } else {
              html = `${descriptionHtml}\n${html}`
            }
          }
          return html
        },
        miniSearch: {
          searchOptions: {
            boost: { title: 4, titles: 2, text: 1 },
            prefix: true,
            fuzzy: 0.2
          },
          _splitIntoSections: splitIntoSections
        }
      }
    },
    logo: {
      dark: '/favicon-tile.svg',
      light: '/favicon-tile.svg',
      alt: 'GoForj'
    },

    nav: [
      {
        text: 'Docs',
        link: '/getting-started/quickstart',
        activeMatch: '^/(?:(?:getting-started|apps|applications|frontend|async|data|security|testing|operations|developer-tools|reference|versions)(?:/|$)|cookbook$)'
      },
      { text: 'Starter Kits', link: '/starter-kits' },
      { text: 'Observability', link: '/observability' },
      { text: 'Performance', link: '/performance' },
      { text: 'Libraries', link: '/libraries/' }
    ],

    outline: [2, 3],

    sidebar: pathScopedSidebar,

    socialLinks: [
      { icon: 'github', link: 'https://github.com/goforj' },
      { icon: 'x', link: 'https://x.com/goforjdev', ariaLabel: 'GoForj on X' }
    ]
  }
})
