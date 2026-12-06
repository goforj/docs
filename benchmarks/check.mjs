import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { databaseHarnessFiles, databaseSampleCount, parseDatabaseSamples } from './database-results.mjs'

const root = path.dirname(fileURLToPath(import.meta.url))
const data = JSON.parse(fs.readFileSync(path.join(root, 'results.json'), 'utf8'))
assert.equal(data.metadata.sample_count, databaseSampleCount)
assert.deepEqual(Object.keys(data.metadata.harness_sha256).sort(), [...databaseHarnessFiles].sort())
for (const [file, expectedHash] of Object.entries(data.metadata.harness_sha256)) {
  const actual = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex')
  assert.equal(actual, expectedHash, `benchmark source changed: rerun benchmarks/run.mjs (${file})`)
}
const raw = fs.readFileSync(path.join(root, 'results.txt'), 'utf8')
assert.deepEqual(data.samples, parseDatabaseSamples(raw))
console.log(`Database benchmark artifacts match the harness and all ${data.samples.length} recorded samples.`)
