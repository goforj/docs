---
title: Routing
searchTitle: Add and Register Routes
description: How routes are registered, grouped, protected, listed, and operated in GoForj Apps.
---

# Routing {#routes}

A route connects an HTTP method and path to a handler. For example, `GET /api/v1/users/42` calls a controller that looks up user `42`.

## Where Routes Live

Controllers such as `internal/users/controller.go` expose routes. The owning app groups them in `app/routes.go`, or `app/admin/routes.go` for an additional app named `admin`. Use the same route paths when running HTTP on its own or alongside other runtimes.

## Add a Route {#follow-the-complete-users-route}

Use `forj make:controller users` to create a controller and register its routes. [Your First Route](/getting-started/first-route) shows the exact files, service wiring, and HTTP check.

## Controller Routes

Controllers return a `[]web.Route` with each method, path, and handler.

<!-- go-example: source-backed-excerpt -->
```go
func (c *Controller) Routes() []web.Route {
	return []web.Route{
		web.NewRoute(http.MethodGet, "/users/:id", c.Show),
		web.NewRoute(http.MethodPost, "/users", c.Store),
	}
}
```

Handlers use `web.Context`. Keep application behavior in a service and call it from the handler.

## Route Groups

In an [Auth-enabled App](/security/auth#enable-and-verify-auth), `ProvideRoutes` can mount public and protected routes under the same prefix. Pass `authService.RequireAuth` to the group whose routes require a session.

<!-- go-example: illustrative-fragment -->
```go
return []web.RouteGroup{
	web.NewRouteGroup("/api/v1", publicRoutes),
	web.NewRouteGroup("/api/v1", protectedRoutes, authService.RequireAuth),
}
```

Put shared prefixes and [middleware](/applications/middleware#route-group-middleware) on the group.

For browser routes, configure [sessions](/security/sessions-cookies), [cookies](/applications/cookies), and [CSRF protection](/applications/csrf-protection) together.

## Route Naming

Use REST-ish paths that describe resources. Let HTTP methods carry the action:

```text
GET  /api/v1/users/:id
POST /api/v1/reports
```

Avoid RPC-style paths such as `/api/v1/get-user` for normal resource operations. See [Naming Conventions](/reference/make-commands#naming-conventions) for the full naming map.

## Listing Routes

Run this from the Project root to see which routes the app registered.

```bash
forj route:list
```

Use `forj admin route:list` to inspect the `admin` app. The table includes route registration details that startup logs may omit.

If the route is registered but the request fails, check its [error response](/applications/error-handling), [logs](/operations/logging), and [trace](/applications/tracing).

## Framework Routes

The HTTP runtime registers framework routes for health checks, API documentation, and monitoring.

- `/-/health`
- `/-/ready`
- `/openapi` for the API reference and `/openapi/doc.json` for the OpenAPI document when API documentation is enabled
- `/metrics` when metrics are enabled
- Lighthouse routes when Lighthouse is enabled

<span id="common-mistakes"></span>

Keep application route registration in the owning App's route file and reserve framework paths for their operational handlers. See [HTTP Runtime](/operations/runtime-processes#http) for how the runtime serves and observes them.

## Next Steps

- [Handlers](/applications/controllers) explains controller structure.
- [Middleware](/applications/middleware) explains route and group policy.
- [WebSockets](/applications/websockets) shows how to register and test an upgraded connection.
- [API Index and OpenAPI](/applications/api-index) covers the generated route contract.
- [Naming Conventions](/reference/make-commands#naming-conventions) defines route naming.
- [`make:controller` Reference](/reference/make-commands#make-controller) lists generation, removal, and shared options.
- [Web](/web) covers standalone route primitives.
