import { createContentLoader } from 'vitepress'
import { releaseIndex } from '../../releases.mjs'

export default createContentLoader('versions/releases/*.md', {
  includeSrc: true,
  render: true,
  transform: releaseIndex
})
