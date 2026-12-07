<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { lucideIconBodies } from 'virtual:goforj-icons'
import data from '../../data/observability-overhead.json'
import libraryEvidence from '../../../../benchmarks/library/results.json'
import rawResults from '../../../../benchmarks/observability/results.txt?url'
import { formatBenchmarkTime } from './performance-measurements.mjs'
import BenchmarkSetup from './BenchmarkSetup.vue'
import PerformanceLogo from './PerformanceLogo.vue'

const mode = ref('metrics')
const steadyModes = [
  { id: 'metrics', icon: 'activity', label: 'Metrics only', shortLabel: 'Metrics only' },
  { id: 'idle', icon: 'radar', label: 'Metrics + idle Lighthouse', shortLabel: 'Idle Lighthouse' },
]
const options = [
  steadyModes[0],
  { id: 'tracing', icon: 'route', label: 'Tracing only', shortLabel: 'Tracing only' },
  steadyModes[1],
  { id: 'capture', icon: 'scan-line', label: 'Capture every execution', shortLabel: 'Full capture' },
]
const modeAnchor = id => `telemetry-overhead-${id}`

function syncModeFromHash() {
  const anchor = window.location.hash.slice(1)
  mode.value = options.find(option => modeAnchor(option.id) === anchor)?.id ?? 'metrics'
}

function selectMode(id) {
  const hash = `#${modeAnchor(id)}`
  mode.value = id
  if (window.location.hash !== hash) window.history.pushState({}, '', hash)
}

onMounted(() => {
  window.addEventListener('hashchange', syncModeFromHash)
  // The docs layout restores the initial fragment when it mounts.
  nextTick(syncModeFromHash)
})
onBeforeUnmount(() => window.removeEventListener('hashchange', syncModeFromHash))

const workloads = [
  { id: 'mixed', logo: 'goforj', name: 'API request with cache and database', shortName: 'API request', operation: 'Return JSON over a reused loopback connection after a cache hit and a SQLite query' },
  { id: 'http', logo: 'goforj_web', name: 'HTTP', operation: 'Return a small JSON response' },
  { id: 'database', logo: 'database', name: 'Database', operation: 'Read one SQLite row by primary key' },
  { id: 'cache', logo: 'goforj_cache', name: 'Cache', operation: 'Read a value from the in-memory cache' },
  { id: 'storage', logo: 'goforj_storage', name: 'Storage', operation: 'Read a small object from memory' },
  { id: 'events', logo: 'goforj_events', name: 'Events', operation: 'Publish and deliver to an in-process subscriber' },
  { id: 'queue', logo: 'goforj_queue', name: 'Queue', operation: 'Dispatch and finish a synchronous job' },
  { id: 'scheduler', logo: 'goforj_scheduler', name: 'Scheduler', operation: 'Trigger and finish a scheduled callable' },
  { id: 'auth', logo: 'auth', name: 'Auth', operation: 'Verify a password and create a session' },
  { id: 'mail', logo: 'goforj_mail', name: 'Mail', operation: 'Send a message through the local log driver' },
]
const number = new Intl.NumberFormat('en-US')
const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' })
const median = values => [...values].sort((first, second) => first - second)[Math.floor(values.length / 2)]
const samples = Object.fromEntries(['off', ...options.map(option => option.id)].map(id => [
  id, data.measured.filter(run => run.mode === id),
]))
const offByRound = new Map(samples.off.map(run => [run.round, run]))
const counterSamples = samples.off.map(run => run.workloads.counter_increment)
const counter = {
  ns: median(counterSamples.map(row => row.ns)),
  bytes: median(counterSamples.map(row => row.bytes)),
}
const results = Object.fromEntries(workloads.map(({ id }) => [
  id, Object.fromEntries(Object.entries(samples).map(([modeId, runs]) => {
    const measurements = runs.map(run => run.workloads[id])
    return [modeId, {
      ns: median(measurements.map(row => row.ns)),
      bytes: median(measurements.map(row => row.bytes)),
      added: median(runs.map(run => run.workloads[id].ns - offByRound.get(run.round).workloads[id].ns)),
    }]
  })),
]))
const selection = computed(() => options.find(option => option.id === mode.value))
const summary = results.mixed
const columns = [{ id: 'off', label: 'Off' }, ...steadyModes]
const summaryScale = Math.max(...columns.map(({ id }) => summary[id].ns))
const rows = computed(() => workloads.map(workload => {
  const { off, [mode.value]: after } = results[workload.id]
  return { ...workload, off, after, added: after.added }
}))
const signedTime = ns => ns === 0 ? '0 ns' : `${ns > 0 ? '+' : '−'}${formatBenchmarkTime(Math.abs(ns))}`
const metadata = data.metadata
const libraryMetadata = libraryEvidence.metadata
const libraryGroups = [
  {
    label: 'Record in memory',
    workloads: [
      { id: 'Counter', label: 'Increment a counter' },
      { id: 'LabeledCounter', label: 'Look up and increment a labeled counter' },
      { id: 'Histogram', label: 'Record a duration in a histogram' },
    ],
  },
  {
    label: 'Prepare Prometheus output',
    workloads: [
      { id: 'Scrape100', label: 'Snapshot and encode 100 series' },
      { id: 'Scrape1000', label: 'Snapshot and encode 1,000 series' },
    ],
  },
].map(group => ({
  ...group,
  workloads: group.workloads.map(workload => ({
    ...workload,
    ...libraryEvidence.measurements[`Metrics/${workload.id}`],
  })),
}))
</script>

