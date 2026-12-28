import DefaultTheme from 'vitepress/theme'
import { createLibraryPagePreparer, createLibraryNavigationGuard } from '../library-navigation.mjs'
import { darkThemeQuery, shouldUseDarkTheme, themePreferenceKey } from '../theme-preference.mjs'
import { useData, useRoute } from 'vitepress'
import { h, nextTick, onBeforeUnmount, onMounted, provide, watch } from 'vue'
import LibraryRepoHeader from './components/LibraryRepoHeader.vue'
import PageActions from './components/PageActions.vue'
import ApiIndexJump from './components/ApiIndexJump.vue'
import StarterKitImage from './components/StarterKitImage.vue'
import StarterKitHeroScreens from './components/StarterKitHeroScreens.vue'
import StarterKitOptions from './components/StarterKitOptions.vue'
import SitePreview from './components/SitePreview.vue'
import CodeFile from './components/CodeFile.vue'
import MakeCommandTabs from './components/MakeCommandTabs.vue'
import './custom.css'
import './library-sidebar.css'
import './releases.css'
import './home.css'
import './starter-kits.css'

/* The hero is imported STATICALLY on purpose. As an async component it
   is the one thing on the page guaranteed to be late: the SSR HTML does
   contain the hero, but Vue cannot hydrate an unresolved async subtree,
   so on load it swaps the server markup for a placeholder until the
   52KB chunk arrives. The hero occupies `min-height: calc(100vh - 140px)`,
   so for that window the whole landing page shifts up and the second
   section renders where the hero should be, then everything jumps back.

   Lazy-loading the largest above-the-fold element trades a visible
   layout shift for bytes on secondary pages. It is the wrong trade for
   a hero. */
import GoForjHeroStack from './components/GoForjHeroStack.vue'
import GoForjHeroFoundry from './components/GoForjHeroFoundry.vue'


const LIGHTBOX_KEY = '__goforjLightboxState'
const DEFERRED_HASH_KEY = '__goforjDeferredHash'
const REFRESH_SCROLL_KEY = '__goforjRefreshScroll'
let refreshScrollPosition = null
const OUTLINE_SCROLL_KEY = '__goforjOutlineScrollState'
const MERMAID_KEY = '__goforjMermaidState'
const PAGE_IMAGE_PRELOAD_INTENT_MS = 80
const attemptedPageImagePreloads = new Set()
const retainedPageImagePreloads = new Map()
let prepareLibraryPage = () => Promise.resolve()
let cancelLibraryNavigation = () => {}

// Consume a tab-local snapshot only on reload, never on a fresh page navigation.
function initRefreshScrollRestoration() {
  if (typeof window === 'undefined') return
  const navigation = performance.getEntriesByType('navigation')[0]
  const path = `${location.pathname}${location.search}`
  try {
    const saved = JSON.parse(sessionStorage.getItem(REFRESH_SCROLL_KEY) || 'null')
    sessionStorage.removeItem(REFRESH_SCROLL_KEY)
    if (navigation?.type === 'reload' && saved?.path === path && Number.isFinite(saved.top) && saved.top >= 0) {
      refreshScrollPosition = saved.top
    }
  } catch {
    // Browsing with storage disabled still uses the router's normal behavior.
  }
  window.addEventListener('pagehide', () => {
    try {
      sessionStorage.setItem(REFRESH_SCROLL_KEY, JSON.stringify({
        path: `${location.pathname}${location.search}`, top: window.scrollY
      }))
    } catch {
      // Storage is optional, including in restricted browser contexts.
    }
  })
}

// VitePress scrolls before mounting; restore after hydration has put the page back.
function restoreRefreshScrollPosition() {
  if (refreshScrollPosition === null) return
  const top = refreshScrollPosition
  refreshScrollPosition = null
  nextTick(() => window.requestAnimationFrame(() => window.scrollTo({ left: 0, top, behavior: 'instant' })))
}

function allowsPageImagePreloads() {
  if (typeof navigator === 'undefined') return false
  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection
  if (!connection) return true
  if (connection.saveData) return false
  return !String(connection.effectiveType || '').toLowerCase().includes('2g')
}

function preloadPageImage(src) {
  if (!src || attemptedPageImagePreloads.has(src) || typeof Image === 'undefined') return
  attemptedPageImagePreloads.add(src)

  const image = new Image()
  image.decoding = 'async'
  image.fetchPriority = 'high'
  retainedPageImagePreloads.set(src, image)

  image.addEventListener('load', () => {
    const decoded = typeof image.decode === 'function' ? image.decode() : Promise.resolve()
    decoded.catch(() => {}).finally(() => {
      window.setTimeout(() => retainedPageImagePreloads.delete(src), 30_000)
    })
  }, { once: true })
  image.addEventListener('error', () => {
    retainedPageImagePreloads.delete(src)
  }, { once: true })
  image.src = src
}

