---
title: Middleware
description: Apply a policy to one HTTP route or to a whole group and check the resulting response.
---

# Middleware

Middleware runs around a handler. Use it for rules several requests share, such as requiring a session or limiting how much data a route accepts.

<span id="where-middleware-applies"></span>
<span id="middleware-responsibilities"></span>

## Route Group Middleware

To protect several routes at once, attach middleware to their group in `app/routes.go`. In an [Auth-enabled app](/security/auth#enable-and-verify-auth), this group requires a valid session.

<!-- go-example: illustrative-fragment -->
```go
groups = append(groups,
	web.NewRouteGroup("/api/v1", protectedRoutes, authService.RequireAuth).
		WithMiddlewareNames("auth.RequireAuth"),
)
```

## Route Middleware

To limit just the [create-user request](/applications/requests-validation#register-the-post-route), import `github.com/goforj/web/middleware` in `internal/users/controller.go` and attach `BodyLimit` to the POST route.

<!-- go-example: illustrative-fragment -->
```go
web.NewRoute(http.MethodPost, "/users", c.Store, middleware.BodyLimit("16KB")).
	WithMiddlewareNames("middleware.BodyLimit")
```

The lookup route keeps its existing behavior. `WithMiddlewareNames` makes the policy visible in route reports.

<span id="common-middleware-needs"></span>
<span id="implement-application-middleware"></span>

## Write Your Own Middleware

A `web.Middleware` wraps the next handler. For example, this wrapper adds a header to every response on its route. Import `github.com/goforj/web` in the package that owns the route.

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

Pass `NoStore` to `web.NewRoute` or `web.NewRouteGroup` just like the built-in middleware. To reject a request, return an error response before calling `next`.

## Testing Middleware

Test the route with the policy attached. The [users route test](/testing/http-tests#route-tests) sends both a valid body and a body over the limit. It expects `201` for the valid request and `413` for the oversized one.

<span id="next-steps"></span>

See [CSRF Protection](/applications/csrf-protection) for cookie-authenticated writes and [Rate Limiting](/applications/rate-limiting) to cap requests by client.
