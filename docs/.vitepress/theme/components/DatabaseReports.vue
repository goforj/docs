<script setup>
import { computed, ref } from 'vue'
import extended from '../../../../benchmarks/models/extended.json'
import alternatives from '../../../../benchmarks/models/alternatives.json'
import history from '../../../../benchmarks/models/history.json'
import { releaseRows, scenarios } from '../../../../benchmarks/models/reports.mjs'
import { formatBenchmarkTime } from './performance-measurements.mjs'
import { formatBenchmarkBytes } from './performance-comparisons.mjs'

const reports = { extended, alternatives }
const selected = ref('extended')
const report = computed(() => reports[selected.value])
const env = computed(() => report.value.environment)
const versions = computed(() => selected.value === 'extended'
  ? [`ormgen ${env.value.ormgen}`, `sqlc ${env.value.sqlc}`]
  : [`sqlx ${env.value.sqlx}`, `Bob ${env.value.bob}`, `XORM ${env.value.xorm}`])
const cases = computed(() => scenarios(report.value))
const index = ref(0)
const scenario = computed(() => cases.value[index.value])
const releaseCase = ref('Dispatch/lookup')
const count = n => n.toLocaleString('en-US', { maximumFractionDigits: 1 })
</script>

<template>
  <details class="db-report">
    <summary>More SQLite benchmarks · batch writes, relationships, concurrency and read APIs</summary>
    <div class="db-body">
      <div class="db-options">
        <label>Suite
          <select v-model="selected" @change="index = 0">
            <option value="extended">Models, named SQL and sqlc</option>
            <option value="alternatives">SQLite read APIs</option>
          </select>
        </label>
        <label>Workload
          <select v-model="index">
            <option v-for="(item, i) in cases" :key="item.key" :value="i">{{ item.label }}</option>
          </select>
        </label>
      </div>
      <p>These runs use a local SQLite file with WAL and synchronous NORMAL. Compare clients within this table. The main SQLite chart runs in memory.</p>
      <p v-if="scenario.pool">Throughput counts completed operations across {{ scenario.rows[0].workers }} workers. P95 measures individual operations including time waiting for a connection.</p>
      <p v-else-if="scenario.batch">Each operation writes a whole batch. GoForj ORM uses its batch API. The SQL clients share a query strategy, including JSON encoding for inserts and upserts.</p>
      <p v-else-if="selected === 'alternatives'">All five clients read the same blog fixture. Bob uses its query builder and struct mapper. SQL and sqlx use handwritten queries.</p>
      <p v-else>Each client loads the same records. GoForj ORM uses model relationships. The SQL clients assemble related rows in Go.</p>
      <div class="db-scroll">
        <table>
          <thead><tr><th>Client</th><th v-if="!scenario.pool">Mean time</th><th>P95</th><th>{{ scenario.batch ? 'Batches/s' : 'Ops/s' }}</th><th v-if="scenario.batch">Rows/s</th></tr></thead>
          <tbody>
            <tr v-for="row in scenario.rows" :key="row.client">
              <th scope="row">{{ row.label }}</th>
              <td v-if="!scenario.pool" data-label="Mean time">{{ formatBenchmarkTime(row.ns_per_op) }}</td>
              <td data-label="P95">{{ formatBenchmarkTime(row.p95_ns) }}</td>
              <td :data-label="scenario.batch ? 'Batches/s' : 'Ops/s'">{{ count(row.throughput_ops_s) }}</td>
              <td v-if="scenario.batch" data-label="Rows/s">{{ count(row.batch_size * row.throughput_ops_s) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>{{ report.generated_at.slice(0, 10) }} UTC · {{ env.go }} · {{ env.goos }}/{{ env.goarch }} · SQLite {{ env.sqlite_version }} · {{ env.samples }} runs · {{ count(scenario.rows[0].operations) }} operations per client</p>
      <p>GoForj ORM {{ env.orm }} · {{ versions.join(' · ') }}</p>
      <p><a :href="`https://github.com/goforj/orm/tree/${report.revision}/benchmarks/models/${selected}`">Reproduce ↗</a> · <a :href="`https://github.com/goforj/docs/blob/main/benchmarks/models/${selected}.json`">Measurements and methodology ↗</a></p>
    </div>
  </details>
  <details class="db-report">
    <summary>GoForj ORM release history · client overhead</summary>
    <div class="db-body">
      <label>Workload
        <select v-model="releaseCase">
          <option v-for="name in Object.keys(history.series)" :key="name">{{ name }}</option>
        </select>
      </label>
      <p>Both releases use the same in-memory driver and harness. Medians cover query construction and Go result handling. They exclude database execution, networking and disk I/O.</p>
      <div class="db-scroll">
        <table>
          <thead><tr><th>Release</th><th>Time/op</th><th>Allocs/op</th><th>Bytes/op</th></tr></thead>
          <tbody><tr v-for="row in releaseRows(history, releaseCase)" :key="row.revision">
            <th scope="row"><a :href="`https://github.com/goforj/orm/tree/${row.revision}`">{{ row.version }}</a></th>
            <td data-label="Time/op">{{ formatBenchmarkTime(row.medians[0]) }}</td><td data-label="Allocs/op">{{ count(row.medians[2]) }}</td><td data-label="Bytes/op">{{ formatBenchmarkBytes(row.medians[1]) }}</td>
          </tr></tbody>
        </table>
      </div>
      <p>{{ history.toolchain }} · {{ history.settings }} · <a href="https://github.com/goforj/docs/blob/main/benchmarks/models/history.json">Paired samples ↗</a></p>
    </div>
  </details>
</template>

<style scoped>
.db-report { border-top:1px solid var(--gf-line); font:13px var(--gf-font-body); color:var(--gf-ink); }
summary { cursor:pointer; padding:14px 22px; font-weight:600; }
.db-body { padding:0 22px 14px; }
.db-options { display:flex; flex-wrap:wrap; gap:12px; }
label { display:flex; align-items:center; flex-wrap:wrap; gap:6px; min-width:0; font-size:12px; }
select { max-width:100%; color:var(--gf-ink); background:var(--gf-code-chrome); border:1px solid var(--gf-line); padding:6px; font:inherit; }
.db-body p { margin:10px 0; font-size:12px; color:var(--gf-ink-2); line-height:1.55; }
.db-scroll { overflow-x:auto; }
.db-scroll table { width:100%; display:table; margin:0; border-collapse:collapse; }
.db-scroll :is(th, td) { white-space:nowrap; border:0; border-bottom:1px solid var(--gf-line); text-align:right; padding:7px 8px; font:12px var(--gf-font-mono); }
.db-scroll th:first-child { text-align:left; }
.db-scroll tbody th { text-transform:none; letter-spacing:normal; }
.db-scroll th { font-family:var(--gf-font-body); font-weight:600; }
.db-body a { color:var(--gf-nav); }
@media(max-width:600px) {
  summary, .db-body { padding-inline:12px; }
  .db-scroll thead { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
  .db-scroll :is(table, tbody) { display:block; }
  .db-scroll tr { display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); padding:8px 0; }
  .db-scroll tbody th { grid-column:1 / -1; }
  .db-scroll :is(th, td) { text-align:left; padding:4px 6px; border:0; }
  .db-scroll td::before { display:block; content:attr(data-label); font:11px var(--gf-font-body); color:var(--gf-ink-2); }
}
</style>
