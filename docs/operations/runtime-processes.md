---
title: Runtime Processes
description: How HTTP, workers, scheduler, and combined runtime processes start and stop.
---

# Runtime Processes

Start with one supervised `./bin/app` process for the photo App from [Run a Photo Job](/async/photo-job). Its HTTP producer and `workerpool` worker share one process. Split them only after configuring a shared queue backend.

This page owns the deployable command shapes, process separation, and shutdown behavior. For the conceptual difference between an app and its runtime roles, read [Runtime Topology](/core/runtime-topology).

## Common Processes

| Process | Supervised command |
| --- | --- |
| Combined runtime | `./bin/app` |
| HTTP | `./bin/app api` |
| Queue workers | `./bin/app worker` |
| Scheduler | `./bin/app scheduler` |

The bare runtime-capable binary selects `run`; `./bin/app run` is the explicit equivalent. This operations page uses direct binaries because a supervisor should execute the artifact being deployed. See [Local Development](/developer-tools/forj-dev) for the source-aware development loop.

For an additional App named `admin`, replace `./bin/app` with `./bin/admin`. Each binary exposes commands for its enabled components.

## Choose the Processes to Supervise

Topology is selected by the commands the process manager starts; it does not require a build flag or a change to App code.

| Topology | Choose it when |
| --- | --- |
| Standalone | One deployment unit should own the enabled runtimes, as in local development, demos, small deployments, or simple operational environments. |
| Distributed | HTTP, workers, and the scheduler need independent scaling, restart policies, metrics targets, or resource limits. |

Use the combined command in the process table for one standalone service. Distributed deployments should start the explicit `api`, `worker`, and `scheduler` commands so ownership remains visible. The `admin` App can make the same choice when staff HTTP traffic, reporting workers, and operational schedules need separate ownership, such as `./bin/admin api`.

Driver selection is separate from process topology. If API and worker processes share cache, queue, events, or files, configure backends that cross process boundaries. Splitting commands does not make process-local drivers shared or make jobs correct without idempotency and backend planning.

## Supervise the Combined Runtime

`run` starts enabled runtimes together. A runtime-capable generated binary selects `run` when launched without arguments, so the bare and explicit forms are equivalent.

The runtime host cancels sibling runtimes when one fails and returns the first runtime failure with the runtime name.

Explicit commands still win: `./bin/app api` starts only HTTP rather than selecting `run`. CLI-only App binaries retain root help behavior because they do not have a standalone runtime.

## Supervise Split Runtimes

Split runtime commands are useful when production needs:

- independent scaling
- separate restart policy
- scheduler singleton control
- queue worker resource isolation
- runtime-specific metrics scrape targets

## Shutdown

Shutdown should be bounded and predictable.

Common variables:

```text
APP_SHUTDOWN_TIMEOUT=30s
QUEUE_SHUTDOWN_TIMEOUT=10s
SCHEDULER_SUBPROCESS_SHUTDOWN_TIMEOUT=30s
```

`APP_SHUTDOWN_TIMEOUT` controls HTTP and scheduler graceful shutdown and the outer App lifecycle. `QUEUE_SHUTDOWN_TIMEOUT` controls worker drain separately. `SCHEDULER_SUBPROCESS_SHUTDOWN_TIMEOUT` defaults to the App timeout when unset and controls the grace period for scheduler-owned subprocesses.

Queue and scheduler subprocess shutdown budgets are capped at `APP_SHUTDOWN_TIMEOUT`. A non-positive child budget inherits the App budget. `./bin/app about` shows the effective values and identifies capped settings.

The supervisor must allow enough time for the complete shutdown path, including cleanup after runtimes stop. In combined mode, runtimes stop concurrently before outer lifecycle cleanup. Test the supervisor's grace period with in-flight requests and jobs. Increasing a worker budget beyond the App budget does not extend its drain time.

For app-owned startup and cleanup hooks, use [App Lifecycle](/core/app-lifecycle). See [Queue Workers](/operations/queue-workers) for draining work and [Scheduler Processes](/operations/scheduler-processes) for singleton ownership and locks.

## Next Steps

- [Deploy an App](/operations/deployment-basics)
- [Queue Workers](/operations/queue-workers)
- [Scheduler Processes](/operations/scheduler-processes)
