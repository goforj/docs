// libraryArtworkURL gives each artwork revision its own browser and CDN cache key.
export function libraryArtworkURL(path, sourceHash) {
  return sourceHash ? `${path}?v=${sourceHash.slice(0, 12)}` : path
}

// reserveLibraryLogoSpace keeps the imported header stable before its original artwork decodes.
export function reserveLibraryLogoSpace(markdown, artworks) {
  const sources = new Map(Object.values(artworks).map(artwork => [artwork.source, artwork]))
  const firstSection = markdown.search(/^##\s/m)
  const end = firstSection < 0 ? markdown.length : firstSection
  const header = markdown.slice(0, end).replace(/<img\b[^>]*>/gi, tag => {
    const source = tag.match(/\bsrc="([^"]+)"/)?.[1]
    const artwork = sources.get(source)
    if (!artwork) return tag
    const width = Number(tag.match(/\bwidth="([\d.]+)"/)?.[1])
    if (!(width > 0 && artwork.width > 0 && artwork.height > 0)) return tag
    const height = Math.round(width * artwork.height / artwork.width * 1000) / 1000
    const image = /\bheight\s*=/.test(tag)
      ? tag
      : tag.replace(/\s*\/?\s*>$/, ` height="${height}">`)
    if (!artwork.header) return image
    // Keep derivative rounding from changing the original artwork's reserved geometry.
    const ratio = `aspect-ratio: ${artwork.width} / ${artwork.height}`
    const reserved = /\bstyle="([^"]*)"/.test(image)
      ? image.replace(/\bstyle="([^"]*)"/, (_, style) => `style="${style}; ${ratio}"`)
      : image.replace(/>$/, ` style="${ratio}">`)
    return `<picture><source srcset="${libraryArtworkURL(artwork.header, artwork.sourceSha256)}" type="image/webp">${reserved}</picture>`
  })
  return header + markdown.slice(end)
}
