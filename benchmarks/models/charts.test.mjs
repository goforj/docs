import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import observations from './observations.json' with { type: 'json' }
import alternatives from './alternatives.json' with { type: 'json' }
import extended from './extended.json' with { type: 'json' }
import history from './history.json' with { type: 'json' }
import { releaseRows, runnerURL, scenarios } from './reports.mjs'
import snapshot from './results.json' with { type: 'json' }
import { databaseAnchor, databaseSelection, databaseWorkloads, modelGroup } from './charts.mjs'
import sqliteSnapshot from './sqlite.json' with { type: 'json' }
import { benchmarkWarnings, compareBenchmark, formatBenchmarkBytes, ormTimingEvidence, roundTimes, sortBenchmarks } from '../../docs/.vitepress/theme/components/performance-comparisons.mjs'

const databases = { postgres: 'PostgreSQL', mysql: 'MySQL', mariadb: 'MariaDB', sqlite: 'SQLite' }

test('host observations describe the measured file and leave every chart value intact', () => {
  const measured = readFileSync(new URL('./results.json', import.meta.url))
  const fixture = structuredClone(snapshot)
  fixture.revision = observations.revision
  for (const [database, note] of Object.entries(observations.notes)) {
    if (observations.revision === snapshot.revision && note.date === snapshot[database].date) {
      assert.equal(createHash('sha256').update(measured).digest('hex'), observations.sha256)
    }
    fixture[database].date = note.date
  }
  const actual = modelGroup(fixture).charts
  const other = modelGroup({ ...fixture, revision: '0'.repeat(40) }).charts
  for (const [index, chart] of actual.entries()) {
    const note = observations.notes[chart.database]
    const suffix = note ? ' ' + note.text : ''
    assert.equal(chart.note, other[index].note + suffix)
    assert.deepEqual({ ...chart, note: other[index].note }, other[index])
  }
  for (const [database, note] of Object.entries(observations.notes)) {
    assert.ok(note.text.trim())
    const changed = structuredClone(fixture)
    changed[database].date = '2000-01-01'
    assert.ok(modelGroup(changed).charts.every(chart => !chart.note.includes(note.text)))
  }
})

test('Boolean count is optional and never changes the primary charts or their six clients', () => {
  const older = structuredClone(snapshot)
  for (const database of Object.keys(databases)) delete older[database].booleanCount
  const original = modelGroup(older).charts
  assert.equal(original.length, 36)
  assert.ok(original.every(chart => !Object.hasOwn(chart, 'booleanCount')))
  for (const database of Object.keys(databases)) {
    const data = structuredClone(older)
    data[database].booleanCount = { statements: {}, rounds: [] }
    assert.deepEqual(modelGroup(data).charts, original)
    data[database].booleanCount = null
    assert.deepEqual(modelGroup(data).charts, original)
  }
})

