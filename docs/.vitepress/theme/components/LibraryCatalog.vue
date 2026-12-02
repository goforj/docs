<script setup>
import { computed, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'
import { lucideIconBodies } from 'virtual:goforj-icons'
import { data as libraries } from './library-metadata.data.js'
import { libraryCatalogKey } from './library-catalog-context.js'
import LibraryBenchmarkDrawer from './LibraryBenchmarkDrawer.vue'
import './library-catalog.css'

const root = ref(null)
const benchmarkDrawer = ref(null)
const query = ref('')
const ready = ref(false)
const activeCategory = ref('application-infrastructure')
let scrollFrame = 0
let toolsResizeObserver
const canPreviewBenchmarks = computed(() => ready.value && typeof window.HTMLDialogElement?.prototype.showModal === 'function')
const visible = ref(Object.keys(libraries).length)
const status = computed(() => `${visible.value} ${visible.value === 1 ? 'library' : 'libraries'}`)
const categories = [
  { id: 'application-infrastructure', label: 'Infrastructure', icon: 'server' },
  { id: 'foundation-utilities', label: 'Foundation', icon: 'blocks' },
  { id: 'go-utility-libraries', label: 'Go utilities', icon: 'terminal' },
  { id: 'developer-tooling', label: 'Developer tooling', icon: 'brain-circuit' }
]
let groups = []
provide(libraryCatalogKey, {
  libraries, query, ready, canPreviewBenchmarks,
  openBenchmark: library => benchmarkDrawer.value?.open(library)
})

// updateCatalogOffset shares the toolbar clearance with native anchors and theme corrections.
function updateCatalogOffset() {
  const tools = root.value.querySelector('.gf-library-tools')
  const offset = parseFloat(window.getComputedStyle(tools).top) + tools.offsetHeight + 12
  root.value.style.setProperty('--library-scroll-offset', `${offset}px`)
}

// updateActiveCategory follows the visible section while keeping category links as native anchors.
function updateActiveCategory() {
  const boundary = root.value.querySelector('.gf-library-tools').getBoundingClientRect().bottom + 32
  const visibleGroups = groups.filter(group => !group.element.hidden)
  let current = visibleGroups[0]
  for (const group of visibleGroups) {
    if (group.element.getBoundingClientRect().top <= boundary) current = group
  }
  activeCategory.value = current?.element.querySelector('h2').id || ''
}

// scheduleCategoryUpdate limits scroll measurements to one per animation frame.
function scheduleCategoryUpdate() {
  if (scrollFrame) return
  scrollFrame = window.requestAnimationFrame(() => {
    scrollFrame = 0
    updateActiveCategory()
  })
}

// filterLibraries matches a package, its description, or any supported driver.
function filterLibraries() {
  const terms = query.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean)
  let matches = 0
  for (const group of groups) {
    let count = 0
    for (const entry of group.entries) {
      const show = terms.every(term => entry.text.includes(term))
      entry.element.hidden = !show
      if (show) count++
    }
    group.element.hidden = count === 0
    matches += count
  }
  visible.value = matches
  updateActiveCategory()
}

onMounted(() => {
  groups = Array.from(root.value.querySelectorAll('[data-library-group]'), element => ({
    element,
    entries: Array.from(element.querySelectorAll('[data-library]'), entry => ({
      element: entry,
      text: `${entry.querySelector('h3').textContent} ${entry.querySelector('.gf-library-entry__copy > p').textContent} ${libraries[entry.dataset.library].drivers.names.join(' ')}`.toLocaleLowerCase()
    }))
  }))
  updateCatalogOffset()
  toolsResizeObserver = new ResizeObserver(updateCatalogOffset)
  toolsResizeObserver.observe(root.value.querySelector('.gf-library-tools'))
  ready.value = true
  filterLibraries()
  window.addEventListener('scroll', scheduleCategoryUpdate, { passive: true })
  window.addEventListener('resize', scheduleCategoryUpdate)
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', scheduleCategoryUpdate)
  window.removeEventListener('resize', scheduleCategoryUpdate)
  window.cancelAnimationFrame(scrollFrame)
  toolsResizeObserver.disconnect()
})
// Native category anchors must see their section immediately after clearing a search.
watch(query, filterLibraries, { flush: 'sync' })
</script>

<template>
  <div ref="root" class="gf-library-directory">
    <div class="gf-library-tools">
      <nav aria-label="Library categories">
        <a v-for="category in categories" :key="category.id" :href="`#${category.id}`" :aria-current="activeCategory === category.id ? 'location' : undefined" @click="query = ''">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" v-html="lucideIconBodies[category.icon]" />
          {{ category.label }}
        </a>
      </nav>
      <div class="gf-library-tools__search">
      <span class="gf-library-count" role="status" aria-live="polite" aria-atomic="true">{{ status }}</span>
      <label class="gf-library-search">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
        <span class="gf-library-sr">Find a library</span>
        <input v-model="query" type="search" placeholder="Search packages or drivers" :disabled="!ready" @keydown.esc="query = ''" />
      </label>
      </div>
    </div>
    <slot />
    <LibraryBenchmarkDrawer ref="benchmarkDrawer" />
    <div v-if="ready && visible === 0" class="gf-library-empty">
      <h2>No Libraries Found</h2><p>Try a different library name or backend.</p><button type="button" @click="query = ''">Show all libraries</button>
    </div>
  </div>
</template>
