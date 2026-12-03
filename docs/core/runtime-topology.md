---
title: Runtime Topology
description: Understand when an App runs HTTP, workers, and schedules together or in separate processes.
---

# Runtime Topology

An [App](/core/) can run HTTP, queue workers, and schedules in one process or give each role its own process. Each process starts an instance of the same App and constructs its own dependencies.

## Start with One Process

In [Run a Photo Job](/async/photo-job#verify-the-worker), a request submits work to the local queue. The worker can take that job because it shares the queue with HTTP in the same process.

For everyday development, use [`forj dev`](/developer-tools/forj-dev). To start the enabled roles directly, stop the watcher, then run `forj app` for the default App or `forj admin app` for the `admin` App.

## When to Split Processes {#split-only-the-process-boundary}

Give HTTP and workers separate processes when they need independent scaling, restarts, or resource limits. A separate scheduler process lets you control how many scheduler instances run. For each role, start the same binary with its [runtime command](/operations/runtime-processes#common-processes).

<span id="choose-shared-infrastructure-deliberately"></span>

Before splitting the photo App, configure a [shared queue backend](/async/queues#driver-configuration) so the worker can receive jobs from the HTTP process. Choose shared backends for cache, events, and files when multiple processes use the same data. Use a scheduler singleton or distributed locking when several instances can attempt the same schedule.

## Runtime Defaults

Default local ports follow App order. The default App comes first, followed by additional Apps in alphabetical order. Enabled components determine which ports are available. For the endpoints each role opens, see [Metrics](/operations/metrics#endpoints).

| App | HTTP | Metrics | Scheduler metrics | Worker metrics |
| --- | ---: | ---: | ---: | ---: |
| `app` | `3000` | `10000` | `10001` | `10002` |
| First additional App | `3001` | `10010` | `10011` | `10012` |
| Second additional App | `3002` | `10020` | `10021` | `10022` |

Prefix a port override for an additional App with its name. For `admin`, set `ADMIN_API_HTTP_PORT=3100` and `ADMIN_METRICS_PORT=10110`. See [HTTP settings](/reference/env-vars#http-and-openapi) and [metrics ports](/reference/env-vars#metrics-and-runtime-ports) for all overrides.

## Observability Identity

Keep one App identity across its processes and identify each role and replica separately. Metrics include the `app` and `source` labels. The local observability stack adds `process`, `service`, and `environment` when it scrapes the endpoints. See [Metrics Labels](/operations/metrics#labels) and [`APP_INSTANCE_ID`](/reference/env-vars#app-and-runtime).

<span id="next-steps"></span>

[Runtime Processes](/operations/runtime-processes) covers supervision and shutdown. [Local, Shared, and Durable Resources](/core/named-resources#local-shared-and-durable-resources) explains when a shared backend is useful while you develop.
