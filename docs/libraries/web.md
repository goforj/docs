---
title: Web Library for Go
description: "Fast HTTP routing, middleware, and WebSockets for Go."
repoSlug: web
repoUrl: https://github.com/goforj/web
noAutoTitle: true
---

# Web Library for Go {#web-library-for-go}

<p align="center">
  <img src="https://raw.githubusercontent.com/goforj/web/main/docs/assets/logo-speed-rocket.png" width="300" alt="goforj/web logo">
</p>

<p align="center">
  Fast HTTP routing, middleware, and WebSockets for Go.
</p>

<p align="center">
  <a href="https://pkg.go.dev/github.com/goforj/web"><img src="https://pkg.go.dev/badge/github.com/goforj/web.svg" alt="Go Reference"></a>
  <a href="https://github.com/goforj/web/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
  <a href="https://github.com/goforj/web/actions/workflows/ci.yml"><img src="https://github.com/goforj/web/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://go.dev"><img src="https://img.shields.io/badge/go-1.26%2B-blue?logo=go" alt="Go 1.26 or newer"></a>
  <!-- goforj:release-badges:start -->
<a href="https://github.com/goforj/web/releases"><img src="https://img.shields.io/github/v/tag/goforj/web?label=version&sort=semver" alt="Latest release"></a>
  <a href="https://github.com/goforj/web/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fgoforj%2Fweb%2Frelease-badges%2Frelease.json&amp;query=%24.count&amp;label=releases&amp;color=blue" alt="Published GitHub release count"></a>
<!-- goforj:release-badges:end -->
  <a href="https://codecov.io/gh/goforj/web"><img src="https://codecov.io/gh/goforj/web/graph/badge.svg?token=Q0S6BVOM7R" alt="Coverage"></a>

</p>

<!-- goforj:navigation:start -->
<p align="center">
  <a href="#quick-start">Quick Start</a> ·
  <a href="#choose-an-entry-point">Adapters</a> ·
  <a href="#performance">Performance</a> ·
  <a href="#api-index">API</a>
</p>
<!-- goforj:navigation:end -->

`web` gives you routing, middleware, WebSockets, metrics, and testing tools for Go HTTP services.

Write handlers with a small, consistent API. Use Echo directly when you need more control.

## Installation {#installation}

Requires Go 1.26 or newer.

```sh
go get github.com/goforj/web
```

## Quick start {#quick-start}

```go
package main

import (
	"fmt"
	"log"
	"net/http"

	"github.com/goforj/web"
	"github.com/goforj/web/adapter/echoweb"
	"github.com/goforj/web/middleware"
)

// main serves the application over HTTP.
func main() {
	adapter := echoweb.New()
	router := adapter.Router()

	// Apply recovery and request IDs to all routes.
	router.Use(
		middleware.Recover(),
		middleware.RequestID(),
	)

	router.GET("/healthz", func(c web.Context) error {
		return c.Text(http.StatusOK, "ok")
	})

	// Read the user ID from the route parameter.
	router.GET("/users/:id", func(c web.Context) error {
		id := c.Param("id")
		return c.JSON(http.StatusOK, map[string]any{
			"id":   id,
			"name": fmt.Sprintf("user-%s", id),
		})
	})

	log.Fatal(http.ListenAndServe(":8080", adapter))
}
```

Start the server with `go run .`, then make requests from another shell:

```console
$ curl -s http://localhost:8080/healthz
ok
$ curl -s http://localhost:8080/users/42
{"id":"42","name":"user-42"}
```

