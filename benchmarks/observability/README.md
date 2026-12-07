# Observability overhead benchmarks

The [observability comparison](https://goforj.dev/observability#telemetry-overhead) measures the same operations with five telemetry configurations in one GoForj App.

| Configuration | Built-in metrics | OpenTelemetry spans | Local trace retention |
| --- | --- | --- | --- |
| Off | Disabled | Disabled | Disabled |
| Metrics only | Enabled | Disabled | Disabled |
| Tracing only | Disabled | Every execution | Disabled |
| Metrics + idle Lighthouse | Enabled | Inactive capture gate | Disabled |
| Capture every execution | Enabled | Every execution | Up to 128 retained at a time |

The counter reference measures a single increment on an already-resolved GoForj Metrics counter. The workload measurements use the normal App instrumentation, which includes labeled counters, histograms, and gauges.

The fixture measures an HTTP JSON response, a SQLite primary-key read, a memory cache hit, a memory storage read, an in-process event delivery, a completed synchronous queue job, a completed scheduled callable, a password login that creates a session, and a log mail send. The combined request reads from both cache and SQLite before it returns JSON over a reused loopback HTTP connection. Standalone resource operations run within an execution scope to measure their contribution to local capture. HTTP, jobs, and schedules also use their framework-owned boundaries.

Run the comparison from the repository root with Go and Node.js on macOS or Linux.

```sh
node benchmarks/observability/run.mjs
node benchmarks/observability/check.mjs
```

The runner installs the pinned GoForj and Wire versions, renders into a temporary directory, and compiles the probe once. It rotates configuration order across seven rounds at `GOMAXPROCS=1`. Each sample targets 500 ms. Provider setup, seeding, and warmup happen before the timer. The probe checks that each workload succeeds and that its counter and local trace change as expected for the configuration. A temporary span recorder verifies tracing-only work during warmup and is detached before timing. Standalone operations use the same execution source label in each mode.

The small JSON response uses an in-process response recorder. The combined request measures a full round trip and includes client allocations. The idle configuration applies the same inactive capture gate as a Lighthouse agent waiting for an Inspect subscriber. The fixture holds logging settings constant, discards application log output, and disables OTLP export. These measurements cover the work inside the App. Prometheus scrapes, exporting spans and logs, and sending data to remote drivers need their own measurements.

`results.txt` contains the original Go benchmark rows by round and configuration. The site shows medians of the run averages for time and allocated bytes per operation. Added time is the median of the differences within each round. The percentage divides added time by the median with telemetry off. Host variation can move small differences in either direction.

When a capture runs before tagging, the data records the measured framework commit and the published release commit. Both commits contain the same source tree.

## Interpreting large percentages

In-memory cache and storage reads take a fraction of a microsecond. Use the absolute time difference alongside the percentage when comparing those reads with longer operations. Event delivery updates instruments at publish, delivery start, and delivery completion.

The capture configuration also times starting and ending the execution span, recording the operation's details, and retaining the finished record. The standalone read includes a full execution scope. A request that makes several reads shares its root span across those reads.
