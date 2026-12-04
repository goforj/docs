<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watchEffect } from 'vue'
import { lucideIconBodies } from 'virtual:goforj-icons'
import GrafanaScreenshot from './GrafanaScreenshot.vue'

const groups = [
  {
    name: 'App runtime',
    dashboards: [
      { id: 'platform', icon: 'activity', name: 'Platform', title: 'Platform Overview', detail: 'Compare HTTP, queues, schedules, database, and cache over the same time range. Start here when you see a slowdown and need to pick a dashboard to investigate.' },
      { id: 'http', icon: 'globe', name: 'HTTP', title: 'HTTP Overview', detail: 'See request rate, client and server errors, and p95 latency. Break the traffic down by method and route pattern to see which endpoints changed.' },
      { id: 'queue', icon: 'rows-3', name: 'Queues', title: 'Queue Overview', detail: 'Watch completions, retries, and in-flight work by queue and job name. Compare throughput with job duration during a poll cycle.' },
      { id: 'scheduler', icon: 'clock', name: 'Scheduler', title: 'Scheduler Overview', detail: 'See when schedules ran and how long they took. Break down successful, failed, and skipped runs by schedule.' },
    ],
  },
  {
    name: 'Data and services',
    dashboards: [
      { id: 'database', icon: 'database', name: 'Database', title: 'Database Overview', detail: 'Compare read and write throughput with connection pool pressure and p95 query latency. Narrow down slow tables and recurring query fingerprints.' },
      { id: 'cache', icon: 'database-zap', name: 'Cache', title: 'Cache Overview', detail: 'Compare throughput, hit rate, misses, writes, and latency across named caches. In this run, repeated monitoring summaries and session reads exercise the memory driver.' },
      { id: 'storage', icon: 'hard-drive', name: 'Storage', title: 'Storage Overview', detail: 'Track reads, writes, missing objects, and latency by disk. The demo exercises the local disk as it fetches and caches monitor favicons.' },
      { id: 'events', icon: 'radio', name: 'Events', title: 'Events Overview', detail: 'Compare event publish and delivery throughput, handler latency, and failures by topic. In this run, monitor state changes publish incident events.' },
      { id: 'auth', icon: 'shield-check', name: 'Auth', title: 'Auth Overview', detail: 'Follow sign-in results, request authentication, session operations, password recovery, and latency. The demo exercises cookie sessions and rejected anonymous requests.' },
      { id: 'mail', icon: 'mail', name: 'Mail', title: 'Mail Overview', detail: 'Inspect send volume, outcomes, and latency by mailer and driver. Password recovery exercises the local log driver.' },
    ],
  },
  {
    name: 'Diagnostics',
    dashboards: [
      { id: 'lighthouse-inspects', icon: 'radar', name: 'Lighthouse', title: 'Lighthouse Inspects', detail: 'Track how the Lighthouse agents send Inspect records, including buffer depth, flush rate, batch size, and drops. The demo keeps a Lighthouse console connected to activate capture.' },
      { id: 'logs', icon: 'file', name: 'Logs', title: 'Logs Overview', detail: 'Read application logs by service. Expand a request or job record to see its structured fields and use Open trace to jump to Tempo.' },
      { id: 'traces', icon: 'route', name: 'Traces', title: 'Traces Overview', detail: 'Browse recent OpenTelemetry traces by service, operation, and duration. Open a trace in Tempo to follow spans through an individual execution.' },
    ],
  },
]

const dashboards = groups.flatMap(group => group.dashboards)
const selected = ref(dashboards[0].id)
const preview = ref(null)
const previewTitle = ref(null)
const playing = ref(false)
const inView = ref(false)
const pageVisible = ref(true)
const hoveringPreview = ref(false)
const activeIndex = computed(() => dashboards.findIndex(dashboard => dashboard.id === selected.value))
const active = computed(() => dashboards[activeIndex.value])
const previous = computed(() => dashboards[activeIndex.value - 1])
const following = computed(() => dashboards[activeIndex.value + 1])
const rotating = computed(() => playing.value && inView.value && pageVisible.value && !hoveringPreview.value)

