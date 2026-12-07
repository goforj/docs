---
title: Your First Route
description: Add a users route and request a JSON response.
---

# Your First Route

Add `GET /api/v1/users/:id` to the app you built in [Quickstart](/getting-started/quickstart). Leave `forj dev` running and use a second terminal in the Project root.

## Generate the Controller

```bash
forj make:controller users
```

GoForj creates `internal/users/controller.go` and registers the controller with the app.

## Add the Lookup {#step-2-add-the-service}

Create `internal/users/service.go`. The service returns a sample user for ID `42`.

<!-- go-example: runnable-scenario -->
```go
package users

import "errors"

// ErrUserNotFound lets callers distinguish a missing user from other failures.
var ErrUserNotFound = errors.New("user not found")

// User contains the fields returned by the lookup.
type User struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Email string `json:"email"`
}

// Service owns user lookup.
type Service struct{}

// NewService provides the lookup service to Wire.
func NewService() *Service {
	return &Service{}
}

// Find returns the sample user or ErrUserNotFound.
func (*Service) Find(id string) (User, error) {
	if id != "42" {
		return User{}, ErrUserNotFound
	}
	return User{ID: id, Name: "Ada Lovelace", Email: "ada@example.test"}, nil
}
```

<span id="step-5-add-the-service-provider"></span>

In `app/wire/inject_services_app.go`, import `"your/module/internal/users"`. Replace `your/module` with the module path in `go.mod`. Add `users.NewService` to `appSet` so Wire can supply the service.

## Return JSON {#step-3-replace-the-starter-controller}

Replace `internal/users/controller.go` with this file. The handler reads `:id` and returns the lookup result as JSON.

<!-- go-example: runnable-scenario -->
```go
package users

import (
	"errors"
	"net/http"

	"github.com/goforj/web"
)

// Controller handles user requests.
type Controller struct {
	service *Service
}

// NewController accepts the service provided by Wire.
func NewController(service *Service) *Controller {
	return &Controller{service: service}
}

// Routes registers the lookup handler under the app's API route group.
func (c *Controller) Routes() []web.Route {
	return []web.Route{
		web.NewRoute(http.MethodGet, "/users/:id", c.Show),
	}
}

// Show returns a user or a 404 for an unknown ID.
func (c *Controller) Show(ctx web.Context) error {
	user, err := c.service.Find(ctx.Param("id"))
	if errors.Is(err, ErrUserNotFound) {
		return ctx.JSON(http.StatusNotFound, map[string]string{"error": "user not found"})
	}
	if err != nil {
		return err
	}
	return ctx.JSON(http.StatusOK, user)
}
```

<span id="verify-the-route"></span>

## Try the Route

Wait for `forj dev` to rebuild, then request user `42` from the second terminal. Use the port from Quickstart if you changed it.

```bash
curl -fsS http://localhost:3000/api/v1/users/42
# {"id":"42","name":"Ada Lovelace","email":"ada@example.test"}
```

The app's route group adds `/api/v1`. If the route is missing after the rebuild, check for `/api/v1/users/:id` with `forj route:list`.

<span id="step-6-add-a-service-test"></span>

Read a query parameter in [Requests](/applications/requests) or [unit-test the lookup](/testing/unit-tests#service-tests).
