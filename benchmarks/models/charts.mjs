import { runnerURL } from './reports.mjs'
import observations from './observations.json' with { type: 'json' }

const labels = { raw: 'Raw SQL (Go)', orm: 'GoForj ORM', gorm: 'GORM', laravel: 'Laravel Go', bun: 'Bun', ent: 'Ent' }
const workloads = {
  find: ['Find by ID', 'Load one post by primary key, including all five columns.'],
  list: ['List', 'Load 20 published posts ordered by ID, moving the starting ID each time.'],
  related: ['Post comments', 'Load 20 published posts and attach 40 comments in two queries. Each post gets its own comments.'],
  nested: ['Blog archive', 'Load one blog, its 20 posts including drafts, and their 40 comments in three queries.'],
  count: ['Count', 'Count the 1,000 published posts among 2,000 posts.'],
  insert: ['Insert', 'Publish one post and return its database-generated ID.'],
  update: ['Update', 'Change a post’s category by primary key without reading it first.'],
  delete: ['Delete', 'Delete one post by primary key without reading it first.'],
  mixed: ['80/20 mix', 'Read four posts by ID, then update the fifth post’s category. Each statement counts as one operation.'],
}

function median(sorted) {
  const mid = sorted.length / 2
  return (sorted[Math.floor(mid)] + sorted[Math.ceil(mid) - 1]) / 2
}

function rows(data, key, examples) {
  return Object.entries(labels).filter(([driver]) => data.runs.some(run => run.client === driver && run.results[key])).map(([driver, label]) => {
    const runs = data.runs.filter(run => run.client === driver && run.results[key])
    const samples = metric => runs.map(run => run.results[key][metric] / data.iterations).sort((a, b) => a - b)
    const latencySamples = samples('ns')
    const allocsSamples = samples('allocs')
    const bytesSamples = samples('bytes')
    return {
      driver, label,
      code: examples?.[driver]?.[key],
      statements: data.statements?.[driver]?.[key],
      rounds: runs.map(run => ({ round: run.round, time: run.results[key].ns / data.iterations, ops: 1e9 * data.iterations / run.results[key].ns, allocs: run.results[key].allocs / data.iterations, bytes: run.results[key].bytes / data.iterations })),
      kind: data.database === 'sqlite' ? 'process' : 'loopback',
      value: median(latencySamples), latencySamples, throughputSamples: latencySamples.map(ns => 1e9 / ns),
      allocs: median(allocsSamples), allocsSamples,
      bytes: median(bytesSamples), bytesSamples,
    }
  })
}

const databases = { postgres: 'PostgreSQL', mysql: 'MySQL', mariadb: 'MariaDB', sqlite: 'SQLite' }
const drivers = { postgres: ['pgx', 'pgx'], mysql: ['mysql', 'go-sql-driver/mysql'], mariadb: ['mysql', 'go-sql-driver/mysql'], sqlite: ['sqlite3', 'go-sqlite3'] }
const writes = new Set(['insert', 'update', 'delete', 'mixed'])

// validBooleanSample prevents missing metrics from reaching the chart as zeroes.
function validBooleanSample(sample, position) {
  return sample.position === position &&
    Number.isSafeInteger(sample.ns) && sample.ns > 0 &&
    Number.isSafeInteger(sample.allocs) && sample.allocs > 0 &&
    Number.isSafeInteger(sample.bytes) && sample.bytes >= sample.allocs
}

// booleanCountDiagnostic keeps the separately measured filter arms out of the primary ranking.
function booleanCountDiagnostic(data, expectedRounds) {
  const arms = { orm: 'GoForj ORM · bound', 'orm-fixed': 'GoForj ORM · fixed', raw: 'Raw SQL · bound', 'raw-fixed': 'Raw SQL · fixed' }
  const { rounds: batches, statements } = data.booleanCount
  const drivers = Object.keys(arms)
  if (batches.length !== expectedRounds) throw new Error(`Incomplete ${data.database} Boolean count rounds`)
  for (const [round, entries] of batches.entries()) {
    const clients = new Set(entries.map(sample => sample.client))
    if (entries.length !== drivers.length || !drivers.every(driver => clients.has(driver) && statements?.[driver]) ||
      !entries.every(validBooleanSample)) {
      throw new Error(`Invalid ${data.database} Boolean count sample in round ${round + 1}`)
    }
  }
  return {
    iterations: data.iterations,
    rows: Object.entries(arms).map(([driver, label]) => {
      const rounds = batches.map((entries, round) => {
        const sample = entries.find(entry => entry.client === driver)
        return { round, position: sample.position, time: sample.ns / data.iterations, allocs: sample.allocs / data.iterations, bytes: sample.bytes / data.iterations }
      })
      const samples = metric => rounds.map(round => round[metric]).sort((a, b) => a - b)
      return { driver, label, rounds, statement: statements[driver], value: median(samples('time')), allocs: median(samples('allocs')), bytes: median(samples('bytes')) }
    }),
  }
}

