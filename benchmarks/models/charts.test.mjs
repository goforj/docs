import assert from 'node:assert/strict'
import test from 'node:test'
import alternatives from './alternatives.json' with { type: 'json' }
import extended from './extended.json' with { type: 'json' }
import history from './history.json' with { type: 'json' }
import { releaseRows, scenarios } from './reports.mjs'
import snapshot from './results.json' with { type: 'json' }
import { databaseAnchor, modelGroup } from './charts.mjs'
import { benchmarkWarnings, compareBenchmark, formatBenchmarkBytes, roundTimes, sortBenchmarks } from '../../docs/.vitepress/theme/components/performance-comparisons.mjs'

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
  test(database + ' shows the median and range from all measured runs', () => {
    const data = snapshot[database]
    assert.equal(data.database, database)
    const clients = ['raw', 'orm', 'gorm', 'laravel', 'bun', 'ent']
    const rounds = [...new Set(data.runs.map(run => run.round))].sort((a, b) => a - b)
    assert.equal(data.schedule, 'workload-first-v1')
    assert.deepEqual(rounds, Array.from({ length: 24 }, (_, i) => i))
    assert.equal(data.runs.length, clients.length * rounds.length)
    assert.equal(data.iterations, 1000)
    for (const chart of modelGroup(snapshot).charts.filter(c => c.database === database)) {
      assert.equal(chart.iterations, data.iterations)
      assert.match(chart.note, /back-to-back/)
      assert.match(chart.note, /24 runs of 1,000 operations/)
      const orders = rounds.map(round => {
        const samples = data.runs.filter(run => run.round === round)
          .sort((a, b) => a.results[chart.key].position - b.results[chart.key].position)
        assert.deepEqual(samples.map(run => run.results[chart.key].position), [0, 1, 2, 3, 4, 5])
        return samples.map(run => run.client)
      })
      for (const client of clients) {
        for (let i = 0; i < clients.length; i++) {
          assert.equal(orders.filter(order => order[i] === client).length, 4)
        }
        for (const other of clients.filter(id => id !== client)) {
          assert.equal(orders.filter(order => order[order.indexOf(client) + 1] === other).length, 4)
        }
      }
      const paired = roundTimes(chart.rows)
      assert.deepEqual(paired.map(entry => entry.round), rounds)
      for (const entry of paired) {
        const measured = data.runs.filter(run => run.round === entry.round)
        assert.deepEqual(entry.times, clients.map(client =>
          measured.find(run => run.client === client).results[chart.key].ns / data.iterations))
      }
      assert.equal(chart.id, `database-${database}-${chart.key}`)
      assert.deepEqual(chart.columns.map(column => column.id), ['time', 'ops', 'allocs', 'bytes'])
      assert.ok(chart.environment.includes(databases[database] + ' ' + (database === 'sqlite' ? data.sqlite : data.engine.split('-')[0])))
      assert.match(data.versions.laravel, /^v[0-9]+[.]/)
      assert.ok(chart.environment.includes('Laravel Go ' + data.versions.laravel))
      assert.equal(chart.rows.find(row => row.driver === 'laravel').label, 'Laravel Go')
      assert.deepEqual(chart.rows.map(r => r.driver), clients)
      for (const row of chart.rows) {
        assert.ok(row.code.trim().length > 0)
        const readback = chart.key === 'insert' && row.driver === 'laravel' && ['mysql', 'mariadb'].includes(database)
        const statements = { mixed: 5, related: 2, nested: 3, insert: readback ? 2 : 1 }
        assert.equal(row.statements.length, statements[chart.key] ?? 1, chart.id + '/' + row.driver)
        assert.equal(row.kind, database === 'sqlite' ? 'process' : 'loopback')
        const runs = data.runs.filter(r => r.client === row.driver)
        assert.deepEqual(runs.map(r => r.round), rounds)
        const samples = runs.map(r => r.results[chart.key].ns / data.iterations).sort((a, b) => a - b)
        assert.ok(samples.every(n => Number.isFinite(n) && n > 0))
        assert.deepEqual(row.latencySamples, samples)
        assert.equal(row.value, (samples[Math.floor(samples.length / 2)] + samples[Math.ceil(samples.length / 2) - 1]) / 2)
        for (const metric of ['allocs', 'bytes']) {
          const values = runs.map(r => r.results[chart.key][metric] / data.iterations).sort((a, b) => a - b)
          assert.ok(values.every(n => Number.isFinite(n) && n > 0))
          assert.deepEqual(row[metric + 'Samples'], values)
          assert.equal(row[metric], (values[Math.floor(values.length / 2)] + values[Math.ceil(values.length / 2) - 1]) / 2)
        }
        assert.deepEqual(row.throughputSamples, samples.map(ns => 1e9 / ns))
      }
    }
  })
}

