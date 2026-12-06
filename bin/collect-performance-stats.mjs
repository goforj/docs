#!/usr/bin/env node

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { comparablePerformanceData } from './performance-data.mjs'
import { databaseSampleCount, databaseScenarios } from '../benchmarks/database-results.mjs'

const docsRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const check = process.argv.includes('--check')
const rootArg = process.argv.slice(2).find((arg) => arg !== '--check')
const reposRoot = path.resolve(rootArg || path.join(docsRoot, '..'))
const outputFile = path.join(docsRoot, 'docs', '.vitepress', 'data', 'performance-stats.json')
const proofFile = path.join(docsRoot, 'docs', '.vitepress', 'data', 'proof-stats.json')

const benchmarkFile = (repo) => path.join(reposRoot, repo, 'docs', 'bench', 'benchmarks_rows.json')
const readJSON = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))
const required = (value, description) => {
  if (value === undefined || value === null) throw new Error(`missing benchmark row: ${description}`)
  return value
}
const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}
const labels = {
  dynamodb: 'DynamoDB',
  jetstream: 'NATS JetStream',
  sendgrid: 'SendGrid',
  smtp: 'SMTP',
  ses: 'SES',
  ftp: 'FTP',
  gcppubsub: 'Google Pub/Sub',
  gcs: 'GCS',
  mysql: 'MySQL',
  nats: 'NATS',
  nats_bucket_ttl: 'NATS KV + TTL',
  natsjetstream: 'NATS JetStream',
  postgres: 'PostgreSQL',
  rabbitmq: 'RabbitMQ',
  rclone_local: 'rclone local',
  sftp: 'SFTP',
  sns: 'SNS',
  sqs: 'SQS',
  sqlite: 'SQLite',
  workerpool: 'Worker pool'
}
const title = (value) => {
  const normalized = value.replace(/^sql_/, '')
  return labels[normalized] || normalized
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase())
}

// source records the exact committed benchmark artifact consumed by the page.
const source = (repo) => {
  const file = benchmarkFile(repo)
  const relative = path.relative(path.join(reposRoot, repo), file)
  return {
    repo,
    path: relative,
    revision: execFileSync('git', ['-C', path.join(reposRoot, repo), 'log', '-1', '--format=%H', '--', relative], { encoding: 'utf8' }).trim(),
    sha256: crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
  }
}

const cacheRaw = readJSON(benchmarkFile('cache'))
const queueRaw = readJSON(benchmarkFile('queue'))
const eventsRaw = readJSON(benchmarkFile('events'))
const storageRaw = readJSON(benchmarkFile('storage'))
const webRaw = readJSON(benchmarkFile('web'))
const proof = readJSON(proofFile)
const localRaw = readJSON(path.join(docsRoot, 'benchmarks', 'results.json'))
const mailRaw = readJSON(benchmarkFile('mail'))
for (const [file, expected] of Object.entries(localRaw.metadata.harness_sha256)) {
  const actual = crypto.createHash('sha256').update(fs.readFileSync(path.join(docsRoot, 'benchmarks', file))).digest('hex')
  if (actual !== expected) throw new Error(`local benchmark source changed: ${file}; rerun benchmarks/run.mjs`)
}

const cacheRows = required(cacheRaw.get_bytes, 'cache get_bytes').map((row) => ({
  driver: row.Driver === 'nats_bucket_ttl' ? 'nats' : row.Driver.replace(/^sql_/, ''),
  label: title(row.Driver),
  value: row.NsOp,
  bytes: row.BytesOp,
  allocs: row.AllocsOp,
  kind: row.Driver === 'memory' ? 'process' : ['file', 'sql_sqlite'].includes(row.Driver) ? 'local' : 'service'
}))

const queueRows = queueRaw
  .map((row) => ({
    driver: row.driver,
    label: title(row.driver),
    value: row.ns_op,
    bytes: row.b_op,
    allocs: row.allocs_op,
    kind: row.driver === 'null' ? 'noop' : ['sync', 'workerpool'].includes(row.driver) ? 'process' : row.driver === 'sqlite' ? 'local' : 'service'
  }))

const eventRows = eventsRaw
  .filter((row) => row.name === 'SyncPublishRoundTrip' || row.set === 'Integration')
  .map((row) => {
    const driver = row.name.includes('/') ? row.name.split('/').at(-1) : 'sync'
    return {
      driver: driver === 'natsjetstream' ? 'jetstream' : driver,
      label: driver === 'sync' ? 'Synchronous' : title(driver),
      value: row.ns_op,
      bytes: row.b_op,
      allocs: row.allocs_op,
      kind: driver === 'sync' ? 'process' : 'service'
    }
  })

const storageRows = required(storageRaw.get_small, 'storage get_small').map((row) => ({
  driver: row.driver === 'rclone_local' ? 'rclone' : row.driver,
  label: title(row.driver),
  value: row.ns_op,
  bytes: row.bytes_op,
  allocs: row.allocs_op,
  kind: row.driver === 'memory' ? 'process' : ['local', 'rclone_local'].includes(row.driver) ? 'local' : 'service'
}))