for (const database of Object.keys(databases)) {
  test(database + ' keeps the four Boolean filter arms separate and preserves paired round evidence', () => {
    const data = structuredClone(snapshot)
    for (const engine of Object.keys(databases)) delete data[engine].booleanCount
    const original = modelGroup(data).charts
    const clients = ['orm', 'orm-fixed', 'raw', 'raw-fixed']
    const booleanCount = {
      statements: Object.fromEntries(clients.map(client => [client, `captured ${database} ${client}`])),
      rounds: Array.from({ length: 24 }, (_, round) => [0, 1, 3, 2].map((offset, position) => {
        const arm = (offset + round) % clients.length
        return { client: clients[arm], position, ns: (arm + 1) * (round + 1) * data[database].iterations, allocs: (arm + 1) * data[database].iterations, bytes: (round + arm + 1) * data[database].iterations }
      })),
    }
    data[database].booleanCount = booleanCount
    const charts = modelGroup(data).charts
    assert.deepEqual(charts.map(({ booleanCount, ...chart }) => chart), original)
    assert.deepEqual(charts.filter(chart => Object.hasOwn(chart, 'booleanCount')).map(chart => chart.id), [`database-${database}-count`])
    const diagnostic = charts.find(chart => chart.id === `database-${database}-count`).booleanCount
    assert.equal(diagnostic.iterations, data[database].iterations)
    assert.deepEqual(diagnostic.rows.map(row => row.driver), clients)
    assert.deepEqual(diagnostic.rows.map(row => row.label), ['GoForj ORM · bound', 'GoForj ORM · fixed', 'Raw SQL · bound', 'Raw SQL · fixed'])
    for (const [arm, row] of diagnostic.rows.entries()) {
      assert.equal(row.statement, booleanCount.statements[row.driver])
      assert.equal(row.value, (arm + 1) * 12.5)
      assert.equal(row.allocs, arm + 1)
      assert.equal(row.bytes, arm + 12.5)
      assert.deepEqual(row.rounds, booleanCount.rounds.map((entries, round) => {
        const sample = entries.find(entry => entry.client === row.driver)
        return { round, position: sample.position, time: sample.ns / diagnostic.iterations, allocs: sample.allocs / diagnostic.iterations, bytes: sample.bytes / diagnostic.iterations }
      }))
    }
    for (const client of ['orm', 'raw']) {
      const bound = diagnostic.rows.find(row => row.driver === client)
      const fixed = diagnostic.rows.find(row => row.driver === client + '-fixed')
      const pair = compareBenchmark(fixed, bound, 'time')
      assert.equal(pair.count, 24)
      assert.equal(pair.fasterRounds, 0)
      assert.ok(Math.abs(pair.pairedDelta - (client === 'orm' ? 100 : 100 / 3)) < 1e-10)
    }
    for (const change of [
      first => first.pop(),
      first => { first[1].client = first[0].client },
      first => { first[2].position = 0 },
      first => { first[0].ns = 0 },
      first => { first[1].bytes = -1 },
      first => { first[2].allocs = null },
    ]) {
      const bad = structuredClone(data)
      change(bad[database].booleanCount.rounds[0])
      assert.throws(() => modelGroup(bad), /Invalid .* Boolean count sample in round 1/)
    }
    const statement = booleanCount.statements.orm
    delete booleanCount.statements.orm
    assert.throws(() => modelGroup(data), /Invalid .* Boolean count sample in round 1/)
    booleanCount.statements.orm = statement
    booleanCount.rounds.pop()
    assert.throws(() => modelGroup(data), /Incomplete .* Boolean count rounds/)
  })
}

const archived = modelGroup(snapshot)
const published = modelGroup(snapshot, undefined, sqliteSnapshot)
const comparisons = [
  ...Object.keys(databases).map(database => [database, database, snapshot[database], archived]),
  ...['sqlite', 'sqlite3'].map(driver => [driver, 'sqlite', sqliteSnapshot[driver], published]),
]

test('the published Count diagnostics match the six-client fixture on all four engines and both SQLite drivers', () => {
  const arms = ['orm', 'orm-fixed', 'raw', 'raw-fixed']
  for (const [id, database, data, group] of comparisons) {
    const primary = data.runs[0].results.count
    const { rows, booleanCount } = group.charts.find(chart => chart.id === `database-${id}-count`)
    assert.equal(rows.length, 6)
    assert.equal(booleanCount.iterations, data.iterations)
    assert.deepEqual(booleanCount.rows.map(row => row.driver), arms)
    for (const row of booleanCount.rows) {
      const [client, fixed] = row.driver.split('-')
      const [bound] = data.statements[client].count
      const literal = database === 'postgres' ? 'TRUE' : '1'
      assert.equal(row.statement, fixed ? bound.replace(/(?:\$1|\?)$/, literal) : bound)
      assert.equal(row.rounds.length, 24)
    }
    for (const [round, entries] of data.booleanCount.rounds.entries()) {
      assert.deepEqual(entries.map(sample => sample.client), [0, 1, 3, 2].map(i => arms[(round + i) % arms.length]))
      for (const sample of entries) {
        assert.equal(sample.sum, primary.sum)
        assert.equal(sample.state, primary.state)
      }
    }
  }
})

test('each report links to the repository that ran it, including mixed archives', () => {
  const old = '1'.repeat(40)
  const current = '2'.repeat(40)
  const legacy = { ...snapshot, revision: old }
  delete legacy.repository
  const network = { ...snapshot, repository: 'goforj/database', revision: current }
  const drivers = { ...sqliteSnapshot, repository: 'goforj/database', revision: current }
  const before = modelGroup(legacy, undefined, drivers)
  assert.equal(before.reproduce, `https://github.com/goforj/orm/tree/${old}/benchmarks/models`)
  assert.equal(before.revision, old)
  for (const chart of before.charts.filter(c => c.database === 'sqlite')) {
    assert.equal(chart.reproduce, `https://github.com/goforj/database/tree/${current}/benchmarks/models`)
  }
  const after = modelGroup(network)
  assert.equal(after.reproduce, `https://github.com/goforj/database/tree/${current}/benchmarks/models`)
  assert.equal(after.revision, current)
  assert.equal(after.reproduceCommand, 'go -C benchmarks run ./cmd/bench models')
  assert.deepEqual(after.charts, modelGroup({ ...network, repository: 'goforj/orm' }).charts)
  assert.equal(runnerURL({}, old), `https://github.com/goforj/orm/tree/${old}`)
  assert.equal(runnerURL({ repository: 'goforj/database' }, current), `https://github.com/goforj/database/tree/${current}`)
  for (const repo of [null, '', 'elsewhere', 'goforj/database/..']) {
    assert.throws(() => modelGroup({ ...legacy, repository: repo }), /Invalid database benchmark source/)
  }
  assert.throws(() => runnerURL({ revision: 'main' }), /Invalid database benchmark source/)
})