test('statement reuse is disclosed on MySQL and MariaDB workloads that include reads', () => {
  for (const { database, key, note } of modelGroup(snapshot, 'orm-logo.webp').charts) {
    const expected = ['mysql', 'mariadb'].includes(database) && !['insert', 'update', 'delete'].includes(key)
    assert.equal(note.includes('reuse prepared statements'), expected, database + ' ' + key)
  }
})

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


test('older and partial snapshots keep available engines and clients without inventing code or SQL', () => {
  const older = { revision: snapshot.revision, sqlite: structuredClone(snapshot.sqlite) }
  delete older.sqlite.schedule
  delete older.sqlite.statements
  assert.doesNotMatch(modelGroup(older).charts[0].note, /back-to-back/)
  older.sqlite.runs = older.sqlite.runs.filter(run => ['raw', 'orm'].includes(run.client))
  const group = modelGroup(older)
  assert.deepEqual(group.databases, { sqlite: 'SQLite' })
  assert.equal(group.charts.length, 9)
  assert.deepEqual(group.charts[0].rows.map(row => row.driver), ['raw', 'orm'])
  for (const row of group.charts[0].rows) {
    assert.equal(row.code, undefined)
    assert.equal(row.statements, undefined)
    assert.ok(row.rounds.length >= 2)
  }
})

test('model exposes extracted code, actual SQL, versions and round identifiers for all six clients', () => {
  const data = structuredClone(snapshot.sqlite)
  const raw = data.runs.find(run => run.client === 'raw')
  data.runs = ['raw', 'orm', 'gorm', 'laravel', 'bun', 'ent'].map(client => ({ ...structuredClone(raw), client }))
  data.versions.bun = 'v1.2.0'
  data.versions.ent = 'v0.14.0'
  data.statements = { bun: { find: ['SELECT * FROM posts WHERE id = ?'] } }
  const code = 'func find() { return }'
  const chart = modelGroup({ revision: snapshot.revision, sqlite: data, examples: { bun: { find: code } } }).charts[0]
  assert.deepEqual(chart.rows.map(row => row.driver), ['raw', 'orm', 'gorm', 'laravel', 'bun', 'ent'])
  const bun = chart.rows.find(row => row.driver === 'bun')
  assert.equal(bun.code, code)
  assert.deepEqual(bun.statements, data.statements.bun.find)
  assert.equal(bun.rounds[0].round, raw.round)
  assert.equal(bun.rounds[0].time, raw.results.find.ns / data.iterations)
  assert.match(chart.environment, /Bun v1.2.0/)
  assert.match(chart.environment, /Ent v0.14.0/)
})

test('round times preserve display order, pair by ID and leave gaps for missing measurements', () => {
  const rows = [
    { driver: 'orm', rounds: [{ round: 2, time: 99 }, { round: 0, time: 15 }] },
    { driver: 'raw', rounds: [{ round: 1, time: 11 }, { round: 2, time: 12 }] },
  ]
  assert.deepEqual(roundTimes(rows), [
    { round: 0, times: [15, undefined] },
    { round: 1, times: [undefined, 11] },
    { round: 2, times: [99, 12] },
  ])
  assert.deepEqual(roundTimes([{ driver: 'raw' }]), [])
})

test('paired confidence intervals match rounds rather than sorted observations', () => {
  const baseline = { driver: 'raw', value: 20, rounds: [{ round: 2, time: 40 }, { round: 0, time: 10 }, { round: 1, time: 20 }] }
  const row = { driver: 'orm', value: 40, rounds: [{ round: 0, time: 20 }, { round: 1, time: 40 }, { round: 2, time: 80 }] }
  const result = compareBenchmark(row, baseline, 'time')
  assert.equal(result.delta, 100)
  assert.equal(result.count, 3)
  assert.ok(Math.abs(result.pairedDelta - 100) < 1e-10)
  assert.ok(result.interval.every(value => Math.abs(value - 100) < 1e-10))
  assert.equal(compareBenchmark(row, row, 'time').baseline, true)
  assert.equal(compareBenchmark(row, undefined, 'time').interval, null)
})

test('paired log-ratio interval uses the small-sample Student t critical value', () => {
  const baseline = { driver: 'raw', value: 1, rounds: [{ round: 0, time: 1 }, { round: 1, time: 1 }, { round: 2, time: 1 }] }
  const row = { driver: 'orm', value: 1, rounds: [{ round: 0, time: Math.exp(-1) }, { round: 1, time: 1 }, { round: 2, time: Math.exp(1) }] }
  const result = compareBenchmark(row, baseline, 'time')
  assert.ok(Math.abs(result.pairedDelta) < 1e-10)
  assert.ok(Math.abs(result.interval[0] - 100 * Math.expm1(-4.303 / Math.sqrt(3))) < 1e-10)
  assert.ok(Math.abs(result.interval[1] - 100 * Math.expm1(4.303 / Math.sqrt(3))) < 1e-9)
})