let disposePreview
onMounted(() => {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const root = document.documentElement
  const motionAllowed = () => root.dataset.gfMotion === 'on' || (root.dataset.gfMotion !== 'reduced' && !motion.matches)
  const pauseForReducedMotion = () => {
    if (!motionAllowed()) playing.value = false
  }
  const updateVisibility = () => { pageVisible.value = !document.hidden }

  playing.value = motionAllowed()
  updateVisibility()

  const viewportObserver = new IntersectionObserver(([entry]) => {
    inView.value = entry.intersectionRatio >= 0.5
  }, { threshold: 0.5 })
  viewportObserver.observe(preview.value)

  const motionObserver = new MutationObserver(pauseForReducedMotion)
  motionObserver.observe(root, { attributes: true, attributeFilter: ['data-gf-motion'] })
  motion.addEventListener('change', pauseForReducedMotion)
  document.addEventListener('visibilitychange', updateVisibility)

  disposePreview = () => {
    viewportObserver.disconnect()
    motionObserver.disconnect()
    motion.removeEventListener('change', pauseForReducedMotion)
    document.removeEventListener('visibilitychange', updateVisibility)
  }
})
onUnmounted(() => disposePreview?.())

watchEffect((onCleanup) => {
  if (!rotating.value) return
  const timer = window.setInterval(() => {
    selected.value = dashboards[(activeIndex.value + 1) % dashboards.length].id
  }, 2000)
  onCleanup(() => window.clearInterval(timer))
})

function pauseOnKeyboardFocus(event) {
  if (event.target.matches(':focus-visible')) playing.value = false
}

async function selectDashboard(dashboard, fromPicker = false) {
  playing.value = false
  selected.value = dashboard.id
  if (fromPicker && !window.matchMedia('(max-width: 900px)').matches) return
  await nextTick()
  previewTitle.value.focus({ preventScroll: true })
  previewTitle.value.scrollIntoView({ block: 'start' })
}
</script>

<template>
  <div class="grafana-gallery" @focusin="pauseOnKeyboardFocus">
    <div class="grafana-gallery-sidebar" role="group" aria-labelledby="grafana-dashboard-picker">
      <h2 id="grafana-dashboard-picker" tabindex="-1">Choose a dashboard</h2>
      <button class="grafana-gallery-rotation" type="button" aria-controls="grafana-dashboard-preview" @click="playing = !playing">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" v-html="lucideIconBodies[playing ? 'pause' : 'play']" />
        {{ playing ? 'Pause preview' : 'Play preview' }}
      </button>
      <div v-for="group in groups" :key="group.name" class="grafana-gallery-group" role="group" :aria-label="group.name">
        <span class="grafana-gallery-group-label" aria-hidden="true">{{ group.name }}</span>
        <div class="grafana-gallery-picker">
          <button
            v-for="dashboard in group.dashboards"
            :key="dashboard.id"
            type="button"
            aria-controls="grafana-dashboard-preview"
            :aria-pressed="active.id === dashboard.id"
            @click="selectDashboard(dashboard, true)"
          >
            <svg class="grafana-gallery-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" v-html="lucideIconBodies[dashboard.icon]" />
            <span>{{ dashboard.name }}</span>
          </button>
        </div>
      </div>
    </div>
    <section
      id="grafana-dashboard-preview"
      ref="preview"
      class="grafana-gallery-preview"
      aria-labelledby="grafana-dashboard-title"
      @mouseenter="hoveringPreview = true"
      @mouseleave="hoveringPreview = false"
      @pointerdown="playing = false"
    >
      <a class="grafana-gallery-jump" href="#grafana-dashboard-picker">Choose a dashboard ↓</a>
      <div class="grafana-gallery-caption" :aria-live="rotating ? 'off' : 'polite'">
        <h2 id="grafana-dashboard-title" ref="previewTitle" tabindex="-1">{{ active.title }}</h2>
        <p>{{ active.detail }}</p>
      </div>
      <GrafanaScreenshot :key="active.id" :name="active.id" :alt="active.title + ' in Grafana. ' + active.detail" priority />
      <div class="grafana-gallery-pagination" role="group" aria-label="Browse adjacent dashboards">
        <button v-if="previous" type="button" @click="selectDashboard(previous)">
          <span aria-hidden="true">←</span> Previous <strong>{{ previous.name }}</strong>
        </button>
        <button v-if="following" type="button" class="grafana-gallery-next" @click="selectDashboard(following)">
          Next <strong>{{ following.name }}</strong> <span aria-hidden="true">→</span>
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.grafana-gallery {
  display: grid;
  grid-template-columns: minmax(176px, 202px) minmax(0, 1fr);
  grid-template-areas: 'picker preview';
  reading-flow: grid-rows;
  align-items: start;
  gap: 24px;
}