function scheduleNote(data, key) {
  const turns = data.schedule === 'network-write-turns-v2'
  if (!turns && data.schedule !== 'workload-first-v1') return ''
  const order = turns && data.database !== 'sqlite' && writes.has(key)
    ? 'Clients take turns doing five operations on separate copies of the data. Only one client runs at a time. Each client takes every turn position equally often. The timer excludes handoffs. Go heap counters include allocations between turns.'
    : 'All six clients run back-to-back on the same workload. Each client takes every position equally often and follows each other client equally often.'
  return ` ${order} Each run starts a fresh process. After 32 warmup operations, the runner recreates the tables and reloads the data using the same client and connection pool. Other activity on the shared host can affect timings.`
}

const columns = [
  { id: 'time', icon: 'clock', title: 'Time / op', direction: 'Lower is faster', log: false },
  { id: 'ops', icon: 'activity', title: 'Operations / sec', shortTitle: 'Ops / sec', direction: 'Higher is faster', log: false },
  { id: 'allocs', icon: 'blocks', title: 'Allocs / op', direction: 'Lower uses less', log: false },
  { id: 'bytes', icon: 'hard-drive', title: 'Bytes / op', shortTitle: 'B / op', direction: 'Lower uses less', log: false },
]

function charts(data, examples, observation, sqliteDriver) {
  const { database, date, cpu, arch, sqlite, engine, versions } = data
  const hostNote = observation && observation.date === date ? ' ' + observation.text : ''
  const inMemory = database === 'sqlite'
  const server = databases[database] + ' ' + (inMemory ? sqlite : engine.split('-')[0])
  const setup = {
    postgres: 'PostgreSQL runs over loopback with synchronous commits and fsync enabled.',
    mysql: 'MySQL runs over loopback. InnoDB flushes its log at each commit.',
    mariadb: 'MariaDB runs over loopback. InnoDB flushes its log at each commit.',
    sqlite: 'SQLite runs in memory without disk or network I/O.',
  }[database]
  const rounds = new Set(data.runs.map(run => run.round)).size
  const [driver, driverLabel] = sqliteDriver === 'sqlite' ? ['goforjSQLite', 'GoForj SQLite'] : drivers[database]
  const driverVersion = versions[driver] ? ` · ${driverLabel} ${versions[driver]}` : ''
  const reuseNote = database === 'mysql' || database === 'mariadb'
    ? ' GoForj ORM can reuse prepared statements during warmup and timing. Each operation still sends its current parameters to the server.'
    : ''
  const writeNote = !inMemory
    ? ' Each write commits separately. Storage latency can dominate these timings. Check the ranges before comparing medians.'
    : ' Each write commits separately.'
  return Object.entries(workloads).filter(([key]) => data.runs.some(run => run.results[key])).map(([key, [tab, operation]]) => ({
    id: `database-${sqliteDriver ?? database}-${key}`,
    ...(sqliteDriver ? { sqliteDriver } : {}),
    database,
    key,
    tab,
    title: 'Database: ' + tab,
    operation,
    iterations: data.iterations,
    environment: `${date} UTC · ${cpu} · Linux ${arch} · ${server} · Go ${versions.go}${driverVersion}${Object.entries(labels).filter(([client]) => versions[client]).map(([client, label]) => ` · ${label} ${versions[client]}`).join('')}`,
    note: `${setup}${scheduleNote(data, key)}${reuseNote}${writes.has(key) ? writeNote : ''} Time and memory show medians across ${rounds} runs of ${data.iterations.toLocaleString('en-US')} operations. Whiskers show the range of run averages. Throughput is one second divided by the median time per operation. Allocations and bytes cover the Go client and driver heap only. Server memory and native allocations are excluded.${hostNote}`,
    columns,
    rows: rows(data, key, examples),
    ...(key === 'count' && data.booleanCount?.rounds?.length ? { booleanCount: booleanCountDiagnostic(data, rounds) } : {}),
  }))
}