function pageLinkFromEvent(event) {
  const target = event.target
  if (!(target instanceof Element)) return null
  const link = target.closest('#VPSidebarNav a[href], .gf-library-page a[href]')
  return link instanceof HTMLAnchorElement ? link : null
}

function pageRouteForSidebarLink(link) {
  if (typeof window === 'undefined') return ''
  const url = new URL(link.href, window.location.href)
  if (url.origin !== window.location.origin) return ''

  let pathname = url.pathname
  const base = String(import.meta.env.BASE_URL || '/').replace(/\/+$/, '')
  if (base && base !== '/' && pathname === base) {
    pathname = '/'
  } else if (base && base !== '/' && pathname.startsWith(`${base}/`)) {
    pathname = pathname.slice(base.length)
  }

  pathname = pathname
    .replace(/\/index(?:\.html)?$/, '/')
    .replace(/\.html$/, '')
    .replace(/\/+$/, '')
  return pathname || '/'
}

function preloadSidebarLinkImages(link, manifest) {
  if (!allowsPageImagePreloads() || !manifest) return
  const images = manifest[pageRouteForSidebarLink(link)]
  if (!Array.isArray(images)) return
  images.forEach(preloadPageImage)
}

function getLightboxState() {
  if (typeof window === 'undefined') return null
  if (!window[LIGHTBOX_KEY]) {
    window[LIGHTBOX_KEY] = {
      initialized: false,
      overlay: null,
      image: null,
      caption: null,
      lastActive: null
    }
  }
  return window[LIGHTBOX_KEY]
}

function getOutlineScrollState() {
  if (typeof window === 'undefined') return null
  if (!window[OUTLINE_SCROLL_KEY]) {
    window[OUTLINE_SCROLL_KEY] = {
      initialized: false,
      observer: null,
      container: null,
      rafId: 0
    }
  }
  return window[OUTLINE_SCROLL_KEY]
}

function getMermaidState() {
  if (typeof window === 'undefined') return null
  if (!window[MERMAID_KEY]) {
    window[MERMAID_KEY] = {
      loading: null,
      nextId: 0
    }
  }
  return window[MERMAID_KEY]
}

function isBadgeImage(img) {
  const src = (img.getAttribute('src') || '').toLowerCase()
  return (
    src.includes('shields.io') ||
    src.includes('/badge/') ||
    src.includes('pkg.go.dev/badge') ||
    src.includes('codecov.io')
  )
}

function isZoomableDocImage(img) {
  if (!(img instanceof HTMLImageElement)) return false
  if (!img.closest('.vp-doc')) return false
  if (img.closest('.gf-lightbox-overlay')) return false
  if (img.parentElement?.closest('a[href], button, [role="button"]')) return false
  if (img.dataset.noLightbox === 'true') return false
  if (isBadgeImage(img)) return false
  if (img.width > 0 && img.height > 0 && img.width < 120 && img.height < 120) return false
  return true
}

function removeManagedLightboxAttributes(img) {
  if (img.dataset.lightboxTabindexAdded === 'true') {
    img.removeAttribute('tabindex')
    delete img.dataset.lightboxTabindexAdded
  }
  if (img.dataset.lightboxRoleAdded === 'true') {
    img.removeAttribute('role')
    delete img.dataset.lightboxRoleAdded
  }
  if (img.dataset.lightboxLabelAdded === 'true') {
    img.removeAttribute('aria-label')
    delete img.dataset.lightboxLabelAdded
  }
}

function refreshZoomableImages() {
  if (typeof document === 'undefined') return
  document.querySelectorAll('.vp-doc img').forEach((img) => {
    if (!(img instanceof HTMLImageElement)) return
    const zoomable = isZoomableDocImage(img)
    img.classList.toggle('gf-lightboxable', zoomable)
    if (zoomable) {
      img.setAttribute('data-lightbox-ready', 'true')
      if (!img.hasAttribute('tabindex')) {
        img.tabIndex = 0
        img.dataset.lightboxTabindexAdded = 'true'
      }
      if (!img.hasAttribute('role')) {
        img.setAttribute('role', 'button')
        img.dataset.lightboxRoleAdded = 'true'
      }
      if (!img.hasAttribute('aria-label')) {
        const description = (img.alt || '').trim()
        img.setAttribute('aria-label', description ? `Open full-size image: ${description}` : 'Open full-size image')
        img.dataset.lightboxLabelAdded = 'true'
      }
    } else {
      img.removeAttribute('data-lightbox-ready')
      removeManagedLightboxAttributes(img)
    }
  })
}

