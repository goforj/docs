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
}

function rows(data, key) {
  return Object.entries(labels).map(([driver, label]) => {
    const latencySamples = data.runs.filter(run => run.client === driver)
      .map(run => run.results[key].ns / data.iterations).sort((a, b) => a - b)
    const mid = latencySamples.length / 2
    const value = (latencySamples[Math.floor(mid)] + latencySamples[Math.ceil(mid) - 1]) / 2
    return { driver, label, kind: data.database === 'sqlite' ? 'process' : 'loopback', value, latencySamples, throughputSamples: latencySamples.map(ns => 1e9 / ns) }
  })
}

const databases = { postgres: 'PostgreSQL', mysql: 'MySQL', mariadb: 'MariaDB', sqlite: 'SQLite' }
const columns = [
  { id: 'time', icon: 'clock', title: 'Time / op', direction: 'Lower is faster', log: false },
  { id: 'ops', icon: 'activity', title: 'Operations / sec', shortTitle: 'Ops / sec', direction: 'Higher is faster', log: false },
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
  const writes = new Set(['insert', 'update', 'delete'])
  const writeNote = !inMemory
    ? ' Each write commits separately. Storage latency can dominate these timings. Check the ranges before comparing medians.'
    : ' Each write commits separately.'
  return Object.entries(workloads).map(([key, [tab, operation]]) => ({
    id: `models-${database}-${key}`,
    database,
    key,
    tab,
    title: 'Models: ' + tab,
    operation,
    environment: `${date} UTC · ${cpu} · Linux ${arch} · ${server} · Go ${versions.go} · GoForj ORM ${versions.orm} · GORM ${versions.gorm} · Laravel Go ${versions.laravel}`,
    note: `${setup}${writes.has(key) ? writeNote : ''} Time shows the median of ${rounds} runs of ${data.iterations.toLocaleString('en-US')} operations. Whiskers show the range of run averages. Throughput is the reciprocal of time per operation.`,
    columns,
    rows: rows(data, key),
  }))
}

export function modelGroup(snapshot, logo) {
  return {
    id: 'models',
    label: 'Models',
    rowLabel: 'Client',
    logo,
    source: 'https://github.com/goforj/docs/blob/main/benchmarks/models/results.json',
    reproduce: `https://github.com/goforj/orm/tree/${snapshot.revision}/benchmarks/models`,
    description: 'All four clients run in the same Go binary with one connection and the same driver per database. Raw SQL uses database/sql. Laravel Go uses go.laravel.com/model.',
    databases,
    charts: Object.keys(databases).flatMap(database => charts(snapshot[database])),
  }
}