test('the page links to the measured ORM revision and exposes the same operations on all four databases', () => {
  assert.match(snapshot.revision, /^[0-9a-f]{40}$/)
  const group = modelGroup(snapshot, 'orm-logo.webp')
  assert.equal(group.id, 'database')
  assert.equal(group.label, 'Database')
  assert.equal(group.logo, 'orm-logo.webp')
  assert.equal(group.reproduce, `https://github.com/${snapshot.repository ?? 'goforj/orm'}/tree/${snapshot.revision}/benchmarks/models`)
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

for (const [id, database, data, group] of comparisons) {
  test((data.driver ?? database) + ' shows the median and range from all measured runs', () => {
    assert.equal(data.database, database)
    const clients = ['raw', 'orm', 'gorm', 'laravel', 'bun', 'ent']
    const rounds = [...new Set(data.runs.map(run => run.round))].sort((a, b) => a - b)
    assert.equal(data.schedule, 'network-write-turns-v2')
    assert.deepEqual(rounds, Array.from({ length: 24 }, (_, i) => i))
    assert.equal(data.runs.length, clients.length * rounds.length)
    assert.equal(data.iterations, 1000)
    const workloads = group.charts.filter(c => (c.sqliteDriver ?? c.database) === id)
    assert.equal(workloads.length, 9)
    for (const chart of workloads) {
      assert.equal(chart.iterations, data.iterations)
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
      for (const [i, row] of chart.rows.entries()) {
        for (const [j, other] of chart.rows.entries()) {
          if (i === j) continue
          const faster = paired.filter(entry => entry.times[i] < entry.times[j]).length
          assert.equal(compareBenchmark(row, other, 'time').fasterRounds, faster)
        }
      }
      assert.equal(chart.id, `database-${id}-${chart.key}`)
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

test('only network writes use short turns and each engine names its own SQL driver', () => {
  const drivers = { postgres: 'pgx v5.14.1', mysql: 'go-sql-driver/mysql v1.11.0', mariadb: 'go-sql-driver/mysql v1.11.0', sqlite: 'go-sqlite3 v1.14.55' }
  for (const chart of modelGroup(snapshot).charts) {
    const turns = chart.database !== 'sqlite' && ['insert', 'delete', 'update', 'mixed'].includes(chart.key)
    assert.equal(chart.note.includes('turns doing five operations'), turns, chart.id)
    assert.equal(chart.note.includes('excludes handoffs'), turns, chart.id)
    assert.equal(chart.note.includes('back-to-back'), !turns, chart.id)
    assert.ok(chart.environment.includes(drivers[chart.database]), chart.environment)
    for (const driver of new Set(Object.values(drivers))) {
      if (driver !== drivers[chart.database]) assert.ok(!chart.environment.includes(driver), chart.environment)
    }
  }
})

test('earlier schedules retain uninterrupted client runs without inventing driver versions', () => {
  const older = structuredClone(snapshot)
  for (const name of Object.keys(databases)) {
    older[name].schedule = 'workload-first-v1'
    for (const driver of ['pgx', 'mysql', 'sqlite3']) delete older[name].versions[driver]
  }
  for (const chart of modelGroup(older).charts) {
    assert.match(chart.note, /back-to-back/)
    assert.doesNotMatch(chart.note, /five operations|handoffs/)
    assert.doesNotMatch(chart.environment, /pgx |go-sql-driver\/mysql |go-sqlite3 /)
  }
})

test('statement reuse is disclosed on MySQL and MariaDB read and write workloads', () => {
  for (const { database, key, note } of modelGroup(snapshot, 'orm-logo.webp').charts) {
    const expected = ['mysql', 'mariadb'].includes(database)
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
  delete older.sqlite.booleanCount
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
  delete data.booleanCount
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
  assert.equal(result.fasterRounds, 0)
  assert.ok(Math.abs(result.pairedDelta - 100) < 1e-10)
  assert.ok(result.interval.every(value => Math.abs(value - 100) < 1e-10))
  assert.equal(compareBenchmark(row, row, 'time').baseline, true)
  assert.equal(compareBenchmark(row, undefined, 'time').interval, null)
})

test('only strictly faster matched times count, even when rounds arrive out of order', () => {
  const baseline = { driver: 'raw', value: 20, rounds: [{ round: 2, time: 40, ops: 25 }, { round: 0, time: 10, ops: 100 }, { round: 1, time: 20, ops: 50 }] }
  const row = { driver: 'orm', value: 20, rounds: [{ round: 0, time: 10, ops: 100 }, { round: 1, time: 21, ops: 48 }, { round: 2, time: 19, ops: 53 }, { round: 3, time: 1 }] }
  const result = compareBenchmark(row, baseline, 'time')
  assert.equal(result.count, 3)
  assert.equal(result.fasterRounds, 1)
  assert.equal(compareBenchmark(row, baseline, 'ops').fasterRounds, undefined)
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

function timingRow(driver, time) {
  const rounds = Array.from({ length: 24 }, (_, round) => ({ round, time: typeof time === 'function' ? time(round) : time }))
  const sorted = rounds.map(run => run.time).sort((a, b) => a - b)
  return { driver, label: driver, value: (sorted[11] + sorted[12]) / 2, rounds }
}

const uncertainORMTiming = rows => ormTimingEvidence(rows).uncertain

test('the ORM timing rule excludes raw SQL, treats small gaps as uncertain and checks every competitor', () => {
  const raw = timingRow('raw', round => round % 2 === 0 ? 1 : 1000)
  const leader = timingRow('bun', 95)
  const runnerUp = timingRow('orm', 100)
  assert.equal(uncertainORMTiming([raw, leader]), false)
  assert.equal(uncertainORMTiming([runnerUp, raw, leader]), false)
  assert.equal(uncertainORMTiming([leader, runnerUp, timingRow('laravel', 96)]), true)
  assert.equal(uncertainORMTiming([leader, timingRow('orm', 95)]), true)
  assert.equal(uncertainORMTiming([timingRow('orm', 95.01), timingRow('ent', 100)]), true)
  assert.equal(uncertainORMTiming([leader, runnerUp, timingRow('ent', round => round % 2 ? 110 : 150)]), true)
  const evidence = ormTimingEvidence([raw, runnerUp, leader, timingRow('ent', 96)])
  assert.equal(evidence.first, 'bun')
  assert.deepEqual(evidence.pairs.map(entry => [entry.label, entry.reasons]), [['ent', ['median gap under 5%']], ['orm', []]])
  assert.equal(evidence.pairs[0].pair.count, 24)
})

test('shared drift, noisy paired ratios and an interval crossing equality each block a timing lead', () => {
  const fast = timingRow('orm', i => i % 2 ? 70 : 90)
  const slow = timingRow('ent', i => i % 2 ? 140 : 180)
  assert.equal(compareBenchmark(fast, slow, 'time').pairedCV, 0)
  assert.equal(uncertainORMTiming([fast, slow]), true)
  assert.deepEqual(ormTimingEvidence([fast, slow]).variable, ['orm', 'ent'])
  const a = timingRow('orm', i => i % 2 ? 97 : 103)
  const b = timingRow('bun', i => i % 2 ? 124 : 116)
  const pair = compareBenchmark(a, b, 'time')
  assert.ok(pair.pairedCV > 0.05 && pair.interval[1] < 0)
  assert.equal(pair.pairedCV, compareBenchmark(b, a, 'time').pairedCV)
  assert.equal(uncertainORMTiming([a, b]), true)
  assert.deepEqual(ormTimingEvidence([a, b]).pairs[0].reasons, ['high paired variation'])
  const c = timingRow('orm', i => i < 11 ? 92 : i >= 13 ? 108 : 100)
  const d = timingRow('gorm', i => i < 11 ? 92 : i >= 13 ? 108 : 106)
  const close = compareBenchmark(c, d, 'time')
  assert.ok(close.delta < -5 && close.pairedCV < 0.05 && close.interval[1] > 0)
  assert.equal(uncertainORMTiming([c, d]), true)
  assert.deepEqual(ormTimingEvidence([c, d]).pairs[0].reasons, ['interval reaches or exceeds zero'])
})

test('the timing rule requires complete, unique and valid round data even when both clients miss a round', () => {
  const first = timingRow('orm', 10)
  const second = timingRow('bun', 20)
  second.rounds.reverse()
  assert.equal(uncertainORMTiming([first, second]), false)
  for (const patch of [{ round: 1 }, { round: 24 }, { round: -1 }, { round: 0.5 }, { time: 0 }, { time: NaN }, { time: Infinity }]) {
    const bad = structuredClone(first)
    Object.assign(bad.rounds[0], patch)
    assert.equal(uncertainORMTiming([bad, second]), true)
  }
  assert.equal(uncertainORMTiming([{ ...first, value: NaN }, second]), true)
  assert.equal(uncertainORMTiming([{ ...first, rounds: undefined }, second]), true)
  first.rounds.pop()
  second.rounds.shift()
  assert.equal(uncertainORMTiming([first, second]), true)
  assert.deepEqual(ormTimingEvidence([second, first]), { uncertain: true, incomplete: ['orm', 'bun'], pairs: [] })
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

test('the browser loads only the displayed captures and reconstructs every chart from all its samples', async () => {
  const { default: loader } = await import('../../docs/.vitepress/theme/components/database-benchmarks.data.js')
  const { network, sqlite } = loader.load()
  assert.ok(!Object.hasOwn(network, 'sqlite'))
  assert.deepEqual(modelGroup(network, undefined, sqlite), published)
})

test('the SQLite host note follows the recorded pair and never carries over to a new capture', () => {
  const note = observations.sqlitePair
  assert.ok(note.text.trim())
  const fixture = structuredClone(sqliteSnapshot)
  if (note.revision === fixture.revision && [fixture.sqlite.date, fixture.sqlite3.date].includes(note.date)) {
    const file = readFileSync(new URL('./sqlite.json', import.meta.url))
    assert.equal(createHash('sha256').update(file).digest('hex'), note.sha256)
  }
  fixture.revision = note.revision
  fixture.sqlite.date = fixture.sqlite3.date = note.date
  const charts = modelGroup(snapshot, undefined, fixture).charts
  assert.equal(charts.filter(chart => chart.sqliteDriver).length, 18)
  for (const chart of charts) assert.equal(chart.note.includes(note.text), chart.database === 'sqlite')
  fixture.sqlite.date = fixture.sqlite3.date = '2000-01-01'
  assert.ok(modelGroup(snapshot, undefined, fixture).charts.every(chart => !chart.note.includes(note.text)))
  fixture.sqlite.date = fixture.sqlite3.date = note.date
  fixture.revision = '0'.repeat(40)
  assert.ok(modelGroup(snapshot, undefined, fixture).charts.every(chart => !chart.note.includes(note.text)))
})

test('published SQLite comparisons use one source revision, SQL workload and schedule with two pinned drivers', () => {
  const { sqlite, sqlite3, revision } = sqliteSnapshot
  assert.match(revision, /^(?!0{40}$)[0-9a-f]{40}$/)
  for (const field of ['versions', 'fingerprint', 'engine', 'sqlite', 'cpu', 'arch', 'iterations', 'schedule', 'statements']) {
    assert.deepEqual(sqlite[field], sqlite3[field], field)
  }
  assert.match(sqlite.versions.goforjSQLite, /^v[0-9]+[.]/)
  assert.match(sqlite.versions.sqlite3, /^v[0-9]+[.]/)
  assert.deepEqual(sqlite.booleanCount.statements, sqlite3.booleanCount.statements)
  for (const chart of published.charts.filter(chart => chart.database === 'sqlite' && chart.key === 'insert')) {
    assert.match(chart.operation, /LastInsertId.*RETURNING/)
    for (const row of chart.rows) {
      if (row.driver === 'raw') assert.match(row.code, /LastInsertId/)
      else assert.match(row.statements[0], /\bRETURNING\b/i)
    }
  }
})

test('paired SQLite charts keep both driver reports separate and preserve the network snapshots', () => {
  const paired = structuredClone(sqliteSnapshot)
  paired.revision = '1'.repeat(40)
  paired.examples = Object.fromEntries(Object.entries(paired.examples).map(([client, workloads]) => [client, Object.fromEntries(Object.keys(workloads).map(key => [key, `paired ${client} ${key}`]))]))
  for (const [index, driver] of ['sqlite', 'sqlite3'].entries()) {
    paired[driver].date = `2001-01-0${index + 1}`
    paired[driver].cpu = `paired CPU ${driver}`
    paired[driver].iterations = 500 + index
    for (const run of paired[driver].runs) run.results.insert.ns *= index + 2
    paired[driver].statements.orm.insert = [`captured ${driver} insert`]
  }
  const original = modelGroup(snapshot)
  const group = modelGroup(snapshot, 'logo', paired)
  assert.deepEqual(group.databases, databases)
  assert.deepEqual(group.sqliteDrivers, { sqlite: 'GoForj SQLite', sqlite3: 'go-sqlite3' })
  assert.equal(group.charts.length, 45)
  assert.equal(new Set(group.charts.map(chart => chart.id)).size, 45)
  assert.deepEqual(group.charts.filter(chart => chart.database !== 'sqlite'), original.charts.filter(chart => chart.database !== 'sqlite'))
  for (const driver of ['sqlite', 'sqlite3']) {
    const data = paired[driver]
    const charts = group.charts.filter(chart => chart.sqliteDriver === driver)
    assert.equal(charts.length, 9)
    for (const chart of charts) {
      assert.equal(chart.id, `database-${driver}-${chart.key}`)
      assert.equal(databaseAnchor(`#bench-${chart.id}`), `#bench-${chart.id}`)
      assert.equal(chart.revision, paired.revision)
      assert.match(chart.source, /benchmarks\/models\/sqlite.json$/)
      assert.equal(chart.reproduce, `https://github.com/${paired.repository ?? 'goforj/orm'}/tree/${paired.revision}/benchmarks/models`)
      assert.equal(chart.reproduceCommand, 'go -C benchmarks run ./cmd/bench models --sqlite')
      assert.ok(chart.environment.includes(data.cpu))
      assert.ok(chart.environment.includes(data.date))
      assert.ok(chart.environment.includes(driver === 'sqlite' ? `GoForj SQLite ${data.versions.goforjSQLite}` : `go-sqlite3 ${data.versions.sqlite3}`))
      assert.ok(!chart.environment.includes(driver === 'sqlite' ? 'go-sqlite3' : 'GoForj SQLite'))
      assert.ok(chart.note.includes(`All six clients use ${data.driver}.`))
      assert.equal(chart.iterations, data.iterations)
      for (const row of chart.rows) {
        assert.equal(row.code, paired.examples[row.driver][chart.key])
        assert.deepEqual(row.statements, data.statements[row.driver][chart.key])
        assert.deepEqual(row.rounds, data.runs.filter(run => run.client === row.driver).map(run => ({ round: run.round, time: run.results[chart.key].ns / data.iterations, ops: 1e9 * data.iterations / run.results[chart.key].ns, allocs: run.results[chart.key].allocs / data.iterations, bytes: run.results[chart.key].bytes / data.iterations })))
      }
    }
  }
})

test('SQLite driver and database selections preserve workloads and default to GoForj SQLite', () => {
  const group = modelGroup(snapshot, undefined, sqliteSnapshot)
  for (const selected of group.charts) {
    const tabs = databaseWorkloads(group, selected)
    assert.equal(tabs.length, 9)
    assert.ok(tabs.every(chart => chart.database === selected.database && chart.sqliteDriver === selected.sqliteDriver))
    assert.equal(databaseSelection(group, selected, 'sqlite'), `database-sqlite-${selected.key}`)
    assert.equal(databaseSelection(group, selected, 'sqlite', 'sqlite3'), `database-sqlite3-${selected.key}`)
    for (const database of ['postgres', 'mysql', 'mariadb']) {
      assert.equal(databaseSelection(group, selected, database), `database-${database}-${selected.key}`)
    }
  }
  const partial = { charts: [{ id: 'database-sqlite-find', database: 'sqlite', key: 'find' }] }
  assert.equal(databaseSelection(partial, { key: 'insert' }, 'sqlite'), 'database-sqlite-find')
})

test('SQLite reports fail clearly instead of assigning the wrong driver label', () => {
  for (const driver of ['sqlite', 'sqlite3']) {
    for (const change of [undefined, { ...sqliteSnapshot[driver], database: 'postgres' }, { ...sqliteSnapshot[driver], driver: 'other' }]) {
      assert.throws(() => modelGroup(snapshot, undefined, { ...sqliteSnapshot, [driver]: change }), new RegExp(`Invalid SQLite driver report ${driver}`))
    }
  }
})