function closeLightbox() {
  const state = getLightboxState()
  if (!state || !state.overlay) return
  state.overlay.classList.remove('is-open')
  state.overlay.setAttribute('aria-hidden', 'true')
  if (state.image) {
    state.image.removeAttribute('src')
    state.image.alt = ''
  }
  if (state.caption) {
    state.caption.textContent = ''
  }
  document.documentElement.classList.remove('gf-lightbox-open')
  if (state.lastActive && typeof state.lastActive.focus === 'function') {
    state.lastActive.focus({ preventScroll: true })
  }
  state.lastActive = null
}

function openLightbox(img) {
  const state = getLightboxState()
  if (!state || !state.overlay || !state.image) return

  const src = img.currentSrc || img.src
  if (!src) return

  state.lastActive = document.activeElement
  state.image.src = src
  state.image.alt = img.alt || ''
  if (state.caption) {
    state.caption.textContent = (img.alt || '').trim() || 'Expanded documentation image'
  }
  state.overlay.classList.add('is-open')
  state.overlay.setAttribute('aria-hidden', 'false')
  document.documentElement.classList.add('gf-lightbox-open')
  const closeButton = state.overlay.querySelector('.gf-lightbox-close')
  if (closeButton instanceof HTMLButtonElement) {
    closeButton.focus({ preventScroll: true })
  } else {
    state.overlay.focus({ preventScroll: true })
  }
}

