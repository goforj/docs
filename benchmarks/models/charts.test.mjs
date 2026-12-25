import assert from 'node:assert/strict'
import test from 'node:test'
import snapshot from './results.json' with { type: 'json' }
import { databaseAnchor, modelGroup } from './charts.mjs'

const databases = { postgres: 'PostgreSQL', mysql: 'MySQL', mariadb: 'MariaDB', sqlite: 'SQLite' }

test('the page links to the measured ORM revision and exposes the same operations on all four databases', () => {
  assert.match(snapshot.revision, /^[0-9a-f]{40}$/)
  const group = modelGroup(snapshot, 'orm-logo.webp')
  assert.equal(group.id, 'database')
  assert.equal(group.label, 'Database')
  assert.equal(group.logo, 'orm-logo.webp')
  assert.equal(group.reproduce, `https://github.com/goforj/orm/tree/${snapshot.revision}/benchmarks/models`)
  assert.equal(new Set(group.charts.map(c => c.id)).size, 36)
  assert.deepEqual(group.databases, databases)
  assert.match(snapshot.mysql.engine, /^8[.]4[.]\d+$/)
  assert.match(snapshot.mariadb.engine, /^11[.]8[.]\d+-MariaDB/)
  for (const database of Object.keys(databases)) {
    assert.equal(snapshot.postgres.fingerprint, snapshot[database].fingerprint)
    assert.deepEqual(snapshot.postgres.versions, snapshot[database].versions)
    assert.deepEqual(group.charts.filter(c => c.database === database).map(c => c.key),
      ['find', 'list', 'related', 'nested', 'count', 'insert', 'update', 'delete', 'mixed'])
  }
})

for (const database of Object.keys(databases)) {
  test(database + ' shows the median and range from all eight runs', () => {
    const data = snapshot[database]
    assert.equal(data.database, database)
    assert.equal(data.runs.length, 32)
    assert.equal(data.iterations, 1000)
    for (const chart of modelGroup(snapshot).charts.filter(c => c.database === database)) {
      assert.equal(chart.id, `database-${database}-${chart.key}`)
      assert.deepEqual(chart.columns.map(column => column.id), ['time', 'ops', 'allocs', 'bytes'])
      assert.ok(chart.environment.includes(databases[database] + ' ' + (database === 'sqlite' ? data.sqlite : data.engine.split('-')[0])))
      assert.match(data.versions.laravel, /^v[0-9]+[.]/)
      assert.ok(chart.environment.includes('Laravel Go ' + data.versions.laravel))
      assert.equal(chart.rows.find(row => row.driver === 'laravel').label, 'Laravel Go')
      assert.deepEqual(chart.rows.map(r => r.driver), ['raw', 'orm', 'gorm', 'laravel'])
      for (const row of chart.rows) {
        assert.equal(row.kind, database === 'sqlite' ? 'process' : 'loopback')
        const runs = data.runs.filter(r => r.client === row.driver)
        assert.deepEqual(runs.map(r => r.round), [0, 1, 2, 3, 4, 5, 6, 7])
        const samples = runs.map(r => r.results[chart.key].ns / data.iterations).sort((a, b) => a - b)
        assert.ok(samples.every(n => Number.isFinite(n) && n > 0))
        assert.deepEqual(row.latencySamples, samples)
        assert.equal(row.value, (samples[3] + samples[4]) / 2)
        for (const metric of ['allocs', 'bytes']) {
          const values = runs.map(r => r.results[chart.key][metric] / data.iterations).sort((a, b) => a - b)
          assert.ok(values.every(n => Number.isFinite(n) && n > 0))
          assert.deepEqual(row[metric + 'Samples'], values)
          assert.equal(row[metric], (values[3] + values[4]) / 2)
        }
        assert.deepEqual(row.throughputSamples, samples.map(ns => 1e9 / ns))
      }
    }
  })
}

test('old performance links open the corresponding database workload', () => {
  const ids = new Set(modelGroup(snapshot).charts.map(chart => '#bench-' + chart.id))
  assert.equal(databaseAnchor('#bench-models'), '#bench-database')
  assert.equal(databaseAnchor('#bench-http'), '#bench-http')
  for (const id of ids) {
    assert.equal(databaseAnchor(id), id)
    assert.equal(databaseAnchor(id.replace('database', 'models')), id)
  }
  for (const [old, key] of Object.entries({ point_read: 'find', range_read: 'list', update: 'update', mixed: 'mixed' })) {
    const target = databaseAnchor('#bench-database-' + old)
    assert.equal(target, '#bench-database-postgres-' + key)
    assert.ok(ids.has(target))
  }
})
