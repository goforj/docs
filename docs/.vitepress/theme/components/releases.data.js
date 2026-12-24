import { createContentLoader } from 'vitepress'
import { releaseIndex } from '../../releases.mjs'
import { libraryIndex } from '../../scripts/library-periods.mjs'

export default createContentLoader(['versions/releases/*.md', 'versions/libraries.md'], {
  includeSrc: true,
  render: true,
  transform(pages) {
    const archive = pages.find(p => p.url === '/versions/libraries')
    return {
      releases: releaseIndex(pages.filter(p => p !== archive)),
      packages: libraryIndex(archive.src)
    }
  }
})