function initLightbox() {
  const state = getLightboxState()
  if (!state || state.initialized) return
  state.initialized = true

  const overlay = document.createElement('div')
  overlay.className = 'gf-lightbox-overlay'
  overlay.setAttribute('role', 'dialog')
  overlay.setAttribute('aria-modal', 'true')
  overlay.setAttribute('aria-hidden', 'true')
  overlay.setAttribute('aria-labelledby', 'gf-lightbox-caption')
  overlay.tabIndex = -1
  overlay.innerHTML = `
    <button type="button" class="gf-lightbox-close" aria-label="Close image">×</button>
    <figure class="gf-lightbox-figure">
      <img class="gf-lightbox-image" alt="" />
      <figcaption id="gf-lightbox-caption" class="gf-lightbox-caption"></figcaption>
    </figure>
  `

  const onOverlayClick = (event) => {
    const target = event.target
    if (!(target instanceof Element)) return
    if (target.classList.contains('gf-lightbox-overlay') || target.classList.contains('gf-lightbox-close')) {
      closeLightbox()
    }
  }

  const onKeyDown = (event) => {
    const target = event.target
    const isOpen = overlay.classList.contains('is-open')

    if (!isOpen) {
      if (
        target instanceof HTMLImageElement &&
        isZoomableDocImage(target) &&
        (event.key === 'Enter' || event.key === ' ')
      ) {
        event.preventDefault()
        openLightbox(target)
      }
      return
    }

    if (event.key === 'Escape') {
      event.preventDefault()
      closeLightbox()
      return
    }

    if (event.key === 'Tab') {
      const focusable = Array.from(overlay.querySelectorAll('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'))
        .filter((element) => element instanceof HTMLElement && element.getClientRects().length > 0)
      if (focusable.length === 0) {
        event.preventDefault()
        overlay.focus({ preventScroll: true })
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
  }

  const onDocClick = (event) => {
    const target = event.target
    if (!(target instanceof HTMLImageElement)) return
    if (!isZoomableDocImage(target)) return
    event.preventDefault()
    event.stopPropagation()
    openLightbox(target)
  }

  overlay.addEventListener('click', onOverlayClick)
  document.addEventListener('keydown', onKeyDown)
  document.addEventListener('click', onDocClick, true)

  document.body.appendChild(overlay)
  state.overlay = overlay
  state.image = overlay.querySelector('.gf-lightbox-image')
  state.caption = overlay.querySelector('.gf-lightbox-caption')
}

function scrollActiveOutlineLinkIntoView() {
  if (typeof document === 'undefined') return
  const outline = document.querySelector('.VPDocAsideOutline')
  if (!(outline instanceof HTMLElement)) return
  const scroller = outline.closest('.aside-container')
  if (!(scroller instanceof HTMLElement)) {
    const active = outline.querySelector('.outline-link.active')
    if (!(active instanceof HTMLElement)) return
    active.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' })
    return
  }

  const marker = outline.querySelector('.outline-marker')
  const active = outline.querySelector('.outline-link.active')
  const targetEl =
    marker instanceof HTMLElement && marker.style.opacity !== '0'
      ? marker
      : (active instanceof HTMLElement ? active : null)
  if (!targetEl) return

  const activeRect = targetEl.getBoundingClientRect()
  const scrollerRect = scroller.getBoundingClientRect()
  const scrollerStyles = getComputedStyle(scroller)
  const scrollerContentTopInset = parseFloat(scrollerStyles.paddingTop || '0') || 0
  const topPadding = 12
  const bottomPadding = 24
  const visibleTop = scrollerRect.top + scrollerContentTopInset + topPadding
  const visibleBottom = scrollerRect.bottom - bottomPadding
  const overTop = activeRect.top - visibleTop
  const overBottom = activeRect.bottom - visibleBottom

  if (overTop < 0) {
    scroller.scrollTop += overTop
    return
  }
  if (overBottom > 0) {
    scroller.scrollTop += overBottom
  }
}

function refreshOutlineAutoScroll() {
  const state = getOutlineScrollState()
  if (!state) return

  const container = document.querySelector('.VPDocAsideOutline')
  if (!(container instanceof HTMLElement)) {
    if (state.observer) {
      state.observer.disconnect()
      state.observer = null
    }
    state.container = null
    return
  }

  if (state.container !== container) {
    if (state.observer) {
      state.observer.disconnect()
      state.observer = null
    }
    state.container = container

    state.observer = new MutationObserver(() => {
      if (state.rafId) {
        cancelAnimationFrame(state.rafId)
        state.rafId = 0
      }
      state.rafId = requestAnimationFrame(() => {
        state.rafId = 0
        scrollActiveOutlineLinkIntoView()
      })
    })

    state.observer.observe(container, {
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style']
    })
  }

  // Initial alignment when the page/route first renders.
  requestAnimationFrame(scrollActiveOutlineLinkIntoView)
}

function scrollActiveSidebarItemIntoView() {
  if (typeof document === 'undefined') return
  const nav = document.querySelector('#VPSidebarNav')
  if (!(nav instanceof HTMLElement)) return

  const scroller = nav.closest('.VPSidebar')
  if (!(scroller instanceof HTMLElement)) return

  const active = nav.querySelector('.VPSidebarItem.is-active > .item')
  if (!(active instanceof HTMLElement)) return

  const activeRect = active.getBoundingClientRect()
  const scrollerRect = scroller.getBoundingClientRect()
  const scrollerStyles = getComputedStyle(scroller)
  const topInset = parseFloat(scrollerStyles.paddingTop || '0') || 0
  const bottomInset = parseFloat(scrollerStyles.paddingBottom || '0') || 0
  const visibleTop = scrollerRect.top + topInset + 16
  const visibleBottom = scrollerRect.bottom - bottomInset - 24

  if (activeRect.top >= visibleTop && activeRect.bottom <= visibleBottom) return

  const targetTop = scroller.scrollTop + activeRect.top - scrollerRect.top - (scroller.clientHeight * 0.42)
  scroller.scrollTop = Math.max(0, targetTop)
}

function refreshSidebarAutoScroll() {
  requestAnimationFrame(() => {
    scrollActiveSidebarItemIntoView()
  })
}

function resetOutlineScrollerPosition() {
  if (typeof document === 'undefined') return
  const scroller = document.querySelector('.VPDoc .aside-container')
  if (scroller instanceof HTMLElement) {
    scroller.scrollTop = 0
  }
}

function stickyOffset(target, extraPadding = 0) {
  if (typeof document === 'undefined') return 0
  const nav = document.querySelector('.VPNav')
  const navBar = document.querySelector('.VPNavBar')
  const localNav = document.querySelector('.VPLocalNav')
  const navBottom = nav ? nav.getBoundingClientRect().bottom : 0
  const navBarHeight = navBar ? navBar.getBoundingClientRect().height : 0
  const localNavBottom = localNav ? localNav.getBoundingClientRect().bottom : 0
  const cssNavHeight = parseInt(
    getComputedStyle(document.documentElement).getPropertyValue('--vp-nav-height') || '',
    10
  ) || 64
  const banner = document.querySelector('.gf-docs-preview-banner')
  const bannerBottom = banner ? banner.getBoundingClientRect().bottom : 0
  // On narrow screens the docs nav scrolls away. The benchmark tabs reserve their own space.
  const benchNavScrolledAway = navBottom <= 0 && target.closest('.bench-page')
  const navFloor = benchNavScrolledAway ? 0 : Math.max(cssNavHeight, Math.ceil(navBarHeight))
  const navOffset = Math.max(navBottom > 0 ? navBottom : 0, navFloor)
  const offset = Math.max(
    navOffset,
    localNavBottom > 0 ? localNavBottom : 0,
    bannerBottom > 0 ? bannerBottom : 0
  )
  return Math.ceil(offset) + 16 + extraPadding
}

function getHashTarget(hash) {
  if (typeof document === 'undefined' || !hash) return null
  const id = decodeURIComponent(hash.replace(/^#/, ''))
  if (!id) return null
  return document.getElementById(id)
}

function desiredHashTop(target, extraPadding = 0) {
  const scrollMargin = target.closest('.gf-library-directory, .bench-page')
    ? parseFloat(window.getComputedStyle(target).scrollMarginTop) || 0
    : 0
  return Math.max(0, window.scrollY + target.getBoundingClientRect().top - Math.max(stickyOffset(target, extraPadding), scrollMargin))
}

function scrollToHashWithOffset(hash, behavior = 'auto', extraPadding = 0) {
  if (typeof window === 'undefined' || !hash) return
  const target = getHashTarget(hash)
  if (!target) return
  const top = desiredHashTop(target, extraPadding)
  if (Math.abs(window.scrollY - top) < 18) return
  window.scrollTo({ left: 0, top, behavior })
}

function isHashTargetMisaligned(hash, extraPadding = 0) {
  if (typeof window === 'undefined' || !hash) return false
  const target = getHashTarget(hash)
  if (!target) return false
  const desiredTop = desiredHashTop(target, extraPadding)
  const distance = Math.abs(window.scrollY - desiredTop)
  const rectTop = target.getBoundingClientRect().top
  const hiddenBehindNav = rectTop < (stickyOffset(target, extraPadding) - 4)
  return hiddenBehindNav || distance >= 18
}

function scheduleHashSettlePasses(hash, timers, options = {}) {
  if (typeof window === 'undefined' || !hash) return
  const {
    smoothFirst = true,
    verifyDelays = [320, 560, 840],
    extraPadding = 0
  } = options
  const delays = [
    ...(smoothFirst ? [{ ms: 140, behavior: 'smooth', always: true }] : []),
    ...(smoothFirst ? [] : [{ ms: 140, behavior: 'auto', always: false }]),
    ...verifyDelays.map((ms) => ({ ms, behavior: 'auto', always: false }))
  ]

  delays.forEach(({ ms, behavior, always }) => {
    const timer = window.setTimeout(() => {
      if (window.location.hash !== hash) return
      if (!always && !isHashTargetMisaligned(hash, extraPadding)) return
      scrollToHashWithOffset(hash, behavior, extraPadding)
    }, ms)
    timers.push(timer)
  })
}

function restoreDeferredInitialHash(settle = true) {
  if (typeof window === 'undefined') return
  try {
    const raw = window.sessionStorage.getItem(DEFERRED_HASH_KEY)
    if (!raw) return
    window.sessionStorage.removeItem(DEFERRED_HASH_KEY)
    const payload = JSON.parse(raw)
    const currentPath = `${window.location.pathname}${window.location.search}`
    if (!payload || payload.path !== currentPath || !payload.hash) return
    history.replaceState(history.state || {}, '', `${currentPath}${payload.hash}`)
    if (!settle) return
    const timers = []
    scheduleHashSettlePasses(payload.hash, timers, {
      smoothFirst: false,
      verifyDelays: [320, 560, 840, 1200],
      extraPadding: 6
    })
  } catch {
    // no-op
  }
}

function flashHashTarget() {
  if (typeof window === 'undefined' || !window.location.hash) return
  const target = getHashTarget(window.location.hash)
  if (!target) return
  const heading = target.matches('h1, h2, h3, h4, h5, h6')
    ? target
    : target.querySelector('h1, h2, h3, h4, h5, h6')
  if (!heading) return
  heading.classList.remove('gf-hash-glow')
  void heading.offsetWidth
  heading.classList.add('gf-hash-glow')
  window.setTimeout(() => heading.classList.remove('gf-hash-glow'), 1800)
}

function updateBannerOffsetVar() {
  if (typeof document === 'undefined') return
  const banner = document.querySelector('.gf-docs-preview-banner')
  const height = banner ? Math.ceil(banner.getBoundingClientRect().height) : 0
  document.documentElement.style.setProperty('--gf-banner-height', `${height}px`)
}

function replayDocEnter() {
  if (typeof document === 'undefined') return
  const el = document.documentElement
  el.classList.remove('gf-doc-enter')
  // Force a style flush so removing and re-adding the class restarts the animation.
  // Synchronous on purpose: rAF is throttled in background tabs and the class
  // would never come back.
  void document.body.offsetHeight
  el.classList.add('gf-doc-enter')
}

function revealNavbarSearch() {
  if (typeof document === 'undefined') return
  requestAnimationFrame(() => {
    document.documentElement.classList.add('gf-search-ready')
  })
}

async function refreshMermaidDiagrams() {
  if (typeof document === 'undefined') return
  const diagrams = document.querySelectorAll('.gf-mermaid[data-diagram]')
  if (!diagrams.length) return

  const state = getMermaidState()
  if (!state) return

  if (!state.loading) {
    state.loading = import('mermaid').then((mod) => {
      const mermaid = mod.default || mod
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        suppressErrorRendering: true,
        // The base theme accepts the palette below. CSS follows theme switches after render.
        theme: 'base',
        themeVariables: {
          background: 'transparent',
          mainBkg: '#2C2734',
          nodeBorder: '#3D3349',
          nodeTextColor: '#FFFFFF',
          clusterBkg: '#1D1923',
          clusterBorder: '#2A2333',
          edgeLabelBackground: '#131017',
          titleColor: '#FFFFFF',
          primaryColor: '#2C2734',
          primaryTextColor: '#FFFFFF',
          primaryBorderColor: '#3D3349',
          lineColor: '#FFC24D',
          secondaryColor: '#1D1923',
          tertiaryColor: '#131017',
          fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, sans-serif',
          // Mermaid measures this font size when it lays out node boxes.
          fontSize: '18px'
        },
        flowchart: {
          curve: 'basis',
          htmlLabels: false,
          nodeSpacing: 26,
          rankSpacing: 34,
          // Narrower labels reduce SVG downscaling in the reading column.
          wrappingWidth: 140,
          padding: 8
        }
      })
      return mermaid
    }).catch((error) => {
      state.loading = null
      throw error
    })
  }

  let mermaid
  try {
    mermaid = await state.loading
  } catch {
    for (const diagram of diagrams) {
      if (diagram.hasAttribute('data-diagram')) diagram.textContent = 'Diagram unavailable.'
    }
    return
  }

  for (const diagram of diagrams) {
    if (!diagram.isConnected || !diagram.hasAttribute('data-diagram')) continue
    const source = diagram.dataset.diagram
    delete diagram.dataset.diagram
    try {
      const { svg, bindFunctions } = await mermaid.render(`gf-mermaid-${++state.nextId}`, source)
      diagram.innerHTML = svg
      bindFunctions?.(diagram)
    } catch {
      diagram.textContent = 'Diagram unavailable.'
    }
  }
}

export default {
  ...DefaultTheme,
  enhanceApp(ctx) {
    DefaultTheme.enhanceApp?.(ctx)
    initRefreshScrollRestoration()
    if (import.meta.env.DEV && typeof window !== 'undefined') {
      prepareLibraryPage = createLibraryPagePreparer(
        import.meta.glob('../../libraries/*.md'), window.location.origin, import.meta.env.BASE_URL
      )
      // Compile before VitePress pushes the URL, so dev HMR cannot repaint the old page with new metadata.
      const guard = createLibraryNavigationGuard(prepareLibraryPage, ctx.router.onBeforeRouteChange)
      ctx.router.onBeforeRouteChange = guard
      cancelLibraryNavigation = guard.cancel
    }
    ctx.app.component('StarterKitImage', StarterKitImage)
    ctx.app.component('StarterKitHeroScreens', StarterKitHeroScreens)
    ctx.app.component('StarterKitOptions', StarterKitOptions)
    ctx.app.component('SitePreview', SitePreview)
    ctx.app.component('CodeFile', CodeFile)
    ctx.app.component('MakeCommandTabs', MakeCommandTabs)
  },
  Layout: () => {
    const { theme, frontmatter } = useData()
    const docsVersion = theme.value.docsVersion || 'Public beta'

    return h(DefaultTheme.Layout, null, {
      'not-found': () => h('div', { class: 'gf-notfound' }, [
        h('p', { class: 'gf-notfound__kicker' }, 'Page not found'),
        h('h1', { class: 'gf-notfound__code' }, '404'),
        h('p', { class: 'gf-notfound__text' }, 'This page does not exist or has moved. The links below lead back to solid ground.'),
        h('div', { class: 'gf-notfound__actions' }, [
          h('a', { class: 'gf-notfound__link is-primary', href: '/' }, 'Go to the docs home'),
          h('a', { class: 'gf-notfound__link', href: '/getting-started/quickstart' }, 'Start the quickstart')
        ])
      ]),
      // VitePress renders title slots inside the logo link, so the badge needs a sibling slot.
      'nav-bar-content-before': () => h('a', {
        class: 'gf-docs-version',
        href: '/versions/#public-beta',
        'aria-label': 'Public beta: release status and upgrade guidance'
      }, docsVersion),
      'home-hero-before': () => frontmatter.value.heroVariant === 'original'
        ? h(GoForjHeroStack)
        : h(GoForjHeroFoundry, { standalone: false }),
      'doc-before': () => h('div', { class: 'gf-article-actions' }, [h(LibraryRepoHeader), h(PageActions)]),
      'layout-bottom': () => h(ApiIndexJump)
    })
  },
  setup() {
    const route = useRoute()
    const { theme, isDark } = useData()
    const systemTheme = typeof window === 'undefined' ? null : window.matchMedia(darkThemeQuery)
    let preference = null
    if (systemTheme) {
      try { preference = localStorage.getItem(themePreferenceKey) } catch {}
    }
    const applyTheme = () => {
      if (!systemTheme) return
      const dark = shouldUseDarkTheme(route.path, preference, systemTheme.matches)
      document.documentElement.classList.toggle('dark', dark)
      isDark.value = dark
    }
    const toggleAppearance = () => {
      preference = isDark.value ? 'light' : 'dark'
      try { localStorage.setItem(themePreferenceKey, preference) } catch {}
      applyTheme()
    }
    const onThemeStorage = (event) => {
      if (event.key !== themePreferenceKey && event.key !== null) return
      preference = event.newValue
      applyTheme()
    }
    provide('toggle-appearance', toggleAppearance)
    watch(() => route.path, applyTheme, { flush: 'sync' })
    const onThemeKeydown = (event) => {
      if (event.key.toLowerCase() !== 'd' || event.defaultPrevented || event.repeat || event.isComposing ||
          event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
      const editing = event.composedPath().some((element) =>
        element instanceof HTMLElement && (element.isContentEditable ||
          element.matches('input, textarea, select, [role="textbox"], [role="searchbox"], [role="combobox"]'))
      )
      if (editing) return
      event.preventDefault()
      toggleAppearance()
    }
    let routeHashTimers = []
    let onHashChange = null
    let sidebarImageIntentTimer = 0
    let sidebarImageIntentLink = null
    let onSidebarPointerOver = null
    let onSidebarPointerOut = null
    let onSidebarPointerDown = null
    let onSidebarFocusIn = null
    let libraryPageObserver = null

    const clearSidebarImageIntent = () => {
      if (sidebarImageIntentTimer) {
        window.clearTimeout(sidebarImageIntentTimer)
        sidebarImageIntentTimer = 0
      }
      sidebarImageIntentLink = null
    }

    const preloadForSidebarLink = (link) => {
      preloadSidebarLinkImages(link, theme.value.pageImagePreloads)
      if (allowsPageImagePreloads()) void prepareLibraryPage(link.href).catch(() => {})
    }

    const scheduleSidebarImagePreload = (link) => {
      if (sidebarImageIntentLink === link && sidebarImageIntentTimer) return
      clearSidebarImageIntent()
      sidebarImageIntentLink = link
      sidebarImageIntentTimer = window.setTimeout(() => {
        sidebarImageIntentTimer = 0
        sidebarImageIntentLink = null
        preloadForSidebarLink(link)
      }, PAGE_IMAGE_PRELOAD_INTENT_MS)
    }

    // refreshLibraryPagePreloads brings dev navigation closer to production's visible-link prefetching.
    const refreshLibraryPagePreloads = () => {
      libraryPageObserver?.disconnect()
      if (!import.meta.env.DEV || !allowsPageImagePreloads()) return
      libraryPageObserver = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          libraryPageObserver.unobserve(entry.target)
          void prepareLibraryPage(entry.target.href).catch(() => {})
        }
      }, { rootMargin: '160px' })
      document.querySelectorAll('.gf-library-entry h3 a[href]').forEach(link => libraryPageObserver.observe(link))
    }

    const refreshSoon = async () => {
      await nextTick()
      refreshLibraryPagePreloads()
      refreshZoomableImages()
      refreshMermaidDiagrams()
      refreshOutlineAutoScroll()
      refreshSidebarAutoScroll()
      window.setTimeout(refreshZoomableImages, 120)
      window.setTimeout(refreshMermaidDiagrams, 120)
      window.setTimeout(refreshOutlineAutoScroll, 120)
      window.setTimeout(refreshSidebarAutoScroll, 120)
      window.setTimeout(refreshSidebarAutoScroll, 360)
    }

    const scheduleCrossPageHashCorrection = () => {
      if (typeof window === 'undefined' || !window.location.hash) return
      routeHashTimers.forEach((id) => window.clearTimeout(id))
      routeHashTimers = []

      // VitePress does the initial hash scroll first. Do one smooth settle pass,
      // then guarded verification passes only if still misaligned.
      const hash = window.location.hash
      scheduleHashSettlePasses(hash, routeHashTimers, {
        smoothFirst: true,
        verifyDelays: [320, 560, 840, 1200]
      })
    }

    let onBannerResize = null

    onMounted(() => {
      applyTheme()
      systemTheme?.addEventListener('change', applyTheme)
      window.addEventListener('storage', onThemeStorage)
      document.addEventListener('keydown', onThemeKeydown)
      if (import.meta.env.DEV) window.addEventListener('popstate', cancelLibraryNavigation)
      revealNavbarSearch()
      initLightbox()
      updateBannerOffsetVar()
      onBannerResize = () => updateBannerOffsetVar()
      window.addEventListener('resize', onBannerResize)
      refreshSoon()
      nextTick().then(replayDocEnter)
      restoreDeferredInitialHash(refreshScrollPosition === null)
      restoreRefreshScrollPosition()
      window.setTimeout(flashHashTarget, 700)

      onHashChange = () => {
        if (typeof window === 'undefined' || !window.location.hash) return
        routeHashTimers.forEach((id) => window.clearTimeout(id))
        routeHashTimers = []
        flashHashTarget()
        // Same-page hash clicks/TOC jumps: avoid adding another smooth jump.
        scheduleHashSettlePasses(window.location.hash, routeHashTimers, {
          smoothFirst: false,
          verifyDelays: [320, 560, 840]
        })
      }
      window.addEventListener('hashchange', onHashChange)

      onSidebarPointerOver = (event) => {
        if (event.pointerType === 'touch') return
        const link = pageLinkFromEvent(event)
        if (!link || (event.relatedTarget instanceof Node && link.contains(event.relatedTarget))) return
        scheduleSidebarImagePreload(link)
      }
      onSidebarPointerOut = (event) => {
        const link = pageLinkFromEvent(event)
        if (!link || (event.relatedTarget instanceof Node && link.contains(event.relatedTarget))) return
        if (sidebarImageIntentLink === link) clearSidebarImageIntent()
      }
      onSidebarPointerDown = (event) => {
        const link = pageLinkFromEvent(event)
        if (!link) return
        clearSidebarImageIntent()
        preloadForSidebarLink(link)
      }
      onSidebarFocusIn = (event) => {
        const link = pageLinkFromEvent(event)
        if (!link) return
        clearSidebarImageIntent()
        preloadForSidebarLink(link)
      }

      document.addEventListener('pointerover', onSidebarPointerOver, { passive: true })
      document.addEventListener('pointerout', onSidebarPointerOut, { passive: true })
      document.addEventListener('pointerdown', onSidebarPointerDown, { passive: true })
      document.addEventListener('focusin', onSidebarFocusIn)
    })

    watch(() => route.path, () => {
      resetOutlineScrollerPosition()
      refreshSoon()
      document.documentElement.classList.remove('gf-doc-enter')
      scheduleCrossPageHashCorrection()
      window.setTimeout(flashHashTarget, 600)
    })

    onBeforeUnmount(() => {
      systemTheme?.removeEventListener('change', applyTheme)
      window.removeEventListener('storage', onThemeStorage)
      document.removeEventListener('keydown', onThemeKeydown)
      if (import.meta.env.DEV) window.removeEventListener('popstate', cancelLibraryNavigation)
      libraryPageObserver?.disconnect()
      clearSidebarImageIntent()
      routeHashTimers.forEach((id) => window.clearTimeout(id))
      routeHashTimers = []
      if (onHashChange) {
        window.removeEventListener('hashchange', onHashChange)
      }
      if (onBannerResize) {
        window.removeEventListener('resize', onBannerResize)
        onBannerResize = null
      }
      if (onSidebarPointerOver) {
        document.removeEventListener('pointerover', onSidebarPointerOver)
      }
      if (onSidebarPointerOut) {
        document.removeEventListener('pointerout', onSidebarPointerOut)
      }
      if (onSidebarPointerDown) {
        document.removeEventListener('pointerdown', onSidebarPointerDown)
      }
      if (onSidebarFocusIn) {
        document.removeEventListener('focusin', onSidebarFocusIn)
      }
      const outlineState = getOutlineScrollState()
      if (outlineState?.observer) {
        outlineState.observer.disconnect()
        outlineState.observer = null
      }
      if (outlineState?.rafId) {
        cancelAnimationFrame(outlineState.rafId)
        outlineState.rafId = 0
      }
    })
  }
}
