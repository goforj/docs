#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { databaseHarnessFiles, databaseSampleCount, parseDatabaseSamples } from './database-results.mjs'

const root = path.dirname(fileURLToPath(import.meta.url))
const containers = []
const env = { ...process.env, GOWORK: 'off', GOMAXPROCS: '1' }
const run = (command, args, options = {}) => {
  const result = spawnSync(command, args, { cwd: root, env, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, ...options })
  if (result.status !== 0) throw new Error(`${command} ${args[0]} failed: ${result.stderr || result.stdout || result.error}`)
  return result.stdout.trim()
}
const start = (image, port, settings) => {
  const id = run('docker', ['run', '--detach', '--rm', '--publish', `127.0.0.1::${port}`, ...settings.flatMap(value => ['--env', value]), image])
  containers.push(id)
  const address = run('docker', ['port', id, `${port}/tcp`])
  const mapped = address.split(':').at(-1)
  return { id, port: mapped, image, digest: JSON.parse(run('docker', ['image', 'inspect', image]))[0].Id }
}
const ready = async (service, command) => {
  for (let attempt = 0; attempt < 90; attempt++) {
    const result = spawnSync('docker', ['exec', service.id, ...command], { encoding: 'utf8' })
    if (result.status === 0) return
    await new Promise(resolve => setTimeout(resolve, 1000))
  }
  throw new Error(`${service.image} readiness timed out`)
}
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex')
try {
  const mysql = start('mysql:8.4', 3306, ['MYSQL_ROOT_PASSWORD=local-benchmark', 'MYSQL_DATABASE=benchmark'])
  const postgres = start('postgres:16-alpine', 5432, ['POSTGRES_PASSWORD=local-benchmark', 'POSTGRES_DB=benchmark'])
  await ready(mysql, ['mysqladmin', 'ping', '--host=127.0.0.1', '--user=root', '--password=local-benchmark', '--silent'])
  await ready(postgres, ['pg_isready', '--username=postgres', '--dbname=benchmark'])
  env.FORJ_BENCH_MYSQL_DSN = `root:local-benchmark@tcp(127.0.0.1:${mysql.port})/benchmark?parseTime=true&loc=UTC`
  env.FORJ_BENCH_POSTGRES_DSN = `host=127.0.0.1 port=${postgres.port} user=postgres password=local-benchmark dbname=benchmark sslmode=disable TimeZone=UTC`
  console.log(`Running database benchmarks: ${databaseSampleCount} one-second samples per workload and driver, GOMAXPROCS=1.`)
  const output = run('go', ['test', '-run=^$', '-bench=^BenchmarkDatabase$', '-benchmem', `-count=${databaseSampleCount}`, '-benchtime=1s', '-cpu=1', '-timeout=20m'])
  const samples = parseDatabaseSamples(output)
  const results = {
    metadata: {
      captured_at: new Date().toISOString(), go_version: run('go', ['version']), goos: run('go', ['env','GOOS']), goarch: run('go',['env','GOARCH']),
      cpu: os.cpus()[0].model, gomaxprocs: 1, sample_count: databaseSampleCount, benchmark_time: '1s',
      packages: { gorm: 'v1.30.0', mysql_driver: 'v1.6.0', postgres_driver: 'v1.6.0', pgx: 'v5.9.2', sqlite_driver: 'github.com/glebarez/sqlite v1.11.0' },
      fixtures: [mysql,postgres].map(({image,digest})=>({image,digest})),
      harness_sha256: Object.fromEntries(databaseHarnessFiles.map(file=>[file,hash(file)])),
      database: 'Sequential GORM point reads, 20-row range reads, committed updates, and an 80/20 point-read and update mix. Fixtures use 1,000 rows, one pooled connection, and unmodified database durability settings. MySQL and PostgreSQL run in local containers. SQLite uses a temporary file. Startup, migration, seeding, and warmup are outside the timer.'
    }, samples
  }
  fs.writeFileSync(path.join(root,'results.json'),JSON.stringify(results,null,2)+'\n')
  fs.writeFileSync(path.join(root,'results.txt'),output+'\n')
  console.log(`Recorded ${samples.length} samples across four workloads and three database drivers.`)
} finally {
  for (const id of containers.reverse()) spawnSync('docker',['rm','--force',id],{stdio:'ignore'})
}
