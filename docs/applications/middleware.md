---
title: Middleware
description: Apply a policy to one HTTP route or to a whole group and check the resulting response.
---

# Middleware

Middleware runs around a handler. Use it for rules several requests share, such as requiring a session or limiting how much data a route accepts.

<span id="where-middleware-applies"></span>
<span id="middleware-responsibilities"></span>

## Route Middleware

To cap the request body on the [registration route](/testing/http-tests#route-tests), import `goforj.dev/web/middleware` and add `BodyLimit` to the route.

<!-- go-example: illustrative-fragment -->
```go
web.NewRoute(http.MethodPost, "/users", c.Store, middleware.BodyLimit("16KB"))
```

A body larger than 16 KiB gets a `413` response. The limit leaves the GET route unchanged.

## Route Group Middleware

In an [Auth-enabled App](/security/auth#enable-and-verify-auth), `app/routes.go` already defines `protected := api.With(authService.RequireAuth)`. Move the users controller from `api` to `protected` by replacing its existing mount with this line.

<!-- go-example: illustrative-fragment -->
```go
protected.Mount(usersController.Routes())
```

`With` leaves `api` unchanged. Controllers you mount directly on `api` stay public.

| If you need to | Use |
| --- | --- |
| Limit a request body | [BodyLimit](/web#middleware-bodylimit) |
| Protect browser writes | [CSRF Protection](/applications/csrf-protection) |
| Allow cross-origin requests | [CORS](/web#middleware-cors) |
| Recover from a handler panic | [Recover](/web#middleware-recover) |
| Limit requests per client | [Rate Limiting](/applications/rate-limiting) |

<span id="common-middleware-needs"></span>
<span id="implement-application-middleware"></span>

## Write Your Own Middleware

A `web.Middleware` wraps the next handler. For example, this wrapper adds a header to every response on its route. Import `goforj.dev/web` in the package that owns the route.

<!-- go-example: illustrative-fragment -->
```go
// NoStore keeps browsers and shared caches from retaining a private response.
func NoStore(next web.Handler) web.Handler {
	return func(ctx web.Context) error {
		ctx.SetHeader("Cache-Control", "no-store")
		return next(ctx)
	}
}
```

Attach `NoStore` to one route with `web.NewRoute(http.MethodGet, "/users/:id", c.Show, NoStore)`. To reject a request, return an error response before calling `next`.

<span id="testing-middleware"></span>

In an [HTTP test](/testing/http-tests#route-tests), check that the response includes `Cache-Control: no-store`. For a policy that rejects requests, test one allowed request and one rejected request against the same route.

<span id="next-steps"></span>

To label a route's middleware in reports, append `.WithMiddlewareNames("NoStore")` to the route definition.
