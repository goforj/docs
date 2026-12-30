<script setup>
import { computed } from 'vue'
import { lucideIconBodies } from 'virtual:goforj-icons'
import { benchmarkWarnings, compareBenchmark, formatBenchmarkBytes, intervalLabel, ormTimingEvidence, percent, roundTimes, sortBenchmarks } from './performance-comparisons.mjs'
import BenchmarkSetup from './BenchmarkSetup.vue'
import PerformanceLogo from './PerformanceLogo.vue'
import PerformanceBooleanCount from './PerformanceBooleanCount.vue'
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
  reproduceCommand: { type: String, default: '' },
  revision: { type: String, default: '' },
  note: { type: String, required: true },
  http: { type: Boolean, default: false },
  environment: { type: String, default: '' },
  embedded: { type: Boolean, default: false },
  columns: { type: Array, default: null },
  rowLabel: { type: String, default: '' },
  comparison: { type: Boolean, default: false },
  iterations: { type: Number, default: 0 },
  workload: { type: String, default: '' },
  booleanCount: { type: Object, default: null },
})
const defaultMetrics = [
  { id: 'time', icon: 'clock', title: 'Time / op', direction: 'Lower is faster', log: true },
  { id: 'ops', icon: 'activity', title: 'Operations / sec', shortTitle: 'Ops / sec', direction: 'Higher is faster', log: true },
  { id: 'allocs', icon: 'blocks', title: 'Allocs / op', direction: 'Lower uses less', log: false },
  { id: 'bytes', icon: 'hard-drive', title: 'Bytes / op', shortTitle: 'B / op', direction: 'Lower uses less', log: false },
]
const metrics = computed(() => props.columns ?? defaultMetrics)
const sampleCount = computed(() => props.rows.find(row => row.latencySamples?.length)?.latencySamples.length ?? 0)
const active = computed(() => sortBenchmarks(props.rows.filter(r => r.kind !== 'noop'), 'time'))
const timings = computed(() => roundTimes(active.value))
const completeRounds = computed(() => timings.value.length && timings.value.every(row => row.times.every(Number.isFinite)))
const baseline = computed(() => props.rows.find(row => row.driver === 'raw') ?? active.value[0])
const warnings = computed(() => benchmarkWarnings(active.value, baseline.value))
const ormTiming = computed(() => ormTimingEvidence(active.value))
const variableClients = computed(() => warnings.value.variable.length === active.value.length
  ? 'all clients'
  : `${warnings.value.variable.length} of ${active.value.length} clients`)
