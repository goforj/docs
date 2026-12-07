import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const rounds = 7
const duration = '300ms'
const expected = [
  'Feature/Boolean', 'Feature/TenantTargeting', 'Feature/PercentageRollout', 'Feature/RequestSnapshot',
  'Metrics/Counter', 'Metrics/LabeledCounter', 'Metrics/Histogram', 'Metrics/Scrape100', 'Metrics/Scrape1000',
]
const file = name => new URL(name, import.meta.url)
const read = name => readFileSync(file(name), 'utf8')
const sourceFiles = ['go.mod', 'go.sum', 'library_test.go', 'run.mjs']
const fingerprints = Object.fromEntries(sourceFiles.map(name => [
  name, createHash('sha256').update(read(name)).digest('hex'),
]))
const go = args => execFileSync('go', args, {
  cwd: fileURLToPath(file('.')),
  encoding: 'utf8',
  env: { ...process.env, GOWORK: 'off', GOMAXPROCS: '1' },
})
const median = values => values.sort((a, b) => a - b)[Math.floor(values.length / 2)]

function summarize(output) {
  const measurements = new Map(expected.map(name => [name, []]))
  for (const line of output.split('\n')) {
    if (!line.startsWith('Benchmark')) continue
    const match = /^Benchmark(\w+\/\w+)\s+\d+\s+([\d.]+)\s+ns\/op\s+(\d+)\s+B\/op\s+(\d+)\s+allocs\/op$/.exec(line.trim())
    assert.ok(match && measurements.has(match[1]), `unexpected benchmark row: ${line}`)
    measurements.get(match[1]).push(match.slice(2).map(Number))
  }
  return Object.fromEntries([...measurements].map(([name, samples]) => {
    assert.equal(samples.length, rounds, `expected ${rounds} measurements for ${name}`)
    assert.ok(samples.every(sample => sample.every(Number.isFinite) && sample[0] > 0))
    const latencySamples = samples.map(sample => sample[0])
    return [name, {
      ns: median([...latencySamples]),
      bytes: median(samples.map(sample => sample[1])),
      allocs: median(samples.map(sample => sample[2])),
      latencySamples,
    }]
  }))
}

if (process.argv.includes('--check')) {
  const results = JSON.parse(read('results.json'))
  assert.deepEqual(results.metadata.sources, fingerprints)
  assert.equal(results.metadata.rounds, rounds)
  assert.equal(results.metadata.duration, duration)
  for (const key of ['goos', 'goarch', 'cpu']) {
    assert.equal(results.metadata[key], read('results.txt').match(new RegExp(`^${key}: (.+)$`, 'm'))?.[1])
  }
  assert.deepEqual(results.measurements, summarize(read('results.txt')))
  console.log('Library benchmark artifacts match the fixture and all recorded samples.')
} else {
  console.log(`Measuring ${expected.length} workloads, ${rounds} runs × ${duration} each.`)
  const output = go([
    'test', '-run=^$', '-bench=^Benchmark(Feature|Metrics)$', '-benchmem',
    `-benchtime=${duration}`, `-count=${rounds}`, '-cpu=1',
  ])
  const measurements = summarize(output)
  const packages = go(['list', '-m', '-f', '{{.Path}} {{.Version}}', 'github.com/goforj/feature', 'github.com/goforj/metrics'])
    .trim().split('\n').map(line => {
      const [name, version] = line.split(' ')
      return [name.split('/').at(-1), version]
    })
  const results = {
    metadata: {
      capturedAt: new Date().toISOString(),
      goVersion: go(['env', 'GOVERSION']).trim(),
      goos: output.match(/^goos: (.+)$/m)?.[1],
      goarch: output.match(/^goarch: (.+)$/m)?.[1],
      cpu: output.match(/^cpu: (.+)$/m)?.[1],
      rounds,
      duration,
      packages: Object.fromEntries(packages),
      sources: fingerprints,
    },
    measurements,
  }
  writeFileSync(file('results.txt'), output)
  writeFileSync(file('results.json'), JSON.stringify(results, null, 2) + '\n')
  console.log('Wrote library benchmark results.')
}
