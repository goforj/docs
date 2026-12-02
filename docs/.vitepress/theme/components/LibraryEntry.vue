<script setup>
import { computed, inject, onBeforeUnmount, ref } from 'vue'
import { withBase } from 'vitepress'
import { lucideIconBodies, simpleIconBodies } from 'virtual:goforj-icons'
import { libraryCatalogKey } from './library-catalog-context.js'
import { matchingLibraryDrivers } from '../../library-catalog.mjs'
import LibraryDriverBadge from './LibraryDriverBadge.vue'
import LibraryProofBadge from './LibraryProofBadge.vue'

const props = defineProps({ name: { type: String, required: true } })
const catalog = inject(libraryCatalogKey)
const library = computed(() => catalog.libraries[props.name])
const proof = computed(() => library.value.proof)
const matchingDrivers = computed(() => new Set(matchingLibraryDrivers(props.name, library.value.drivers.names, catalog.query.value)))
const ready = catalog.ready
const opensBenchmarkDrawer = computed(() => Boolean(library.value.benchmarkPreview && catalog.canPreviewBenchmarks.value))
const feedback = ref('')
const installParts = computed(() => {
  const command = library.value.install || ''
  const moduleStart = command.indexOf('github.com/')
  return moduleStart < 0
    ? { prefix: '', module: command }
    : { prefix: command.slice(0, moduleStart), module: command.slice(moduleStart) }
})
let feedbackTimer
onBeforeUnmount(() => window.clearTimeout(feedbackTimer))

async function copyInstall() {
  window.clearTimeout(feedbackTimer)
  try {
    await navigator.clipboard.writeText(library.value.install)
    feedback.value = 'Copied'
    feedbackTimer = window.setTimeout(() => { feedback.value = '' }, 1800)
  } catch {
    feedback.value = 'Select the command to copy it'
  }
}
</script>

<template>
  <article class="gf-library-entry" :data-library="name">
    <div class="gf-library-entry__row">
      <a v-if="!library.banner" class="gf-library-entry__art-link" :href="withBase(`/${name}`)" tabindex="-1" aria-hidden="true"><img class="gf-library-entry__art" :src="withBase(`/assets/library-marks/${name}.webp`)" alt="" width="56" height="56" loading="lazy" decoding="async" /></a>
      <div class="gf-library-entry__copy">
        <slot />
        <div class="gf-library-entry__badges">
          <ul class="gf-library-entry__proof" role="list" :aria-label="`${library.name} package information`">
            <LibraryProofBadge v-for="badge in proof" :key="badge.kind" :badge="badge" />
          </ul>
          <ul
            v-if="library.drivers.names.length"
            class="gf-library-entry__backends"
            role="list"
            :aria-label="`${library.name} ${library.drivers.kind}s`"
          >
            <LibraryDriverBadge
              v-for="driver in library.drivers.names"
              :key="driver"
              :name="driver"
              :matched="matchingDrivers.has(driver)"
            />
          </ul>
        </div>
        <a v-if="library.banner" class="gf-library-entry__banner" :href="library.banner" target="_blank" rel="noopener noreferrer" aria-label="Open the full-size Atlas banner">
          <img :src="library.banner" alt="Atlas for GoForj scaffolding, docs search, and runtime inspection" width="2400" height="912" loading="lazy" decoding="async" />
          <span aria-hidden="true">View full size ↗</span>
        </a>
      </div>
      <div class="gf-library-entry__actions">
        <div class="gf-library-entry__install">
          <template v-if="library.install">
            <code><span class="gf-library-entry__install-prefix">{{ installParts.prefix }}</span>{{ installParts.module }}</code>
            <button v-if="ready" type="button" :class="{ 'is-copied': feedback === 'Copied' }" :aria-label="`Copy ${library.name} install command`" :title="feedback === 'Copied' ? 'Copied' : 'Copy command'" @click="copyInstall">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path v-if="feedback === 'Copied'" d="m5 12 4 4L19 6" />
                <template v-else>
                  <rect x="8" y="8" width="12" height="12" rx="2" />
                  <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
                </template>
              </svg>
              <span class="gf-library-sr">Copy</span>
            </button>
            <span v-if="feedback" :class="feedback === 'Copied' ? 'gf-library-sr' : 'gf-library-entry__feedback'" role="status">{{ feedback }}</span>
          </template>
          <a v-else :href="withBase(library.installHref)">Choose a module →</a>
        </div>
        <a class="gf-library-entry__github" :href="library.repoUrl" :aria-label="`Star ${library.name} on GitHub`">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor" v-html="simpleIconBodies.github" />
          <span>Star on GitHub</span>
        </a>
        <component
          :is="opensBenchmarkDrawer ? 'button' : 'a'"
          v-if="library.benchmarks"
          class="gf-library-entry__benchmarks"
          :type="opensBenchmarkDrawer ? 'button' : undefined"
          :href="opensBenchmarkDrawer ? undefined : withBase(library.benchmarks)"
          :aria-haspopup="opensBenchmarkDrawer ? 'dialog' : undefined"
          :aria-label="`View ${library.name} benchmarks`"
          @click="opensBenchmarkDrawer && catalog.openBenchmark(library)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" v-html="lucideIconBodies.gauge" />
          <span>Benchmarks</span>
        </component>
      </div>
    </div>
  </article>
</template>
