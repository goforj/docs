import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const revision = '0271e3fe5e48928651d4828022531727f11dbeb1'
const snapshot = 'docs/bench/benchmarks_rows.json'
const upstream = `https://github.com/goforj/search/blob/${revision}/`
const checkout = process.argv.slice(2).find(arg => arg !== '--check') ?? fileURLToPath(new URL('../../search', import.meta.url))
const source = execFileSync('git', ['-C', checkout, 'show', `${revision}:${snapshot}`], { encoding: 'utf8' })
const reports = JSON.parse(source)
const labels = {
  bleve: 'Bleve',
  meilisearch: 'Meilisearch',
  typesense: 'Typesense',
  opensearch: 'OpenSearch',
  elasticsearch: 'Elasticsearch',
  postgres: 'PostgreSQL FTS',
  sqlite: 'SQLite FTS5',
  redis: 'Redis Search',
}

assert.deepEqual(reports.map(report => report.driver).sort(), Object.keys(labels).sort())
const baseline = reports[0]
const workloads = ['literal', 'filter_sort', 'facets']
for (const report of reports) {
  assert.equal(report.complete, true)
  assert.equal(report.loaded, report.documents)
  for (const property of ['sha256', 'harness_sha256', 'documents', 'samples', 'warmup', 'machine']) {
    assert.equal(report[property], baseline[property])
  }
  assert.deepEqual(report.queries.map(query => query.name).sort(), [...workloads].sort())
  assert.ok(Number.isFinite(report.load_seconds) && report.load_seconds > 0)
  for (const query of report.queries) {
    assert.equal(query.ns.length, report.samples)
    assert.ok(query.ns.every(time => Number.isFinite(time) && time > 0))
  }
}

const row = report => ({
  driver: report.driver,
  label: labels[report.driver],
  kind: ['bleve', 'sqlite'].includes(report.driver) ? 'local' : 'service',
})
const percentile = (values, p) => values[Math.ceil(values.length * p) - 1]
const scenarios = Object.fromEntries(workloads.map(workload => [workload, reports.map(report => {
  const samples = [...report.queries.find(query => query.name === workload).ns].sort((a, b) => a - b)
  return { ...row(report), p50: percentile(samples, .5), p95: percentile(samples, .95) }
})]))
scenarios.indexing = reports.map(report => ({
  ...row(report),
  docsPerSecond: report.documents / report.load_seconds,
  loadSeconds: report.load_seconds,
}))
const data = {
  source: upstream + snapshot,
  sha256: createHash('sha256').update(source).digest('hex'),
  reproduce: upstream + 'docs/bench/README.md',
  metadata: {
    documents: baseline.documents,
    samples: baseline.samples,
    warmup: baseline.warmup,
    date: baseline.started.slice(0, 10),
    go: baseline.go,
    platform: baseline.platform,
    machine: baseline.machine,
  },
  scenarios,
}
const output = JSON.stringify(data, null, 2) + '\n'
const destination = new URL('../docs/.vitepress/data/search-performance.json', import.meta.url)
if (process.argv.includes('--check')) {
  assert.equal(readFileSync(destination, 'utf8'), output)
  console.log('Search comparisons match the pinned upstream benchmark snapshot.')
} else {
  writeFileSync(destination, output)
  console.log(`Imported ${reports.length} search drivers from ${revision.slice(0, 7)}.`)
}