const webScenarios = ['live_plain_text', 'static_text', 'path_param_json', 'middleware_chain'].map((scenario) => {
  const samples = webRaw.samples.filter((sample) => sample.scenario === scenario)
  const frameworks = [...new Set(samples.map((sample) => sample.framework))]
  return {
    id: scenario,
    rows: frameworks.map((framework) => {
      const rows = samples.filter((sample) => sample.framework === framework)
      const aggregate = required(webRaw.aggregates.find(
        (row) => row.scenario === scenario && row.framework === framework
      ), `web ${scenario}/${framework}`)
      return {
        label: {
          goforj_web: 'GoForj Web',
          net_http: 'net/http',
          gorilla_mux: 'Gorilla Mux',
          httprouter: 'httprouter',
          laravel_go: 'Laravel Go',
          goravel: 'Goravel (Gin)'
        }[framework] || title(framework),
        framework,
        throughput: aggregate.throughput_per_second_median,
        throughputSamples: rows.map((row) => row.throughput_per_second),
        latencySamples: rows.map((row) => row.nanoseconds_per_op),
        nsOp: aggregate.nanoseconds_per_op_median,
        bytes: aggregate.bytes_per_op_median,
        allocs: aggregate.allocs_per_op_median
      }
    })
  }
})

// summarizeSamples builds the chart rows and preserves the observed spread.
const summarizeSamples = (family, samples, count, scenario) => proof.drivers[family].map((driver) => {
  const rows = samples.filter((row) => row.family === family && row.driver === driver && row.scenario === scenario)
  if (rows.length !== count) throw new Error(`expected ${count} benchmark samples: ${[family, scenario, driver].filter(Boolean).join('/')}`)
  return {
    driver,
    label: title(driver),
    value: median(rows.map((row) => row.ns_op)),
    bytes: median(rows.map((row) => row.bytes_op)),
    allocs: median(rows.map((row) => row.allocs_op)),
    latencySamples: rows.map((row) => row.ns_op),
    throughputSamples: rows.map((row) => 1e9 / row.ns_op),
    kind: ['fake', 'log'].includes(driver) ? 'process' : driver === 'sqlite' ? 'local' : 'service'
  }
})
const mailRows = summarizeSamples('mail', mailRaw.samples, 7)
const databaseWorkloads = databaseScenarios.map(id => ({
  id,
  rows: summarizeSamples('database', localRaw.samples, databaseSampleCount, id)
}))
const databaseRows = databaseWorkloads[0].rows

// localSource links to the committed artifact with the exact measured harness fingerprints.
const localSource = (repo) => {
  const relative = 'benchmarks/results.json'
  const revision = execFileSync('git', ['-C', docsRoot, 'log', '-1', '--format=%H', '--', relative], { encoding: 'utf8' }).trim()
  if (!revision) throw new Error('commit the local benchmark artifact before collecting performance data')
  return {
    repo, repository: 'goforj/docs', path: relative, revision,
    sha256: crypto.createHash('sha256').update(fs.readFileSync(path.join(docsRoot, relative))).digest('hex')
  }
}

const findRow = (rows, label) => required(rows.find((row) => row.label === label), label)

const stats = {
  generatedAt: new Date().toISOString().slice(0, 10),
  totals: proof.totals,
  highlights: [
    { library: 'Cache', label: 'Memory GetBytes', value: findRow(cacheRows, 'Memory').value, unit: 'ns/op' },
    { library: 'Queue', label: 'Synchronous Dispatch return', value: findRow(queueRows, 'Sync').value, unit: 'ns/op' },
    { library: 'Events', label: 'Publish + handler round trip', value: findRow(eventRows, 'Synchronous').value, unit: 'ns/op' },
    { library: 'Storage', label: 'Memory small-object Get', value: findRow(storageRows, 'Memory').value, unit: 'ns/op' }
  ],
  driverStories: [
    { id: 'cache', title: 'Cache reads', operation: 'GetBytes', rows: cacheRows },
    { id: 'queue', title: 'Queue dispatch', operation: 'Queue', rows: queueRows },
    { id: 'events', title: 'Event round trips', operation: 'Publish + handle', rows: eventRows },
    { id: 'storage', title: 'Small-file reads', operation: 'Get', rows: storageRows },
    { id: 'mail', title: 'Mail client send', operation: 'Send', rows: mailRows },
    { id: 'database', title: 'GORM indexed reads', operation: 'First', rows: databaseRows }
  ],
  web: {
    metadata: webRaw.metadata,
    scenarios: webScenarios
  },
  local: { metadata: localRaw.metadata, scenarios: databaseWorkloads },
  mail: { metadata: mailRaw.metadata },
  driverCoverage: Object.entries(proof.drivers).map(([id, drivers]) => {
    const measured = { cache: cacheRows, queue: queueRows, events: eventRows, storage: storageRows, mail: mailRows, database: databaseRows }[id] || []
    return {
      id,
      drivers: drivers.map((driver) => ({
        id: driver,
        label: driver === 'sync' ? 'Synchronous' : title(driver),
        results: measured.filter((row) => row.driver === driver)
      }))
    }
  }),
  benchmarkLibraries: proof.repos
    .filter((repo) => repo.benchmarks > 0)
    .map((repo) => ({ repo: repo.repo, benchmarks: repo.benchmarks })),
  sources: [...['cache', 'events', 'queue', 'storage', 'web', 'mail'].map(source), localSource('database')]
}

const output = JSON.stringify(stats, null, 2) + '\n'

if (check) {
  const current = readJSON(outputFile)
  const expected = JSON.parse(output)
  if (JSON.stringify(comparablePerformanceData(current)) !== JSON.stringify(comparablePerformanceData(expected))) {
    throw new Error(`performance statistics are stale; run: node bin/collect-performance-stats.mjs ${reposRoot}`)
  }
  console.log(`performance statistics are current: ${outputFile}`)
} else {
  fs.mkdirSync(path.dirname(outputFile), { recursive: true })
  fs.writeFileSync(outputFile, output)
  console.log(`wrote ${outputFile}`)
  console.log({ highlights: stats.highlights, driverStories: stats.driverStories.length })
}
