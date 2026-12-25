<script setup>
import { nextTick, onMounted, onBeforeUnmount, reactive, ref, watch } from 'vue'
import evidence from '../../data/performance-stats.json'
import searchEvidence from '../../data/search-performance.json'
import modelEvidence from '../../../../benchmarks/models/results.json'
import { modelGroup } from '../../../../benchmarks/models/charts.mjs'
import libraryEvidence from '../../../../benchmarks/library/results.json'
import PerformanceChart from './PerformanceChart.vue'
import PerformanceWorkloadTabs from './PerformanceWorkloadTabs.vue'
import { performanceSourceLink } from '../../library-benchmark-preview.mjs'
import cacheLogo from '../../../assets/performance/cache-logo.webp'
import ormLogo from '../../../assets/performance/orm-logo.webp'
import queueLogo from '../../../assets/performance/queue-logo.webp'
import eventsLogo from '../../../assets/performance/events-logo.webp'
import storageLogo from '../../../assets/performance/storage-logo.webp'
import webLogo from '../../../assets/performance/web-logo.webp'
import mailLogo from '../../../assets/performance/mail-logo.webp'

const searchLogo = '/assets/library-marks/search.webp'
const featureLogo = '/assets/library-marks/feature.webp'
const libraryBenchmarks = 'https://github.com/goforj/docs/tree/main/benchmarks/library'
const environmentFor = id => {
  const snapshot = evidence.sources.find(source => source.repo === id)
  const metadata = { web: evidence.web.metadata, mail: evidence.mail.metadata, database: evidence.local.metadata }[id]
  const revision = `Snapshot ${snapshot.revision.slice(0, 7)}`
  if (!metadata) return `${revision} · Capture date, environment, and repeated-run details were not recorded.`
  const date = metadata.captured_at?.slice(0, 10) || 'Capture date not recorded'
  return `${revision} · ${date} · ${metadata.go_version.replace('go version ', '')} · ${metadata.goos}/${metadata.goarch} · ${metadata.cpu} · GOMAXPROCS=${metadata.gomaxprocs} · ${metadata.sample_count} runs × ${metadata.benchmark_time}`
}
const info = {
  cache: {
    logo: cacheLogo,
    title: 'Cache',
    operation: 'GetBytes',
    note: 'Seeded byte-value reads across in-process, filesystem, and local service fixtures. NATS KV + TTL is a second configuration of the NATS driver.',
  },
  queue: {
    logo: queueLogo,
    title: 'Queue',
    operation: 'Dispatch return',
    note: 'Producer-side dispatch return across local fixtures, not job completion. Core NATS publish return is not durable acknowledgement.',
  },
  events: {
    logo: eventsLogo,
    title: 'Events',
    operation: 'Publish + handler delivery',
    note: 'Publish plus observed handler delivery across in-process and local service fixtures, including the service round trip.',
  },
  storage: {
    logo: storageLogo,
    title: 'Storage',
    operation: 'Get small object',
    note: 'Read a previously written object across in-process, filesystem, and local service fixtures. rclone uses a local filesystem remote.',
  },
  mail: {
    logo: mailLogo,
    title: 'Mail',
    operation: 'Client send return · one recipient + 4 KiB attachment',
    note: 'Local client costs, not real provider latency or inbox delivery. API drivers use HTTP acceptance fixtures in separate processes without TLS; SMTP uses Mailpit. Log writes to io.Discard; Fake resets every 128 sends.',
  },
}
const missingReasons = {
  cache: {
    null: 'No-op driver; not included in the seeded-read benchmark.',
    dynamodb: 'Intentionally omitted: DynamoDB Local timings do not represent real AWS latency.',
  },
  events: { null: 'No-op driver; not included in the publish-and-deliver benchmark.' },
  storage: { dropbox: 'No local emulator or container fixture is configured for Dropbox in this benchmark suite.' },
}
const driverCategories = Object.fromEntries(Object.entries(info).map(([id, meta]) => {
  const chart = {
    id,
    ...meta,
    environment: environmentFor(id),
    rows: evidence.driverStories.find((s) => s.id === id).rows,
    missing: evidence.driverCoverage
      .find((f) => f.id === id)
      .drivers.filter((d) => !d.results.length)
      .map((driver) => ({ ...driver, reason: missingReasons[id][driver.id] })),
  }
  return [id, { id, label: meta.title, logo: meta.logo, chart }]
}))
const laravelVersion = evidence.web.metadata.dependencies.find(dep => dep.module === 'go.laravel.com').version
const httpWorkloads = {
  path_param_json: {
    tab: 'JSON response',
    title: 'Read an ID from the URL',
    operation: 'Return the ID in a JSON response',
  },
  static_text: {
    tab: 'Plain text',
    title: 'Return a text response',
    operation: 'Return fixed text without middleware',
  },
  middleware_chain: {
    tab: 'Middleware',
    title: 'Run request middleware',
    operation: 'Set request state, add a header, validate the request',
  },
  live_plain_text: {
    tab: 'HTTP loopback',
    title: 'Serve text over HTTP',
    operation: 'Return a plain text response over a local HTTP/1.1 connection',
    kind: 'loopback',
    columns: [{ id: 'ops', icon: 'activity', title: 'Requests / sec', direction: 'Higher is faster', log: true }],
    note: 'The client reuses its connection. Throughput includes the client, server, and local socket.',
  },
}
const httpCharts = Object.entries(httpWorkloads).map(([id, workload]) => ({
  id: `http-${id}`,
  tab: workload.tab,
  title: `Web: ${workload.title}`,
  operation: workload.operation,
  columns: workload.columns,
  rows: evidence.web.scenarios.find(s => s.id === id).rows.map(row => ({...row, driver: row.framework, value: row.nsOp, kind: workload.kind ?? 'router'})),
  note: workload.note ?? 'This workload calls the handler in process.',
}))
const databaseWorkloads = {
  point_read: {
    tab: 'Point read',
    title: 'Read one row',
    operation: 'Fetch a full row by primary key',
    note: 'Point reads cycle through all 1,000 primary keys.',
  },
  range_read: {
    tab: 'Range read',
    title: 'Read a page of 20 rows',
    operation: 'Fetch a primary-key range ordered by ID',
    note: 'Each operation returns 20 full rows. The starting key moves one row at a time.',
  },
  update: {
    tab: 'Update',
    title: 'Update one row',
    operation: 'Increment a revision column by primary key',
    note: 'Each update commits before the next statement. The fixture uses each database’s default durability settings.',
  },
  mixed: {
    tab: '80/20 mix',
    title: 'Mix reads and writes',
    operation: 'Four point reads, then one committed update',
    note: 'Reads and updates each cycle through all 1,000 keys. One operation is one SQL statement.',
  },
}
const searchLatencies = ['literal', 'filter_sort', 'facets'].flatMap(id =>
  searchEvidence.scenarios[id].flatMap(row => [row.p50, row.p95]),
)
const searchLatencyDomain = [Math.min(...searchLatencies), Math.max(...searchLatencies)]
const searchLatencyColumns = [
  { id: 'p50', icon: 'clock', title: 'P50 latency', direction: 'Lower is faster', log: true, domain: searchLatencyDomain },
  { id: 'p95', icon: 'clock', title: 'P95 latency', direction: 'Lower is faster', log: true, domain: searchLatencyDomain },
]
const searchIndexingColumns = [
  { id: 'docsPerSecond', icon: 'activity', title: 'Documents / sec', direction: 'Higher is faster' },
  { id: 'loadSeconds', icon: 'clock', title: 'Full load time', direction: 'Lower is faster' },
]
const searchWorkloads = [
  { id: 'literal', tab: 'Literal search', operation: 'Match every term in the title', note: 'Return up to 20 matching hits.' },
  { id: 'filter_sort', tab: 'Filter and sort', operation: 'Filter one partition and sort by ordinal', note: 'Return up to 20 results in descending order.' },
  { id: 'facets', tab: 'Text and facets', operation: 'Match a title term and count category buckets', note: 'Filter to one partition and return up to 20 hits with facet counts.' },
  { id: 'indexing', tab: 'Indexing', operation: 'Build a new index', note: 'Load time includes document generation, validation, and waiting for each batch of 1,000 to become searchable. Engine startup and schema provisioning are outside the timer.' },
]
const searchMeta = searchEvidence.metadata
const featureMeta = libraryEvidence.metadata
const featureChart = {
  id: 'feature',
  title: 'Feature flags',
  logo: featureLogo,
  operation: 'Evaluate flags through the native in-memory engine',
  rowLabel: 'Workload',
  note: 'Tenant targeting uses a prebuilt scope. The 50% rollout cycles across 64 prepared targets. One request snapshot operation captures a revision, sets the target, and checks four flags.',
  environment: `Feature ${featureMeta.packages.feature} · ${featureMeta.goVersion} · ${featureMeta.goos}/${featureMeta.goarch} · ${featureMeta.cpu} · ${featureMeta.rounds} runs × ${featureMeta.duration} · ${featureMeta.capturedAt.slice(0, 10)}`,
  source: 'https://github.com/goforj/docs/blob/main/benchmarks/library/results.txt',
  reproduce: libraryBenchmarks,
  rows: Object.entries({
    Boolean: 'Boolean flag',
    TenantTargeting: 'Tenant targeting',
    PercentageRollout: 'Percentage rollout',
    RequestSnapshot: 'Request snapshot · 4 flag checks',
  }).map(([id, label]) => {
    const measurement = libraryEvidence.measurements[`Feature/${id}`]
    return { ...measurement, driver: 'goforj_feature', label, value: measurement.ns, kind: 'process' }
  }),
}
const workloadGroups = {
  models: modelGroup(modelEvidence, ormLogo),
  http: {
    id: 'http',
    label: 'Web',
    description: `Each stack serves the same endpoint. httprouter handles routing. GoForj Web uses Echo's context and response handling with Web middleware support. Laravel Go ${laravelVersion} uses its HTTP kernel. Goravel uses a pinned development build of its Gin driver.`,
    logo: webLogo,
    artifact: 'web',
    environment: environmentFor('web'),
    charts: httpCharts,
  },
  database: {
    id: 'database',
    label: 'Database',
    description: 'Each workload runs through GORM with one pooled connection and 1,000 seeded rows. MySQL and PostgreSQL run in local containers. SQLite uses a temporary file.',
    logo: '/favicon.svg',
    artifact: 'database',
    environment: environmentFor('database'),
    charts: Object.entries(databaseWorkloads).map(([id, workload]) => ({
      ...workload,
      id: `database-${id}`,
      rows: evidence.local.scenarios.find(s => s.id === id).rows,
    })),
  },
  search: {
    id: 'search',
    label: 'Search',
    logo: searchLogo,
    source: searchEvidence.source,
    reproduce: searchEvidence.reproduce,
    description: `All eight drivers process the same ${searchMeta.documents.toLocaleString('en-US')}-document catalog through the public Search API. Embedded engines run on the host. Service engines run in containers.`,
    environment: `${searchMeta.date} · ${searchMeta.go} · ${searchMeta.platform} · ${searchMeta.machine}`,
    charts: searchWorkloads.map(({ id, tab, operation, note }) => ({
      id: `search-${id}`,
      tab,
      title: `Search: ${tab}`,
      operation,
      note: id === 'indexing' ? note : `${note} Latency shows percentiles from ${searchMeta.samples} sequential queries after ${searchMeta.warmup} warmup requests. All query charts share a logarithmic scale.`,
      columns: id === 'indexing' ? searchIndexingColumns : searchLatencyColumns,
      rows: searchEvidence.scenarios[id].map(row => ({ ...row, value: row.p95 ?? row.loadSeconds })),
    })),
  },
}
const categories = [
  workloadGroups.http,
  workloadGroups.models,
  workloadGroups.database,
  driverCategories.cache,
  workloadGroups.search,
  driverCategories.storage,
  { id: featureChart.id, label: featureChart.title, logo: featureChart.logo, chart: featureChart },
  driverCategories.queue,
  driverCategories.events,
  driverCategories.mail,
]
const benchmarkLinks = new Map(categories.flatMap(category => [
  [`#bench-${category.id}`, { category: category.id, workload: category.charts?.[0].id }],
  ...(category.charts?.map(chart => [`#bench-${chart.id}`, { category: category.id, workload: chart.id }]) ?? []),
]))
const selectedWorkloads = reactive(Object.fromEntries(
  Object.values(workloadGroups).map(group => [group.id, group.charts[0].id])
))
const source = (id, reproduce = false) => performanceSourceLink(evidence, id, reproduce)
const activeCategory = ref('http')
const page = ref(null)
const categoryBar = ref(null)
const categoryNav = ref(null)
let layoutObserver
let benchmarkSections = []
let scrollFrame = 0

