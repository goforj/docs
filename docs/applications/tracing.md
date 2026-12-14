---
title: Tracing
description: Follow one HTTP request through a child span, a contextual log, and a Lighthouse Inspect.
---

# Tracing

A trace shows where a request spent its time. The HTTP runtime starts a span for the request. Add a child span for the operation you want to measure, then use the trace ID to find its logs.

## Add a Span and a Contextual Log

The generated `internal/hello/controller.go` already has a logger and the `/hello` route. Add `"go.opentelemetry.io/otel"` to the imports and replace just the `Hello` method.

<!-- go-example: illustrative-fragment -->
```go
// Hello records the greeting as a child of the HTTP request.
func (c *Controller) Hello(r web.Context) error {
	ctx, span := otel.Tracer("app/hello").Start(r.Context(), "hello.greet")
	defer span.End()

	c.logger.WithContext(ctx).Info().Msg("Greeting prepared")
	return r.JSON(http.StatusOK, map[string]string{
		"message":  "Hello, World!",
		"trace_id": span.SpanContext().TraceID().String(),
	})
}
```

Pass the child context `ctx` into any service calls you want to trace inside `hello.greet`.

## Start with Local Capture

Run `forj dev` in the [Quickstart App](/getting-started/quickstart). Open the Lighthouse URL it prints before you send the request. Keep that tab connected while external trace export is off.

::: details Check local settings if the trace is missing
Keep the generated `LIGHTHOUSE_URL` and `LIGHTHOUSE_SECRET`. Check the following values in your local environment and restart `forj dev` after any changes.

```dotenv
LIGHTHOUSE_ENABLED=true
LIGHTHOUSE_INSPECT_ENABLED=true
LIGHTHOUSE_INSPECT_SAMPLE_RATE=1.0
OTEL_TRACES_EXPORTER=none
OTEL_LOGS_EXPORTER=none
```
:::

<span id="verify-the-request"></span>

Send a request from another terminal.

```bash
curl http://localhost:3000/api/v1/hello
```

Confirm that the `trace_id` in the response matches the `Greeting prepared` log. In Lighthouse, open the completed `GET /api/v1/hello` Inspect and find `hello.greet` on its timeline.

In the Inspect data, `otel_trace_id` matches the ID from the response. Lighthouse uses its own `trace_id` for the local record.

## Export Traces to a Backend

For an OTLP HTTP receiver, set your service name and collector address, then restart the app.

```dotenv
OTEL_SERVICE_NAME=photodrop-api
OTEL_TRACES_EXPORTER=otlp
OTEL_EXPORTER_OTLP_ENDPOINT=https://collector.example.com:4318
```

Repeat the request and search your tracing backend for the new `trace_id`. It should contain the HTTP server span and `hello.greet`. External export works without Lighthouse. Configure [log export](/operations/logging#export-application-logs) separately.

## Preserve Context and Limit Capture

For an outbound HTTP request, use `http.NewRequestWithContext` and the client from `inspects.Manager.HTTPClient` to carry the trace into the next service. Keep personal data and credentials out of span attributes and errors.

`OTEL_TRACES_EXPORTER=none` disables export. `OTEL_SDK_DISABLED=true` disables span recording, including local capture. See [OpenTelemetry settings](/reference/env-vars#opentelemetry) for sampling and [Inspect retention](/operations/metrics#retention-model) for local limits.
