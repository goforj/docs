// createLibraryPagePreparer compiles local preview pages before their URLs become active.
export function createLibraryPagePreparer(modules, origin, base = '/') {
  const prepared = new Map()
  const prefix = base.replace(/\/+$/, '')
  return href => {
    const url = new URL(href, origin)
    if (url.origin !== origin) return Promise.resolve()
    const pathname = prefix && url.pathname.startsWith(`${prefix}/`) ? url.pathname.slice(prefix.length) : url.pathname
    const slug = pathname.replace(/^\//, '').replace(/\.html$|\/$/g, '')
    const load = modules[`../../libraries/${slug}.md`]
    if (!load) return Promise.resolve()
    if (!prepared.has(slug)) {
      const pending = load().catch(error => {
        prepared.delete(slug)
        throw error
      })
      prepared.set(slug, pending)
    }
    return prepared.get(slug)
  }
}

// createLibraryNavigationGuard keeps a slower first click from replacing a newer navigation.
export function createLibraryNavigationGuard(prepare, beforeRouteChange) {
  let request = 0
  const guard = async href => {
    const current = ++request
    if (await beforeRouteChange?.(href) === false) return false
    // Preparation is optional; the router still handles an import failure normally.
    await prepare(href).catch(() => {})
    return current === request ? undefined : false
  }
  guard.cancel = () => { request++ }
  return guard
}