function categoryLink(category) {
  const selected = selectedWorkloads[category.id]
  const anchor = selected && selected !== category.charts[0].id ? selected : category.id
  return `#bench-${anchor}`
}

function selectWorkload(group, id) {
  selectedWorkloads[group] = id
  const hash = `#bench-${id}`
  if (window.location.hash !== hash) window.history.pushState({}, '', hash)
}

async function syncBenchmarkLink() {
  const hash = window.location.hash
  const selection = benchmarkLinks.get(hash || '#bench-http')
  if (!selection) return

  if (selection.workload) selectedWorkloads[selection.category] = selection.workload
  if (!hash) return

  // Wait for a linked workload to render before positioning it below the pinned row.
  await nextTick()
  if (!page.value || window.location.hash !== hash) return
  document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start', behavior: 'instant' })
}

function updateActiveCategory() {
  scrollFrame = 0
  const readingLine = categoryBar.value.getBoundingClientRect().bottom + 16
  const atBottom = window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
  const section = atBottom
    ? benchmarkSections.at(-1)
    : benchmarkSections.findLast(section => section.getBoundingClientRect().top <= readingLine)
  activeCategory.value = (section ?? benchmarkSections[0]).dataset.benchmarkCategory
}

function scheduleActiveCategory() {
  if (!scrollFrame) scrollFrame = window.requestAnimationFrame(updateActiveCategory)
}

