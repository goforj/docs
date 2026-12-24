import assert from 'node:assert/strict'
import test from 'node:test'
import data from './results.json' with { type: 'json' }
import { verify } from './run.mjs'
import { modelGroup } from './charts.mjs'

test('every client and workload contributes eight measured samples', () => {
  verify(data)
  const group = modelGroup(data)
  assert.equal(group.charts.length, 7)
  for (const chart of group.charts) {
    assert.equal(chart.rows.length, 4)
    for (const row of chart.rows) {
      const samples = data.runs.filter(r => r.client === row.driver)
        .map(r => r.results[chart.id.slice('models-'.length)].ns / data.iterations)
        .sort((a, b) => a - b)
      assert.equal(samples.length, 8)
      assert.deepEqual(row.latencySamples, samples)
      assert.equal(row.value, (samples[3] + samples[4]) / 2)
      assert.deepEqual(row.throughputSamples, samples.map(ns => 1e9 / ns))
    }
  }
})

for (const [name, mutate] of Object.entries({
  source: d => d.fingerprint = '',
  dependencies: d => d.versions.orm = '',
  metadata: d => d.php = '',
  engine: d => d.engine = '',
  iterations: d => d.iterations--,
  missing: d => d.runs.pop(),
  round: d => d.runs[0].round++,
  duplicate: d => d.runs[1] = d.runs[0],
  workload: d => delete d.runs[0].results.list,
  duration: d => d.runs[0].results.count.ns = 0,
  relationships: d => d.runs[1].results.related.sum--,
  ids: d => d.runs[2].results.insert.sum--,
  affected: d => d.runs[3].results.delete.sum--,
  state: d => d.runs[0].results.update.state = d.runs[0].results.find.state,
})) {
  test('rejects invalid evidence: ' + name, () => {
    const copy = structuredClone(data)
    mutate(copy)
    assert.throws(() => verify(copy), assert.AssertionError)
  })
}
