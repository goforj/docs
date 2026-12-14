---
title: Handlers
description: Read route parameters, return JSON, and pass the request context to a service.
---

# Handlers {#controllers}

A handler reads a request from `web.Context` and returns an error. Here's how `Show` handles `GET /api/v1/users/:id` in [Your First Route](/getting-started/first-route).

<!-- go-example: source-backed-excerpt -->
```go
// Show returns the sample user for ID 42.
func (c *Controller) Show(ctx web.Context) error {
	if ctx.Param("id") != "42" {
		return ctx.JSON(http.StatusNotFound, map[string]string{"error": "user not found"})
	}

	user := User{ID: "42", Name: "Ada Lovelace", Email: "ada@example.test"}
	return ctx.JSON(http.StatusOK, user)
}
```

`ctx.Param("id")` reads the value matched by `:id`. Returning `ctx.JSON` ends the handler and passes any write error back to the server.

## Generate a Controller

Skip this step if you've already completed [Your First Route](/getting-started/first-route). Otherwise, run this command from the Project root.

```bash
forj make:controller users
```

GoForj registers `GET /api/v1/users` for you. In `internal/users/controller.go`, follow the [complete example](/getting-started/first-route#step-3-replace-the-starter-controller) to add `User`, change the path to `/users/:id`, and replace `Get` with `Show`.

<span id="responsibilities"></span>
<span id="read-the-request-and-return-json"></span>

<span id="verify-the-result"></span>

With `forj dev` running, try both branches.

```bash
curl http://localhost:3000/api/v1/users/42
# {"id":"42","name":"Ada Lovelace","email":"ada@example.test"}

curl http://localhost:3000/api/v1/users/99
# {"error":"user not found"}
```

<span id="dependency-injection"></span>
<span id="request-context"></span>

## Call a Service

If a job or command needs the same lookup, [move it into a service](/applications/services#share-the-user-lookup). Keep the HTTP status and response body in the handler. For methods that accept a Go context, pass `ctx.Context()` so they can observe cancellation.

<span id="next-steps"></span>

See [Requests](/applications/requests) to read a query parameter and [Responses](/applications/responses-errors) to send text, files, or redirects.
