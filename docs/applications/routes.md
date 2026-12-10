---
title: Routing
searchTitle: Add and Register Routes
description: Connect an HTTP method and path to a handler, group routes, and list what the app serves.
---

# Routing {#routes}

A route connects an HTTP method and path to a handler. In [Your First Route](/getting-started/first-route), `GET /api/v1/users/42` calls the users controller's `Show` method with `42` as the user ID.

<span id="where-routes-live"></span>
<span id="controller-routes"></span>

## Register a Route {#follow-the-complete-users-route}

In a Web API app, `forj make:controller users` creates `internal/users/controller.go` and registers the controller with the app. Its `Routes` method declares which requests it handles. Here is the lookup route from the finished example.

<!-- go-example: source-backed-excerpt -->
```go
func (c *Controller) Routes() []web.Route {
	return []web.Route{
		web.NewRoute(http.MethodGet, "/users/:id", c.Show),
	}
}
```

The controller supplies `/users/:id`. The group in `app/routes.go` adds `/api/v1`. An additional app such as `admin` has its own groups in `app/admin/routes.go`.

<span id="route-naming"></span>

Name the resource in the path and use the method for the action. For example, `POST /users` creates a user and `GET /users/:id` looks one up.

## Route Groups

Use a group when several routes need the same prefix or middleware. For example, an [Auth-enabled app](/security/auth#enable-and-verify-auth) can have public and protected routes under the same prefix. Only the second group below requires a session.

<!-- go-example: illustrative-fragment -->
```go
return []web.RouteGroup{
	web.NewRouteGroup("/api/v1", publicRoutes),
	web.NewRouteGroup("/api/v1", protectedRoutes, authService.RequireAuth),
}
```

## Listing Routes

List the registered routes from the project root.

```bash
forj route:list
```

After adding the lookup, look for `GET /api/v1/users/:id`. Use `forj admin route:list` for the admin app. To check the handler's response, [request the route](/getting-started/first-route#try-the-route).

<span id="common-mistakes"></span>
<span id="next-steps"></span>

## Framework Routes

GoForj also registers `/-/health` and `/-/ready`. Apps with API documentation enabled serve the reference at `/openapi` and its document at `/openapi/doc.json`. Metrics-enabled apps expose `/metrics`. See [HTTP Runtime](/operations/runtime-processes#http) for these endpoints and [Handlers](/applications/controllers) for the code behind your own routes.
