import assert from 'node:assert/strict'
import fs from 'node:fs'
import { benchmarkTime, frameworkVersion, harnessHashes, parseRuns, rounds, wireVersion } from './measurements.mjs'

const data = JSON.parse(fs.readFileSync(new URL('../../docs/.vitepress/data/observability-overhead.json', import.meta.url)))
assert.equal(data.metadata.frameworkVersion, frameworkVersion)
assert.equal(data.metadata.wireVersion, wireVersion)
assert.equal(data.metadata.benchmarkTime, benchmarkTime)
assert.equal(data.metadata.rounds, rounds)
assert.equal(data.metadata.gomaxprocs, 1)
assert.deepEqual(data.metadata.harnessHashes, harnessHashes(), 'the benchmark changed, rerun run.mjs')
const raw = fs.readFileSync(new URL('results.txt', import.meta.url), 'utf8')
assert.deepEqual(data.measured, parseRuns(raw))
console.log(`Observability results match the harness and all ${data.measured.length} measured runs.`)