export function modelGroup(snapshot, logo, sqliteSnapshot) {
  if (sqliteSnapshot) {
    for (const [key, driver] of Object.entries({ sqlite: 'goforj.dev/sqlite', sqlite3: 'github.com/mattn/go-sqlite3' })) {
      if (sqliteSnapshot[key]?.database !== 'sqlite' || sqliteSnapshot[key]?.driver !== driver) {
        throw new Error(`Invalid SQLite driver report ${key}`)
      }
    }
  }
  const available = Object.keys(databases).filter(database => snapshot[database] || (database === 'sqlite' && sqliteSnapshot))
  const notes = snapshot.revision === observations.revision ? observations.notes : {}
  const sqliteNote = sqliteSnapshot?.revision === observations.sqlitePair?.revision ? observations.sqlitePair : undefined
  return {
    id: 'database',
    label: 'Database',
    rowLabel: 'Client',
    logo,
    source: 'https://github.com/goforj/docs/blob/main/benchmarks/models/results.json',
    revision: snapshot.revision,
    reproduce: `${runnerURL(snapshot)}/benchmarks/models`,
    reproduceCommand: 'go -C benchmarks run ./cmd/bench models',
    description: 'Each chart compares Go clients in one binary. All clients use the same driver and one connection each.',
    databases: Object.fromEntries(available.map(database => [database, databases[database]])),
    ...(sqliteSnapshot ? { sqliteDrivers: { sqlite: 'GoForj SQLite', sqlite3: 'go-sqlite3' } } : {}),
    charts: available.flatMap(database => {
      if (database !== 'sqlite' || !sqliteSnapshot) return charts(snapshot[database], snapshot.examples, notes[database])
      return ['sqlite', 'sqlite3'].flatMap(driver => charts(sqliteSnapshot[driver], sqliteSnapshot.examples, sqliteNote, driver).map(chart => ({
        ...chart,
        revision: sqliteSnapshot.revision,
        source: 'https://github.com/goforj/docs/blob/main/benchmarks/models/sqlite.json',
        reproduce: `${runnerURL(sqliteSnapshot)}/benchmarks/models`,
        reproduceCommand: 'go -C benchmarks run ./cmd/bench models --sqlite',
        operation: chart.key === 'insert'
          ? 'Publish one post and return its generated ID. Raw SQL uses LastInsertId. All five ORMs use RETURNING.'
          : chart.operation,
        note: `${chart.note} All six clients use ${sqliteSnapshot[driver].driver}. Each driver ran first in 12 of the 24 rounds. Both drivers use the same SQLite source revision. GoForj SQLite embeds a Go build of SQLite. The go-sqlite3 driver calls the system library through cgo.`,
      })))
    }),
  }
}

// databaseAnchor keeps links to the former Models and GORM-only Database charts usable.
export function databaseAnchor(hash) {
  const legacy = {
    '#bench-database-point_read': 'find',
    '#bench-database-range_read': 'list',
    '#bench-database-update': 'update',
    '#bench-database-mixed': 'mixed',
  }
  if (Object.hasOwn(legacy, hash)) return `#bench-database-postgres-${legacy[hash]}`
  return hash.replace(/^#bench-models(?=-|$)/, '#bench-database')
}

// databaseWorkloads keeps the two SQLite driver reports in separate workload panels.
export function databaseWorkloads(group, selected) {
  return group.charts.filter(chart => chart.database === selected.database && chart.sqliteDriver === selected.sqliteDriver)
}

// databaseSelection preserves the current workload when changing database or SQLite driver.
export function databaseSelection(group, selected, database, sqliteDriver = database === 'sqlite' ? 'sqlite' : undefined) {
  const candidates = group.charts.filter(chart => chart.database === database && (!group.sqliteDrivers || chart.sqliteDriver === sqliteDriver))
  return (candidates.find(chart => chart.key === selected.key) ?? candidates[0]).id
}
