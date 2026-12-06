<script setup>
import { computed, ref } from 'vue'
import data from '../../data/observability-overhead.json'
import rawResults from '../../../../benchmarks/observability/results.txt?url'
import { formatBenchmarkTime } from './performance-measurements.mjs'

const mode = ref('metrics')
const steadyModes = [
  { id: 'metrics', label: 'Metrics only', shortLabel: 'Metrics only' },
  { id: 'idle', label: 'Metrics + idle Lighthouse', shortLabel: 'Idle Lighthouse' },
]
const options = [
  steadyModes[0],
  { id: 'tracing', label: 'Tracing only', shortLabel: 'Tracing only' },
  steadyModes[1],
  { id: 'capture', label: 'Capture every execution', shortLabel: 'Full capture' },
]
const workloads = [
  { id: 'mixed', name: 'API request with cache and database', operation: 'Return JSON over a reused loopback connection after a cache hit and a SQLite query' },
  { id: 'http', name: 'HTTP', operation: 'Return a small JSON response' },
  { id: 'database', name: 'Database', operation: 'Read one SQLite row by primary key' },
  { id: 'cache', name: 'Cache', operation: 'Read a value from the in-memory cache' },
  { id: 'storage', name: 'Storage', operation: 'Read a small object from memory' },
  { id: 'events', name: 'Events', operation: 'Publish and deliver to an in-process subscriber' },
  { id: 'queue', name: 'Queue', operation: 'Dispatch and finish a synchronous job' },
  { id: 'scheduler', name: 'Scheduler', operation: 'Trigger and finish a scheduled callable' },
  { id: 'auth', name: 'Auth', operation: 'Verify a password and create a session' },
  { id: 'mail', name: 'Mail', operation: 'Send a message through the local log driver' },
]
const number = new Intl.NumberFormat('en-US')
const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' })
const median = values => [...values].sort((first, second) => first - second)[Math.floor(values.length / 2)]
const samples = Object.fromEntries(['off', ...options.map(option => option.id)].map(id => [
  id, data.measured.filter(run => run.mode === id),
]))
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
    }]
  })),
]))
const selection = computed(() => options.find(option => option.id === mode.value))
const summary = results.mixed
const columns = [{ id: 'off', label: 'Off' }, ...steadyModes]
const summaryScale = Math.max(...columns.map(({ id }) => summary[id].ns))
const rows = computed(() => workloads.map(workload => {
  const { off, [mode.value]: after } = results[workload.id]
  return { ...workload, off, after, added: after.ns - off.ns }
}))
const signedTime = ns => ns === 0 ? '0 ns' : `${ns > 0 ? '+' : '−'}${formatBenchmarkTime(Math.abs(ns))}`
const metadata = data.metadata
</script>

