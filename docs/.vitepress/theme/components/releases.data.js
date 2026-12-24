import { createContentLoader } from 'vitepress'
import { inlineLibrary, inlineRelease, releaseIndex } from '../../releases.mjs'
import { libraryIndex } from '../../scripts/library-periods.mjs'

export default createContentLoader(['versions/releases/*.md', 'versions/libraries.md'], {
  includeSrc: true,
  render: true,
  transform(pages) {
    const archive = pages.find(p => p.url === '/versions/libraries')
    const framework = pages.filter(p => p !== archive)
    const sources = new Map(framework.map(p => [p.url, p]))
    return {
      releases: releaseIndex(framework).map(r => ({
        ...r,
        upstream: sources.get(r.url).src.match(/^\[All releases\].*?\]\((https:\/\/github\.com\/goforj\/goforj\/[^)]+)\)/m)?.[1],
        body: inlineRelease(sources.get(r.url).html, r.version)
      })),
      packages: libraryIndex(archive.src).map(item => ({
        ...item, body: item.detail ? inlineLibrary(archive.html, item.detail.split('#')[1]) : ''
      }))
    }
  }
})
