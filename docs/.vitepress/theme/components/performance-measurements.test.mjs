import test from 'node:test'
import assert from 'node:assert/strict'
import { metricValue, measurementAxis } from './performance-measurements.mjs'

test('driver throughput is the reciprocal of the recorded nanoseconds per operation', () => {
  assert.equal(metricValue({ value: 100 }, 'ops'), 10_000_000)
  assert.equal(metricValue({ value: 70 }, 'time'), 70)
})

test('HTTP retains its measured throughput, including zero, instead of recomputing it', () => {
  assert.equal(metricValue({ value: 100, throughput: 123 }, 'ops'), 123)
  assert.equal(metricValue({ value: 100, throughput: 0 }, 'ops'), 0)
})

test('allocation metrics retain fractional measurements', () => {
  assert.equal(metricValue({ allocs: 630.1, bytes: 45419.3 }, 'allocs'), 630.1)
  assert.equal(metricValue({ allocs: 630.1, bytes: 45419.3 }, 'bytes'), 45419.3)
})

test('equal multiplicative differences occupy equal distances on a logarithmic axis', () => {
  const axis = measurementAxis([10, 100, 1000], true)
  assert.deepEqual(axis.ticks, [10, 100, 1000])
  assert.equal(axis.position(10), 0)
  assert.equal(axis.position(100), 50)
  assert.equal(axis.position(1000), 100)
})

test('identical positive results still get a usable logarithmic range', () => {
  const axis = measurementAxis([100, 100], true)
  assert.deepEqual(axis.ticks, [100, 1000])
  assert.equal(axis.position(100), 0)
})

test('linear scales start at zero and do not clip observed samples', () => {
  const axis = measurementAxis([115769, 117923, 119636], false)
  assert.equal(axis.ticks[0], 0)
  assert.equal(axis.position(0), 0)
  assert.ok(axis.ticks.at(-1) >= 119636)
  assert.ok(axis.position(119636) <= 100)
})

test('all-zero allocation results have a finite axis and zero-length bars', () => {
  const axis = measurementAxis([0, 0, 0], false)
  assert.equal(axis.ticks.at(-1), 1)
  assert.ok(axis.ticks.every(Number.isFinite))
  assert.equal(axis.position(0), 0)
})

// The SFC is compiled for these checks so its real computed state drives the rendered controls.
async function renderWorkloadTabs(group, selected) {
  const { readFileSync } = await import('node:fs')
  const { parse, compileScript } = await import('@vue/compiler-sfc')
  const Vue = await import('vue')
  const { renderToString } = await import('@vue/server-renderer')
  const chartHelpers = await import('../../../../benchmarks/models/charts.mjs')
  const source = readFileSync(new URL('./PerformanceWorkloadTabs.vue', import.meta.url), 'utf8')
  const { descriptor } = parse(source)
  const compiled = compileScript(descriptor, { id: 'workload-tabs-test', inlineTemplate: true })
  const code = compiled.content
    .replace(/import \{([^}]+)\} from ['"]vue['"]/g, (_, names) => `const {${names.replace(/ as /g, ': ')}} = Vue`)
    .replace(/import PerformanceChart from [^\n]+/, '')
    .replace(/import \{([^}]+)\} from [^\n]+charts.mjs['"]/, (_, names) => `const {${names}} = chartHelpers`)
    .replace('export default', 'return')
  const Chart = Vue.defineComponent({
    inheritAttrs: false,
    props: ['source', 'reproduce', 'reproduceCommand', 'revision', 'rows', 'environment'],
    setup: props => () => Vue.h('article', { 'data-chart': JSON.stringify(props) }),
  })
  const Component = new Function('Vue', 'PerformanceChart', 'chartHelpers', code)(Vue, Chart, chartHelpers)
  return renderToString(Vue.h(Component, { group, selected, source: group.source, reproduce: group.reproduce }))
}

test('SQLite renders an accessible driver switch and only the selected driver workloads and sources', async () => {
  const { default: snapshot } = await import('../../../../benchmarks/models/results.json', { with: { type: 'json' } })
  const { default: sqlite } = await import('../../../../benchmarks/models/sqlite.json', { with: { type: 'json' } })
  const { modelGroup } = await import('../../../../benchmarks/models/charts.mjs')
  const group = modelGroup(snapshot, 'logo', sqlite)
  for (const driver of ['sqlite', 'sqlite3']) {
    const html = await renderWorkloadTabs(group, `database-${driver}-insert`)
    const anchors = [...html.matchAll(/<span [^>]*class="bench-workload-anchor"[^>]*>/g)]
    assert.equal(anchors.length, group.charts.length)
    for (const [anchor] of anchors) assert.match(anchor, /\sinert(?:[=>\s])/)
    assert.match(html, /role="group" aria-label="SQLite driver"/)
    assert.match(html, new RegExp(`aria-pressed="true">${group.sqliteDrivers[driver]}`))
    assert.equal([...html.matchAll(/role="tab"/g)].length, 9)
    assert.equal([...html.matchAll(/role="tab"[^>]*aria-selected="true"/g)].length, 1)
    assert.match(html, new RegExp(`id="bench-tab-database-${driver}-insert"`))
    assert.doesNotMatch(html, new RegExp(`id="bench-tab-database-${driver === 'sqlite' ? 'sqlite3' : 'sqlite'}-`))
    assert.match(html, /Same driver for all six clients/)
    assert.match(html, /benchmarks\/models\/sqlite.json/)
    assert.match(html, new RegExp(sqlite.revision))
    assert.match(html, /go -C benchmarks run .\/cmd\/bench models --sqlite/)
    assert.doesNotMatch(html, /benchmarks\/models\/results.json/)
  }
  const network = await renderWorkloadTabs(group, 'database-postgres-insert')
  assert.doesNotMatch(network, /aria-label="SQLite driver"/)
  assert.match(network, /benchmarks\/models\/results.json/)
  assert.doesNotMatch(network, /benchmarks\/models\/sqlite.json/)
})
