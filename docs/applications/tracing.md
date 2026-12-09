---
title: Tracing
description: Follow one HTTP request through a child span, a contextual log, and a Lighthouse Inspect.
---

# Tracing

A trace shows where a request spent its time. The HTTP runtime starts a span for the request. Add a child span for the operation you want to measure, then use the trace ID to find its logs.

## Start with Local Capture

Use the Web API app from [Quickstart](/getting-started/quickstart). Stop `forj dev`. In `.env`, enable local capture and turn off external export for this example.

```dotenv
LIGHTHOUSE_ENABLED=true
LIGHTHOUSE_INSPECT_ENABLED=true
LIGHTHOUSE_INSPECT_SAMPLE_RATE=1.0
OTEL_TRACES_EXPORTER=none
OTEL_LOGS_EXPORTER=none
```

Keep the generated `LIGHTHOUSE_URL` and `LIGHTHOUSE_SECRET`.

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

## Verify the Request

Start `forj dev`. Open the Lighthouse URL it prints and keep the browser connected. Local capture needs that connection when external trace export is off.

In a second terminal, send a sampled request with a known trace ID.

```bash
curl \
  -H 'traceparent: 00-11111111111111111111111111111111-2222222222222222-01' \
  http://localhost:3000/api/v1/hello
# {"message":"Hello, World!","trace_id":"11111111111111111111111111111111"}
```

Look for `Greeting prepared` in the app log. Its `trace_id` matches the response. In Lighthouse, open the completed `GET /api/v1/hello` Inspect and find the `hello.greet` span on its timeline.

Each Inspect describes one execution. Use its `otel_trace_id` to find the distributed trace. The Inspect's own `trace_id` identifies its local record.

## Export Traces to a Backend

For an OTLP HTTP receiver, replace `OTEL_TRACES_EXPORTER=none` with these deployment settings and restart the app. Use your collector's address.

```dotenv
OTEL_SERVICE_NAME=photodrop-api
OTEL_TRACES_EXPORTER=otlp
OTEL_EXPORTER_OTLP_ENDPOINT=https://collector.example.com:4318
```

Repeat the request and search your tracing backend for `11111111111111111111111111111111`. It should contain the HTTP server span and `hello.greet`. External export works without Lighthouse. Configure [log export](/operations/logging#export-application-logs) separately.

## Preserve Context and Limit Capture

For an outbound HTTP request, use `http.NewRequestWithContext` and the client from `inspects.Manager.HTTPClient` to carry the trace into the next service. Keep personal data and credentials out of span attributes and errors.

`OTEL_TRACES_EXPORTER=none` disables export. `OTEL_SDK_DISABLED=true` disables span recording, including local capture. See [OpenTelemetry settings](/reference/env-vars#opentelemetry) for sampling and [Inspect retention](/operations/metrics#retention-model) for local limits.
