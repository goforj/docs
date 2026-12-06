import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

export const frameworkVersion = 'v0.45.0'
export const wireVersion = 'v1.3.1'
export const rounds = 7
export const benchmarkTime = '500ms'
export const modes = ['off', 'metrics', 'tracing', 'idle', 'capture']
export const workloads = ['http', 'database', 'cache', 'storage', 'events', 'queue', 'scheduler', 'auth', 'mail', 'mixed']
const harnessFiles = ['project.yml', 'probe_test.go.tmpl', 'run.mjs', 'measurements.mjs']

export function harnessHashes() {
  return Object.fromEntries(harnessFiles.map(file => [
    file, createHash('sha256').update(readFileSync(new URL(file, import.meta.url))).digest('hex')
  ]))
}

export function parseRuns(raw) {
  const measured = []
  const blocks = raw.trim().split(/(?=^round )/m)
  assert.equal(blocks.length, rounds * modes.length, 'recorded runs')
  for (const block of blocks) {
    const [header, ...lines] = block.trim().split('\n')
    const match = header.match(/^round (\d+) (\w+)$/)
    assert.ok(match, `unexpected run header: ${header}`)
    const [, round, mode] = match
    assert.ok(modes.includes(mode), `unknown telemetry mode: ${mode}`)
    const expected = mode === 'off' ? [...workloads, 'counter_increment'] : workloads
    const values = {}
    for (const line of lines) {
      const sample = line.match(/^BenchmarkObservability\/(\w+)(?:-\d+)?\s+(\d+)\s+(\d+(?:\.\d+)?) ns\/op\s+(\d+) B\/op\s+(\d+) allocs\/op\s*$/)
      assert.ok(sample, `unexpected benchmark row: ${line}`)
      const [, workload, iterations, ns, bytes, allocs] = sample
      assert.ok(expected.includes(workload) && !Object.hasOwn(values, workload), `invalid workload: ${workload}`)
      assert.ok(Number(iterations) > 0 && Number(ns) > 0, `invalid sample: ${workload}`)
      values[workload] = { iterations: Number(iterations), ns: Number(ns), bytes: Number(bytes), allocs: Number(allocs) }
    }
    assert.deepEqual(Object.keys(values), expected, `workloads in ${header}`)
    measured.push({ round: Number(round), mode, workloads: values })
  }
  for (let round = 1; round <= rounds; round++) {
    for (const mode of modes) {
      assert.equal(measured.filter(run => run.round === round && run.mode === mode).length, 1, `round ${round} ${mode}`)
    }
  }
  return measured
}