const comparisons = computed(() => Object.fromEntries(active.value.map(row => [row.driver, Object.fromEntries(metrics.value.map(metric => [metric.id, compareBenchmark(row, baseline.value, metric.id)]))])))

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
          <p v-if="comparison && iterations && completeRounds" class="bench-sampling">
            Median of {{ timings.length }} run averages · {{ number(iterations) }} operations per run per client
          </p>
        </div>
      </div>
      <div class="bench-chart-meta">
        <div class="bench-chart-count">
          <BenchmarkSetup v-if="commonSetup" :kind="commonSetup" />
          <span v-if="comparison">{{ active.length }} clients</span>
          <span v-else>{{ active.length }} {{ http ? 'routers' : 'results' }}</span>
        </div>
        <div class="bench-chart-links">
          <a :href="source" target="_blank" rel="noopener noreferrer">Source ↗</a>
          <a :href="reproduce" target="_blank" rel="noopener noreferrer">Reproduce ↗</a>
        </div>
      </div>
    </header>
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
    <div v-if="comparison" class="bench-evidence">
      <p v-if="ormTiming.uncertain || warnings.variable.length || warnings.overlap.length" class="bench-caution">
        <span v-if="ormTiming.uncertain">These runs show no clear timing lead among ORMs.</span>
        <span v-if="warnings.variable.length">Timings varied widely for {{ variableClients }}.</span>
        <span v-if="warnings.overlap.length === 1">{{ warnings.overlap[0] }} and {{ baseline.label }} times overlap.</span>
        <span v-else-if="warnings.overlap.length">{{ warnings.overlap.length }} clients overlapped the timing range for {{ baseline.label }}.</span>
      </p>
      <details name="database-evidence">
        <summary>Methodology</summary>
        <p>{{ note }}</p>
        <p>Rows follow median time. Raw SQL is the baseline. To compare ORMs, we check the lowest ORM median against every other ORM. We report no clear lead if any gap is under 5%, rounds are missing, or a paired 95% interval includes zero or favors the other ORM.</p>
        <p>We also report no clear lead if any ORM’s times vary by more than 10% or any of those paired ratios vary by more than 5%. We divide the sample standard deviation by the mean. For ratios, we take the geometric mean of the variation in both directions.</p>
        <p v-if="warnings.variable.length">The standard deviation of time per operation exceeded 10% of the mean for {{ warnings.variable.join(', ') }}.</p>
        <p v-if="ormTiming.incomplete">Missing or invalid rounds prevent a complete comparison for {{ ormTiming.incomplete.join(', ') }}.</p>
        <p v-if="ormTiming.pairs.length"><strong>ORM comparisons</strong> · Each change measures {{ ormTiming.first }} against the named ORM. Negative values mean less time per operation.</p>
        <p v-for="entry in ormTiming.pairs" :key="entry.label">
          <strong>{{ ormTiming.first }} vs {{ entry.label }}</strong> · Median change {{ percent(entry.pair.delta) }} · Paired variation {{ number(entry.pair.pairedCV * 100) }}% · {{ intervalLabel(entry.pair) }}
          <span v-if="entry.reasons.length"> · {{ entry.reasons.join(', ') }}</span>
        </p>
        <p><strong>Raw SQL comparisons</strong></p>
        <p v-if="warnings.overlap.length">The timing range for {{ baseline.label }} overlaps the observed times for {{ warnings.overlap.join(', ') }}.</p>
        <p>Hover over a measurement to compare its median with {{ baseline.label }}. Lower is better for time, allocations and bytes. Higher is better for throughput.</p>
        <p>For each round, we divide the client’s time by {{ baseline.label }} time. The paired change uses the geometric mean of these ratios, which can differ from the change in chart medians.</p>
        <p>Each 95% interval uses Student’s t on log ratios for one comparison. It assumes independent rounds. Shared load can affect several rounds in a row. An interval that includes zero leaves the direction uncertain.</p>
        <p v-for="row in active.filter(row => row.driver !== baseline.driver)" :key="row.driver">
          <strong>{{ row.label }}</strong> · {{ intervalLabel(comparisons[row.driver].time) }}
        </p>
        <p v-if="environment" class="bench-environment">{{ environment }}</p>
      </details>
      <details v-if="timings.length" name="database-evidence">
        <summary>Round times</summary>
        <p>Each cell shows the average time per operation in one run. Columns follow the chart order.</p>
        <div class="bench-rounds" tabindex="0" role="region" aria-label="Average time per operation by round">
          <table>
            <thead><tr>
              <th scope="col">Round</th>
              <th v-for="row in active" :key="row.driver" scope="col">{{ row.label }}</th>
            </tr></thead>
            <tbody>
              <tr v-for="entry in timings" :key="entry.round">
                <th scope="row">{{ entry.round + 1 }}</th>
                <td v-for="(time, i) in entry.times" :key="active[i].driver">{{ Number.isFinite(time) ? formatBenchmarkTime(time) : 'N/A' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>
      <details name="database-evidence">
        <summary>Go &amp; SQL</summary>
        <p v-if="revision">Benchmark runner revision <a :href="`https://github.com/goforj/orm/tree/${revision}`"><code>{{ revision.slice(0, 12) }}</code></a>.</p>
        <p v-if="reproduceCommand">At this revision, run <code>{{ reproduceCommand }}</code>.</p>
        <p>The Go examples come from the benchmarked revision. A separate, untimed run captured the SQL for each client on the same database engine.</p>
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
      <PerformanceBooleanCount v-if="booleanCount" :key="id + environment" :diagnostic="booleanCount" />
      <slot />
    </div>
    <footer v-if="!comparison || missing.length">
      <p v-if="!comparison">{{ note }} <span v-if="!columns" class="bench-scale-note">Time and throughput use logarithmic axes (each interval is 10×). Allocations and bytes use linear axes from zero. {{ http ? 'Rates describe serial handler dispatch, not a concurrent HTTP load test.' : 'Rates are calculated from time per operation, not a concurrent load test.' }} {{ sampleCount ? `Time is the median of ${sampleCount} run averages. Whiskers show the range across runs.` : 'Repeated-run samples are unavailable for these per-operation averages.' }}</span></p>
      <p v-if="!comparison && environment" class="bench-environment">{{ environment }}</p>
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
.bench-evidence { border-top:1px solid var(--gf-line); margin-top:6px; }
.bench-evidence p { margin:6px 0; font-size:12px; line-height:1.5; color:var(--gf-ink-2); }
.bench-evidence .bench-environment { font:11px/1.6 var(--gf-font-mono); overflow-wrap:anywhere; }
.bench-evidence .bench-caution { display:flex; flex-wrap:wrap; column-gap:.35em; margin:10px 0 2px; }
.bench-evidence :deep(details) { margin:0; padding:0; border:0; background:none; }
.bench-evidence :deep(summary) { margin:0; padding:8px 0; cursor:pointer; color:var(--gf-nav); font:550 12px/1.5 var(--gf-font-body); }
.bench-evidence :deep(summary:hover) { text-decoration:underline; text-underline-offset:3px; }
/* Use native disclosures with a shared row of labels and full-width content below. */
@supports selector(details::details-content) {
  .bench-evidence { display:flex; flex-wrap:wrap; column-gap:22px; }
  .bench-caution { flex-basis:100%; }
  .bench-evidence :deep(> details) { display:contents; }
  .bench-evidence :deep(> details::details-content) { order:1; flex-basis:100%; min-width:0; }
  .bench-evidence :deep(> details:not([open])::details-content) { display:none; }
  @container benchmark-chart (width < 475px) {
    .bench-evidence { column-gap:0; }
    .bench-evidence :deep(> details > summary) { flex-basis:50%; padding-block:13px; }
  }
}
.bench-rounds { overflow:auto; max-height:24rem; }
.bench-rounds table { display:table; width:100%; margin:0; border-collapse:separate; border-spacing:0; }
.bench-rounds :is(th,td) { white-space:nowrap; border:0; border-bottom:1px solid var(--gf-line); padding:6px 9px; font:12px var(--gf-font-mono); text-align:right; text-transform:none; letter-spacing:normal; }
.bench-rounds th { background:var(--gf-ground); position:sticky; left:0; }
.bench-rounds thead th { top:0; left:auto; z-index:1; font:600 12px var(--gf-font-body); }
.bench-rounds thead th:first-child { left:0; z-index:2; }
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
