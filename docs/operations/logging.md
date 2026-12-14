---
title: Logging
description: Write a log for an HTTP request, find the event, and export logs to a collector.
---

# Logging

The HTTP access log records that a request arrived. Use the app logger when your code can explain what happened during that request.

## Write a Request-Scoped Log

In the [Quickstart](/getting-started/quickstart) App, replace the log call in `internal/hello/controller.go` with this one. `WithContext` connects the event to the active request span.

<!-- go-example: illustrative-fragment -->
```go
c.logger.WithContext(r.Context()).Info().
	Str("route", r.Path()).
	Msg("Greeting prepared")
```

With `forj dev` running, request the greeting.

```bash
curl http://localhost:3000/api/v1/hello
# Hello, World!
```

Look for `Greeting prepared` and the route `/api/v1/hello` in the terminal. A contextual log carries `trace_id` and `span_id` when the request has an active span. With Lighthouse capture, `inspect_id` identifies the local Inspect. [Tracing](/applications/tracing) shows how to follow it.

<span id="good-default-logs"></span>
<span id="debug-level-chatter"></span>
<span id="route-logging"></span>
<span id="timestamps"></span>

## Choose a Log Level

Use `Debug()` for troubleshooting, `Info()` for normal outcomes, `Warn()` when the app recovered, and `Error()` when an operation failed. Attach an error with `Err` when its details are safe to log. For example, inside a failed lookup branch, log the error before returning it.

<!-- go-example: illustrative-fragment -->
```go
c.logger.WithContext(r.Context()).Error().Err(err).Msg("Profile lookup failed")
```

## HTTP Access Logs

| Setting | Use |
| --- | --- |
| `HTTP_ACCESS_LOG_ENABLED=true` | Record request events with method, URI, status, latency, and client IP. Enabled by default. |
| `APP_LOG_FORMAT=json` | Emit named fields for a log collector. |
| `APP_LOG_TIME=true` | Show timestamps in the [app timezone](/reference/env-vars#app-timezone). |

If a handler returns an error, the [access log](/applications/error-handling#reporting-and-logs) can run before the server writes the final status. Check the response the client received.

<span id="safe-fields-and-correlation"></span>

Log the route pattern and the outcome. Avoid authorization headers, cookies, raw request bodies, and unredacted job payloads.

<span id="failure-modes"></span>
<span id="production-checklist"></span>

## Startup and Shutdown Investigation

If the app stops before its first request, check the process logs for a failed dependency. If shutdown hangs, look for a resource that timed out while closing. Collect both standard output and standard error.

## Export Application Logs

To send logs to an OTLP HTTP collector, set these values in the app's environment and restart it.

```dotenv
OTEL_EXPORTER_OTLP_ENDPOINT=https://collector.example.com:4318
OTEL_LOGS_EXPORTER=otlp
```

Request a route and check the collector for its log entry. Use the trace ID to find the matching span if trace export is enabled.

<span id="next-steps"></span>

See [OpenTelemetry settings](/reference/env-vars#opentelemetry) for TLS, authentication, and signal-specific endpoints.
