const labels = { raw: 'Raw SQL (Go)', orm: 'GoForj ORM', gorm: 'GORM', laravel: 'Laravel Go' }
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

function rows(data, key) {
  return Object.entries(labels).map(([driver, label]) => {
    const runs = data.runs.filter(run => run.client === driver)
    const samples = metric => runs.map(run => run.results[key][metric] / data.iterations).sort((a, b) => a - b)
    const latencySamples = samples('ns')
    const allocsSamples = samples('allocs')
    const bytesSamples = samples('bytes')
    return {
      driver, label, kind: data.database === 'sqlite' ? 'process' : 'loopback',
      value: median(latencySamples), latencySamples, throughputSamples: latencySamples.map(ns => 1e9 / ns),
      allocs: median(allocsSamples), allocsSamples,
      bytes: median(bytesSamples), bytesSamples,
    }
  })
}

const databases = { postgres: 'PostgreSQL', mysql: 'MySQL', mariadb: 'MariaDB', sqlite: 'SQLite' }
const columns = [
  { id: 'time', icon: 'clock', title: 'Time / op', direction: 'Lower is faster', log: false },
  { id: 'ops', icon: 'activity', title: 'Operations / sec', shortTitle: 'Ops / sec', direction: 'Higher is faster', log: false },
  { id: 'allocs', icon: 'blocks', title: 'Allocs / op', direction: 'Lower uses less', log: false },
  { id: 'bytes', icon: 'hard-drive', title: 'Bytes / op', shortTitle: 'B / op', direction: 'Lower uses less', log: false },
]

function charts(data) {
  const { database, date, cpu, arch, sqlite, engine, versions } = data
  const inMemory = database === 'sqlite'
  const server = databases[database] + ' ' + (inMemory ? sqlite : engine.split('-')[0])
  const setup = {
    postgres: 'PostgreSQL runs over loopback with synchronous commits and fsync enabled.',
    mysql: 'MySQL runs over loopback. InnoDB flushes its log at each commit.',
    mariadb: 'MariaDB runs over loopback. InnoDB flushes its log at each commit.',
    sqlite: 'SQLite runs in memory without disk or network I/O.',
  }[database]
  const rounds = data.runs.length / Object.keys(labels).length
  const writes = new Set(['insert', 'update', 'delete', 'mixed'])
  const writeNote = !inMemory
    ? ' Each write commits separately. Storage latency can dominate these timings. Check the ranges before comparing medians.'
    : ' Each write commits separately.'
  return Object.entries(workloads).map(([key, [tab, operation]]) => ({
    id: `database-${database}-${key}`,
    database,
    key,
    tab,
    title: 'Database: ' + tab,
    operation,
    environment: `${date} UTC · ${cpu} · Linux ${arch} · ${server} · Go ${versions.go} · GoForj ORM ${versions.orm} · GORM ${versions.gorm} · Laravel Go ${versions.laravel}`,
    note: `${setup}${writes.has(key) ? writeNote : ''} Time and memory show medians across ${rounds} runs of ${data.iterations.toLocaleString('en-US')} operations. Whiskers show the range of run averages. Throughput is the reciprocal of time per operation. Allocations and bytes cover the Go client and driver heap only. Server memory and native allocations are excluded.`,
    columns,
    rows: rows(data, key),
  }))
}

export function modelGroup(snapshot, logo) {
  return {
    id: 'database',
    label: 'Database',
    rowLabel: 'Client',
    logo,
    source: 'https://github.com/goforj/docs/blob/main/benchmarks/models/results.json',
    reproduce: `https://github.com/goforj/orm/tree/${snapshot.revision}/benchmarks/models`,
    description: 'Compare GoForj ORM, GORM, Laravel Go and raw SQL in one Go binary. Each uses one connection and the same driver per database.',
    databases,
    charts: Object.keys(databases).flatMap(database => charts(snapshot[database])),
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
