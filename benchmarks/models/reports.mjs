// Snapshots captured before the repository move have no repository field.
export function runnerURL({ repository = 'goforj/orm', revision }, commit = revision) {
  if (!['goforj/orm', 'goforj/database'].includes(repository) || !/^[a-f0-9]{40}$/.test(commit)) {
    throw new Error('Invalid database benchmark source')
  }
  return `https://github.com/${repository}/tree/${commit}`
}

const labels = {
  insert_keys: 'Insert with generated IDs',
  insert_no_keys: 'Insert without reading IDs',
  upsert: 'Upsert',
  update: 'Update',
  pool_find: 'Find by ID',
  pool_mixed: '90% reads, 10% updates',
  relationship_empty: 'No children',
  relationship_skew_three_levels: 'Three levels, uneven branches',
  relationship_large_three_levels: 'Three levels, large collection',
  relationship_many_to_many: 'Many to many',
  projection: 'Select two columns',
  find: 'Find by ID',
  list: 'List 20 posts',
}
const clients = {
  sql: 'Raw SQL', orm: 'GoForj ORM', orm_sql: 'GoForj named SQL',
  sqlc: 'sqlc', bob: 'Bob', sqlx: 'sqlx', xorm: 'XORM',
}

export function scenarios(report) {
  const groups = new Map()
  for (const result of report.results) {
    const { workload, batch_size: size, workers, client } = result
    const pool = workload.startsWith('pool_')
    const batch = ['insert_keys', 'insert_no_keys', 'upsert', 'update'].includes(workload)
    const key = [workload, size, workers].join('/')
    const suffix = pool ? ` · ${workers} worker${workers > 1 ? 's' : ''}` : batch ? ` · ${size.toLocaleString('en-US')} rows` : ''
    if (!groups.has(key)) groups.set(key, { key, pool, batch, label: labels[workload] + suffix, rows: [] })
    const group = groups.get(key)
    if (!labels[workload] || !clients[client] || !result.verified || group.rows.some(row => row.client === client)) {
      throw new Error('Invalid benchmark ' + key + '/' + client)
    }
    group.rows.push({ ...result, label: clients[client] })
  }
  return [...groups.values()]
}

export function releaseRows(history, name) {
  return ['base', 'current'].map(key => {
    const series = history.series[name][key]
    const medians = history.metrics.map((_, i) => {
      const sorted = series.map(row => row[i]).sort((a, b) => a - b)
      const mid = (sorted.length - 1) / 2
      return (sorted[Math.floor(mid)] + sorted[Math.ceil(mid)]) / 2
    })
    return { version: history.versions[key], revision: history.commits[key === 'base' ? 'Base' : 'Current'], medians }
  })
}