test('unpaired, zero and invalid samples retain median deltas without false intervals', () => {
  const baseline = { driver: 'raw', value: 10, bytes: 0, rounds: [{ round: 0, time: 10, bytes: 0 }] }
  const row = { driver: 'orm', value: 20, bytes: 0, rounds: [{ round: 1, time: 20, bytes: 0 }, { round: 0, time: NaN, bytes: 0 }] }
  assert.equal(compareBenchmark(row, baseline, 'time').delta, 100)
  assert.equal(compareBenchmark(row, baseline, 'time').interval, null)
  assert.equal(compareBenchmark(row, baseline, 'bytes').delta, null)
  assert.equal(compareBenchmark(row, baseline, 'bytes').interval, null)
  assert.equal(compareBenchmark({ driver: 'old', value: 5 }, baseline, 'time').delta, -50)
})

test('spread warnings distinguish variability from overlapping measured ranges', () => {
  const baseline = { driver: 'raw', label: 'Raw', latencySamples: [10, 10, 10] }
  const rows = [baseline, { driver: 'orm', label: 'ORM', latencySamples: [5, 10, 15] }, { driver: 'bun', label: 'Bun', latencySamples: [20, 20, 20] }]
  assert.deepEqual(benchmarkWarnings(rows, baseline), { variable: ['ORM'], overlap: ['ORM'] })
  assert.deepEqual(benchmarkWarnings([{ driver: 'raw' }], undefined), { variable: [], overlap: [] })
})

test('every metric sorts in its useful direction and supports reverse ordering', () => {
  const rows = [{ label: 'A', value: 10, allocs: 2, bytes: 30 }, { label: 'B', value: 20, allocs: 1, bytes: 40 }]
  assert.equal(sortBenchmarks(rows, 'time')[0].label, 'A')
  assert.equal(sortBenchmarks(rows, 'ops')[0].label, 'A')
  assert.equal(sortBenchmarks(rows, 'allocs')[0].label, 'B')
  assert.equal(sortBenchmarks(rows, 'bytes')[0].label, 'A')
  assert.equal(sortBenchmarks(rows, 'bytes', true)[0].label, 'B')
  assert.equal(rows[0].label, 'A')
})

test('bytes choose readable binary units for chart values and axis labels', () => {
  for (const [input, expected] of [[0, '0 B'], [0.25, '0.25 B'], [1000, '1,000 B'], [1024, '1 KiB'], [1536, '1.5 KiB'], [1048576, '1 MiB'], [1073741824, '1 GiB'], [1099511627776, '1 TiB']]) {
    assert.equal(formatBenchmarkBytes(input), expected)
  }
})

for (const [name, report, size, clients] of [
  ['extended', extended, 19, ['orm', 'orm_sql', 'sql', 'sqlc']],
  ['alternatives', alternatives, 3, ['bob', 'orm', 'sql', 'sqlx', 'xorm']],
]) {
  test(name + ' compares the same verified operations within every workload', () => {
    assert.match(report.revision, /^[0-9a-f]{40}$/)
    const env = report.environment
    assert.equal(env.orm, snapshot.sqlite.versions.orm)
    assert.equal(env.journal_mode, 'wal')
    assert.equal(env.synchronous, 'normal')
    const groups = scenarios(report)
    assert.equal(groups.length, size)
    for (const { rows } of groups) {
      assert.deepEqual(rows.map(row => row.client).sort(), clients)
      for (const row of rows) {
        assert.equal(row.checksum, rows[0].checksum)
        assert.equal(row.samples, env.samples)
        assert.equal(row.sample_ns_per_op.length, env.samples)
        assert.equal(row.operations, env.iterations_per_worker * row.workers * env.samples)
        assert.equal(row.read_operations + row.write_operations, row.operations)
        assert.ok([row.ns_per_op, row.p95_ns, row.throughput_ops_s, ...row.sample_ns_per_op].every(n => Number.isFinite(n) && n > 0))
        assert.ok(Math.abs(row.ns_per_op * row.throughput_ops_s / 1e9 - 1) < 1e-6)
      }
    }
  })
}

test('supplemental reports reject duplicate, unknown and unverified results', () => {
  const first = extended.results[0]
  for (const change of [{}, { verified: false }, { client: '?' }, { workload: '?' }]) {
    assert.throws(() => scenarios({ results: [first, { ...first, ...change }] }), /Invalid benchmark/)
  }
})

test('release medians use matched samples for each tagged runtime', () => {
  assert.ok(history.series['Dispatch/lookup'])
  assert.notEqual(history.versions.base, history.versions.current)
  assert.deepEqual(history.metrics, ['ns/op', 'B/op', 'allocs/op'])
  assert.ok(history.samples >= 5)
  for (const [name, pair] of Object.entries(history.series)) {
    assert.equal(pair.base.length, history.samples)
    assert.equal(pair.current.length, history.samples)
    for (const row of releaseRows(history, name)) {
      assert.match(row.version, /^v\d+\.\d+\.\d+$/)
      assert.match(row.revision, /^[a-f0-9]{40}$/)
      assert.ok(row.medians.every(n => Number.isFinite(n) && n >= 0))
    }
  }
})
