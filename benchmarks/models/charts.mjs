const labels = { raw: 'Raw SQL (Go)', orm: 'GoForj ORM', gorm: 'GORM', eloquent: 'Laravel Eloquent' }
const workloads = {
  find: ['Find by ID', 'Load one monitor by primary key, including all five columns.'],
  list: ['List', 'Load 20 enabled monitors ordered by ID, moving the starting ID each time.'],
  related: ['Relationships', 'Load the same 20 monitors and attach their 40 checks in two queries. Raw SQL groups the checks in Go.'],
  count: ['Count', 'Count the 1,000 enabled monitors among 2,000 rows.'],
  insert: ['Insert', 'Create one monitor and return its database-generated ID.'],
  update: ['Update', 'Change one monitor’s status by primary key without reading it first.'],
  delete: ['Delete', 'Delete one monitor by primary key without reading it first.'],
}

function rows(data, key) {
  return Object.entries(labels).map(([driver, label]) => {
    const latencySamples = data.runs.filter(run => run.client === driver)
      .map(run => run.results[key].ns / data.iterations).sort((a, b) => a - b)
    const mid = latencySamples.length / 2
    const value = (latencySamples[Math.floor(mid)] + latencySamples[Math.ceil(mid) - 1]) / 2
    return { driver, label, kind: 'process', value, latencySamples, throughputSamples: latencySamples.map(ns => 1e9 / ns) }
  })
}

export function modelGroup(data) {
  const { date, cpu, arch, sqlite, versions, php } = data
  const base = 'https://github.com/goforj/docs'
  const rounds = data.runs.length / Object.keys(labels).length
  return {
    id: 'models',
    label: 'Models',
    rowLabel: 'Client',
    logo: '/favicon.svg',
    source: base + '/blob/main/benchmarks/models/results.json',
    reproduce: base + '/tree/main/benchmarks/models',
    environment: `${date} · ${cpu} · Linux ${arch} · SQLite ${sqlite} · Go ${versions.go} · GoForj ORM ${versions.orm} · GORM ${versions.gorm} · PHP ${php} · Eloquent ${versions.eloquent}`,
    description: 'Each client uses one connection to an identical in-memory SQLite database. Raw SQL uses Go’s database/sql. Laravel Eloquent runs in PHP without HTTP or application startup.',
    charts: Object.entries(workloads).map(([key, [tab, operation]]) => ({
      id: 'models-' + key,
      tab,
      title: 'Models: ' + tab,
      operation,
      note: `Each write commits separately. Time shows the median of ${rounds} runs of ${data.iterations.toLocaleString('en-US')} operations. Whiskers show the range of run averages. Throughput is the reciprocal of time per operation.`,
      columns: [
        { id: 'time', icon: 'clock', title: 'Time / op', direction: 'Lower is faster', log: false },
        { id: 'ops', icon: 'activity', title: 'Operations / sec', shortTitle: 'Ops / sec', direction: 'Higher is faster', log: false },
      ],
      rows: rows(data, key),
    })),
  }
}
