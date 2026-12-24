import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { fileURLToPath } from 'node:url'

const cwd = fileURLToPath(new URL('.', import.meta.url))
const read = file => readFileSync(cwd + file, 'utf8')
const docker = (...args) => execFileSync('docker', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()
const clients = ['raw', 'orm', 'gorm', 'eloquent']
const rounds = 8
const iterations = 1000
const n = iterations
const sum = n * (n + 1) / 2
const last = sum + 38 * n + Math.floor(n / 2)
const unchanged = '2000/2001000/0/0/0'
const expected = {
  find: [sum, unchanged],
  list: [last, unchanged],
  related: [last + 2 * n, unchanged],
  count: [1000 * n, unchanged],
  insert: [2000 * n + sum, `${2000+n}/${2001000+2000*n+sum}/0/0/${n}`],
  update: [n, `2000/2001000/${n}/${sum}/0`],
  delete: [n, `${2000-n}/${2001000-sum}/0/0/0`],
}
const operations = Object.keys(expected)
const inputs = ['Dockerfile', 'composer.json', 'composer.lock', 'go.mod', 'go.sum', 'fixture.sql', 'state.sql', 'main.go', 'eloquent.php', 'run.mjs']
const fingerprint = createHash('sha256').update(JSON.stringify(inputs.map(read))).digest('hex')
const version = name => read('go.mod').split('\n').find(line => line.trim().startsWith(name + ' ')).trim().split(' ')[1]
const versions = {
  go: read('Dockerfile').match(/golang:([\d.]+)/)[1],
  orm: version('goforj.dev/orm'),
  gorm: version('gorm.io/gorm'),
  eloquent: JSON.parse(read('composer.lock')).packages.find(p => p.name === 'illuminate/database').version,
}

function order(round) {
  const offset = round % clients.length
  const sequence = [...clients.slice(offset), ...clients.slice(0, offset)]
  return round < clients.length ? sequence : sequence.reverse()
}

export function verify(data) {
  assert.equal(data.fingerprint, fingerprint, 'Benchmark sources changed. Rerun the comparison.')
  assert.deepEqual(data.versions, versions)
  assert.equal(data.iterations, iterations)
  assert.equal(data.runs.length, rounds * clients.length)
  assert.match(data.engine, / [a-f0-9]{64}$/)
  for (const key of ['cpu', 'php', 'arch', 'sqlite', 'date']) assert.ok(data[key]?.trim())
  data.runs.forEach(({ client, round, results }, i) => {
    assert.equal(round, Math.floor(i / clients.length))
    assert.equal(client, order(round)[i % clients.length])
    assert.deepEqual(Object.keys(results).sort(), [...operations].sort())
    for (const [op, { ns, sum, state }] of Object.entries(results)) {
      const label = `${client} round ${round} ${op}`
      assert.ok(Number.isSafeInteger(ns) && ns > 0, label)
      assert.deepEqual([sum, state], expected[op], label)
    }
  })
}

function collect() {
  const image = docker('build', '-q', '.')
  const run = (...args) => JSON.parse(docker('run', '--rm', '--network', 'none', image, ...args))
  const [php, sqlite, arch] = run('php', '-r', 'echo json_encode([PHP_VERSION, SQLite3::version()["versionString"], php_uname("m")]);')
  const data = { date: new Date().toISOString().slice(0, 10), cpu: cpus()[0].model, arch, php, sqlite,
    versions, fingerprint, iterations, runs: [] }
  for (let round = 0; round < rounds; round++) {
    const ops = round % 2 ? [...operations].reverse() : operations
    for (const client of order(round)) {
      console.log(`Round ${round + 1}/${rounds}  ${client}`)
      const command = client === 'eloquent' ? ['php', 'eloquent.php'] : ['models', client]
      const results = run(...command, String(iterations), ...ops)
      for (const sample of Object.values(results)) {
        data.engine ??= sample.engine
        assert.equal(sample.engine, data.engine, 'SQLite source mismatch')
        delete sample.engine
      }
      data.runs.push({ round, client, results })
    }
  }
  verify(data)
  const temp = cwd + 'results.json.' + process.pid
  writeFileSync(temp, JSON.stringify(data, null, 2) + '\n')
  renameSync(temp, cwd + 'results.json')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === '--check') verify(JSON.parse(read('results.json')))
  else if (process.argv.length === 2) collect()
  else throw new Error('Usage: node run.mjs [--check]')
  console.log('Verified all 224 samples.')
}
