<script setup>
import { computed } from 'vue'
import { compareBenchmark, formatBenchmarkBytes, intervalLabel } from './performance-comparisons.mjs'
import { formatBenchmarkTime } from './performance-measurements.mjs'

const props = defineProps({ diagnostic: { type: Object, required: true } })
const number = value => Number(value.toFixed(2)).toLocaleString('en-US')
const pairs = computed(() => ['orm', 'raw'].map(driver => {
  const bound = props.diagnostic.rows.find(row => row.driver === driver)
  const fixed = props.diagnostic.rows.find(row => row.driver === driver + '-fixed')
  return { label: driver === 'orm' ? 'GoForj ORM' : 'Raw SQL', ...compareBenchmark(fixed, bound, 'time') }
}))
</script>

<template>
  <details name="database-evidence">
    <summary>Bound and fixed filters</summary>
    <p>GoForj ORM uses <code>p.Published.Eq(true)</code> in the main chart. It sends a parameter. If a query always selects published posts, <code>orm.IsTrue(p.Published)</code> puts a fixed value in the SQL. Use <code>Eq(value)</code> for runtime input.</p>
    <p>We ran these four queries separately after the six-client comparison. Each counts the same 1,000 published posts. The table shows medians of {{ diagnostic.rows[0].rounds.length }} run averages, with {{ number(diagnostic.iterations) }} operations per query per run. Memory covers only the Go client and driver heap.</p>
    <div class="bench-boolean-scroll bench-boolean-summary" tabindex="0" role="region" aria-label="Bound and fixed filter medians">
      <table>
        <thead><tr>
          <th scope="col">Query</th>
          <th scope="col">Time / op</th>
          <th scope="col">Allocs / op</th>
          <th scope="col">Bytes / op</th>
        </tr></thead>
        <tbody><tr v-for="row in diagnostic.rows" :key="row.driver">
          <th scope="row">{{ row.label }}</th>
          <td>{{ formatBenchmarkTime(row.value) }}</td>
          <td>{{ number(row.allocs) }}</td>
          <td>{{ formatBenchmarkBytes(row.bytes) }}</td>
        </tr></tbody>
      </table>
    </div>
    <p>We compare the fixed filter with the bound filter in each round. A negative change means the fixed filter took less time. The paired change uses the geometric mean of the time ratios. If the 95% confidence interval includes zero, the direction is uncertain.</p>
    <p v-for="pair in pairs" :key="pair.label">
      <strong>{{ pair.label }} · fixed vs bound</strong> · {{ intervalLabel(pair) }}
    </p>
    <div class="bench-boolean-grid">
      <section v-for="row in diagnostic.rows" :key="row.driver" class="bench-boolean-arm">
        <h3>{{ row.label }}</h3>
        <pre tabindex="0" :aria-label="`${row.label} captured SQL`"><code>{{ row.statement }}</code></pre>
        <details>
          <summary>Measurements by round</summary>
          <p>We captured the SQL outside the timer. The four queries run one at a time and rotate positions each round. Each query warms up for 32 operations before timing. Other work on the host can affect several rounds in a row.</p>
          <div class="bench-boolean-scroll" tabindex="0" role="region" :aria-label="`${row.label} measurements by round`">
            <table>
              <thead><tr>
                <th scope="col">Round</th><th scope="col">Position</th><th scope="col">Time / op</th><th scope="col">Allocs / op</th><th scope="col">Bytes / op</th>
              </tr></thead>
              <tbody><tr v-for="round in row.rounds" :key="round.round">
                <th scope="row">{{ round.round + 1 }}</th>
                <td>{{ round.position + 1 }}</td>
                <td>{{ formatBenchmarkTime(round.time) }}</td>
                <td>{{ number(round.allocs) }}</td>
                <td>{{ formatBenchmarkBytes(round.bytes) }}</td>
              </tr></tbody>
            </table>
          </div>
        </details>
      </section>
    </div>
  </details>
</template>

<style scoped>
.bench-boolean-scroll { overflow:auto; max-height:24rem; }
.bench-boolean-scroll:focus-visible { outline:2px solid var(--gf-nav); outline-offset:-2px; }
.bench-boolean-scroll table { display:table; width:100%; margin:0; border-collapse:separate; border-spacing:0; }
.bench-boolean-scroll :is(th, td) { white-space:nowrap; border:0; border-bottom:1px solid var(--gf-line); padding:6px 9px; font:12px var(--gf-font-mono); text-align:right; text-transform:none; letter-spacing:normal; }
.bench-boolean-scroll th { background:var(--gf-ground); position:sticky; }
.bench-boolean-scroll th:first-child { text-align:left; left:0; }
.bench-boolean-scroll thead th { top:0; z-index:1; font:600 12px var(--gf-font-body); }
.bench-boolean-scroll thead th:first-child { z-index:2; }
details > p { margin:6px 0; font-size:12px; line-height:1.5; color:var(--gf-ink-2); }
.bench-boolean-grid { display:grid; align-items:start; gap:12px; margin-top:12px; }
@container benchmark-chart (width >= 780px) {
  .bench-boolean-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
}
@container benchmark-chart (width >= 1580px) {
  .bench-boolean-grid { grid-template-columns:repeat(4,minmax(0,1fr)); }
}
.bench-boolean-arm { min-width:0; border:1px solid var(--gf-line); padding:12px; }
.bench-boolean-arm h3 { margin:0 0 6px; font-size:14px; }
.bench-boolean-arm pre { max-width:100%; overflow:auto; background:var(--gf-code-chrome); padding:12px; font-size:11px; line-height:1.5; }
.bench-boolean-arm pre code { white-space:pre-wrap; overflow-wrap:anywhere; }
.bench-boolean-arm pre:focus-visible { outline:2px solid var(--gf-nav); outline-offset:-2px; }
@media (max-width:520px) {
  .bench-boolean-summary :is(th, td) { padding-inline:3px; font-size:11px; }
  .bench-boolean-summary th { white-space:normal; }
}
</style>
