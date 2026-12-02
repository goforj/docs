const workloads = {
  cache: {
    operation: 'Read a cached byte value',
    conditions: 'Reads from a seeded cache. Networked drivers use local service fixtures.'
  },
  queue: {
    operation: 'Dispatch a job',
    conditions: 'Timing ends when dispatch returns. It does not include job completion, and Core NATS publish return does not confirm durability.'
  },
  events: {
    operation: 'Publish an event and observe delivery',
    conditions: 'Includes handler delivery and the local service round trip for networked drivers.'
  },
  storage: {
    operation: 'Read a small object',
    conditions: 'Reads a previously written object from local fixtures. The rclone result uses a filesystem remote.'
  },
  mail: {
    operation: 'Send one message with a 4 KiB attachment',
    conditions: 'Measures client return against local fixtures. These are not live provider or inbox delivery timings.'
  }
}

// performanceSourceLink pins chart links to the commit that supplied the results.
export function performanceSourceLink(evidence, id, reproduce = false) {
  const source = evidence.sources.find(entry => entry.repo === id)
  const instructions = id === 'database' ? 'benchmarks/README.md' : ['mail', 'web'].includes(id) ? 'docs/bench/README.md' : 'README.md#benchmarks'
  return `https://github.com/${source.repository || `goforj/${id}`}/blob/${source.revision}/${reproduce ? instructions : source.path}`
}

// libraryBenchmarkPreview exposes a compact view of the same records used by the Performance page.
export function libraryBenchmarkPreview(slug, evidence) {
  const links = () => ({
    source: performanceSourceLink(evidence, slug),
    reproduce: performanceSourceLink(evidence, slug, true)
  })
  if (slug === 'web') {
    const scenario = evidence.web.scenarios.find(entry => entry.id === 'path_param_json')
    if (!scenario?.rows.length) return null
    return {
      operation: 'Read a path parameter and return JSON',
      conditions: 'In-process router dispatch, without a network socket or application logic.',
      href: '/performance#bench-http-path_param_json',
      http: true,
      ...links(),
      rows: scenario.rows.map(row => ({ ...row, driver: row.framework, value: row.nsOp, kind: 'router' }))
    }
  }

  const workload = workloads[slug]
  if (!workload) return null
  const story = evidence.driverStories.find(entry => entry.id === slug)
  if (!story?.rows.some(row => row.kind !== 'noop')) return null
  return {
    ...workload,
    href: `/performance#bench-${slug}`,
    ...links(),
    rows: story.rows
  }
}
