<script setup>
import { computed, ref } from 'vue'
import { lucideIconBodies } from 'virtual:goforj-icons'
import { benchmarkWarnings, compareBenchmark, formatBenchmarkBytes, sortBenchmarks } from './performance-comparisons.mjs'
import BenchmarkSetup from './BenchmarkSetup.vue'
import PerformanceLogo from './PerformanceLogo.vue'
import { performanceColors } from './performance-colors.js'
import { formatBenchmarkTime, metricValue, measurementAxis } from './performance-measurements.mjs'
const props = defineProps({
  id: { type: String, required: true },
  title: { type: String, required: true },
  logo: { type: String, required: true },
  operation: { type: String, required: true },
  rows: { type: Array, required: true },
  missing: { type: Array, default: () => [] },
  source: { type: String, required: true },
  reproduce: { type: String, required: true },
  note: { type: String, required: true },
  http: { type: Boolean, default: false },
  environment: { type: String, default: '' },
  embedded: { type: Boolean, default: false },
  columns: { type: Array, default: null },
  rowLabel: { type: String, default: '' },
  comparison: { type: Boolean, default: false },
  workload: { type: String, default: '' },
})
const defaultMetrics = [
  { id: 'time', icon: 'clock', title: 'Time / op', direction: 'Lower is faster', log: true },
  { id: 'ops', icon: 'activity', title: 'Operations / sec', shortTitle: 'Ops / sec', direction: 'Higher is faster', log: true },
  { id: 'allocs', icon: 'blocks', title: 'Allocs / op', direction: 'Lower uses less', log: false },
  { id: 'bytes', icon: 'hard-drive', title: 'Bytes / op', shortTitle: 'B / op', direction: 'Lower uses less', log: false },
]
const metrics = computed(() => props.columns ?? defaultMetrics)
const sampleCount = computed(() => props.rows.find(row => row.latencySamples?.length)?.latencySamples.length ?? 0)
const baselineId = ref('raw')
const showDifferences = ref(false)
const sortMetric = ref('time')
const reverseSort = ref(false)
const active = computed(() => sortBenchmarks(props.rows.filter(r => r.kind !== 'noop'), props.comparison ? sortMetric.value : 'time', props.comparison && reverseSort.value))
const baseline = computed(() => props.rows.find(row => row.driver === baselineId.value) ?? props.rows.find(row => row.driver === 'raw') ?? active.value[0])
const warnings = computed(() => benchmarkWarnings(active.value, baseline.value, sortMetric.value))
const comparisons = computed(() => Object.fromEntries(active.value.map(row => [row.driver, Object.fromEntries(metrics.value.map(metric => [metric.id, compareBenchmark(row, baseline.value, metric.id)]))])))
const percent = value => value === null || !Number.isFinite(value) ? 'unavailable' : `${value > 0 ? '+' : ''}${Number(value.toFixed(1))}%`
const intervalLabel = comparison => comparison.interval ? `Paired change ${percent(comparison.pairedDelta)} · 95% CI ${percent(comparison.interval[0])} to ${percent(comparison.interval[1])} · ${comparison.count} paired rounds` : 'Paired 95% CI unavailable'

function comparisonTitle(result) {
  if (result.baseline) return 'Baseline'
  return `${percent(result.delta)} vs ${baseline.value.label} · ${intervalLabel(result)}`
}