.grafana-gallery-sidebar {
  grid-area: picker;
  padding: 16px 14px;
  border: 1px solid var(--gf-line-strong);
  border-radius: 14px;
  background: var(--gf-ground-alt);
}

.gf-kits .grafana-gallery-sidebar h2 {
  font-size: 16px;
  letter-spacing: -0.01em;
  line-height: 1.3;
}

.grafana-gallery-group {
  margin-top: 14px;
}

.grafana-gallery-group-label {
  display: block;
  padding-bottom: 6px;
  color: var(--gf-ink-2);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.5;
}

.grafana-gallery-picker {
  display: grid;
  gap: 5px;
}

.grafana-gallery-picker button,
.grafana-gallery-pagination button,
.grafana-gallery-rotation {
  border: 1px solid var(--gf-line-strong);
  border-radius: 8px;
  background: var(--gf-surface);
  color: var(--gf-ink);
  font-size: 13px;
  line-height: 1.45;
}

.grafana-gallery-rotation {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  margin-top: 10px;
  padding: 4px 8px;
  color: var(--gf-ink-2);
  font-size: 12px;
}

.grafana-gallery-rotation svg {
  flex: none;
  width: 13px;
  height: 13px;
}

.grafana-gallery-picker button {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 34px;
  padding: 5px 10px;
  text-align: start;
}

.grafana-gallery-icon {
  flex: none;
  width: 16px;
  height: 16px;
  color: var(--gf-ink-2);
}

.grafana-gallery-picker button[aria-pressed='true'] .grafana-gallery-icon {
  color: inherit;
}

.grafana-gallery-picker button:hover,
.grafana-gallery-pagination button:hover,
.grafana-gallery-rotation:hover {
  border-color: var(--gf-accent);
}

.grafana-gallery-picker button[aria-pressed='true'] {
  border-color: var(--gf-accent);
  background: color-mix(in srgb, var(--gf-accent) 9%, var(--gf-surface));
  color: var(--gf-accent-hi);
  font-weight: 600;
}

.grafana-gallery-preview {
  grid-area: preview;
  padding: 16px;
  border: 1px solid var(--gf-line);
  border-radius: 14px;
  background: var(--gf-surface);
}

.grafana-gallery-caption {
  padding: 4px 4px 16px;
}

.grafana-gallery-caption p {
  margin-top: 6px;
}

.gf-kits .grafana-gallery-caption h2 {
  font-size: 20px;
  line-height: 1.3;
}

.grafana-gallery-caption h2,
.grafana-gallery-sidebar h2 {
  scroll-margin-top: calc(var(--vp-nav-height) + 24px);
}

.grafana-gallery-jump {
  display: none;
}

.grafana-gallery-pagination {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
}

.grafana-gallery-pagination button {
  min-height: 44px;
  padding: 6px 12px;
  color: var(--gf-ink-2);
}

.grafana-gallery-pagination strong {
  margin-inline: 3px;
  color: var(--gf-ink);
}

.grafana-gallery-next {
  margin-inline-start: auto;
}

@media (max-width: 900px) {
  .grafana-gallery {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: 'preview' 'picker';
  }

  .grafana-gallery-picker {
    display: flex;
    flex-wrap: wrap;
  }

  .grafana-gallery-picker button,
  .grafana-gallery-rotation {
    min-height: 44px;
  }

  .grafana-gallery-preview {
    padding: 14px;
  }

  .gf-kits .grafana-gallery-jump {
    display: inline-flex;
    align-items: center;
    min-height: 32px;
    margin: -6px 4px 4px;
    color: var(--gf-accent-hi);
    font-size: 13px;
    font-weight: 600;
  }
}
</style>
