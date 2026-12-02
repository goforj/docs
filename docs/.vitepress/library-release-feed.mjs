export const libraryReleaseFeed = 'https://raw.githubusercontent.com/goforj/docs/library-release-badges/library-releases.json'

export function validLibraryRelease(release) {
  return Number.isSafeInteger(release?.count) && release.count >= 0
    && (release.version === null && release.kind === null
      || typeof release.version === 'string' && release.version.length > 0
        && ['release', 'prerelease', 'tag'].includes(release.kind))
}

export function libraryReleaseBadges(repo, release) {
  const { count, version, kind } = release
  const base = `https://github.com/goforj/${repo}`
  const countBadge = { kind: 'release_count', label: `${count} ${count === 1 ? 'release' : 'releases'}`, href: `${base}/releases` }
  const versionBadge = { kind: 'latest_release', label: 'Unreleased', href: `${base}/releases` }
  if (kind === 'tag') {
    versionBadge.label = `Tag ${version}`
    versionBadge.href = `${base}/tree/${encodeURIComponent(version)}`
  } else if (version) {
    versionBadge.label = `${kind === 'prerelease' ? 'Prerelease' : 'Latest'} ${version}`
    versionBadge.href = `${base}/releases/tag/${encodeURIComponent(version)}`
  }
  return [countBadge, versionBadge]
}
