const labels = { raw: 'Raw SQL (Go)', orm: 'GoForj ORM', gorm: 'GORM', eloquent: 'Laravel Eloquent' }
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
    return { driver, label, kind: data.database === 'postgres' ? 'loopback' : 'process', value, latencySamples, throughputSamples: latencySamples.map(ns => 1e9 / ns) }
  })
}

const databases = { postgres: 'PostgreSQL', sqlite: 'SQLite' }
const columns = [
  { id: 'time', icon: 'clock', title: 'Time / op', direction: 'Lower is faster', log: false },
  { id: 'ops', icon: 'activity', title: 'Operations / sec', shortTitle: 'Ops / sec', direction: 'Higher is faster', log: false },
]

function charts(data) {
  const { database, date, cpu, arch, sqlite, engine, versions, php } = data
  const postgres = database === 'postgres'
  const server = postgres ? 'PostgreSQL ' + engine : 'SQLite ' + sqlite
  const setup = postgres
    ? 'PostgreSQL runs over loopback with synchronous commits and fsync enabled.'
    : 'SQLite runs in memory without disk or network I/O.'
  const rounds = data.runs.length / Object.keys(labels).length
  const writes = new Set(['insert', 'update', 'delete'])
  const writeNote = postgres
    ? ' Each write commits separately. Storage latency can dominate these timings. Check the ranges before comparing medians.'
    : ' Each write commits separately.'
  return Object.entries(workloads).map(([key, [tab, operation]]) => ({
    id: `models-${database}-${key}`,
    database,
    key,
    tab,
    title: 'Models: ' + tab,
    operation,
    environment: `${date} UTC · ${cpu} · Linux ${arch} · ${server} · Go ${versions.go} · GoForj ORM ${versions.orm} · GORM ${versions.gorm} · PHP ${php} · Eloquent ${versions.eloquent}`,
    note: `${setup}${writes.has(key) ? writeNote : ''} Time shows the median of ${rounds} runs of ${data.iterations.toLocaleString('en-US')} operations. Whiskers show the range of run averages. Throughput is the reciprocal of time per operation.`,
    columns,
    rows: rows(data, key),
  }))
}

export function modelGroup(snapshot) {
  return {
    id: 'models',
    label: 'Models',
    rowLabel: 'Client',
    logo: '/favicon.svg',
    source: 'https://github.com/goforj/docs/blob/main/benchmarks/models/results.json',
    reproduce: `https://github.com/goforj/orm/tree/${snapshot.revision}/benchmarks/models`,
    description: 'Each client uses one connection and the same seed data. Raw SQL uses Go’s database/sql. Laravel Eloquent runs in PHP without HTTP or application startup.',
    databases,
    charts: Object.keys(databases).flatMap(database => charts(snapshot[database])),
  }
}
