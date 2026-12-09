---
title: Logging
description: Write a log for an HTTP request, find the event, and export logs to a collector.
---

# Logging

The HTTP access log records that a request arrived. Use the app logger when your code can explain what happened during that request.

## Write a Request-Scoped Log

Start with the users controller from [Your First Route](/getting-started/first-route), which has the generated `logger` field. In `internal/users/controller.go`, add this call in `Show` just before the successful JSON response.

<!-- go-example: illustrative-fragment -->
```go
c.logger.WithContext(ctx.Context()).Info().
	Str("route", "/api/v1/users/:id").
	Msg("User lookup completed")
```

Once `forj dev` rebuilds, request the user from a second terminal.

```bash
curl http://localhost:3000/api/v1/users/42
```

Look for `User lookup completed` in the app terminal. A contextual log carries `trace_id` and `span_id` when the request has an active span. With Lighthouse capture, `inspect_id` identifies the local Inspect. [Tracing](/applications/tracing) shows how to follow it.

<span id="good-default-logs"></span>
<span id="debug-level-chatter"></span>
<span id="route-logging"></span>
<span id="timestamps"></span>

## HTTP Access Logs

| Setting | Use |
| --- | --- |
| `HTTP_ACCESS_LOG_ENABLED=true` | Record request events with method, URI, status, latency, and client IP. Enabled by default. |
| `APP_LOG_FORMAT=json` | Emit named fields for a log collector. |
| `APP_LOG_TIME=true` | Show timestamps in the [app timezone](/reference/env-vars#app-timezone). |

For the list of registered routes, run `forj route:list`. When investigating a returned handler error, check the response as well as the [access log](/applications/error-handling#reporting-and-logs).

<span id="safe-fields-and-correlation"></span>

Log the route pattern and the outcome. Avoid authorization headers, cookies, raw request bodies, and unredacted job payloads.

<span id="failure-modes"></span>
<span id="production-checklist"></span>

## Startup and Shutdown Investigation

In production, collect the app's standard output and standard error. To investigate a restart, look for the first failure from the affected process.

| Environment | Recent process output |
| --- | --- |
| Kubernetes | `kubectl logs deployment/example --tail=100` |
| Docker | `docker logs --tail 100 example` |
| systemd | `journalctl -u example.service -n 100 --no-pager` |

## Export Application Logs

To send logs to an OTLP HTTP collector, set these values in the app's environment and restart it.

```dotenv
OTEL_EXPORTER_OTLP_ENDPOINT=https://collector.example.com:4318
OTEL_LOGS_EXPORTER=otlp
```

Request a route and check the collector for its log entry. Use the trace ID to find the matching span if trace export is enabled.

<span id="next-steps"></span>

See [OpenTelemetry settings](/reference/env-vars#opentelemetry) for TLS, authentication, and signal-specific endpoints.
