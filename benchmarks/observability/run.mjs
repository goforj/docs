import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { benchmarkTime, frameworkVersion, harnessHashes, modes, parseRuns, rounds, wireVersion } from './measurements.mjs'

const directory = path.dirname(fileURLToPath(import.meta.url))
const temp = fs.mkdtempSync(path.join(fs.realpathSync('/tmp'), 'goforj-observability-'))
const bin = path.join(temp, 'bin')
const app = path.join(temp, 'app')
const executable = path.join(bin, 'observability.test')
const inherited = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
  !/^(APP_|API_|AUTH_|CACHE_|CRON_TZ$|DB_|EVENTS_|FORJ_|GOFORJ_|HTTP_|LIGHTHOUSE_|MAIL_|METRICS_|OTEL_|QUEUE_|STORAGE_|GOOS$|GOARCH$)/.test(key)
))
const env = { ...inherited, GOBIN: bin, GOWORK: 'off', GOFLAGS: '', PATH: `${bin}${path.delimiter}${process.env.PATH}` }
const metricKeys = ['HTTP', 'DATABASE', 'CACHE', 'STORAGE', 'EVENTS', 'QUEUE', 'SCHEDULER', 'AUTH', 'MAIL']

function run(command, args, cwd, options = {}) {
  const result = spawnSync(command, args, { cwd, env, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, ...options })
  if (result.status !== 0) throw new Error(`${command} ${args[0]} failed: ${result.stderr || result.stdout || result.error}`)
  return result.stdout
}

function setLocalDrivers() {
  const file = path.join(app, '.env')
  const drivers = {
    QUEUE_DRIVER: 'sync', QUEUE_SUPPORTED_DRIVERS: 'sync',
    MAIL_DRIVER: 'log', MAIL_SUPPORTED_DRIVERS: 'log',
    STORAGE_DRIVER: 'memory', STORAGE_SUPPORTED_DRIVERS: 'memory,local'
  }
  const replaced = new Set([...Object.keys(drivers), 'STORAGE_ROOT'])
  const defaults = fs.readFileSync(file, 'utf8').trimEnd().split('\n')
    .filter(line => !replaced.has(line.split('=', 1)[0]))
  fs.writeFileSync(file, [...defaults, ...Object.entries(drivers).map(([key, value]) => `${key}=${value}`), ''].join('\n'))
}

function benchmark(mode) {
  const probeEnv = {
    ...env,
    APP_ENV: 'local',
    GOMAXPROCS: '1',
    HTTP_ACCESS_LOG_ENABLED: 'true',
    LIGHTHOUSE_ENABLED: 'false',
    BENCH_OBSERVABILITY_MODE: mode,
    LIGHTHOUSE_INSPECT_ENABLED: String(mode === 'idle' || mode === 'capture'),
    LIGHTHOUSE_INSPECT_MAX_TOTAL: '128',
    LIGHTHOUSE_INSPECT_SAMPLE_RATE: '1',
    OTEL_TRACES_EXPORTER: 'none',
    OTEL_LOGS_EXPORTER: 'none'
  }
  if (mode === 'tracing') probeEnv.OTEL_TRACES_SAMPLER = 'always_on'
  for (const key of metricKeys) probeEnv[`METRICS_${key}_ENABLED`] = String(mode !== 'off' && mode !== 'tracing')
  return run(executable, [
    '-test.run=^$', '-test.bench=^BenchmarkObservability$', '-test.benchmem',
    `-test.benchtime=${benchmarkTime}`, '-test.cpu=1', '-test.timeout=2m'
  ], app, { env: probeEnv }).split('\n').filter(line => line.startsWith('BenchmarkObservability/'))
}

try {
  fs.mkdirSync(bin)
  fs.mkdirSync(app)
  fs.copyFileSync(path.join(directory, 'project.yml'), path.join(app, '.goforj.yml'))
  console.log(`Rendering one disposable App with GoForj ${frameworkVersion}.`)
  const install = { stdio: ['ignore', 'ignore', 'inherit'] }
  run('go', ['install', `github.com/goforj/goforj/cmd/forj@${frameworkVersion}`], temp, install)
  run('go', ['install', `github.com/goforj/wire/cmd/wire@${wireVersion}`], temp, install)
  run('forj', ['render'], app)
  setLocalDrivers()
  run('forj', ['generate', '--queue', '--mail', '--storage'], app)
  fs.copyFileSync(path.join(directory, 'probe_test.go.tmpl'), path.join(app, 'app/wire/observability_bench_test.go'))
  run('go', ['test', '-c', '-o', executable, './app/wire'], app)
  run('go', ['vet', './app/wire'], app)

  const raw = []
  for (let round = 1; round <= rounds; round++) {
    // Rotate modes so no one configuration always runs first on a cooler host.
    const start = (round - 1) % modes.length
    const order = [...modes.slice(start), ...modes.slice(0, start)]
    for (const mode of order) {
      console.log(`Round ${round}/${rounds}, ${mode}.`)
      raw.push(`round ${round} ${mode}`, ...benchmark(mode))
    }
  }
  const results = raw.join('\n') + '\n'
  const measured = parseRuns(results)
  const metadata = {
    capturedAt: new Date().toISOString(),
    frameworkVersion, wireVersion, benchmarkTime, rounds, gomaxprocs: 1,
    goVersion: run('go', ['version'], app).trim().replace(/^go version /, ''),
    cpu: os.cpus()[0].model,
    harnessHashes: harnessHashes()
  }
  fs.writeFileSync(path.join(directory, 'results.txt'), results)
  fs.writeFileSync(path.join(directory, '../../docs/.vitepress/data/observability-overhead.json'), JSON.stringify({ metadata, measured }, null, 2) + '\n')
  console.log(`Recorded ${measured.length} workload runs and ${rounds} direct counter samples.`)
} finally {
  fs.rmSync(temp, { recursive: true, force: true })
}
