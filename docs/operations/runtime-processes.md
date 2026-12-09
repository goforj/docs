---
title: Run the App
description: Choose which App processes to run, check that they do work, and configure graceful shutdown.
---

# Run the App {#runtime-processes}

Start by supervising `./bin/app` as one service. It runs the enabled HTTP, worker, and scheduler roles together. The [photo app](/async/photo-job#verify-the-worker) uses one process so its HTTP producer and `workerpool` worker share a queue.

<span id="common-processes"></span>

## Choose the Processes to Supervise

Split a role when it needs its own scaling, restart, or resource policy. Start each role with the same release binary.

| Command | Starts |
| --- | --- |
| `./bin/app` or `./bin/app run` | All enabled roles |
| `./bin/app api` | HTTP only |
| `./bin/app worker` | Workers for configured queues |
| `./bin/app scheduler` | Scheduler only |

Use `./bin/admin` for the `admin` App. Each binary exposes commands for its enabled roles. A CLI-only binary shows help when launched without arguments.

<span id="supervise-the-combined-runtime"></span>

In a combined process, roles start concurrently. If one fails, the process cancels its other roles and reports the failing role. An HTTP port conflict can therefore affect workers and schedules.

<span id="supervise-split-runtimes"></span>

Each split process starts its own App instance. Configure [shared backends](/apps/named-resources#local-shared-and-durable-resources) for queues, cache, events, and files the processes exchange. A process-local driver keeps its data in that process.

## Configure Each Role {#runtime-roles}

### HTTP

Set the listener through [HTTP environment settings](/reference/env-vars#http-and-openapi). `API_HTTP_HOST` defaults to `0.0.0.0`. Use `127.0.0.1` behind a same-host proxy. You can also pass `--host`, `--port`, and, with metrics enabled, `--metrics-port` to `api`.

Use `./bin/app route:list` to see registered methods, paths, and handlers without opening a listener. The equivalent Project commands are `forj api` and `forj route:list`. Prefix them with the App name for additional Apps, such as `forj admin api`. Stop any local process already using the port before starting another listener.

Add handlers through [Your First Route](/getting-started/first-route) and [Routing](/applications/routes). The latter covers the `/api/v1` group and [framework routes](/applications/routes#framework-routes). Successful SPA requests are quiet by default. See [HTTP access logs](/operations/logging#http-access-logs) to enable them when debugging asset delivery.

### Workers

Before running HTTP and workers separately, put producers and workers on the same shared queue backend. `workerpool` stays in memory in the process that submitted the job. Check the new driver's durability, add it to `QUEUE_SUPPORTED_DRIVERS`, and [regenerate the queue wiring](/async/queues#regeneration) before building. Jobs already queued stay in their original backend.

To give busy queues their own capacity, run a worker that subscribes only to those queues.

```bash
./bin/app worker --queue emails --queue reports
```

Repeat `--queue` for each logical queue the worker should serve. Named queues inherit the root driver unless overridden. Set concurrency through `QUEUE_WORKERS` or `QUEUE_<NAME>_WORKERS`. See [queue configuration](/async/queues#driver-configuration) and [driver capabilities](/queue#drivers) before relying on operations such as retry, cancel, or history. Redis supports the full administration contract.

### Scheduler

Start one scheduler per App by default. Every combined replica starts its enabled scheduler. If you run more than one scheduler, coordinate them with a shared locker and `WithoutOverlappingWithLocker(...)`. `WithoutOverlapping()` protects only one process, and a shared schedule name provides no lock. See [scheduler production behavior](/async/scheduler#production).

Register schedules in `app/schedules.go` or `app/<name>/schedules.go`. Cron and calendar schedules inherit the [App timezone](/reference/env-vars#app-timezone) unless you configure a [scheduler override](/reference/env-vars#scheduler-and-process-shutdown). Schedules keep running during [HTTP maintenance mode](/operations/#use-maintenance-mode), so pause them separately when the work calls for it. Dispatch long or retryable work to a queue. A failed schedule run does not enqueue a retry.

## Verify Runtime Work

Run `./bin/app about` with the production environment to check the App name, queue drivers, queue names, worker counts, and effective timeouts. Then verify the work each role was started to do.

| Role | What to verify |
| --- | --- |
| HTTP | Confirm the bind address and route count in the startup log. Run a [readiness probe](/operations/health-readiness) and make an application request. |
| Worker | Send a safe job through the normal producer. Check the job outcome in logs, metrics, or an inspect, and confirm it is no longer pending. |
| Scheduler | Check for one `Scheduler started` log per intended owner. Review the next run in Lighthouse if available. Wait for a safe schedule to become due and check its outcome. |

A scheduler registration error stops startup before the loop begins. A worker that reports an unregistered handler needs the owning App's Wire graph checked, starting with `app/wire/inject_jobs_app.go`. Rebuild and restart before redispatching.

## Stop the Processes Gracefully {#shutdown}

Send `SIGINT` or `SIGTERM` through the supervisor. Take HTTP instances out of traffic before sending the signal so active requests can drain.

| Setting | Default | Controls |
| --- | --- | --- |
| `APP_SHUTDOWN_TIMEOUT` | `30s` | App budget for HTTP, scheduler, and lifecycle cleanup |
| `QUEUE_SHUTDOWN_TIMEOUT` | `10s` | Worker drain, capped at the App budget |
| `SCHEDULER_SUBPROCESS_SHUTDOWN_TIMEOUT` | App budget | Scheduler-owned command cleanup, capped at the App budget |
| `SCHEDULER_COMMAND_TIMEOUT` | `10m` | Execution limit for an individual scheduled command |

Unset or non-positive child shutdown budgets inherit the App budget. A child cannot extend a live parent deadline. See [shutdown settings](/reference/env-vars#scheduler-and-process-shutdown).

In a combined process, roles stop concurrently before the outer App lifecycle runs its cleanup. Give the supervisor time for both phases and verify with a request and a job in flight. A normal scheduler stop logs `Shutting down scheduler` followed by `Scheduler shut down`. A forced stop can cause jobs to be delivered again, so keep [job handlers idempotent](/async/retries-idempotency#job-idempotency). Put App-owned cleanup in [lifecycle hooks](/apps/app-lifecycle).

## Ports and Process Identity {#runtime-defaults}

| App | HTTP | App or HTTP metrics | Scheduler metrics | Worker metrics |
| --- | ---: | ---: | ---: | ---: |
| Default App | `3000` | `10000` | `10001` | `10002` |
| First additional App | `3001` | `10010` | `10011` | `10012` |
| Second additional App | `3002` | `10020` | `10021` | `10022` |

Additional Apps are ordered alphabetically. Enabled components determine which listeners exist. When processes share a network namespace, assign each listener a distinct port. A shared `METRICS_PORT` override can change worker and scheduler fallback ports too. See the [port precedence rules](/reference/env-vars#metrics-and-runtime-ports) before setting overrides such as `ADMIN_API_HTTP_PORT` and `ADMIN_METRICS_PORT`.

<span id="observability-identity"></span>

Keep one App name and give each process a distinct [`APP_INSTANCE_ID`](/reference/env-vars#app-and-runtime). Metrics identify the App and logical runtime role. The local scraper also adds `process`, `service`, and `environment` labels. Use registered route patterns and stable queue, job, and schedule names for [metrics labels](/operations/metrics#labels).

## Troubleshoot a Process {#failure-modes}

| Symptom | Check |
| --- | --- |
| HTTP or metrics cannot bind | Find the other listener or give the process a distinct port. In combined mode the failure stops all roles. |
| Liveness passes but readiness fails | Keep the instance out of traffic and [identify the dependency](/operations/health-readiness#authorized-readiness). |
| Jobs are stuck or keep failing | Check the driver, connection, queue selection, depth, and handler errors before adding workers or retrying. |
| Scheduled work runs twice | Restore one scheduler owner or verify the shared lock. Handle interrupted work safely on the next run. |
| A scheduled command times out | Bound the work or delegate it to a queue. |
| The supervisor kills the process | Measure cleanup with work in flight and align the child, App, and supervisor time budgets. |

<span id="next-steps"></span>

See [release verification](/operations/#verify-before-sending-traffic) for rolling out new instances.
