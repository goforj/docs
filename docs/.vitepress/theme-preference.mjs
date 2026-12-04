export const themePreferenceKey = 'vitepress-theme-appearance'
export const darkThemeQuery = '(prefers-color-scheme: dark)'

export function shouldUseDarkTheme(pathname, preference, systemDark) {
  if (preference === 'dark' || preference === 'light') return preference === 'dark'
  const route = pathname.replace(/\/$/, '').replace(/\.html$/, '').replace(/\/index$/, '')
  const marketingPage = ['', '/starter-kits', '/observability', '/performance', '/libraries', '/blog'].includes(route)
    || route.startsWith('/blog/')
  return systemDark && !marketingPage
}

// Use the same rule before hydration and during client-side navigation.
/** @type {import('vitepress').HeadConfig} */
const themePreferenceHead = ['script', { id: 'check-dark-mode' }, `
  (() => {
    let preference = null
    try { preference = localStorage.getItem(${JSON.stringify(themePreferenceKey)}) } catch {}
    const dark = (${shouldUseDarkTheme.toString()})(location.pathname, preference, matchMedia(${JSON.stringify(darkThemeQuery)}).matches)
    document.documentElement.classList.toggle('dark', dark)
  })()
`]

/** @type {import('vite').Plugin} */
export const themePreferencePlugin = {
  name: 'goforj-theme-preference',
  configResolved({ vitepress }) {
    if (!vitepress) return
    // VitePress uses this head data on the first load and on client navigation.
    vitepress.site.head = vitepress.site.head.map(entry => entry[1].id === 'check-dark-mode' ? themePreferenceHead : entry)
  }
}
