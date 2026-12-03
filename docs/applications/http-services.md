---
title: HTTP Services
description: Run, configure, and inspect the generated GoForj HTTP server.
---

# HTTP Services

<span id="build-one-endpoint"></span>

Use this guide to run, configure, and inspect the generated HTTP server. To add an endpoint, start with [Your First Route](/getting-started/first-route).

The app owns its routes and handlers. GoForj manages server startup, shutdown, health, readiness, and observability.

## Ownership

| Concern | Owner |
| --- | --- |
| Route grouping and exposure | `app/routes.go` or `app/<name>/routes.go` |
| Request translation and responses | Controllers under `internal/...` |
| Business workflows | Application services under `internal/...` |
| HTTP server and runtime policy | Generated `internal/http` code |
| Controller construction | The owning app's Wire graph |

The exact app and provider files depend on selected components. Use the generated files and local READMEs as the ownership map for the Project in front of you.

## Run the HTTP Runtime

For everyday development, use the [development loop](/developer-tools/forj-dev). To run HTTP by itself, stop the development loop if it owns the same port, then run this from the Project root.

```bash
forj api
```

Use `forj admin api` for the `admin` app or `forj app` to run all enabled local runtimes together. In production, supervise `./bin/app api`. See [HTTP Server](/operations/http-server) for startup, graceful shutdown, timeouts, and failure modes.

## Configure the Server

Set the bind address, port, and access logging in the app environment.

```dotenv
API_HTTP_HOST=0.0.0.0
API_HTTP_PORT=3000
HTTP_ACCESS_LOG_ENABLED=true
```

Additional apps can override base settings with their uppercase app prefix, such as `ADMIN_API_HTTP_PORT`.

The [Environment Reference](/reference/env-vars#http-and-openapi) owns the complete HTTP and OpenAPI variable contract. [Configuration](/getting-started/configuration) explains when an environment change needs only a restart and when generated code requires a rebuild.

## Compose and Inspect Routes

See [Routing](/applications/routes#route-groups) for the default `/api/v1` prefix and group middleware. Use [`forj route:list`](/applications/routes#listing-routes) to check which application and [framework routes](/applications/routes#framework-routes) the server registered.

## Verify Runtime Health

Check process liveness, then dependency readiness.

```bash
curl http://localhost:3000/-/health
curl http://localhost:3000/-/ready
```

Use [authorized readiness](/operations/health-readiness#authorized-readiness) to see dependency checks with the diagnostic token. Unauthenticated requests receive a summary.

## Observe HTTP Behavior

The HTTP runtime can report the following when the corresponding components are enabled.

- access logs
- request metrics
- Inspect records
- route and API index data
- health and readiness status

Use stable route names and bounded labels. Never put secrets or unbounded user values in logs, metrics, or Inspects.

See [Logging](/operations/logging), [Metrics](/operations/metrics), [Inspects](/operations/inspects), and [Lighthouse](/operations/lighthouse) for their runtime contracts.

## Related Pages

- [HTTP Tests](/testing/http-tests) verifies endpoint behavior.
- [Web](/web) is the standalone `web` package reference.
