import assert from 'node:assert/strict'

export const databaseScenarios = ['point_read', 'range_read', 'update', 'mixed']
export const databaseDrivers = ['mysql', 'postgres', 'sqlite']
export const databaseSampleCount = 7
export const databaseHarnessFiles = ['database_test.go', 'database-results.mjs', 'go.mod', 'go.sum', 'run.mjs']

export function parseDatabaseSamples(output) {
  const samples = output.split('\n').filter(line => line.startsWith('BenchmarkDatabase/')).map(line => {
    const match = line.match(/^BenchmarkDatabase\/(\w+)\/(\w+)(?:-\d+)?\s+(\d+)\s+([\d.]+) ns\/op\s+([\d.]+) B\/op\s+([\d.]+) allocs\/op\s*$/)
    assert.ok(match, `unexpected database benchmark output: ${line}`)
    const [, scenario, driver, iterations, nsOp, bytesOp, allocsOp] = match
    const row = {
      family: 'database', scenario, driver, iterations: Number(iterations),
      ns_op: Number(nsOp), bytes_op: Number(bytesOp), allocs_op: Number(allocsOp)
    }
    assert.ok(Number.isSafeInteger(row.iterations) && row.iterations > 0, `invalid iteration count: ${scenario}/${driver}`)
    assert.ok(Number.isFinite(row.ns_op) && row.ns_op > 0, `invalid latency: ${scenario}/${driver}`)
    assert.ok(Number.isFinite(row.bytes_op) && Number.isFinite(row.allocs_op), `invalid allocations: ${scenario}/${driver}`)
    return row
  })
  assert.equal(samples.length, databaseScenarios.length * databaseDrivers.length * databaseSampleCount)
  for (const scenario of databaseScenarios) {
    for (const driver of databaseDrivers) {
      const rows = samples.filter(row => row.scenario === scenario && row.driver === driver)
      assert.equal(rows.length, databaseSampleCount, `${scenario}/${driver} samples`)
    }
  }
  return samples
}
