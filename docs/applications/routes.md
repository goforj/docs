---
title: Routing
searchTitle: Add and Register Routes
description: Match a method and path to a handler, mount a controller, and check the final URL.
---

# Routing {#routes}

A route matches an HTTP method and path to a handler. For example, `GET /api/v1/users/42` calls `Show` with `42` as the user ID.

<span id="where-routes-live"></span>
<span id="controller-routes"></span>

## Register a Route {#follow-the-complete-users-route}

`forj make:controller users` creates `GET /users` in `internal/users/controller.go`. [Your First Route](/getting-started/first-route) changes that route to `/users/:id` and replaces `Get` with `Show`.

<!-- go-example: source-backed-excerpt -->
```go
// Routes registers the user lookup under the app's API route group.
func (c *Controller) Routes() []web.Route {
	return []web.Route{
		web.NewRoute(http.MethodGet, "/users/:id", c.Show),
	}
}
```

`Show` reads the ID with `ctx.Param("id")`.

<span id="route-naming"></span>

## Route Groups

In `app/routes.go`, `ProvideRoutes` supplies the prefix. The controller generator adds the `api.Mount` line for you. Keep any other mounts in the function.

<!-- go-example: illustrative-fragment -->
```go
var routes web.RouteMap
api := routes.Group("/api/v1")
api.Mount(usersController.Routes())

return routes.Groups()
```

To add a POST endpoint, put `web.NewRoute(http.MethodPost, "/users", c.Store),` beside the GET route once you have a `Store` handler. The same mount picks up both routes.

To require sign-in, [move the controller to a protected group](/applications/middleware#route-group-middleware).

## Listing Routes

From the Project root, check the complete path and method.

```bash
forj route:list
```

Look for `GET /api/v1/users/:id`. If the prefix appears twice, remove it from the controller. For a second App named `admin`, check `app/admin/routes.go` and run `forj admin route:list`.

<span id="common-mistakes"></span>
<span id="next-steps"></span>
<span id="framework-routes"></span>

See [Handlers](/applications/controllers) for the code behind a route and [HTTP Runtime](/operations/runtime-processes#http) for built-in endpoints.