function updateBenchmarkLayout() {
  page.value.style.setProperty('--bench-tab-height', `${categoryBar.value.offsetHeight}px`)
  scheduleActiveCategory()
}

watch(activeCategory, () => {
  const nav = categoryNav.value
  const activeLink = nav.querySelector('[aria-current="location"]')
  const viewport = nav.getBoundingClientRect()
  const link = activeLink.getBoundingClientRect()
  if (link.left < viewport.left) nav.scrollBy({ left: link.left - viewport.left })
  else if (link.right > viewport.right) nav.scrollBy({ left: link.right - viewport.right })
}, { flush: 'post' })

onMounted(() => {
  benchmarkSections = Array.from(page.value.querySelectorAll('[data-benchmark-category]'))
  updateBenchmarkLayout()
  layoutObserver = new ResizeObserver(updateBenchmarkLayout)
  layoutObserver.observe(categoryBar.value)
  layoutObserver.observe(page.value)
  window.addEventListener('scroll', scheduleActiveCategory, { passive: true })
  window.addEventListener('resize', scheduleActiveCategory)
  window.addEventListener('hashchange', syncBenchmarkLink)
  // The docs layout restores the initial fragment when it mounts.
  nextTick(syncBenchmarkLink)
})

onBeforeUnmount(() => {
  layoutObserver.disconnect()
  window.cancelAnimationFrame(scrollFrame)
  window.removeEventListener('scroll', scheduleActiveCategory)
  window.removeEventListener('resize', scheduleActiveCategory)
  window.removeEventListener('hashchange', syncBenchmarkLink)
})
</script>
<template>
  <main ref="page" class="bench-page">
    <header class="bench-page-header bench-frame">
      <div>
        <h1>Performance <em>benchmarks</em></h1>
        <p>Compare latency, throughput, and allocations across reproducible workloads.</p>
      </div>
      <a class="bench-telemetry-link" href="/observability#telemetry-overhead">Telemetry overhead <span aria-hidden="true">↗</span></a>
    </header>
    <div ref="categoryBar" class="bench-category-bar">
      <nav ref="categoryNav" class="bench-category-tabs bench-frame" aria-label="Benchmark categories">
        <a
          v-for="category in categories"
          :key="category.id"
          :href="categoryLink(category)"
          :aria-current="activeCategory === category.id ? 'location' : undefined"
        >
          <img :src="category.logo" alt="" width="24" height="24" />
          {{ category.label }}
        </a>
      </nav>
    </div>
    <div class="bench-content bench-frame">
      <section
        v-for="category in categories"
        :key="category.id"
        :data-benchmark-category="category.id"
        class="bench-section"
      >
        <PerformanceWorkloadTabs
          v-if="category.charts"
          :group="category"
          :selected="selectedWorkloads[category.id]"
          :source="category.source ?? source(category.artifact)"
          :reproduce="category.reproduce ?? source(category.artifact, true)"
          @select="selectWorkload(category.id, $event)"
        />
        <PerformanceChart
          v-else
          v-bind="category.chart"
          :source="category.chart.source ?? source(category.id)"
          :reproduce="category.chart.reproduce ?? source(category.id, true)"
        />
      </section>
      <footer class="bench-page-footer">
        <p>
          In-process and local disk setups run on the app host. Service setups use a backend endpoint. Allocations measure
          the benchmarked Go process, not backend memory usage. Measure your own
          payloads, network, concurrency, and delivery requirements before making capacity
          decisions.
        </p>
        <a href="/operations/performance-benchmarks"
          >Benchmark your app in Lighthouse <span>↗</span></a
        ><a href="/data/driver-selection">Choose a driver ↗</a>
      </footer>
    </div>
  </main>
