import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const snapshot = name => fileURLToPath(new URL(`../../../../benchmarks/models/${name}.json`, import.meta.url))
const networkFile = snapshot('results')
const sqliteFile = snapshot('sqlite')

export default {
  watch: [networkFile, sqliteFile],
  load() {
    const network = JSON.parse(readFileSync(networkFile, 'utf8'))
    const sqlite = JSON.parse(readFileSync(sqliteFile, 'utf8'))
    // The four-engine archive includes a legacy SQLite run. Both views use the paired capture.
    delete network.sqlite
    for (const report of [network.postgres, network.mysql, network.mariadb, sqlite.sqlite, sqlite.sqlite3]) {
      // Keep verification fields in the downloadable sources. Charts need all rounds and three metrics.
      for (const { results } of report.runs) {
        for (const [workload, { ns, allocs, bytes }] of Object.entries(results)) {
          results[workload] = { ns, allocs, bytes }
        }
      }
    }
    return { network, sqlite }
  },
}