The quick start owns the `http.Server` directly to keep the first example small. For cancellation-aware graceful shutdown, use [`echoweb.NewServer`](#graceful-server-lifecycle).

## Choose an entry point {#choose-an-entry-point}

| Start with | Use it when |
| --- | --- |
| `echoweb.New()` and `router.GET(...)` | Routes are registered directly and your application owns the `http.Server`. |
| `web.NewRouteGroup(...)` and `web.RegisterRoutes(...)` | Routes should be reusable declarations for grouped registration, reporting, and indexing. |
| `echoweb.NewServer(...)` | The adapter should register route groups and own graceful HTTP shutdown. |
| `echoweb.Wrap(engine)` | An existing Echo engine needs to expose the app-facing `web.Router` contract. |

## Package map {#package-map}

| Package | Purpose |
| --- | --- |
| [`web`](https://pkg.go.dev/github.com/goforj/web) | Handler, context, router, route declaration, WebSocket, and route-reporting contracts. |
| [`adapter/echoweb`](https://pkg.go.dev/github.com/goforj/web/adapter/echoweb) | Echo adapter, native escape hatches, and server lifecycle. |
| [`middleware`](https://pkg.go.dev/github.com/goforj/web/middleware) | Authentication, security, routing, payload, compression, timeout, proxy, and rate-limit middleware. |
| [`webprometheus`](https://pkg.go.dev/github.com/goforj/web/webprometheus) | HTTP metrics middleware, scrape handlers, and Pushgateway support. |
| [`webindex`](https://pkg.go.dev/github.com/goforj/web/webindex) | Source-aware route manifests, diagnostics, schemas, and OpenAPI documents. |
| [`webtest`](https://pkg.go.dev/github.com/goforj/web/webtest) | Isolated handler tests and OpenAPI response checks. |

## Common workflows {#common-workflows}

The quick start above is a complete program. The following recipes are focused excerpts; complete generated programs are available in [`examples`](https://github.com/goforj/web/tree/main/examples).

### Declarative route groups {#declarative-route-groups}

Route values keep registration data available for route reporting and source-aware tooling instead of burying every route in adapter calls.

```go
adapter := echoweb.New()

routes := []web.Route{
	web.NewRoute(http.MethodGet, "/healthz", func(c web.Context) error {
		return c.NoContent(http.StatusNoContent)
	}),
	web.NewRoute(http.MethodGet, "/users", func(c web.Context) error {
		return c.JSON(http.StatusOK, []map[string]any{{"id": 1}})
	}),
}

group := web.NewRouteGroup("/api", routes)
if err := web.RegisterRoutes(adapter.Router(), []web.RouteGroup{group}); err != nil {
	log.Fatal(err)
}
```

### Middleware phases {#middleware-phases}

Use `Pre` for middleware that must change the request method or path before route matching. Method override, rewrite, and trailing-slash middleware belong in this phase. Use `Use` for middleware that wraps the matched request handler.

```go
router := echoweb.New().Router()

router.Pre(
	middleware.MethodOverride(),
	middleware.RemoveTrailingSlash(),
)

store := middleware.NewRateLimiterMemoryStore(rate.Every(time.Second))
router.Use(
	middleware.Recover(),
	middleware.RequestID(),
	middleware.RateLimiter(store),
)
```

Middleware runs in registration order, so put recovery and request identity near the outside of the chain and keep a shared rate-limit store for the lifetime of the application.

### Graceful server lifecycle {#graceful-server-lifecycle}

`Server.Serve` listens until its context is cancelled, then shuts down with the configured timeout.

```go
ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
defer stop()

server, err := echoweb.NewServer(echoweb.ServerConfig{
	Addr: ":8080",
	RouteGroups: []web.RouteGroup{
		web.NewRouteGroup("/api", []web.Route{
			web.NewRoute(http.MethodGet, "/healthz", func(c web.Context) error {
				return c.NoContent(http.StatusNoContent)
			}),
		}),
	},
	ShutdownTimeout: 10 * time.Second,
})
if err != nil {
	log.Fatal(err)
}
if err := server.Serve(ctx); err != nil {
	log.Fatal(err)
}
```

### Test a handler {#test-a-handler}

`webtest.NewContext` runs an isolated handler without booting a router or listener. Use the Echo adapter with `httptest` when the route mapping itself is part of the behavior under test.

```go
func TestHealthHandler(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/healthz", nil)
	rec := httptest.NewRecorder()
	ctx := webtest.NewContext(req, rec, "/healthz", nil)

	handler := func(c web.Context) error {
		return c.Text(http.StatusOK, "ok")
	}
	if err := handler(ctx); err != nil {
		t.Fatal(err)
	}
	if rec.Code != http.StatusOK {
		t.Fatalf("expected %d, got %d", http.StatusOK, rec.Code)
	}
	if rec.Body.String() != "ok" {
		t.Fatalf("expected ok, got %q", rec.Body.String())
	}
}
```

### Check an OpenAPI contract {#check-an-openapi-contract}

Validate a response from any `http.Handler` against a self-contained OpenAPI JSON or YAML document. Pass your handler and document bytes to a normal Go test helper:

```go
func checkUserResponse(t *testing.T, handler http.Handler, spec []byte) {
	t.Helper()
	contract, err := webtest.NewOpenAPIContract(spec)
	if err != nil {
		t.Fatal(err)
	}

	req := httptest.NewRequest(http.MethodGet, "/users/42", nil)
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)

	if err := contract.ValidateResponse(req, rec.Result()); err != nil {
		t.Fatal(err)
	}
}
```

Reuse the loaded contract across cases. Pass an `*http.Response` from a recorder or an HTTP client. If the document declares a server URL, use that URL in the request used for validation. Assert the expected status separately when a test should accept only one of the operation's documented responses.

### Expose Prometheus metrics {#expose-prometheus-metrics}

Use one metrics instance for both middleware and scraping. An explicit registry keeps collector ownership local to the application.

```go
registry := prometheus.NewRegistry()
metrics := webprometheus.MustNew(webprometheus.Config{
	Namespace:  "app",
	Registerer: registry,
	Gatherer:   registry,
})

router := echoweb.New().Router()
router.Use(metrics.Middleware())
router.GET("/metrics", metrics.Handler())
router.GET("/users", func(c web.Context) error {
	return c.JSON(http.StatusOK, []map[string]any{{"id": 1}})
})
```

### Generate a route manifest and OpenAPI document {#generate-a-route-manifest-and-openapi-document}

Set `RouteCompositionPath` to the source file that assembles the application route groups. Scoping the index to that composition keeps unrelated fixtures and unused providers out of the published contract.

```go
manifest, err := webindex.RunCached(context.Background(), webindex.IndexOptions{
	Root:                 ".",
	RouteCompositionPath: "internal/http/routes.go",
	OutPath:              "build/webindex.json",
	DiagnosticsPath:      "build/webindex.diagnostics.json",
	OpenAPIPath:           "build/openapi.json",
	Strict:                true,
}, "build/webindex.cache")
if err != nil {
	log.Fatal(err)
}
log.Printf("indexed %d operations", len(manifest.Operations))
```

`RunCached` reuses a content-validated analysis snapshot while artifact publication remains changed-only; use `Run` when persistent caching is unnecessary. `Strict` promotes unresolved source evidence into an error instead of publishing an ambiguous contract. The returned manifest still contains structured diagnostics for reporting.

### Add a WebSocket route {#add-a-websocket-route}

WebSocket handlers use the same app-facing context plus a small connection contract.

```go
router := echoweb.New().Router()
router.GETWS("/ws", func(c web.Context, conn web.WebSocketConn) error {
	var message map[string]any
	if err := conn.ReadJSON(&message); err != nil {
		return err
	}
	return conn.WriteJSON(map[string]any{"echo": message})
})
```

## Echo escape hatches {#echo-escape-hatches}

Use [`echoweb.Wrap`](https://pkg.go.dev/github.com/goforj/web/adapter/echoweb#Wrap) to adapt an existing Echo engine. `Adapter.Echo`, `echoweb.UnwrapContext`, and `Context.Native` provide access to Echo's native APIs for integrations.

If an application only needs Echo and benefits from its full native API everywhere, using Echo directly is reasonable. `web` earns its place when the smaller handler contract, route declarations, shared middleware surface, testing helpers, metrics, or source-aware indexing are useful application boundaries.

## Client IP trust {#client-ip-trust}

For backward compatibility, the Echo adapter initializes Echo's legacy IP extractor when an engine does not already have one. That extractor trusts forwarding headers without proxy checks, so configure it deliberately before using `Context.RealIP` for security, rate limiting, or auditing.

For a server reached directly by clients, use the network peer address:

```go
adapter := echoweb.New()
adapter.Echo().IPExtractor = echo.ExtractIPDirect()
```

Behind a trusted proxy, configure `echo.ExtractIPFromXFFHeader` or `echo.ExtractIPFromRealIPHeader` with trust options that match the deployment, and ensure the edge proxy removes client-supplied forwarding headers before adding its own.

## Request scheme and proxy trust {#request-scheme-and-proxy-trust}

Echo 5.4 accepts scheme headers only from trusted peers. By default, loopback, link-local, private addresses and Unix sockets are trusted. Public clients cannot bypass `HTTPSRedirect` by claiming to use HTTPS.

A proxy connecting from a public address or `100.64.0.0/10` now needs explicit trust. Without it, TLS termination can cause redirect loops and suppress HSTS. Configure the actual proxy ranges through the underlying engine:

```go
// Replace this documentation range with the proxy's actual network.
_, proxyRange, err := net.ParseCIDR("203.0.113.0/24")
if err != nil {
    return err
}
adapter := echoweb.New()
adapter.Echo().SchemeExtractor = echo.ExtractSchemeFromHeaders(echo.TrustIPRange(proxyRange))
```

The proxy must overwrite client-supplied `X-Forwarded-Proto`. Scheme trust is independent of `IPExtractor`. For other security behavior changes, including static paths, JSONP callbacks and method overrides, review the [Echo 5.4 migration notes](https://github.com/labstack/echo/releases/tag/v5.4.0).

## Performance {#performance}

<!-- bench:embed:start -->
<p align="center">
  <img src="https://raw.githubusercontent.com/goforj/web/main/docs/bench/framework_comparison.svg" alt="Go HTTP stack loopback and in-process performance comparison">
</p>

Whiskers in every panel show the observed sample minimum and maximum. The first panel measures single-core HTTP/1.1 loopback requests per second over a reused connection. The other panels measure in-process `ServeHTTP` operations per second, and their allocation figures cover the complete route and handler dispatch. Middleware details show the median paired latency added above the plaintext route measured in the same benchmark process. Each primary value is the median of 7 samples at `1s` with `GOMAXPROCS=1`.

Bars are scaled independently within each panel, and small differences should not be treated as rankings. These are microbenchmarks and loopback ceilings, not production capacity forecasts.

Measured with `go1.27.4` on `darwin/arm64` (Apple M4 Max), kernel `Darwin 25.5.0`, revision `ecdafe5a7972`. Build settings: `CGO_ENABLED=1`, `GOARM64=v8.0`, `GODEBUG=(unset)`, `GOEXPERIMENT=(unset)`, `GOFLAGS=(unset)`. Benchmark inputs: `sha256:b990f93507a4c789799097d58f1a633b5c430ea9fbdf7f5b835af1a6304d830d`. Dependencies: net/http go1.27.4, GoForj Web local checkout, Echo v5.4.7, Gin v1.12.0, Chi v5.5.0, Gorilla Mux v1.8.1, httprouter v1.3.0.

Fiber is omitted because its `fasthttp` engine is not directly comparable in this shared `net/http` suite. See the [benchmark methodology](https://github.com/goforj/web/blob/main/docs/bench/README.md) and [recorded sample rows](https://github.com/goforj/web/blob/main/docs/bench/benchmarks_rows.json).

Regenerate the measurement and image with:

```sh
make bench-svg
```
<!-- bench:embed:end -->

## API {#api}

<!-- api:embed:start -->
## API Index {#api-index}

| Group | Functions |
|------:|:-----------|
| **Adapter** | [Adapter.Echo](#echoweb-adapter-echo) · [Adapter.Router](#echoweb-adapter-router) · [Adapter.ServeHTTP](#echoweb-adapter-servehttp) · [New](#echoweb-new) · [NewServer](#echoweb-newserver) · [Server.Router](#echoweb-server-router) · [Server.Serve](#echoweb-server-serve) · [Server.ServeHTTP](#echoweb-server-servehttp) · [UnwrapContext](#echoweb-unwrapcontext) · [UnwrapWebSocketConn](#echoweb-unwrapwebsocketconn) · [Wrap](#echoweb-wrap) |
| **Indexing** | [Run](#webindex-run) · [RunCached](#webindex-runcached) |
| **Middleware<br>Auth** | [BasicAuth](#middleware-basicauth) · [BasicAuthWithConfig](#middleware-basicauthwithconfig) · [CSRF](#middleware-csrf) · [CSRFWithConfig](#middleware-csrfwithconfig) · [CreateExtractors](#middleware-createextractors) · [KeyAuth](#middleware-keyauth) · [KeyAuthWithConfig](#middleware-keyauthwithconfig) |
| **Middleware<br>Compression** | [Compress](#middleware-compress) · [Decompress](#middleware-decompress) · [DecompressWithConfig](#middleware-decompresswithconfig) · [Gzip](#middleware-gzip) · [GzipWithConfig](#middleware-gzipwithconfig) |
| **Middleware<br>Method Override** | [MethodFromForm](#middleware-methodfromform) · [MethodFromHeader](#middleware-methodfromheader) · [MethodFromQuery](#middleware-methodfromquery) · [MethodOverride](#middleware-methodoverride) · [MethodOverrideWithConfig](#middleware-methodoverridewithconfig) |
| **Middleware<br>Path Rewriting** | [AddTrailingSlash](#middleware-addtrailingslash) · [AddTrailingSlashWithConfig](#middleware-addtrailingslashwithconfig) · [RemoveTrailingSlash](#middleware-removetrailingslash) · [RemoveTrailingSlashWithConfig](#middleware-removetrailingslashwithconfig) · [Rewrite](#middleware-rewrite) · [RewriteWithConfig](#middleware-rewritewithconfig) |
| **Middleware<br>Payloads** | [BodyDump](#middleware-bodydump) · [BodyDumpWithConfig](#middleware-bodydumpwithconfig) · [BodyLimit](#middleware-bodylimit) · [BodyLimitWithConfig](#middleware-bodylimitwithconfig) · [ErrorBodyDump](#middleware-errorbodydump) · [ErrorBodyDumpWithConfig](#middleware-errorbodydumpwithconfig) |
| **Middleware<br>Proxying** | [NewRandomBalancer](#middleware-newrandombalancer) · [NewRoundRobinBalancer](#middleware-newroundrobinbalancer) · [Proxy](#middleware-proxy) · [ProxyWithConfig](#middleware-proxywithconfig) |
| **Middleware<br>Rate Limiting** | [NewRateLimiterMemoryStore](#middleware-newratelimitermemorystore) · [NewRateLimiterMemoryStoreWithConfig](#middleware-newratelimitermemorystorewithconfig) · [RateLimiter](#middleware-ratelimiter) · [RateLimiterMemoryStore.Allow](#middleware-ratelimitermemorystore-allow) · [RateLimiterWithConfig](#middleware-ratelimiterwithconfig) |
| **Middleware<br>Redirects** | [HTTPSNonWWWRedirect](#middleware-httpsnonwwwredirect) · [HTTPSNonWWWRedirectWithConfig](#middleware-httpsnonwwwredirectwithconfig) · [HTTPSRedirect](#middleware-httpsredirect) · [HTTPSRedirectWithConfig](#middleware-httpsredirectwithconfig) · [HTTPSWWWRedirect](#middleware-httpswwwredirect) · [HTTPSWWWRedirectWithConfig](#middleware-httpswwwredirectwithconfig) · [NonWWWRedirect](#middleware-nonwwwredirect) · [NonWWWRedirectWithConfig](#middleware-nonwwwredirectwithconfig) · [WWWRedirect](#middleware-wwwredirect) · [WWWRedirectWithConfig](#middleware-wwwredirectwithconfig) |
| **Middleware<br>Reliability** | [Recover](#middleware-recover) · [RecoverWithConfig](#middleware-recoverwithconfig) |
| **Middleware<br>Request Lifecycle** | [ContextTimeout](#middleware-contexttimeout) · [ContextTimeoutWithConfig](#middleware-contexttimeoutwithconfig) · [DefaultSkipper](#middleware-defaultskipper) · [RequestID](#middleware-requestid) · [RequestIDWithConfig](#middleware-requestidwithconfig) · [RequestLoggerWithConfig](#middleware-requestloggerwithconfig) · [Timeout](#middleware-timeout) · [TimeoutWithConfig](#middleware-timeoutwithconfig) |
| **Middleware<br>Security** | [CORS](#middleware-cors) · [CORSWithConfig](#middleware-corswithconfig) · [Secure](#middleware-secure) · [SecureWithConfig](#middleware-securewithconfig) |
| **Middleware<br>Static Files** | [Static](#middleware-static) · [StaticWithConfig](#middleware-staticwithconfig) |
| **Prometheus** | [Default](#webprometheus-default) · [Handler](#webprometheus-handler) · [Metrics.Handler](#webprometheus-metrics-handler) · [Metrics.Middleware](#webprometheus-metrics-middleware) · [Middleware](#webprometheus-middleware) · [MustNew](#webprometheus-mustnew) · [New](#webprometheus-new) · [RunPushGatewayGatherer](#webprometheus-runpushgatewaygatherer) · [WriteGatheredMetrics](#webprometheus-writegatheredmetrics) |
| **Route Reporting** | [BuildRouteEntries](#buildrouteentries) · [RenderRouteTable](#renderroutetable) |
| **Routing** | [MountRouter](#mountrouter) · [NewRoute](#newroute) · [NewRouteGroup](#newroutegroup) · [NewWebSocketRoute](#newwebsocketroute) · [RegisterRoutes](#registerroutes) · [Route.Handler](#route-handler) · [Route.HandlerName](#route-handlername) · [Route.IsWebSocket](#route-iswebsocket) · [Route.Method](#route-method) · [Route.MiddlewareNames](#route-middlewarenames) · [Route.Middlewares](#route-middlewares) · [Route.Path](#route-path) · [Route.WebSocketHandler](#route-websockethandler) · [Route.WithMiddlewareNames](#route-withmiddlewarenames) · [RouteGroup.MiddlewareNames](#routegroup-middlewarenames) · [RouteGroup.Middlewares](#routegroup-middlewares) · [RouteGroup.RoutePrefix](#routegroup-routeprefix) · [RouteGroup.Routes](#routegroup-routes) · [RouteGroup.WithMiddlewareNames](#routegroup-withmiddlewarenames) |
| **Testing** | [NewContext](#webtest-newcontext) · [NewOpenAPIContract](#webtest-newopenapicontract) · [OpenAPIContract.ValidateResponse](#webtest-openapicontract-validateresponse) |


## API Reference {#api-reference}

_Generated from public API comments and examples._

### Adapter {#adapter}

#### echoweb.Adapter.Echo {#echoweb-adapter-echo}

Echo returns the underlying Echo engine.

```go
adapter := echoweb.New()
fmt.Println(adapter.Echo() != nil)
// true
```

#### echoweb.Adapter.Router {#echoweb-adapter-router}

Router returns the app-facing router contract.

```go
adapter := echoweb.New()
fmt.Println(adapter.Router() != nil)
// true
```

#### echoweb.Adapter.ServeHTTP {#echoweb-adapter-servehttp}

ServeHTTP exposes the adapter as a standard http.Handler.

```go
adapter := echoweb.New()
adapter.Router().GET("/healthz", func(c web.Context) error { return c.NoContent(http.StatusNoContent) })
rr := httptest.NewRecorder()
req := httptest.NewRequest(http.MethodGet, "/healthz", nil)
adapter.ServeHTTP(rr, req)
fmt.Println(rr.Code)
// 204
```

#### echoweb.New {#echoweb-new}

New creates a new Echo-backed web adapter.

```go
adapter := echoweb.New()
fmt.Println(adapter.Router() != nil, adapter.Echo() != nil)
// true true
```

#### echoweb.NewServer {#echoweb-newserver}

NewServer creates an Echo-backed server from web route groups and mounts.

```go
server, err := echoweb.NewServer(echoweb.ServerConfig{
	RouteGroups: []web.RouteGroup{
		web.NewRouteGroup("/api", []web.Route{
			web.NewRoute(http.MethodGet, "/healthz", func(c web.Context) error { return c.NoContent(http.StatusNoContent) }),
		}),
	},
})

fmt.Println(err == nil, server.Router() != nil)
// true true
```

#### echoweb.Server.Router {#echoweb-server-router}

Router exposes the app-facing router contract.

```go
server, _ := echoweb.NewServer(echoweb.ServerConfig{})
fmt.Println(server.Router() != nil)
// true
```

#### echoweb.Server.Serve {#echoweb-server-serve}

Serve starts the server and gracefully shuts it down when ctx is cancelled.

```go
server, _ := echoweb.NewServer(echoweb.ServerConfig{Addr: "127.0.0.1:0"})
ctx, cancel := context.WithCancel(context.Background())
cancel()
fmt.Println(server.Serve(ctx) == nil)
// true
```

#### echoweb.Server.ServeHTTP {#echoweb-server-servehttp}

ServeHTTP exposes the server as an http.Handler for tests and local probing.

```go
server, _ := echoweb.NewServer(echoweb.ServerConfig{
	RouteGroups: []web.RouteGroup{
		web.NewRouteGroup("/api", []web.Route{
			web.NewRoute(http.MethodGet, "/healthz", func(c web.Context) error { return c.NoContent(http.StatusNoContent) }),
		}),
	},
})

rr := httptest.NewRecorder()
req := httptest.NewRequest(http.MethodGet, "/api/healthz", nil)
server.ServeHTTP(rr, req)
fmt.Println(rr.Code)
// 204
```

#### echoweb.UnwrapContext {#echoweb-unwrapcontext}

UnwrapContext returns the native Echo context, including through wrappers that delegate Native.

```go
adapter := echoweb.New()

adapter.Router().GET("/healthz", func(c web.Context) error {
	_, ok := echoweb.UnwrapContext(c)
	fmt.Println(ok)
	// true
	return c.NoContent(http.StatusOK)
})

rr := httptest.NewRecorder()
req := httptest.NewRequest(http.MethodGet, "/healthz", nil)
adapter.ServeHTTP(rr, req)
```

#### echoweb.UnwrapWebSocketConn {#echoweb-unwrapwebsocketconn}

UnwrapWebSocketConn returns the underlying gorilla websocket connection.

```go
_, ok := echoweb.UnwrapWebSocketConn(nil)
fmt.Println(ok)
// false
```

#### echoweb.Wrap {#echoweb-wrap}

Wrap exposes an existing Echo engine through the web.Router contract.

```go
adapter := echoweb.Wrap(nil)
fmt.Println(adapter.Echo() != nil)
// true
```

### Indexing {#indexing}

#### webindex.Run {#webindex-run}

Run indexes API metadata from source and writes artifacts.

```go
manifest, err := webindex.Run(context.Background(), webindex.IndexOptions{
	Root:    ".",
	OutPath: "webindex.json",
})

fmt.Println(err == nil, manifest.Version != "")
// true true
```

#### webindex.RunCached {#webindex-runcached}

RunCached indexes API metadata while reusing a content-validated analysis cache at cachePath.
Relative cache paths resolve from opts.Root. An empty path behaves like Run.
When the active build cannot be fingerprinted safely, RunCached falls back to a full run without persisting state.

### Auth Middleware {#auth-middleware}

#### middleware.BasicAuth {#middleware-basicauth}

BasicAuth returns basic auth middleware.

```go
router := echoweb.New().Router()

router.Use(middleware.BasicAuth(func(user, pass string, c web.Context) (bool, error) {
	return user == "demo" && pass == "secret", nil
}))

router.GET("/admin", func(c web.Context) error {
	return c.Text(200, "welcome")
})
```

#### middleware.BasicAuthWithConfig {#middleware-basicauthwithconfig}

BasicAuthWithConfig returns basic auth middleware with config.

```go
router := echoweb.New().Router()

router.Use(middleware.BasicAuthWithConfig(middleware.BasicAuthConfig{
	Realm: "Admin",
	Validator: func(user, pass string, c web.Context) (bool, error) {
		return user == "demo" && pass == "secret", nil
	},
}))

router.GET("/admin", func(c web.Context) error {
	return c.Text(200, "welcome")
})
```

#### middleware.CSRF {#middleware-csrf}

CSRF enables token-based CSRF protection.

```go
router := echoweb.New().Router()
router.Use(middleware.CSRF())

router.POST("/settings", func(c web.Context) error {
	return c.NoContent(204)
})
```

#### middleware.CSRFWithConfig {#middleware-csrfwithconfig}

CSRFWithConfig enables token-based CSRF protection with config.

```go
router := echoweb.New().Router()

router.Use(middleware.CSRFWithConfig(middleware.CSRFConfig{
	CookieName:  "_csrf",
	TokenLookup: "header:X-CSRF-Token",
}))

router.POST("/settings", func(c web.Context) error {
	return c.NoContent(204)
})
```

#### middleware.CreateExtractors {#middleware-createextractors}

CreateExtractors creates extractors from a lookup definition.

```go
extractors, err := middleware.CreateExtractors("header:X-API-Key,query:token")
fmt.Println(err == nil, len(extractors))
// true 2
```

#### middleware.KeyAuth {#middleware-keyauth}

KeyAuth returns key auth middleware.

```go
router := echoweb.New().Router()

router.Use(middleware.KeyAuth(func(key string, c web.Context) (bool, error) {
	return key == "demo-key", nil
}))

router.GET("/api/reports", func(c web.Context) error {
	return c.JSON(200, map[string]any{"ready": true})
})
```

#### middleware.KeyAuthWithConfig {#middleware-keyauthwithconfig}

KeyAuthWithConfig returns key auth middleware with config.

```go
router := echoweb.New().Router()

router.Use(middleware.KeyAuthWithConfig(middleware.KeyAuthConfig{
	KeyLookup: "query:api_key",
	Validator: func(key string, c web.Context) (bool, error) {
		return key == "demo-key", nil
	},
}))

router.GET("/api/reports", func(c web.Context) error {
	return c.JSON(200, map[string]any{"ready": true})
})
```

### Compression Middleware {#compression-middleware}

#### middleware.Compress {#middleware-compress}

Compress enables gzip response compression for clients that support it.

```go
router := echoweb.New().Router()
router.Use(middleware.Compress())

router.GET("/reports", func(c web.Context) error {
	return c.Text(200, "large report response")
})
```

#### middleware.Decompress {#middleware-decompress}

Decompress inflates gzip-encoded request bodies before handlers read them.

```go
router := echoweb.New().Router()
router.Use(middleware.Decompress())

router.POST("/ingest", func(c web.Context) error {
	data, _ := io.ReadAll(c.Request().Body)
	return c.JSON(200, map[string]int{"bytes": len(data)})
})
```

#### middleware.DecompressWithConfig {#middleware-decompresswithconfig}

DecompressWithConfig inflates gzip-encoded request bodies with custom options.

```go
router := echoweb.New().Router()

router.Use(middleware.DecompressWithConfig(middleware.DecompressConfig{
	Skipper: func(c web.Context) bool {
		return c.Path() == "/webhooks/raw"
	},
}))

router.POST("/ingest", func(c web.Context) error {
	return c.NoContent(202)
})
```

#### middleware.Gzip {#middleware-gzip}

Gzip enables gzip response compression for clients that support it.

```go
router := echoweb.New().Router()

router.GET("/feed", func(c web.Context) error {
	return c.Text(200, "large feed response")
}, middleware.Gzip())
```

#### middleware.GzipWithConfig {#middleware-gzipwithconfig}

GzipWithConfig enables gzip response compression with custom options.

```go
router := echoweb.New().Router()

router.Use(middleware.GzipWithConfig(middleware.GzipConfig{
	MinLength: 1024,
}))
```

### Method Override Middleware {#method-override-middleware}

#### middleware.MethodFromForm {#middleware-methodfromform}

MethodFromForm gets an override method from a form field.

```go
router := echoweb.New().Router()

router.Pre(middleware.MethodOverrideWithConfig(middleware.MethodOverrideConfig{
	Getter: middleware.MethodFromForm("_method"),
}))
```

#### middleware.MethodFromHeader {#middleware-methodfromheader}

MethodFromHeader gets an override method from a request header.

```go
router := echoweb.New().Router()

router.Pre(middleware.MethodOverrideWithConfig(middleware.MethodOverrideConfig{
	Getter: middleware.MethodFromHeader("X-HTTP-Method-Override"),
}))
```

#### middleware.MethodFromQuery {#middleware-methodfromquery}

MethodFromQuery gets an override method from a query parameter.

```go
router := echoweb.New().Router()

router.Pre(middleware.MethodOverrideWithConfig(middleware.MethodOverrideConfig{
	Getter: middleware.MethodFromQuery("_method"),
}))
```

#### middleware.MethodOverride {#middleware-methodoverride}

MethodOverride returns method override middleware.

```go
router := echoweb.New().Router()
router.Pre(middleware.MethodOverride())

router.PATCH("/articles/:id", func(c web.Context) error {
	return c.NoContent(204)
})
```

#### middleware.MethodOverrideWithConfig {#middleware-methodoverridewithconfig}

MethodOverrideWithConfig returns method override middleware with config.

```go
router := echoweb.New().Router()

router.Pre(middleware.MethodOverrideWithConfig(middleware.MethodOverrideConfig{
	Getter: middleware.MethodFromQuery("_method"),
}))

router.DELETE("/articles/:id", func(c web.Context) error {
	return c.NoContent(204)
})
```

### Path Rewriting Middleware {#path-rewriting-middleware}

#### middleware.AddTrailingSlash {#middleware-addtrailingslash}

AddTrailingSlash adds a trailing slash to the request path.

```go
router := echoweb.New().Router()
router.Pre(middleware.AddTrailingSlash())

router.GET("/docs/", func(c web.Context) error {
	return c.Text(200, "docs")
})
```

#### middleware.AddTrailingSlashWithConfig {#middleware-addtrailingslashwithconfig}

AddTrailingSlashWithConfig returns trailing-slash middleware with config.

```go
router := echoweb.New().Router()

router.Pre(middleware.AddTrailingSlashWithConfig(middleware.TrailingSlashConfig{
	RedirectCode: 308,
}))

router.GET("/docs/", func(c web.Context) error {
	return c.Text(200, "docs")
})
```

#### middleware.RemoveTrailingSlash {#middleware-removetrailingslash}

RemoveTrailingSlash removes the trailing slash from the request path.

```go
router := echoweb.New().Router()
router.Pre(middleware.RemoveTrailingSlash())

router.GET("/docs", func(c web.Context) error {
	return c.Text(200, "docs")
})
```

#### middleware.RemoveTrailingSlashWithConfig {#middleware-removetrailingslashwithconfig}

RemoveTrailingSlashWithConfig returns remove-trailing-slash middleware with config.

```go
router := echoweb.New().Router()

router.Pre(middleware.RemoveTrailingSlashWithConfig(middleware.TrailingSlashConfig{
	RedirectCode: 308,
}))

router.GET("/docs", func(c web.Context) error {
	return c.Text(200, "docs")
})
```

#### middleware.Rewrite {#middleware-rewrite}

Rewrite rewrites the request path using wildcard rules.

```go
router := echoweb.New().Router()

router.Pre(middleware.Rewrite(map[string]string{
	"/old/*": "/new/$1",
}))

router.GET("/new/:name", func(c web.Context) error {
	return c.Text(200, c.Param("name"))
})
```

#### middleware.RewriteWithConfig {#middleware-rewritewithconfig}

RewriteWithConfig rewrites the request path using wildcard and regex rules.

```go
router := echoweb.New().Router()

router.Pre(middleware.RewriteWithConfig(middleware.RewriteConfig{
	Rules: map[string]string{"/old/*": "/v2/$1"},
}))

router.GET("/v2/:name", func(c web.Context) error {
	return c.Text(200, c.Param("name"))
})
```

### Payloads Middleware {#payloads-middleware}

#### middleware.BodyDump {#middleware-bodydump}

BodyDump captures request and response payloads.

```go
router := echoweb.New().Router()

router.Use(middleware.BodyDump(func(c web.Context, reqBody, resBody []byte) {
	log.Printf("%s %s -> %d bytes", c.Method(), c.URI(), len(resBody))
	// POST /webhooks -> 16 bytes
}))

router.POST("/webhooks", func(c web.Context) error {
	return c.JSON(202, map[string]any{"queued": true})
})
```

#### middleware.BodyDumpWithConfig {#middleware-bodydumpwithconfig}

BodyDumpWithConfig captures request and response payloads with config.

```go
router := echoweb.New().Router()

router.Use(middleware.BodyDumpWithConfig(middleware.BodyDumpConfig{
	Skipper: func(c web.Context) bool {
		return c.Path() == "/healthz"
	},
	Handler: func(c web.Context, reqBody, resBody []byte) {
		log.Printf("%s %s -> %d bytes", c.Method(), c.URI(), len(resBody))
		// POST /webhooks -> 16 bytes
	},
}))
```

#### middleware.BodyLimit {#middleware-bodylimit}

BodyLimit returns middleware that limits request body size.

```go
router := echoweb.New().Router()
router.Use(middleware.BodyLimit("2MB"))

router.POST("/uploads", func(c web.Context) error {
	return c.NoContent(204)
})
```

#### middleware.BodyLimitWithConfig {#middleware-bodylimitwithconfig}

BodyLimitWithConfig returns body limit middleware with config.

```go
router := echoweb.New().Router()

router.Use(middleware.BodyLimitWithConfig(middleware.BodyLimitConfig{
	Limit: "10MB",
}))

router.POST("/imports", func(c web.Context) error {
	return c.NoContent(202)
})
```

#### middleware.ErrorBodyDump {#middleware-errorbodydump}

ErrorBodyDump captures response bodies for non-2xx and non-3xx responses.

```go
router := echoweb.New().Router()

router.Use(middleware.ErrorBodyDump(func(c web.Context, status int, body []byte) {
	log.Printf("%s %s failed with %d", c.Method(), c.URI(), status)
	// GET /reports/42 failed with 404
}))

router.GET("/reports/:id", func(c web.Context) error {
	return c.Text(404, "report not found")
})
```

#### middleware.ErrorBodyDumpWithConfig {#middleware-errorbodydumpwithconfig}

ErrorBodyDumpWithConfig captures response bodies for non-success responses with config.

```go
router := echoweb.New().Router()

router.Use(middleware.ErrorBodyDumpWithConfig(middleware.ErrorBodyDumpConfig{
	Skipper: func(c web.Context) bool {
		return c.Path() == "/healthz"
	},
	Handler: func(c web.Context, status int, body []byte) {
		log.Printf("%s %s failed with %d", c.Method(), c.URI(), status)
		// GET /reports/42 failed with 404
	},
}))
```

### Proxying Middleware {#proxying-middleware}

#### middleware.NewRandomBalancer {#middleware-newrandombalancer}

NewRandomBalancer creates a random proxy balancer.

```go
target, _ := url.Parse("http://localhost:8080")
balancer := middleware.NewRandomBalancer([]*middleware.ProxyTarget{{URL: target}})
fmt.Println(balancer.Next(nil).URL.Host)
// localhost:8080
```

#### middleware.NewRoundRobinBalancer {#middleware-newroundrobinbalancer}

NewRoundRobinBalancer creates a round-robin proxy balancer.

```go
target, _ := url.Parse("http://localhost:8080")
balancer := middleware.NewRoundRobinBalancer([]*middleware.ProxyTarget{{URL: target}})
fmt.Println(balancer.Next(nil).URL.Host)
// localhost:8080
```

#### middleware.Proxy {#middleware-proxy}

Proxy creates a proxy middleware.

```go
target, _ := url.Parse("http://localhost:8080")
balancer := middleware.NewRandomBalancer([]*middleware.ProxyTarget{{URL: target}})

router := echoweb.New().Router()
router.Use(middleware.Proxy(balancer))
```

#### middleware.ProxyWithConfig {#middleware-proxywithconfig}

ProxyWithConfig creates a proxy middleware with config.

```go
target, _ := url.Parse("http://localhost:8080")
balancer := middleware.NewRoundRobinBalancer([]*middleware.ProxyTarget{{URL: target}})

router := echoweb.New().Router()

router.Use(middleware.ProxyWithConfig(middleware.ProxyConfig{
	Balancer: balancer,
	Rewrite: map[string]string{
		"/api/*": "/$1",
	},
}))
```

### Rate Limiting Middleware {#rate-limiting-middleware}

#### middleware.NewRateLimiterMemoryStore {#middleware-newratelimitermemorystore}

NewRateLimiterMemoryStore creates an in-memory rate limiter store.

```go
store := middleware.NewRateLimiterMemoryStore(rate.Every(time.Second))
allowed1, _ := store.Allow("192.0.2.1")
allowed2, _ := store.Allow("192.0.2.1")
fmt.Println(allowed1, allowed2)
// true false
```

#### middleware.NewRateLimiterMemoryStoreWithConfig {#middleware-newratelimitermemorystorewithconfig}

NewRateLimiterMemoryStoreWithConfig creates an in-memory rate limiter store with config.

```go
store := middleware.NewRateLimiterMemoryStoreWithConfig(middleware.RateLimiterMemoryStoreConfig{Rate: rate.Every(time.Second)})
allowed, _ := store.Allow("192.0.2.1")
fmt.Println(allowed)
// true
```

#### middleware.RateLimiter {#middleware-ratelimiter}

RateLimiter creates a rate limiting middleware.

```go
store := middleware.NewRateLimiterMemoryStore(rate.Every(time.Second))

router := echoweb.New().Router()
router.Use(middleware.RateLimiter(store))

router.POST("/api/messages", func(c web.Context) error {
	return c.NoContent(202)
})
```

#### middleware.RateLimiterMemoryStore.Allow {#middleware-ratelimitermemorystore-allow}

Allow checks whether the given identifier is allowed through.

```go
store := middleware.NewRateLimiterMemoryStore(rate.Every(time.Second))
allowed, err := store.Allow("127.0.0.1")
fmt.Println(err == nil, allowed)
// true true
```

#### middleware.RateLimiterWithConfig {#middleware-ratelimiterwithconfig}

RateLimiterWithConfig creates a rate limiting middleware with config.

```go
store := middleware.NewRateLimiterMemoryStore(rate.Every(time.Second))

router := echoweb.New().Router()

router.Use(middleware.RateLimiterWithConfig(middleware.RateLimiterConfig{
	Store: store,
	IdentifierExtractor: func(c web.Context) (string, error) {
		return c.Header("X-Account-ID"), nil
	},
}))
```

### Redirects Middleware {#redirects-middleware}

#### middleware.HTTPSNonWWWRedirect {#middleware-httpsnonwwwredirect}

HTTPSNonWWWRedirect redirects to https without www.

```go
router := echoweb.New().Router()
router.Use(middleware.HTTPSNonWWWRedirect())
```

#### middleware.HTTPSNonWWWRedirectWithConfig {#middleware-httpsnonwwwredirectwithconfig}

HTTPSNonWWWRedirectWithConfig returns HTTPS non-WWW redirect middleware with config.

```go
router := echoweb.New().Router()

router.Use(middleware.HTTPSNonWWWRedirectWithConfig(middleware.RedirectConfig{
	Code: 307,
}))
```

#### middleware.HTTPSRedirect {#middleware-httpsredirect}

HTTPSRedirect redirects http requests to https.

```go
router := echoweb.New().Router()
router.Use(middleware.HTTPSRedirect())

router.GET("/docs", func(c web.Context) error {
	return c.Text(200, "docs")
})
```

#### middleware.HTTPSRedirectWithConfig {#middleware-httpsredirectwithconfig}

HTTPSRedirectWithConfig returns HTTPS redirect middleware with config.

```go
router := echoweb.New().Router()

router.Use(middleware.HTTPSRedirectWithConfig(middleware.RedirectConfig{
	Code: 307,
}))
```

#### middleware.HTTPSWWWRedirect {#middleware-httpswwwredirect}

HTTPSWWWRedirect redirects to https + www.

```go
router := echoweb.New().Router()
router.Use(middleware.HTTPSWWWRedirect())
```

#### middleware.HTTPSWWWRedirectWithConfig {#middleware-httpswwwredirectwithconfig}

HTTPSWWWRedirectWithConfig returns HTTPS+WWW redirect middleware with config.

```go
router := echoweb.New().Router()

router.Use(middleware.HTTPSWWWRedirectWithConfig(middleware.RedirectConfig{
	Code: 307,
}))
```

#### middleware.NonWWWRedirect {#middleware-nonwwwredirect}

NonWWWRedirect redirects to the non-www host.

```go
router := echoweb.New().Router()
router.Use(middleware.NonWWWRedirect())
```

#### middleware.NonWWWRedirectWithConfig {#middleware-nonwwwredirectwithconfig}

NonWWWRedirectWithConfig returns non-WWW redirect middleware with config.

```go
router := echoweb.New().Router()

router.Use(middleware.NonWWWRedirectWithConfig(middleware.RedirectConfig{
	Code: 307,
}))
```

#### middleware.WWWRedirect {#middleware-wwwredirect}

WWWRedirect redirects to the www host.

```go
router := echoweb.New().Router()
router.Use(middleware.WWWRedirect())
```

#### middleware.WWWRedirectWithConfig {#middleware-wwwredirectwithconfig}

WWWRedirectWithConfig returns WWW redirect middleware with config.

```go
router := echoweb.New().Router()

router.Use(middleware.WWWRedirectWithConfig(middleware.RedirectConfig{
	Code: 307,
}))
```

### Reliability Middleware {#reliability-middleware}

#### middleware.Recover {#middleware-recover}

Recover returns middleware that recovers panics from the handler chain.

```go
router := echoweb.New().Router()
router.Use(middleware.Recover())

router.GET("/panic", func(c web.Context) error {
	panic("boom")
})
```

#### middleware.RecoverWithConfig {#middleware-recoverwithconfig}

RecoverWithConfig returns recover middleware with config.

```go
router := echoweb.New().Router()

router.Use(middleware.RecoverWithConfig(middleware.RecoverConfig{
	DisableStack: true,
	HandleError: func(c web.Context, err error, stack []byte) error {
		return c.JSON(500, map[string]any{"error": "internal server error"})
	},
}))
```

### Request Lifecycle Middleware {#request-lifecycle-middleware}

#### middleware.ContextTimeout {#middleware-contexttimeout}

ContextTimeout sets a timeout on the request context.

```go
router := echoweb.New().Router()
router.Use(middleware.ContextTimeout(2 * time.Second))

router.GET("/reports", func(c web.Context) error {
	return c.JSON(200, map[string]any{"ready": true})
})
```

#### middleware.ContextTimeoutWithConfig {#middleware-contexttimeoutwithconfig}

ContextTimeoutWithConfig sets a timeout on the request context with config.

```go
router := echoweb.New().Router()

router.Use(middleware.ContextTimeoutWithConfig(middleware.ContextTimeoutConfig{
	Timeout: time.Second,
}))
```

#### middleware.DefaultSkipper {#middleware-defaultskipper}

DefaultSkipper always runs the middleware.

```go
fmt.Println(middleware.DefaultSkipper(nil))
// false
```

#### middleware.RequestID {#middleware-requestid}

RequestID returns middleware that sets a request id header and context value.

```go
router := echoweb.New().Router()
router.Use(middleware.RequestID())

router.GET("/healthz", func(c web.Context) error {
	return c.JSON(200, map[string]any{
		"request_id": c.Get("request_id"),
	})
})
```

#### middleware.RequestIDWithConfig {#middleware-requestidwithconfig}

RequestIDWithConfig returns RequestID middleware with config.

```go
router := echoweb.New().Router()

router.Use(middleware.RequestIDWithConfig(middleware.RequestIDConfig{
	TargetHeader: "X-Correlation-ID",
	ContextKey:   "correlation_id",
}))
```

#### middleware.RequestLoggerWithConfig {#middleware-requestloggerwithconfig}

RequestLoggerWithConfig returns request logger middleware with config.

```go
router := echoweb.New().Router()

router.Use(middleware.RequestLoggerWithConfig(middleware.RequestLoggerConfig{
	LogValuesFunc: func(c web.Context, values middleware.RequestLoggerValues) error {
		log.Printf("%s %s %d %s", values.Method, values.URI, values.Status, values.Latency)
		// GET /users/42 204 125µs
		return nil
	},
}))

router.GET("/users/:id", func(c web.Context) error {
	return c.NoContent(204)
})
```

#### middleware.Timeout {#middleware-timeout}

Timeout returns a response-timeout middleware.

```go
router := echoweb.New().Router()
router.Use(middleware.Timeout())

router.GET("/healthz", func(c web.Context) error {
	return c.NoContent(204)
})
```

#### middleware.TimeoutWithConfig {#middleware-timeoutwithconfig}

TimeoutWithConfig returns a response-timeout middleware with config.
Timed work may run on an isolated native adapter context. With the Echo adapter,
native echo.Context.Set and echo.Context.Get values do not cross that timeout
detachment boundary because sharing Echo's pooled store would permit post-timeout
request races. Store middleware values that must cross the boundary with
web.Context.Set and web.Context.Get instead.

```go
router := echoweb.New().Router()

router.Use(middleware.TimeoutWithConfig(middleware.TimeoutConfig{
	Timeout:      time.Second,
	ErrorMessage: "request timed out",
}))
```

### Security Middleware {#security-middleware}

#### middleware.CORS {#middleware-cors}

CORS returns Cross-Origin Resource Sharing middleware.

```go
router := echoweb.New().Router()
router.Use(middleware.CORS())

router.GET("/api/healthz", func(c web.Context) error {
	return c.JSON(200, map[string]any{"ok": true})
})
```

#### middleware.CORSWithConfig {#middleware-corswithconfig}

CORSWithConfig returns CORS middleware with config.

```go
router := echoweb.New().Router()

router.Use(middleware.CORSWithConfig(middleware.CORSConfig{
	AllowOrigins: []string{"https://app.example.com"},
	AllowMethods: []string{"GET", "POST", "PATCH"},
}))

router.GET("/api/healthz", func(c web.Context) error {
	return c.JSON(200, map[string]any{"ok": true})
})
```

#### middleware.Secure {#middleware-secure}

Secure sets security-oriented response headers.

```go
router := echoweb.New().Router()
router.Use(middleware.Secure())

router.GET("/", func(c web.Context) error {
	return c.Text(200, "home")
})
```

#### middleware.SecureWithConfig {#middleware-securewithconfig}

SecureWithConfig sets security-oriented response headers with config.

```go
router := echoweb.New().Router()

router.Use(middleware.SecureWithConfig(middleware.SecureConfig{
	ReferrerPolicy:        "same-origin",
	ContentSecurityPolicy: "default-src 'self'",
}))
```

### Static Files Middleware {#static-files-middleware}

#### middleware.Static {#middleware-static}

Static serves static content from the provided root.

```go
router := echoweb.New().Router()
router.Use(middleware.Static("public"))

router.GET("/healthz", func(c web.Context) error {
	return c.NoContent(204)
})
```

#### middleware.StaticWithConfig {#middleware-staticwithconfig}

StaticWithConfig serves static content using config.

```go
router := echoweb.New().Router()

router.Use(middleware.StaticWithConfig(middleware.StaticConfig{
	Root:  "public",
	HTML5: true,
}))
```

### Prometheus {#prometheus}

#### webprometheus.Default {#webprometheus-default}

Default returns the package-level Prometheus metrics instance.

```go
fmt.Println(webprometheus.Default() == webprometheus.Default())
// true
```

#### webprometheus.Handler {#webprometheus-handler}

Handler returns the package-level Prometheus scrape handler.

```go
registry := prometheus.NewRegistry()
counter := prometheus.NewCounter(prometheus.CounterOpts{Name: "demo_total", Help: "demo counter"})
registry.MustRegister(counter)
counter.Inc()
metrics, _ := webprometheus.New(webprometheus.Config{Registerer: prometheus.NewRegistry(), Gatherer: registry})
recorder := httptest.NewRecorder()
ctx := webtest.NewContext(httptest.NewRequest(http.MethodGet, "/metrics", nil), recorder, "/metrics", nil)
_ = metrics.Handler()(ctx)
fmt.Println(strings.Contains(recorder.Body.String(), "demo_total"))
// true
```

#### webprometheus.Metrics.Handler {#webprometheus-metrics-handler}

Handler exposes the configured Prometheus metrics as a web.Handler.

```go
registry := prometheus.NewRegistry()
counter := prometheus.NewCounter(prometheus.CounterOpts{Name: "demo_total", Help: "demo counter"})
registry.MustRegister(counter)
counter.Inc()
metrics, _ := webprometheus.New(webprometheus.Config{Registerer: prometheus.NewRegistry(), Gatherer: registry})
recorder := httptest.NewRecorder()
ctx := webtest.NewContext(httptest.NewRequest(http.MethodGet, "/metrics", nil), recorder, "/metrics", nil)
_ = metrics.Handler()(ctx)
fmt.Println(strings.Contains(recorder.Body.String(), "demo_total"))
// true
```

#### webprometheus.Metrics.Middleware {#webprometheus-metrics-middleware}

Middleware records Prometheus metrics for each request.

```go
registry := prometheus.NewRegistry()
metrics, _ := webprometheus.New(webprometheus.Config{Registerer: registry, Gatherer: registry, Namespace: "example"})
handler := metrics.Middleware()(func(c web.Context) error { return c.NoContent(http.StatusNoContent) })
ctx := webtest.NewContext(httptest.NewRequest(http.MethodGet, "/healthz", nil), nil, "/healthz", nil)
_ = handler(ctx)
out := &bytes.Buffer{}
_ = webprometheus.WriteGatheredMetrics(out, registry)
fmt.Println(strings.Contains(out.String(), "example_requests_total"))
// true
```

#### webprometheus.Middleware {#webprometheus-middleware}

Middleware returns the package-level Prometheus middleware.

```go
registry := prometheus.NewRegistry()
metrics, _ := webprometheus.New(webprometheus.Config{Registerer: registry, Gatherer: registry, Namespace: "example"})
handler := metrics.Middleware()(func(c web.Context) error { return c.NoContent(http.StatusNoContent) })
ctx := webtest.NewContext(httptest.NewRequest(http.MethodGet, "/healthz", nil), nil, "/healthz", nil)
_ = handler(ctx)
out := &bytes.Buffer{}
_ = webprometheus.WriteGatheredMetrics(out, registry)
fmt.Println(strings.Contains(out.String(), "example_requests_total"))
// true
```

#### webprometheus.MustNew {#webprometheus-mustnew}

MustNew creates a Metrics instance and panics on registration errors.

```go
metrics := webprometheus.MustNew(webprometheus.Config{Registerer: prometheus.NewRegistry(), Gatherer: prometheus.NewRegistry()})
fmt.Println(metrics != nil)
// true
```

#### webprometheus.New {#webprometheus-new}

New creates a Metrics instance backed by Prometheus collectors.

```go
metrics, err := webprometheus.New(webprometheus.Config{Namespace: "app"})
_ = metrics
fmt.Println(err == nil)
// true
```

#### webprometheus.RunPushGatewayGatherer {#webprometheus-runpushgatewaygatherer}

RunPushGatewayGatherer starts pushing collected metrics until the context finishes.

```go
err := webprometheus.RunPushGatewayGatherer(context.Background(), webprometheus.PushGatewayConfig{})
fmt.Println(err != nil)
// true
```

#### webprometheus.WriteGatheredMetrics {#webprometheus-writegatheredmetrics}

WriteGatheredMetrics gathers collected metrics and writes them to the given writer.

```go
var buf bytes.Buffer
err := webprometheus.WriteGatheredMetrics(&buf, prometheus.NewRegistry())
fmt.Println(err == nil)
// true
```

### Route Reporting {#route-reporting}

#### BuildRouteEntries {#buildrouteentries}

BuildRouteEntries builds a sorted slice of route entries from registered groups and extra entries.

```go
entries := web.BuildRouteEntries([]web.RouteGroup{
	web.NewRouteGroup("/api", []web.Route{
		web.NewRoute(http.MethodGet, "/healthz", func(c web.Context) error { return nil }),
	}),
})
fmt.Println(entries[0].Path, entries[0].Methods[0])
// /api/healthz GET
```

#### RenderRouteTable {#renderroutetable}

RenderRouteTable renders a route table using simple ASCII borders and ANSI colors.

```go
table := web.RenderRouteTable([]web.RouteEntry{{
	Path:    "/api/healthz",
	Handler: "monitoring.Healthz",
	Methods: []string{"GET"},
}})
fmt.Println(strings.Contains(table, "/api/healthz"))
// true
```

### Routing {#routing}

#### MountRouter {#mountrouter}

MountRouter applies mount-style router configuration in declaration order.

```go
adapter := echoweb.New()

err := web.MountRouter(adapter.Router(), []web.RouterMount{
	func(r web.Router) error {
		r.GET("/healthz", func(c web.Context) error { return nil })
		return nil
	},
})

fmt.Println(err == nil)
// true
```

#### NewRoute {#newroute}

NewRoute creates a new route using the app-facing web handler contract directly.

```go
route := web.NewRoute(http.MethodGet, "/healthz", func(c web.Context) error {
	return c.NoContent(http.StatusOK)
})

fmt.Println(route.Method(), route.Path())
// GET /healthz
```

#### NewRouteGroup {#newroutegroup}

NewRouteGroup wraps routes and their accompanied web middleware.

```go
group := web.NewRouteGroup("/api", []web.Route{
	web.NewRoute(http.MethodGet, "/healthz", func(c web.Context) error { return nil }),
})

fmt.Println(group.RoutePrefix(), len(group.Routes()))
// /api 1
```

#### NewWebSocketRoute {#newwebsocketroute}

NewWebSocketRoute creates a websocket route using the app-facing websocket handler contract.

```go
route := web.NewWebSocketRoute("/ws", func(c web.Context, conn web.WebSocketConn) error {
	return nil
})

fmt.Println(route.IsWebSocket())
// true
```

#### RegisterRoutes {#registerroutes}

RegisterRoutes registers route groups onto a router.

```go
adapter := echoweb.New()

groups := []web.RouteGroup{
	web.NewRouteGroup("/api", []web.Route{
		web.NewRoute(http.MethodGet, "/healthz", func(c web.Context) error { return nil }),
	}),
}

err := web.RegisterRoutes(adapter.Router(), groups)
fmt.Println(err == nil)
// true
```

#### Route.Handler {#route-handler}

Handler returns the route handler.

```go
route := web.NewRoute(http.MethodGet, "/healthz", func(c web.Context) error {
	return c.NoContent(http.StatusCreated)
})

ctx := webtest.NewContext(nil, nil, "/healthz", nil)
_ = route.Handler()(ctx)
fmt.Println(ctx.StatusCode())
// 201
```

#### Route.HandlerName {#route-handlername}

HandlerName returns the original handler name for route reporting.

```go
route := web.NewRoute(http.MethodGet, "/healthz", func(c web.Context) error { return nil })
fmt.Println(route.HandlerName() != "")
// true
```

#### Route.IsWebSocket {#route-iswebsocket}

IsWebSocket reports whether this route upgrades to a websocket connection.

```go
route := web.NewWebSocketRoute("/ws", func(c web.Context, conn web.WebSocketConn) error { return nil })
fmt.Println(route.IsWebSocket())
// true
```

#### Route.Method {#route-method}

Method returns the HTTP method.

```go
route := web.NewRoute(http.MethodPost, "/users", func(c web.Context) error { return nil })
fmt.Println(route.Method())
// POST
```

#### Route.MiddlewareNames {#route-middlewarenames}

MiddlewareNames returns original middleware names for route reporting.

```go
route := web.NewRoute(http.MethodGet, "/healthz", func(c web.Context) error { return nil }).WithMiddlewareNames("auth")
fmt.Println(route.MiddlewareNames()[0])
// auth
```

#### Route.Middlewares {#route-middlewares}

Middlewares returns the route middleware slice.

```go
route := web.NewRoute(

http.MethodGet,
"/healthz",
func(c web.Context) error { return nil },
func(next web.Handler) web.Handler { return next },

)
fmt.Println(len(route.Middlewares()))
// 1
```

#### Route.Path {#route-path}

Path returns the path of the route.

```go
route := web.NewRoute(http.MethodGet, "/healthz", func(c web.Context) error { return nil })
fmt.Println(route.Path())
// /healthz
```

#### Route.WebSocketHandler {#route-websockethandler}

WebSocketHandler returns the websocket route handler.

```go
route := web.NewWebSocketRoute("/ws", func(c web.Context, conn web.WebSocketConn) error {
	c.Set("ready", true)
	return nil
})

ctx := webtest.NewContext(nil, nil, "/ws", nil)
err := route.WebSocketHandler()(ctx, nil)
fmt.Println(err == nil, ctx.Get("ready"))
// true true
```

#### Route.WithMiddlewareNames {#route-withmiddlewarenames}

WithMiddlewareNames attaches reporting-only middleware names to the route.

```go
route := web.NewRoute(http.MethodGet, "/healthz", func(c web.Context) error { return nil }).WithMiddlewareNames("auth", "trace")
fmt.Println(len(route.MiddlewareNames()))
// 2
```

#### RouteGroup.MiddlewareNames {#routegroup-middlewarenames}

MiddlewareNames returns original middleware names for route reporting.

```go
group := web.NewRouteGroup("/api", nil).WithMiddlewareNames("auth")
fmt.Println(group.MiddlewareNames()[0])
// auth
```

#### RouteGroup.Middlewares {#routegroup-middlewares}

Middlewares returns the middleware slice for the group.

```go
group := web.NewRouteGroup("/api", nil, func(next web.Handler) web.Handler { return next })
fmt.Println(len(group.Middlewares()))
// 1
```

#### RouteGroup.RoutePrefix {#routegroup-routeprefix}

RoutePrefix returns the group prefix.

```go
group := web.NewRouteGroup("/api", nil)
fmt.Println(group.RoutePrefix())
// /api
```

#### RouteGroup.Routes {#routegroup-routes}

Routes returns the routes in the group.

```go
group := web.NewRouteGroup("/api", []web.Route{
	web.NewRoute(http.MethodGet, "/healthz", func(c web.Context) error { return nil }),
})

fmt.Println(len(group.Routes()))
// 1
```

#### RouteGroup.WithMiddlewareNames {#routegroup-withmiddlewarenames}

WithMiddlewareNames attaches reporting-only middleware names to the group.

```go
group := web.NewRouteGroup("/api", nil).WithMiddlewareNames("auth", "trace")
fmt.Println(len(group.MiddlewareNames()))
// 2
```

### Testing {#testing}

#### webtest.NewContext {#webtest-newcontext}

NewContext creates a new test context around the provided request/recorder pair.

```go
req := httptest.NewRequest(http.MethodGet, "/users/42?expand=roles", nil)
ctx := webtest.NewContext(req, nil, "/users/:id", webtest.PathParams{"id": "42"})
fmt.Println(ctx.Param("id"), ctx.Query("expand"))
// 42 roles
```

#### webtest.NewOpenAPIContract {#webtest-newopenapicontract}

NewOpenAPIContract loads and validates a self-contained OpenAPI JSON or YAML document.
The returned contract can be reused across tests.

#### webtest.OpenAPIContract.ValidateResponse {#webtest-openapicontract-validateresponse}

ValidateResponse checks the documented status, headers, media type, and body schema.
Pass the request that produced the response, using a server URL from the document when one is declared.
HEAD and 304 responses are checked for status and headers. When validation reads a body successfully,
it closes the original stream and replaces it with a readable copy. Pass a decoded body when you are
testing an encoded response. Each call requires its own response.
<!-- api:embed:end -->

## Development {#development}

Use the repository targets to validate every module and refresh executable documentation:

```bash
make test
make vet
make generate
```

## Using with GoForj {#using-with-goforj}

GoForj Apps register web routes and controllers through the HTTP runtime. Keep server wiring in framework providers and inject application services into controllers.

For the App workflow, see [Routing](/applications/routes).