<template>
  <div class="telemetry-cost">
    <div class="telemetry-summary">
      <div class="telemetry-summary-title">
        <h3>{{ workloads[0].name }}</h3>
        <span>Median time over loopback HTTP · OTLP export off</span>
      </div>
      <div class="telemetry-summary-values">
        <div v-for="column in columns" :key="column.id" :class="{ 'telemetry-on': column.id !== 'off' }">
          <span>{{ column.label }}</span>
          <strong>{{ formatBenchmarkTime(summary[column.id].ns) }}</strong>
          <span>{{ column.id === 'off' ? 'Baseline' : `${signedTime(summary[column.id].ns - summary.off.ns)} vs. off` }}</span>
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

    <div class="telemetry-modes" role="group" aria-label="Compare against telemetry off">
      <button
        v-for="option in options"
        :key="option.id"
        :aria-pressed="mode === option.id"
        aria-controls="telemetry-cost-results"
        type="button"
        @click="mode = option.id"
      >{{ option.label }}</button>
    </div>

    <p class="telemetry-mode-note">
      <template v-if="mode === 'metrics'">Includes the App's usual counters, histograms, gauges, and label lookups. On the fastest operations, a few hundred nanoseconds can be a large percentage.</template>
      <template v-else-if="mode === 'tracing'">Records OpenTelemetry spans for every execution, with metrics, OTLP export, and Lighthouse capture off.</template>
      <template v-else-if="mode === 'idle'">Metrics continue recording while Lighthouse's capture gate waits for an active Inspect subscriber.</template>
      <template v-else>This test records every execution on top of metrics. The standalone resource benchmarks include starting the trace and retaining the completed record in memory.</template>
    </p>

    <table id="telemetry-cost-results" class="telemetry-table" aria-label="Before and after latency and allocations per operation">
      <thead>
        <tr><th scope="col">Workload</th><th scope="col">Off</th><th scope="col">{{ selection.label }}</th><th scope="col">Time difference</th></tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.id">
          <th scope="row"><strong>{{ row.name }}</strong><small>{{ row.operation }}</small></th>
          <td>
            <span class="telemetry-mobile-label" aria-hidden="true">Off</span>
            <strong>{{ formatBenchmarkTime(row.off.ns) }}</strong><small>{{ number.format(row.off.bytes) }} B/op</small>
          </td>
          <td>
            <span class="telemetry-mobile-label" aria-hidden="true">{{ selection.shortLabel }}</span>
            <strong>{{ formatBenchmarkTime(row.after.ns) }}</strong><small>{{ number.format(row.after.bytes) }} B/op</small>
          </td>
          <td>
            <span class="telemetry-mobile-label" aria-hidden="true">Time difference</span>
            <strong>{{ signedTime(row.added) }}</strong><small>{{ percent.format(row.added / row.off.ns) }}</small>
          </td>
        </tr>
      </tbody>
    </table>

    <div class="telemetry-method">
      <p>Each value is the median of {{ metadata.rounds }} runs. B/op counts allocated bytes per operation. Small differences can fall within run-to-run variation. Off disables metrics and span recording. The capture test retains 128 recent executions. The fixture uses local drivers and a discard sink for application logs. Scraping and OTLP export are separate workloads.</p>
      <p>GoForj {{ metadata.frameworkVersion }} · {{ metadata.goVersion }} · {{ metadata.cpu }} · GOMAXPROCS={{ metadata.gomaxprocs }} · {{ metadata.rounds }} × {{ metadata.benchmarkTime }} per workload · {{ metadata.capturedAt.slice(0, 10) }} UTC</p>
      <p>Configure metrics per primitive, OpenTelemetry span sampling, and Lighthouse detail capture in the App environment. <a href="/reference/env-vars#metrics-and-runtime-ports">Telemetry settings ↗</a></p>
      <div class="telemetry-source">
        <a :href="rawResults" download="goforj-observability-benchmarks.txt">Download raw measurements ↓</a>
        <a href="https://github.com/goforj/docs/tree/main/benchmarks/observability">Benchmark source and reproduction ↗</a>
      </div>
    </div>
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
.telemetry-summary-title > span,
.telemetry-summary-values span,
.telemetry-table small,
.telemetry-mobile-label { color: var(--gf-ink-2); font-size: 12px; }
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
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 14px 24px;
}
.telemetry-modes button {
  border: 1px solid var(--gf-line-strong);
  border-radius: 6px;
  padding: 7px 12px;
  color: var(--gf-ink);
  font-size: 13px;
  font-weight: 600;
}
.telemetry-modes button:hover { border-color: var(--gf-accent-hi); }
.telemetry-modes button[aria-pressed='true'] {
  color: var(--gf-accent-hi);
  background: var(--gf-accent-soft);
  border-color: var(--gf-accent-hi);
}
.telemetry-cost .telemetry-mode-note {
  font-size: 12px;
  margin: -4px 24px 14px;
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
.telemetry-cost .telemetry-table :is(th, td) {
  background: transparent;
  border: 0;
  border-block: 1px solid var(--gf-line);
  padding: 8px 14px;
  text-align: left;
}
.telemetry-cost .telemetry-table tr { background: var(--gf-ground); }
.telemetry-cost .telemetry-table thead th:first-child { width: 40%; }
.telemetry-cost .telemetry-table :is(th, td):first-child { padding-left: 24px; }
.telemetry-cost .telemetry-table thead th { font-size: 12px; color: var(--gf-ink-2); }
.telemetry-cost .telemetry-table tbody th { text-transform: none; letter-spacing: normal; }
.telemetry-cost .telemetry-table tbody tr:first-child { background: var(--gf-ground-alt); }
.telemetry-table strong, .telemetry-table small { display: block; line-height: 1.45; }
.telemetry-table strong { color: var(--gf-ink); font-size: 14px; }
.telemetry-mobile-label { display: none; }
.telemetry-method { padding: 14px 24px 20px; }
.telemetry-cost .telemetry-method p { font-size: 12px; margin: 0 0 8px; }
.telemetry-source { display: flex; flex-wrap: wrap; gap: 8px 20px; font-size: 12px; }
@media (max-width: 720px) {
  .telemetry-summary { padding: 14px; }
  .telemetry-summary-values { column-gap: 8px; }
  .telemetry-counter, .telemetry-modes, .telemetry-method { padding-inline: 14px; }
  .telemetry-cost .telemetry-mode-note { margin-inline: 14px; }
  .telemetry-modes button { padding-inline: 8px; }
  .telemetry-cost .telemetry-table,
  .telemetry-cost .telemetry-table tbody { display: block; }
  .telemetry-cost .telemetry-table thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .telemetry-cost .telemetry-table tr {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    row-gap: 6px;
    padding: 8px 10px;
    border-top: 1px solid var(--gf-line);
  }
  .telemetry-cost .telemetry-table :is(th, td) { padding: 0 4px; border: 0; }
  .telemetry-cost .telemetry-table tbody tr th:first-child { width: auto; grid-column: 1 / -1; padding-left: 4px; }
  .telemetry-table strong { font-size: 13px; }
  .telemetry-table small, .telemetry-mobile-label { font-size: 10px; }
  .telemetry-mobile-label { display: block; line-height: 1.45; }
}
</style>