const noop = computed(() => props.rows.filter(r => r.kind === 'noop'))
const setupFor = row => row.kind === 'router' ? 'process' : row.kind
const commonSetup = computed(() => {
  const kinds = new Set(active.value.map(setupFor))
  return kinds.size === 1 ? kinds.values().next().value : undefined
})
const sampleKeys = { time: 'latencySamples', ops: 'throughputSamples', allocs: 'allocsSamples', bytes: 'bytesSamples' }
const samples = (row, metric) => row[sampleKeys[metric]]
const axes = computed(() => Object.fromEntries(metrics.value.map(metric => {
  const values = metric.domain ?? active.value.flatMap(row => samples(row, metric.id) || [metricValue(row, metric.id)])
  return [metric.id, measurementAxis(values, metric.log)]
})))
const position = (value, metric) => axes.value[metric].position(value)
const number = n => Number(n.toFixed(2)).toLocaleString('en-US')
const rate = n => n >= 1e9 ? `${number(n / 1e9)}B` : n >= 1e6 ? `${number(n / 1e6)}M` : n >= 1000 ? `${number(n / 1000)}K` : number(n)
const format = (n, metric) => {
  switch (metric) {
    case 'time':
    case 'p50':
    case 'p95':
      return formatBenchmarkTime(n)
    case 'ops':
    case 'docsPerSecond':
      return rate(n)
    case 'bytes':
      return formatBenchmarkBytes(n)
    case 'loadSeconds':
      return `${number(n)} s`
    default:
      return number(n)
  }
}
const valueWidths = computed(() => Object.fromEntries(metrics.value.map(({ id }) => {
  const lengths = active.value.map(row => format(metricValue(row, id), id).length)
  return [id, `${Math.max(0, ...lengths)}ch`]
})))
const color = row => performanceColors[row.driver] || '#B3AEC0'
</script>
<template>
  <article class="bench-chart" :class="{ 'bench-chart-mixed': !commonSetup }" :aria-label="`${title} performance chart`" :id="`bench-${id}`">
    <header>
      <div class="bench-chart-heading">
        <img class="bench-library-logo" :src="logo" :alt="embedded ? '' : `${title} logo`" width="96" height="96" />
        <div>
          <h2 v-if="embedded">{{ title }}</h2>
          <h2 v-else><a class="bench-heading-link" :href="`#bench-${id}`">{{ title }}<span aria-hidden="true">#</span></a></h2>
          <p>{{ operation }}</p>
        </div>
      </div>
      <div class="bench-chart-meta">
        <div class="bench-chart-count">
          <BenchmarkSetup v-if="commonSetup" :kind="commonSetup" />
          <span>{{ active.length }} {{ http ? 'routers' : 'results' }}</span>
        </div>
        <div class="bench-chart-links">
          <a :href="source" target="_blank" rel="noopener noreferrer">Source ↗</a>
          <a :href="reproduce" target="_blank" rel="noopener noreferrer">Reproduce ↗</a>
        </div>
      </div>
    </header>
    <div v-if="comparison" class="bench-comparison-controls">
      <label>Baseline <select :value="baseline?.driver" @change="baselineId = $event.target.value" :aria-label="`${title} baseline`"><option v-for="row in rows" :key="row.driver" :value="row.driver">{{ row.label }}</option></select></label>
      <label class="bench-difference-toggle"><input v-model="showDifferences" type="checkbox"> Show differences</label>
      <label>Sort by <select v-model="sortMetric" :aria-label="`${title} sort metric`"><option v-for="metric in metrics" :key="metric.id" :value="metric.id">{{ metric.title }}</option></select></label>
      <button type="button" :aria-pressed="reverseSort" @click="reverseSort = !reverseSort">{{ reverseSort ? 'Worst first' : 'Best first' }} ↕</button>
    </div>
    <table class="bench-table">
      <thead><tr>
        <th scope="col"><span class="bench-column-title"><svg class="bench-metric-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" v-html="lucideIconBodies[http ? 'route' : 'server']"></svg>{{ rowLabel || (http ? 'Router' : 'Driver') }}</span></th>
        <th v-for="metric in metrics" :key="metric.id" scope="col">
          <strong class="bench-column-title"><svg class="bench-metric-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" v-html="lucideIconBodies[metric.icon]"></svg>{{ metric.title }}</strong><span>{{ metric.direction }}</span>
          <div class="bench-axis" :style="{ '--bench-value-width': valueWidths[metric.id] }"><span>{{ format(axes[metric.id].ticks[0], metric.id) }}</span><span>{{ format(axes[metric.id].ticks.at(-1), metric.id) }}</span></div>
        </th>
      </tr></thead>
      <tbody>
        <tr v-for="row in active" :key="row.label" class="bench-row" :class="{'is-forj': row.driver === 'goforj_web' || row.driver === 'orm'}" :style="{'--driver-color': color(row)}">
          <th scope="row">
            <div class="bench-row-label">
              <span class="bench-row-name"><PerformanceLogo :id="row.driver" /><span>{{ row.label }}</span></span>
              <BenchmarkSetup v-if="!commonSetup && row.kind" :kind="setupFor(row)" />
            </div>
          </th>
          <td v-for="metric in metrics" :key="metric.id" :title="comparison ? comparisonTitle(comparisons[row.driver][metric.id]) : undefined">
            <div class="bench-measurement" :style="{ '--bench-value-width': valueWidths[metric.id] }">
              <span class="bench-mobile-label" aria-hidden="true">{{ metric.shortTitle || metric.title }}</span>
              <strong class="bench-value">{{ format(metricValue(row, metric.id), metric.id) }}</strong>
              <span class="bench-track" aria-hidden="true">
                <i v-for="tick in axes[metric.id].ticks" :key="tick" class="bench-gridline" :style="{left: `${position(tick, metric.id)}%`}"></i>
                <b class="bench-bar" :style="{width: `${position(metricValue(row, metric.id), metric.id)}%`}"></b>
                <span v-if="samples(row, metric.id)" class="bench-range" :style="{left: `${position(Math.min(...samples(row, metric.id)), metric.id)}%`, width: `${position(Math.max(...samples(row, metric.id)), metric.id) - position(Math.min(...samples(row, metric.id)), metric.id)}%`}"></span>
                <i class="bench-dot" :style="{left: `${position(metricValue(row, metric.id), metric.id)}%`}"></i>
              </span>
            </div>
            <span v-if="comparison && showDifferences" class="bench-delta">
              <template v-if="comparisons[row.driver][metric.id].baseline">Baseline</template>
              <template v-else>{{ percent(comparisons[row.driver][metric.id].delta) }}<span class="bench-sr-only"> {{ metric.title }} compared with {{ baseline.label }}</span></template>
            </span>
          </td>
        </tr>
      </tbody>
    </table>
    <div v-if="noop.length" class="bench-noop">
      <p>DISCARD-ONLY REFERENCE · Jobs are dropped</p>
      <div v-for="row in noop" :key="row.label" class="bench-noop-row">
        <span><PerformanceLogo :id="row.driver" />{{ row.label }}</span>
        <span v-for="metric in metrics" :key="metric.id"><small>{{ metric.title }}</small><strong>{{ format(metricValue(row, metric.id), metric.id) }}</strong></span>
      </div>
    </div>
    <div v-if="comparison" class="bench-comparison-notes">
      <p v-if="warnings.variable.length === active.length">All clients showed high variation across runs.</p>
      <p v-else-if="warnings.variable.length">High variation across runs for {{ warnings.variable.join(', ') }}.</p>
      <p v-if="warnings.overlap.length === active.length - 1">Every other client’s range overlaps the range for {{ baseline.label }}.</p>
      <p v-else-if="warnings.overlap.length">The measured ranges for {{ warnings.overlap.join(', ') }} overlap the range for {{ baseline.label }}.</p>
      <details>
        <summary>How to read these results</summary>
        <p>Percentages compare each median with {{ baseline.label }}. Lower is better for time, allocations and bytes. Higher is better for throughput.</p>
        <p>Timing intervals compare the same round across clients. Each 95% confidence interval uses Student’s t on log ratios, so it can differ from the median comparison. An interval that includes zero leaves the direction uncertain.</p>
        <p v-for="row in active.filter(row => row.driver !== baseline.driver)" :key="row.driver">
          <strong>{{ row.label }}</strong> · {{ intervalLabel(comparisons[row.driver].time) }}
        </p>
        <p>Warnings use the sort metric. High variation means the standard deviation exceeds 10% of the mean. Overlap compares the full observed ranges.</p>
        <p>{{ note }}</p>
      </details>
    </div>
    <details v-if="comparison" class="bench-implementations">
      <summary>Compare implementations</summary>
      <p>Go code is extracted from the measured benchmark revision. SQL is captured in a separate preflight with the same client and engine. It is excluded from timing.</p>
      <p v-if="workload === 'mixed'">The SQL capture shows four reads and one update in a complete cycle.</p>
      <div class="bench-implementation-grid">
        <section v-for="row in active" :key="row.driver" class="bench-implementation">
          <h3>{{ row.label }}</h3>
          <p v-if="row.statements">{{ row.statements.length }} {{ row.statements.length === 1 ? 'statement' : 'statements' }} captured {{ workload === 'mixed' ? 'per five-operation cycle' : 'per operation' }}.</p>
          <p v-else>Measured query count and SQL are unavailable in this snapshot.</p>
          <pre v-if="row.code" aria-label="Go implementation"><code>{{ row.code }}</code></pre>
          <p v-else>Extracted Go code is unavailable in this snapshot.</p>
          <details v-if="row.statements?.length"><summary>Captured SQL</summary><pre v-for="(statement, index) in row.statements" :key="index" :aria-label="`SQL statement ${index + 1}`"><code>{{ statement }}</code></pre></details>
        </section>
      </div>
    </details>
    <footer>
      <p v-if="!comparison">{{ note }} <span v-if="!columns" class="bench-scale-note">Time and throughput use logarithmic axes (each interval is 10×). Allocations and bytes use linear axes from zero. {{ http ? 'Rates describe serial handler dispatch, not a concurrent HTTP load test.' : 'Rates are calculated from time per operation, not a concurrent load test.' }} {{ sampleCount ? `Time is the median of ${sampleCount} run averages. Whiskers show the range across runs.` : 'Repeated-run samples are unavailable for these per-operation averages.' }}</span></p>
      <p v-if="environment" class="bench-environment">{{ environment }}</p>
      <div v-if="missing.length" class="bench-missing">
        <span class="bench-missing-title">Not in this snapshot</span>
        <div v-for="row in missing" :key="row.id" class="bench-missing-driver">
          <span><PerformanceLogo :id="row.id" />{{ row.label }}</span>
          <p>{{ row.reason }}</p>
        </div>
      </div>
    </footer>
  </article>
