import { metricValue } from './performance-measurements.mjs'

const critical95 = [0, 12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.160, 2.145, 2.131, 2.120, 2.110, 2.101, 2.093, 2.086, 2.080, 2.074, 2.069, 2.064, 2.060, 2.056, 2.052, 2.048, 2.045, 2.042]
const sampleKeys = { time: 'latencySamples', ops: 'throughputSamples', allocs: 'allocsSamples', bytes: 'bytesSamples' }

// variation uses the sample standard deviation, including the slowest rounds.
function variation(values) {
  if (values.length < 2) return null
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  if (!(mean > 0)) return null
  return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1)) / mean
}

// Match by round ID so missing samples never shift later values into the wrong row.
export function roundTimes(rows) {
  const times = new Map()
  for (const row of rows) {
    for (const { round, time } of row.rounds ?? []) {
      if (!times.has(round)) times.set(round, new Map())
      times.get(round).set(row.driver, time)
    }
  }
  return [...times].sort(([a], [b]) => a - b).map(([round, values]) => ({
    round, times: rows.map(row => values.get(row.driver)),
  }))
}

// compareBenchmark pairs rounds before computing a Student t interval on log ratios.
export function compareBenchmark(row, baseline, metric) {
  if (!baseline) return { delta: null, interval: null, count: 0 }
  if (row.driver === baseline.driver) return { delta: 0, interval: null, count: 0, baseline: true }
  const reference = metricValue(baseline, metric)
  const delta = reference > 0 ? 100 * (metricValue(row, metric) / reference - 1) : null
  const baseRounds = new Map((baseline.rounds ?? []).map(run => [run.round, run[metric]]))
  const pairs = (row.rounds ?? []).filter(run => Number.isFinite(run[metric]) && run[metric] > 0 && Number.isFinite(baseRounds.get(run.round)) && baseRounds.get(run.round) > 0)
  if (pairs.length < 2) return { delta, interval: null, count: pairs.length }
  const ratios = pairs.map(run => run[metric] / baseRounds.get(run.round))
  const fasterRounds = metric === 'time' ? ratios.filter(ratio => ratio < 1).length : undefined
  const logs = ratios.map(Math.log)
  const mean = logs.reduce((sum, value) => sum + value, 0) / logs.length
  const variance = logs.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (logs.length - 1)
  // The 30-degree critical value is conservative for larger sample counts.
  const margin = critical95[Math.min(30, logs.length - 1)] * Math.sqrt(variance / logs.length)
  const reverse = pairs.map(run => baseRounds.get(run.round) / run[metric])
  const pairedCV = Math.sqrt(variation(ratios) * variation(reverse))
  return { delta, pairedDelta: 100 * Math.expm1(mean), interval: [100 * Math.expm1(mean - margin), 100 * Math.expm1(mean + margin)], count: pairs.length, pairedCV, fasterRounds }
}

export function percent(value) {
  if (!Number.isFinite(value)) return 'unavailable'
  const rounded = Number(value.toFixed(1))
  return `${rounded > 0 ? '+' : ''}${rounded}%`
}

export function intervalLabel(comparison) {
  if (!comparison.interval) return 'Paired 95% CI unavailable'
  const rounds = comparison.fasterRounds === undefined
    ? `${comparison.count} paired rounds`
    : `Faster in ${comparison.fasterRounds} of ${comparison.count} rounds`
  return `Paired change ${percent(comparison.pairedDelta)} · 95% CI ${percent(comparison.interval[0])} to ${percent(comparison.interval[1])} · ${rounds}`
}

// completeTiming requires all 24 distinct rounds so two incomplete rows cannot look conclusive.
function completeTiming(row) {
  return Number.isFinite(row.value) && row.value > 0 && row.rounds?.length === 24 &&
    row.rounds.every(run => Number.isInteger(run.round) && run.round >= 0 && run.round < 24 && Number.isFinite(run.time) && run.time > 0) &&
    new Set(row.rounds.map(run => run.round)).size === 24
}

// ormTimingEvidence keeps the warning and the comparisons shown in Methodology in sync.
export function ormTimingEvidence(rows) {
  const orms = sortBenchmarks(rows.filter(row => row.driver !== 'raw'), 'time')
  if (orms.length < 2) return { uncertain: false, pairs: [] }
  const incomplete = orms.filter(row => !completeTiming(row)).map(row => row.label)
  if (incomplete.length) return { uncertain: true, incomplete, pairs: [] }
  const [first, ...others] = orms
  const variable = orms.filter(row => variation(row.rounds.map(run => run.time)) > 0.1).map(row => row.label)
  const pairs = others.map(row => {
    const pair = compareBenchmark(first, row, 'time')
    const reasons = []
    if (pair.delta > -5) reasons.push('median gap under 5%')
    if (!Number.isFinite(pair.pairedCV) || pair.pairedCV > 0.05) reasons.push('high paired variation')
    if (!(pair.interval?.[1] < 0)) reasons.push('interval reaches or exceeds zero')
    return { label: row.label, pair, reasons }
  })
  const uncertain = variable.length > 0 || pairs.some(entry => entry.reasons.length)
  return { uncertain, first: first.label, pairs, variable }
}

// benchmarkWarnings describes spread without treating overlapping ranges as a significance test.
export function benchmarkWarnings(rows, baseline, metric = 'time') {
  const key = sampleKeys[metric]
  const variable = rows.filter(row => variation(row[key] ?? []) > 0.1).map(row => row.label)
  const baseSamples = baseline?.[key] ?? []
  const overlap = baseSamples.length ? rows.filter(row => row.driver !== baseline.driver && row[key]?.length && Math.min(...row[key]) <= Math.max(...baseSamples) && Math.max(...row[key]) >= Math.min(...baseSamples)).map(row => row.label) : []
  return { variable, overlap }
}

// sortBenchmarks orders the selected metric in its useful direction, with a stable label tie break.
export function sortBenchmarks(rows, metric, reverse = false) {
  const direction = (metric === 'ops' ? -1 : 1) * (reverse ? -1 : 1)
  return [...rows].sort((a, b) => direction * (metricValue(a, metric) - metricValue(b, metric)) || a.label.localeCompare(b.label))
}

// formatBenchmarkBytes chooses binary units while retaining small allocation counts.
export function formatBenchmarkBytes(value) {
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB']
  const index = value > 0 ? Math.min(units.length - 1, Math.max(0, Math.floor(Math.log(value) / Math.log(1024)))) : 0
  return `${Number((value / 1024 ** index).toFixed(2)).toLocaleString('en-US')} ${units[index]}`
}
