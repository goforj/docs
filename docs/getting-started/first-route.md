---
title: Your First Route
description: Add a users route and request a JSON response.
---

# Your First Route

Add `GET /api/v1/users/:id` to the app you built in [Quickstart](/getting-started/quickstart). Leave `forj dev` running in the first terminal and run these steps from a second terminal in the Project root.

## Generate the Controller

```bash
forj make:controller users
```

GoForj creates `internal/users/controller.go` and registers the controller and its routes with the app automatically.

<span id="step-2-add-the-service"></span>
<span id="step-5-add-the-service-provider"></span>

## Return JSON {#step-3-replace-the-starter-controller}

In `internal/users/controller.go`, replace `Routes` and `Get` with the code below. The route captures the user ID in `:id`.

<!-- go-example: illustrative-fragment -->
```go
// Routes registers the user lookup under the app's API route group.
func (c *Controller) Routes() []web.Route {
	return []web.Route{
		web.NewRoute(http.MethodGet, "/users/:id", c.Show),
	}
}

// User contains the fields returned by the lookup.
type User struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Email string `json:"email"`
}

// Show returns the sample user for ID 42.
func (c *Controller) Show(ctx web.Context) error {
	if ctx.Param("id") != "42" {
		return ctx.JSON(http.StatusNotFound, map[string]string{"error": "user not found"})
	}

	user := User{ID: "42", Name: "Ada Lovelace", Email: "ada@example.test"}
	return ctx.JSON(http.StatusOK, user)
}
```

<span id="verify-the-route"></span>

## Try the Route

Once `forj dev` rebuilds the app, request user `42` in the second terminal. Use your Quickstart port if you changed it.

```bash
curl http://localhost:3000/api/v1/users/42
# {"id":"42","name":"Ada Lovelace","email":"ada@example.test"}
```

Request user `99` to get a 404 response.

```bash
curl http://localhost:3000/api/v1/users/99
# {"error":"user not found"}
```

The app's route group adds `/api/v1`. If the route is missing after the rebuild, check for `/api/v1/users/:id` with `forj route:list`.

<span id="step-6-add-a-service-test"></span>

## Next Steps

- Learn what `forj dev` rebuilds when you save in [Local Development](/developer-tools/forj-dev).
- Extend this endpoint by reading a query parameter in [Requests](/applications/requests).
- Share the lookup with another caller in [Application Services](/applications/services#share-the-user-lookup).