</template>
<style scoped>
.bench-comparison-controls { display:flex; flex-wrap:wrap; gap:10px 18px; align-items:center; margin:14px 0; font-size:12px; }
.bench-comparison-controls label { display:flex; flex-wrap:wrap; align-items:center; gap:6px; }
.bench-difference-toggle, .bench-difference-toggle input { cursor:pointer; }
.bench-difference-toggle input { appearance:auto; accent-color:var(--gf-accent-hi); }
.bench-comparison-controls select, .bench-comparison-controls button { padding:5px 8px; border:1px solid var(--gf-line-strong); border-radius:4px; background:var(--gf-ground); color:var(--gf-ink); font:inherit; }
.bench-comparison-controls :is(select, button, input):focus-visible, .bench-implementations summary:focus-visible { outline:2px solid var(--gf-nav); outline-offset:2px; }
.bench-delta { display:block; margin-top:3px; font-size:10px; line-height:1.4; color:var(--gf-ink-2); overflow-wrap:anywhere; }
.bench-sr-only { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
.bench-comparison-notes { margin:12px 0; }
.bench-comparison-notes p, .bench-implementations p { margin:4px 0; font-size:11px; line-height:1.6; color:var(--gf-ink-2); }
.bench-implementations { margin:12px 0; border-top:1px solid var(--gf-line); padding-top:12px; }
.bench-comparison-notes summary, .bench-implementations summary { cursor:pointer; color:var(--gf-ink); font-size:12px; }
.bench-implementation-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%, 340px),1fr)); gap:12px; margin-top:12px; }
.bench-implementation { min-width:0; border:1px solid var(--gf-line); padding:12px; }
.bench-implementation h3 { margin:0 0 6px; font-size:14px; }
.bench-implementation pre { max-width:100%; overflow:auto; background:var(--gf-code-chrome); padding:12px; font-size:11px; line-height:1.5; }
.bench-chart { container: benchmark-chart / inline-size; min-width: 0; padding: 16px 22px; border: 1px solid var(--gf-line); background: var(--gf-ground); scroll-margin-top: 90px; }
.bench-chart > header { display:flex; justify-content:space-between; align-items:start; gap:20px; margin-bottom:12px; }
.bench-chart-heading { display:flex; align-items:center; gap:14px; min-width:0; }
.bench-library-logo { width:64px; height:64px; object-fit:contain; flex-shrink:0; }
.bench-chart h2 { font:500 28px var(--gf-font-display); letter-spacing:-.04em; color:var(--gf-ink); margin:0; border:0; padding:0; }
.bench-heading-link { color:inherit; text-decoration:none; }
.bench-heading-link > span { display:inline-block; margin-left:10px; font:400 16px var(--gf-font-mono); color:var(--gf-ink-3); vertical-align:middle; }
.bench-heading-link:hover > span { color:var(--gf-nav); }
.bench-chart-heading p { font:11px var(--gf-font-mono); color:var(--gf-ink-2); margin:5px 0 0; }
.bench-chart-meta { display:flex; align-items:end; flex-direction:column; gap:8px; font:10px var(--gf-font-mono); color:var(--gf-ink-2); }
.bench-chart-meta a { color:var(--gf-nav); text-decoration:none; }
.bench-chart-count { display:flex; flex-wrap:wrap; justify-content:flex-end; align-items:center; gap:4px 8px; }
.bench-chart-links { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:6px 12px; }
:is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart .bench-table { display:table; width:100%; margin:0; border-collapse:collapse; table-layout:fixed; font-size:12px; overflow:visible; border:0; border-radius:0; box-shadow:none; background:transparent; }
:is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart .bench-table th,:is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart .bench-table td { text-transform:none; letter-spacing:normal; background:transparent; border:0; border-radius:0; box-shadow:none; font-size:12px; font-weight:400; text-align:left; padding:3px 12px; }
:is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart .bench-table th:first-child { width:160px; padding-left:0; }
:is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart-mixed .bench-table th:first-child { width:220px; }
:is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart .bench-table th:last-child,:is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart .bench-table td:last-child { padding-right:0; }
:is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart .bench-table thead th { vertical-align:top; color:var(--gf-ink-2); font-weight:400; padding-top:0; padding-bottom:8px; }
:is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart .bench-table thead strong { display:block; color:var(--gf-ink); font-size:12px; font-weight:500; }
:is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart .bench-table thead th > span:not(.bench-column-title) { display:block; margin-top:3px; font-size:10px; }
.bench-metric-icon { width:16px; height:16px; flex-shrink:0; fill:none; stroke:currentColor; stroke-width:1.65; stroke-linecap:round; stroke-linejoin:round; color:var(--gf-ink-2); }
:is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart .bench-table thead .bench-column-title { display:flex; align-items:center; gap:8px; }
.bench-axis, .bench-measurement { font:11px/1.3 var(--gf-font-mono); }
.bench-axis { display:flex; justify-content:space-between; gap:8px; margin-top:6px; color:var(--gf-ink-2); }
.bench-axis span { font-size:9px; }
:is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart .bench-table tbody tr { background:transparent; border:0; border-top:1px solid var(--gf-line); }
:is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart .bench-table tbody tr:nth-child(2n) td { background:transparent; }
:is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart .bench-table thead tr { border:0; background:transparent; }
:is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart .bench-table tbody tr:hover { background:color-mix(in srgb,var(--driver-color) 5%,transparent); }
.bench-row th { color:var(--gf-ink); font-weight:400; }
.bench-row-name { display:flex; align-items:center; gap:7px; min-width:0; }
.bench-chart-mixed .bench-row-label {
  display:grid;
  grid-template-columns:minmax(0, 1fr) max-content;
  align-items:center;
  gap:8px;
}
.bench-row th .bench-logo { width:20px; height:20px; }
.bench-row th :deep(.bench-logo > :is(img, svg)) { width:18px; height:18px; }
.bench-measurement { display:grid; gap:2px; }
.bench-value { font-weight:400; color:var(--gf-ink); white-space:nowrap; }
.bench-row.is-forj th { color:var(--gf-accent-hi); font-weight:600; }
.bench-track { height:12px; position:relative; display:block; }
.bench-gridline { position:absolute; inset-block:1px; border-left:1px solid var(--gf-line-strong); opacity:.7; }
.bench-bar { position:absolute; left:0; inset-block:3px; background:linear-gradient(90deg,color-mix(in srgb,var(--driver-color) 50%,transparent),var(--driver-color)); border-radius:3px; box-shadow:inset 0 1px 0 color-mix(in srgb,var(--driver-color) 70%,white 30%); }
.bench-dot { position:absolute; inset-block:3px; width:3px; border-radius:2px; background:var(--driver-color); transform:translateX(-50%); }
.bench-range { position:absolute; inset-block:0; border-left:1px solid var(--driver-color); border-right:1px solid var(--driver-color); background:color-mix(in srgb,var(--driver-color) 10%,transparent); }
.bench-mobile-label { display:none; }
.bench-chart footer { border-top:1px solid var(--gf-line); padding-top:8px; margin-top:0; }
.bench-chart footer p { font-size:10px; line-height:1.6; color:var(--gf-ink-2); margin:0; }
.bench-chart footer .bench-environment { font:9px/1.6 var(--gf-font-mono); margin-top:8px; }
.bench-missing { display:flex; flex-direction:column; align-items:flex-start; gap:8px; margin-top:14px; font-size:10px; color:var(--gf-ink-2); }
.bench-missing-title { font:9px var(--gf-font-mono); }
.bench-missing-driver { display:flex; align-items:center; flex-wrap:wrap; gap:4px 12px; }
.bench-missing-driver > span { display:flex; align-items:center; gap:5px; white-space:nowrap; }
.bench-chart footer .bench-missing-driver p { margin:0; font-size:10px; max-width:80ch; }
.bench-noop { border-top:1px dashed var(--gf-line-strong); margin-top:8px; padding-top:8px; }
.bench-noop p { font:9px var(--gf-font-mono); color:var(--gf-ink-2); margin:0 0 8px; }
.bench-noop-row { display:grid; grid-template-columns:160px repeat(4,minmax(0,1fr)); gap:0; align-items:center; }
.bench-noop-row > span { padding:0 12px; display:flex; flex-direction:column; gap:2px; }
.bench-noop-row > span:first-child { padding-left:0; flex-direction:row; align-items:center; font-size:12px; }
.bench-noop-row small { font-size:9px; color:var(--gf-ink-2); }
.bench-noop-row strong { font:11px var(--gf-font-mono); color:var(--gf-ink); }
@container benchmark-chart (width >= 840px) {
 .bench-axis { padding-right:calc(var(--bench-value-width) + 8px); }
 .bench-measurement { grid-template-columns:minmax(0, 1fr) var(--bench-value-width); align-items:center; gap:8px; }
 .bench-measurement .bench-track { grid-area:1 / 1; }
 .bench-value { grid-area:1 / 2; text-align:right; }
}
@container benchmark-chart (width < 840px) {
 :is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart .bench-table th:first-child { width:130px; }
 :is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart-mixed .bench-table th:first-child { width:175px; }
 :is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart .bench-table th,:is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart .bench-table td { padding-right:8px; padding-left:8px; }
 .bench-noop-row { grid-template-columns:130px repeat(4,minmax(0,1fr)); }
 .bench-noop-row > span { padding:0 8px; }
}
@media(max-width:650px) {
 .bench-chart { padding:14px 18px; }
 .bench-library-logo { width:56px; height:56px; }
 .bench-chart-heading { gap:12px; }
 .bench-chart h2 { font-size:25px; }
 .bench-chart-heading p { font-size:9px; }
 .bench-chart-meta { font-size:8px; gap:8px; }
 .bench-chart > header { gap:8px; margin-bottom:10px; }
}
@container benchmark-chart (width < 550px) {
 :is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart .bench-table,:is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart .bench-table tbody { display:block; }
 :is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart .bench-table thead { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
 :is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart .bench-table .bench-row { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:4px 12px; padding:6px 0; }
 :is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart .bench-table .bench-row th { grid-column:1/-1; width:auto; padding:0; font-size:12px; }
 :is(.bench-page, .gf-library-benchmark-drawer__content) .bench-chart .bench-table .bench-row td { padding:0; }
 .bench-measurement { grid-template-columns:minmax(0,1fr) auto; align-items:baseline; column-gap:4px; }
 .bench-mobile-label { display:block; font:10px/1.2 var(--gf-font-body); color:var(--gf-ink-2); }
 .bench-track { grid-column:1/-1; }
 .bench-noop-row { grid-template-columns:repeat(2,minmax(0,1fr)); gap:4px 12px; }
 .bench-noop-row > span { padding:0; }
 .bench-noop-row > span:first-child { grid-column:1/-1; }
 .bench-chart footer p { font-size:10px; }
}
</style>