</template>
<style scoped>
:global(.Layout:has(.bench-page) > .VPLocalNav.empty) {
  display: none;
}
:global(.VPDoc:has(.bench-page)) {
  padding: 0 !important;
  overflow: clip;
}
:global(.VPDoc:has(.bench-page) .container),
:global(.VPDoc:has(.bench-page) .content),
:global(.VPDoc:has(.bench-page) .content-container),
:global(.VPDoc:has(.bench-page) .main),
:global(.VPDoc:has(.bench-page) .vp-doc) {
  width: 100% !important;
  max-width: none !important;
}
:global(.VPDoc:has(.bench-page) .container),
:global(.VPDoc:has(.bench-page) .content) {
  padding: 0 !important;
}
:global(.VPDoc:has(.bench-page) .VPDocFooter) {
  display: none;
}
.bench-page {
  --bench-sticky-top: 0px;
  --bench-tab-height: 46px;
  background: var(--gf-ground-deep);
  color: var(--gf-ink);
  font-family: var(--gf-font-body);
  min-height: 100vh;
}
.bench-page :deep(*) {
  box-sizing: border-box;
}
.bench-page :deep(button:focus-visible),
.bench-page :deep(a:focus-visible),
.bench-page :deep(select:focus-visible),
.bench-page :deep(summary:focus-visible) {
  outline: 2px solid var(--gf-nav);
  outline-offset: 4px;
}
.bench-frame {
  max-width: 1360px;
  padding-inline: clamp(16px, 4vw, 64px);
  margin-inline: auto;
}
.bench-page-header {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  justify-content: space-between;
  gap: 8px 24px;
  padding-block: 16px 12px;
}
.bench-page h1 {
  font: 500 clamp(31px, 3.4vw, 48px) / 1.1 var(--gf-font-display);
  letter-spacing: -0.055em;
  margin: 0;
  padding: 0;
  border: 0;
  color: var(--gf-ink);
}
.bench-page h1 > em {
  font-style: normal;
  color: var(--gf-accent-hi);
}
.bench-page-header p {
  font-size: 14px;
  line-height: 1.5;
  color: var(--gf-ink-2);
  margin: 6px 0 0;
}
.bench-telemetry-link {
  white-space: nowrap;
  color: var(--gf-nav);
  font-size: 13px;
}
.bench-category-bar {
  position: sticky;
  top: var(--bench-sticky-top);
  z-index: 5;
  background: var(--gf-ground-deep);
  border-bottom: 1px solid var(--gf-line);
}
.bench-category-tabs {
  display: flex;
  gap: 4px;
  overflow-x: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--gf-line-strong) transparent;
}
.bench-category-tabs a {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 1 0 auto;
  gap: 7px;
  min-height: 44px;
  padding: 7px 12px;
  border-bottom: 2px solid transparent;
  color: var(--gf-ink-2);
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
}
.bench-category-tabs a:hover {
  color: var(--gf-ink);
  background: var(--gf-ground-alt);
}
.bench-category-tabs a[aria-current='location'] {
  border-bottom-color: var(--gf-accent);
  color: var(--gf-accent-hi);
  background: var(--gf-accent-soft);
}
.bench-category-tabs a:focus-visible { outline-offset: -3px; }
.bench-category-tabs img {
  width: 24px;
  height: 24px;
  object-fit: contain;
  flex: none;
  margin: 0;
}
.bench-content { padding-top: 12px; }
.bench-section + .bench-section { margin-top: 20px; }
.bench-content :deep([id^='bench-']:not([role='tab'])) {
  scroll-margin-top: calc(var(--bench-sticky-top) + var(--bench-tab-height) + 12px);
}
.bench-content :deep(.bench-chart) { padding: 14px clamp(12px, 2vw, 22px); }
.bench-content :deep(.bench-chart > header) { margin-bottom: 8px; }
.bench-content :deep(.bench-library-logo) { width: 44px; height: 44px; margin: 0; }
.bench-content :deep(.bench-chart h2) { font-size: clamp(20px, 2.3vw, 26px); }
.bench-page-footer {
  border-top: 1px solid var(--gf-line-strong);
  margin-top: 24px;
  padding: 16px 0 28px;
  display: flex;
  gap: 30px;
  align-items: center;
}
.bench-page-footer > p {
  font-size: 10px;
  line-height: 1.9;
  color: var(--gf-ink-2);
  margin: 0;
  max-width: 620px;
  margin-right: auto;
}
.bench-page-footer > a {
  font-size: 10px;
  color: var(--gf-nav);
  text-decoration: none;
  white-space: nowrap;
}
@media (min-width: 60rem) {
  .bench-page { --bench-sticky-top: calc(var(--vp-layout-top-height, 0px) + var(--vp-nav-height, 64px)); }
}
@media (max-width: 1000px) {
  .bench-page-footer {
    flex-wrap: wrap;
  }
  .bench-page-footer > p {
    width: 100%;
    max-width: none;
  }
}
@media (max-width: 520px) {
  .bench-page-header p { font-size: 12px; }
  .bench-category-tabs a { padding-inline: 9px; font-size: 12px; }
  .bench-category-tabs img { width: 20px; height: 20px; }
  .bench-section + .bench-section { margin-top: 14px; }
  .bench-content :deep(.bench-library-logo) { width: 36px; height: 36px; }
  .bench-page-footer { gap: 12px; }
}
</style>
