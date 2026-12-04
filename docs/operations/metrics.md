---
title: Monitoring
description: Scrape each GoForj runtime, find failing or slow routes, and inspect individual executions.
---

# Monitoring {#metrics}

Scrape each App process to track request rates, errors, and latency. When a metric changes, use [logs](/operations/logging), [traces](/applications/tracing), or an inspect to find out what happened in one execution.

## Run Grafana Locally {#local-grafana-stack}

Select Docker, Metrics, Observability, and Grafana when you create the Project. In the Project's `.env`, use `APP_ENV=local` and keep `grafana` in `COMPOSE_PROFILES`. Start the services, then start the app in another terminal.

```bash
docker compose up -d --build
forj dev
```

Open Grafana at `http://localhost:13001` with your local `GRAFANA_ADMIN_USER` and `GRAFANA_ADMIN_PASSWORD`. Send a request to the app and check **Platform Overview** for traffic after vmagent scrapes `/metrics`. Open **Traces Overview** and **Logs Overview** to verify the same service exports through Alloy. Follow the generated `internal/observability/README.md` for the local ports and providers.

If vmagent reports a permission error creating its remote-write directory, add `-remoteWrite.tmpDataPath=/tmp/vmagent-remotewrite-data` to its `command` in `docker-compose.yml`, then run `docker compose up -d vmagent`. If Logs Overview shows a query error with **All** selected, choose your service from the filter.

See [the Grafana showcase](/observability) for every bundled dashboard with sample traffic.

## Scrape Metrics {#endpoints}

With metrics enabled, check the HTTP listener on a running combined App.

```bash
curl --fail http://127.0.0.1:3000/metrics
# HELP http_requests_total Total HTTP requests served by the application.
# TYPE http_requests_total counter
```

A successful scrape returns Prometheus text. Use the endpoint for each independently deployed process. A separate worker has its own counters.

| Process | Default scrape URL |
| --- | --- |
| Combined App with HTTP | `http://127.0.0.1:3000/metrics` |
| Combined App without HTTP | `http://127.0.0.1:10000/metrics` |
| HTTP only | `http://127.0.0.1:10000/metrics`, plus the HTTP listener's `/metrics` |
| Scheduler only | `http://127.0.0.1:10001/metrics` |
| Workers only | `http://127.0.0.1:10002/metrics` |

The combined App shares one listener. Dedicated listeners bind on all interfaces and stop with their runtime. Restrict scraper access through the network or proxy because the metrics routes have no authentication by default. See [additional App ports and overrides](/operations/runtime-processes#runtime-defaults).

<span id="toggles"></span>

Include the metrics component and enable instrumentation for the components you use. The applicable [`METRICS_*_ENABLED` settings](/reference/env-vars#metrics-and-runtime-ports) default to true. Disabling one stops its observer or direct instrumentation. `METRICS_MONITORING_ENABLED` controls the demo's monitoring endpoints.

## Check Request Rate {#proving-path}

After the App serves traffic, run this query in your Prometheus-compatible backend.

```text
sum by (app, source, method, route) (
	rate(http_requests_by_route_total[5m])
)
```

Expect one series per observed route, method, App, and source. Process counters reset on restart. Your metrics backend retains scraped history.

<span id="labels"></span>

Filter by `app` and by `source` when the metric family includes it. `source` identifies the logical runtime (`http`, `jobs`, `scheduler`, `cli`, or `app`). The scraper can add a `process` label for the service hosting it. Use registered route patterns and stable resource names for labels. Keep request IDs, user data, raw URLs, SQL, and other unbounded values out of them.

<span id="optional-release-labels"></span>

For framework-managed scraper discovery, set `APP_VERSION` and `APP_REVISION` in the Project's `.env` before running `forj build`. The build reads `.env.example` and `.env`, and emits `release` and `revision` labels for non-empty values. Supply these values explicitly. An external scraper can attach them through its own discovery settings.

## Inspect an Execution {#inspects}

An inspect is a timeline for one request, job, schedule run, or command. With capture enabled, keep the [Lighthouse console](/operations/lighthouse#connection-and-access) open, reproduce a safe request or job, and find the row for the App and instance. Compare its time, status, and duration with the original alert before opening the timeline.

<span id="what-inspects-capture"></span>

HTTP records can show the request and response. Jobs can show their input payload and any child work they queued. Schedules and commands show their execution events. Enabled integrations can add database, cache, storage, queue, mail, event, and log details.

<span id="reading-an-inspect"></span>

Use `trace_id` to look up the inspect. Use `otel_trace_id`, `span_id`, and `parent_span_id` to follow the same execution in tracing or contextual logs. Several inspects can share one `otel_trace_id`. See [Tracing](/applications/tracing) and [collector configuration](/reference/env-vars#opentelemetry).

## Limit Inspect Capture {#safe-capture-and-sampling}

Capture is off by default. Before turning it on, review access and redaction for request data, job payloads, logs, cache keys, object paths, and SQL. Lighthouse can copy captured values, including truncated values. The framework omits rich Lighthouse payloads from automatic OTLP export. Application and third-party instrumentation have their own capture policies.

Apply these settings to the source processes and Lighthouse as appropriate. This example samples 10 percent of eligible executions.

```dotenv
LIGHTHOUSE_INSPECT_ENABLED=true
LIGHTHOUSE_INSPECT_SAMPLE_RATE=0.10
LIGHTHOUSE_INSPECT_MAX_INFLIGHT=250
LIGHTHOUSE_INSPECT_MAX_EVENTS=300
LIGHTHOUSE_INSPECT_BUFFER_SIZE=4096
LIGHTHOUSE_INSPECT_FLUSH_INTERVAL=1s
LIGHTHOUSE_INSPECT_FLUSH_BATCH_SIZE=100
LIGHTHOUSE_INSPECT_MAX_TOTAL=5000
```

The settings control sampling, concurrent captures, events per record, the outbound buffer, flush timing and batch size, and the total records Lighthouse keeps. SDK sampling can further limit capture. `OTEL_SDK_DISABLED=true` disables both inspect and OTLP span recording. Inspect settings leave separately configured OTLP export active.

<span id="retention-model"></span>

Inspect capture and delivery require an active browser console. Source processes hold captures in memory and publish completed records asynchronously. A full buffer drops new records without holding up the App. A failed flush can hold its current batch while the buffer fills. On shutdown, the publisher attempts to flush the current batch, and the SDK separately flushes within the App budget.

Lighthouse evicts old records at capacity and clears them on restart. Keep incident history in your logging, metrics, or tracing backend.

<span id="common-mistakes"></span>
<span id="production-checklist"></span>

## Troubleshoot Missing Data {#failure-modes}

| Symptom | Check |
| --- | --- |
| Missing metric series | Check that the owning process has seen traffic and scrape it directly. Verify the component, instrumentation setting, and scraper target. |
| No new inspect | Check capture settings, SDK sampling, and an active browser connection. Reproduce a safe execution while the console is open. |
| The inspect buffer fills | Check Lighthouse connectivity and authentication. Watch `lighthouse_inspects_buffer_depth`, `lighthouse_inspects_dropped_total`, `lighthouse_inspects_flushes_total`, and `lighthouse_inspects_flush_errors_total`. Reduce capture or payload volume if needed. |
| The inspect contains sensitive data | Restrict access, rotate exposed credentials, and correct capture or redaction before resuming. |

<span id="next-steps"></span>

See the [metrics library reference](/metrics) for registry APIs and metric types.