<template>
  <div class="telemetry-cost">
    <div class="telemetry-summary">
      <div class="telemetry-summary-title">
        <h3>{{ workloads[0].name }}</h3>
        <BenchmarkSetup kind="local" />
        <span>Median time over loopback HTTP · OTLP export off</span>
      </div>
      <div class="telemetry-summary-values">
        <div v-for="column in columns" :key="column.id" :class="{ 'telemetry-on': column.id !== 'off' }">
          <span>{{ column.label }}</span>
          <strong>{{ formatBenchmarkTime(summary[column.id].ns) }}</strong>
          <span>{{ column.id === 'off' ? 'Baseline' : `${signedTime(summary[column.id].added)} vs. off` }}</span>
          <span class="telemetry-bar" aria-hidden="true">
            <i :style="{ width: `${summary[column.id].ns / summaryScale * 100}%` }"></i>
          </span>
        </div>
      </div>
    </div>

    <div class="telemetry-counter">
      <strong>Single counter increment</strong>
      <span class="telemetry-counter-value">{{ formatBenchmarkTime(counter.ns) }} · {{ number.format(counter.bytes) }} B/op</span>
      <span>Already-resolved in-memory counter</span>
    </div>

    <!-- Keep mode switches in place while each link can still open in a new tab. -->
    <div class="telemetry-modes vp-raw" role="group" aria-label="Compare against telemetry off">
      <a
        v-for="option in options"
        :id="modeAnchor(option.id)"
        :key="option.id"
        :href="`#${modeAnchor(option.id)}`"
        :aria-current="mode === option.id ? 'location' : undefined"
        aria-controls="telemetry-cost-results"
        @click.left.exact.prevent="selectMode(option.id)"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" v-html="lucideIconBodies[option.icon]" />
        <span>{{ option.label }}</span>
      </a>
    </div>

    <p class="telemetry-mode-note">
      <template v-if="mode === 'metrics'">Records the App's usual counters, histograms, and gauges in memory.</template>
      <template v-else-if="mode === 'tracing'">Records OpenTelemetry spans for every execution, with metrics, OTLP export, and Lighthouse capture off.</template>
      <template v-else-if="mode === 'idle'">Metrics continue recording while Lighthouse's capture gate waits for an active Inspect subscriber.</template>
      <template v-else>This test records every execution on top of metrics. The standalone resource benchmarks include starting the trace and retaining the completed record in memory.</template>
    </p>

    <table id="telemetry-cost-results" class="telemetry-table" aria-label="Before and after latency and allocations per operation">
      <caption class="telemetry-setup-caption">
        <span><BenchmarkSetup kind="local" /> API request, Database, and Auth</span>
        <span><BenchmarkSetup kind="process" /> All other workloads</span>
      </caption>
      <thead>
        <tr>
          <th scope="col">Workload</th>
          <th scope="col">Off</th>
          <th scope="col" :aria-label="selection.label">
            <span class="telemetry-mode-full">{{ selection.label }}</span>
            <span class="telemetry-mode-short">{{ selection.shortLabel }}</span>
          </th>
          <th scope="col">Added time</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.id">
          <th scope="row">
            <span class="telemetry-workload" :title="row.operation">
              <PerformanceLogo :id="row.logo" />
              <strong>{{ row.shortName ?? row.name }}</strong>
            </span>
          </th>
          <td>
            <span class="telemetry-cell"><strong>{{ formatBenchmarkTime(row.off.ns) }}</strong><small>{{ number.format(row.off.bytes) }} B/op</small></span>
          </td>
          <td>
            <span class="telemetry-cell"><strong>{{ formatBenchmarkTime(row.after.ns) }}</strong><small>{{ number.format(row.after.bytes) }} B/op</small></span>
          </td>
          <td>
            <span class="telemetry-cell"><strong>{{ signedTime(row.added) }}</strong><small>{{ percent.format(row.added / row.off.ns) }}</small></span>
          </td>
        </tr>
      </tbody>
    </table>

    <div class="telemetry-method">
      <details class="telemetry-workload-details">
        <summary>Workload details</summary>
        <dl>
          <template v-for="workload in workloads" :key="workload.id">
            <dt>{{ workload.shortName ?? workload.name }}</dt>
            <dd>{{ workload.operation }}</dd>
          </template>
        </dl>
      </details>
      <p>Times and allocated bytes per operation (B/op) are medians of {{ metadata.rounds }} runs. Added time is the median of the differences within each round. Percentages use the median time with telemetry off. The fixture uses local drivers and discards application logs. Scraping and OTLP export are separate workloads.</p>
      <p>GoForj {{ metadata.frameworkVersion }} · {{ metadata.goVersion }} · {{ metadata.cpu }} · GOMAXPROCS={{ metadata.gomaxprocs }} · {{ metadata.rounds }} × {{ metadata.benchmarkTime }} per workload · {{ metadata.capturedAt.slice(0, 10) }} UTC</p>
      <p>Configure metrics per primitive, OpenTelemetry span sampling, and Lighthouse detail capture in the App environment. <a href="/reference/env-vars#metrics-and-runtime-ports">Telemetry settings ↗</a></p>
      <div class="telemetry-source">
        <a :href="rawResults" download="goforj-observability-benchmarks.txt">Download raw measurements ↓</a>
        <a href="https://github.com/goforj/docs/tree/main/benchmarks/observability">Benchmark source and reproduction ↗</a>
      </div>
    </div>
    <section class="telemetry-library" id="metrics-library-benchmarks" aria-labelledby="metrics-library-title">
      <div class="telemetry-method">
        <div class="telemetry-library-title">
          <h3 id="metrics-library-title"><a href="#metrics-library-benchmarks">Metrics recording and scrape costs <span aria-hidden="true">#</span></a></h3>
          <BenchmarkSetup kind="process" />
        </div>
        <p>Recording updates metrics in memory. At scrape time, GoForj takes a snapshot and encodes it in Prometheus format.</p>
      </div>
      <table class="telemetry-table" aria-labelledby="metrics-library-title">
        <thead>
          <tr>
            <th scope="col">Workload</th>
            <th scope="col">Time / op</th>
            <th scope="col">Bytes / op</th>
            <th scope="col">Allocs / op</th>
          </tr>
        </thead>
        <tbody v-for="group in libraryGroups" :key="group.label">
          <tr><th scope="rowgroup" colspan="4" class="telemetry-library-group">{{ group.label }}</th></tr>
          <tr v-for="row in group.workloads" :key="row.id">
            <th scope="row">{{ row.label }}</th>
            <td>{{ formatBenchmarkTime(row.ns) }}</td>
            <td>{{ number.format(row.bytes) }}</td>
            <td>{{ number.format(row.allocs) }}</td>
          </tr>
        </tbody>
      </table>
      <div class="telemetry-method">
        <p>The scrape fixture uses counter series and reuses the output buffer. Times exclude HTTP handling and network transfer.</p>
        <p>GoForj Metrics {{ libraryMetadata.packages.metrics }} · {{ libraryMetadata.goVersion }} · {{ libraryMetadata.goos }}/{{ libraryMetadata.goarch }} · {{ libraryMetadata.cpu }} · GOMAXPROCS=1 · {{ libraryMetadata.rounds }} runs × {{ libraryMetadata.duration }} · {{ libraryMetadata.capturedAt.slice(0, 10) }} UTC</p>
        <div class="telemetry-source">
          <a href="https://github.com/goforj/docs/blob/main/benchmarks/library/results.txt">Raw measurements ↗</a>
          <a href="https://github.com/goforj/docs/tree/main/benchmarks/library">Benchmark source and reproduction ↗</a>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.telemetry-cost {
  background: var(--gf-ground);
  border: 1px solid var(--gf-line);
  font-variant-numeric: tabular-nums;
}
.telemetry-summary {
  background: var(--gf-ground-alt);
  padding: 24px;
  border-bottom: 1px solid var(--gf-line);
}
.telemetry-summary-title { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 18px; }
.telemetry-summary-title > span:not(.bench-setup),
.telemetry-summary-values span,
.telemetry-table small { color: var(--gf-ink-2); font-size: 12px; }
.telemetry-summary-values {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px 16px;
  margin-top: 18px;
}
.telemetry-summary-values > div {
  display: grid;
  grid-row: span 4;
  grid-template-rows: subgrid;
  min-width: 0;
}
.telemetry-summary-values strong { font: 600 clamp(17px, 2.6vw, 28px) var(--gf-font-display); color: var(--gf-ink); }
.telemetry-bar { background: var(--gf-line); height: 4px; }
.telemetry-bar i { background: var(--gf-ink-3); display: block; height: 100%; }
.telemetry-on .telemetry-bar i { background: var(--gf-accent-hi); }
.telemetry-counter {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 12px;
  padding: 12px 24px;
  border-bottom: 1px solid var(--gf-line);
  color: var(--gf-ink-2);
  font-size: 12px;
}
.telemetry-counter strong, .telemetry-counter-value {
  color: var(--gf-ink);
  font-weight: 600;
}
.telemetry-modes {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 2px;
  margin: 14px 24px 0;
  padding: 3px;
  border: 1px solid var(--gf-line);
  border-radius: 8px;
  background: var(--gf-ground-alt);
}
.telemetry-modes a {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 0;
  min-height: 36px;
  border: 1px solid transparent;
  border-radius: 5px;
  padding: 5px 8px;
  color: var(--gf-ink-2);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.35;
  text-decoration: none;
}
.telemetry-modes a:hover { color: var(--gf-ink); }
.telemetry-modes a:focus-visible {
  outline: 2px solid var(--gf-accent-hi);
  outline-offset: -2px;
}
.telemetry-modes a svg {
  flex: none;
  width: 16px;
  height: 16px;
}
.telemetry-modes a[aria-current='location'] {
  color: var(--gf-accent-hi);
  background: var(--gf-ground);
  border-color: var(--gf-line-strong);
}
.telemetry-cost .telemetry-mode-note {
  font-size: 12px;
  margin: 8px 24px 14px;
}
.telemetry-cost .telemetry-table {
  display: table;
  width: 100%;
  margin: 0;
  border-collapse: collapse;
  table-layout: fixed;
  border: 0;
  border-radius: 0;
}
.telemetry-setup-caption {
  padding: 0 24px 8px;
  color: var(--gf-ink-2);
  font-size: 11px;
  text-align: left;
}
.telemetry-setup-caption > span { display: inline-flex; align-items: center; gap: 5px; margin: 0 12px 4px 0; }
.telemetry-cost .telemetry-table :is(th, td) {
  background: transparent;
  border: 0;
  border-block: 1px solid var(--gf-line);
  padding: 5px 12px;
  text-align: left;
}
.telemetry-cost .telemetry-table tr { background: var(--gf-ground); }
.telemetry-cost .telemetry-table thead th:first-child { width: 30%; }
.telemetry-cost .telemetry-table :is(th, td):first-child { padding-left: 24px; }
.telemetry-cost .telemetry-table thead th { font-size: 12px; color: var(--gf-ink-2); }
.telemetry-cost .telemetry-table tbody th { text-transform: none; letter-spacing: normal; }
.telemetry-cost .telemetry-table tbody tr:first-child { background: var(--gf-ground-alt); }
.telemetry-workload, .telemetry-cell { display: flex; align-items: baseline; gap: 2px 8px; }
.telemetry-workload { align-items: center; }
.telemetry-workload :deep(.bench-logo) { width: 22px; height: 22px; }
.telemetry-workload :deep(.bench-logo > svg), .telemetry-workload :deep(.bench-logo > img) { width: 20px; height: 20px; }
.telemetry-cell { flex-wrap: wrap; }
.telemetry-table strong, .telemetry-table small { line-height: 1.35; }
.telemetry-table strong { color: var(--gf-ink); font-size: 13px; }
.telemetry-cell > :is(strong, small) { white-space: nowrap; }
.telemetry-mode-short { display: none; }
.telemetry-method { padding: 14px 24px 20px; }
.telemetry-workload-details { font-size: 12px; margin-bottom: 8px; }
.telemetry-workload-details > summary { cursor: pointer; color: var(--gf-ink); font-weight: 600; }
.telemetry-workload-details > dl { display: grid; grid-template-columns: max-content 1fr; gap: 2px 14px; margin: 6px 0 0; }
.telemetry-workload-details dd { margin: 0; }
.telemetry-cost .telemetry-method p { font-size: 12px; margin: 0 0 8px; }
.telemetry-source { display: flex; flex-wrap: wrap; gap: 8px 20px; font-size: 12px; }
.telemetry-library { border-top: 1px solid var(--gf-line); scroll-margin-top: 90px; }
.telemetry-library-title { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin-bottom: 6px; }
.telemetry-library .telemetry-method h3 { font-size: 18px; }
.telemetry-library h3 a { color: inherit; text-decoration: none; }
.telemetry-library h3 a span { color: var(--gf-nav); font-size: 0.7em; }
.telemetry-library h3 a:hover { color: var(--gf-nav); }
.telemetry-library .telemetry-table tbody th { font-size: 12px; }
.telemetry-library .telemetry-table td { font-size: 12px; font-family: var(--gf-font-mono); }
.telemetry-library .telemetry-library-group { font-weight: 600; }
@media (max-width: 720px) {
  .telemetry-summary { padding: 14px; }
  .telemetry-summary-values { column-gap: 8px; }
  .telemetry-counter, .telemetry-method { padding-inline: 14px; }
  .telemetry-modes { grid-template-columns: repeat(2, minmax(0, 1fr)); margin-inline: 14px; }
  .telemetry-cost .telemetry-mode-note { margin-inline: 14px; }
  .telemetry-setup-caption { padding-inline: 14px; }
  .telemetry-cost .telemetry-table :is(th, td) { padding: 5px 4px; }
  .telemetry-cost .telemetry-table :is(th, td):first-child { padding-left: 8px; }
  .telemetry-cost .telemetry-table thead th:first-child { width: 28%; }
  .telemetry-cost .telemetry-library .telemetry-table thead th:first-child { width: 40%; }
  .telemetry-library .telemetry-table td { font-size: 11px; }
  .telemetry-cost .telemetry-table thead th { font-size: 10px; }
  .telemetry-workload, .telemetry-cell { gap: 1px 4px; }
  .telemetry-workload :deep(.bench-logo), .telemetry-workload :deep(.bench-logo > svg), .telemetry-workload :deep(.bench-logo > img) { width: 16px; height: 16px; }
  .telemetry-table strong { font-size: 11px; }
  .telemetry-cell > small { font-size: 9px; white-space: normal; }
  .telemetry-mode-full { display: none; }
  .telemetry-mode-short { display: inline; }
}
@media (max-width: 360px) {
  .telemetry-cost .telemetry-table :is(th, td) { padding-inline: 2px; }
  .telemetry-cost .telemetry-table :is(th, td):first-child { padding-left: 4px; }
  .telemetry-cost .telemetry-table thead th:first-child { width: 32%; }
  .telemetry-workload :deep(.bench-logo), .telemetry-workload :deep(.bench-logo > svg), .telemetry-workload :deep(.bench-logo > img) { width: 13px; height: 13px; }
  .telemetry-table strong { font-size: 10px; }
  .telemetry-cell > strong { white-space: normal; }
}
</style>
