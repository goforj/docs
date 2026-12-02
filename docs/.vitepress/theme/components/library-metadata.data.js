import { createContentLoader } from 'vitepress'
import { libraryBenchmarkLink, libraryDrivers, libraryInstallCommand, libraryProofBadges } from '../../library-catalog.mjs'
import { libraryBenchmarkPreview } from '../../library-benchmark-preview.mjs'
import performance from '../../data/performance-stats.json'
import badgeDimensions from '../../data/library-badge-dimensions.json'
import artwork from '../../../public/assets/library-marks/sources.json'
import { libraryArtworkURL } from '../../library-logo-layout.mjs'

export default createContentLoader('libraries/*.md', {
  includeSrc: true,
  transform(pages) {
    return Object.fromEntries(pages.filter(page => page.frontmatter.repoSlug).map(page => {
      const slug = page.url.replace(/\.html$/, '').split('/').filter(Boolean).at(-1)
      const installSection = page.src.match(/^#{2,6} Install(?:ation|ing)? \{#([^}]+)\}$/im)?.[1]
        || page.src.match(/^<a id="(installation|install)"><\/a>$/im)?.[1]
      return [slug, {
        name: page.frontmatter.title.replace(/ Library(?: for Go)?$/i, ''),
        repo: page.frontmatter.repoSlug,
        mark: libraryArtworkURL(`/assets/library-marks/${slug}.webp`, artwork[`${slug}.webp`].sourceSha256),
        repoUrl: page.frontmatter.repoUrl,
        benchmarks: libraryBenchmarkLink(page.src, slug, performance),
        benchmarkPreview: libraryBenchmarkPreview(slug, performance),
        banner: slug === 'atlas' ? page.src.match(/<img\b[^>]*\bsrc="(https:\/\/raw\.githubusercontent\.com\/goforj\/atlas\/[^"]+\/banner\.png)"/)?.[1] : undefined,
        install: libraryInstallCommand(page.src, page.frontmatter.repoSlug),
        installHref: `/${slug}${installSection ? '#' + installSection : ''}`,
        drivers: libraryDrivers(page.src, slug),
        proof: libraryProofBadges(page.src).map(badge => {
          if (!badge.image) return badge
          const dimensions = badgeDimensions[badge.image]
          if (!dimensions) throw new Error(`Missing badge dimensions: ${badge.image}. Run node bin/generate-library-badge-dimensions.mjs.`)
          return { ...badge, imageWidth: 20 * dimensions.width / dimensions.height }
        })
      }]
    }))
  }
})
