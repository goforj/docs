---
title: Application Services
description: Move the user lookup into a Go service that a handler, command, or job can call.
---

# Application Services

A service gives handlers, commands, and jobs a place to share the same Go code. For example, a command can look up a user by ID without making an HTTP request.

<span id="service-shape"></span>
<span id="runtime-boundaries"></span>
<span id="one-service-multiple-callers"></span>

## Share the User Lookup

Start with the users controller from [Your First Route](/getting-started/first-route). Keep its `User` type and `Routes` method.

Create `internal/users/service.go`.

<!-- go-example: illustrative-fragment -->
```go
package users

import "errors"

// Service owns user lookup.
type Service struct{}

// NewService provides the lookup service to Wire.
func NewService() *Service {
	return &Service{}
}

// Find returns the sample user for ID 42.
func (*Service) Find(id string) (User, error) {
	if id != "42" {
		return User{}, errors.New("user not found")
	}
	return User{ID: id, Name: "Ada Lovelace", Email: "ada@example.test"}, nil
}
```

## Call the Service from the Handler

In `internal/users/controller.go`, replace the controller struct, its constructor, and `Show`. Remove the unused logger import.

<!-- go-example: illustrative-fragment -->
```go
// Controller handles user requests.
type Controller struct {
	service *Service
}

// NewController connects the user lookup to its HTTP handler.
func NewController(service *Service) *Controller {
	return &Controller{service: service}
}

// Show returns the user or a 404 when the lookup fails.
func (c *Controller) Show(ctx web.Context) error {
	user, err := c.service.Find(ctx.Param("id"))
	if err != nil {
		return ctx.JSON(http.StatusNotFound, map[string]string{"error": "user not found"})
	}
	return ctx.JSON(http.StatusOK, user)
}
```

If you added the optional `?view=name` response from [Requests](/applications/requests), keep that check after `Find` succeeds.

This example adds the service by hand. In `app/wire/inject_services_app.go`, import your module's `internal/users` package and add `users.NewService,` to the existing `appSet`. This supplies the new constructor dependency. See [Dependency Injection](/apps/dependency-injection) for how Wire connects the two constructors.

## Try the Lookup

After `forj dev` rebuilds the app, request the user in another terminal.

```bash
curl http://localhost:3000/api/v1/users/42
# {"id":"42","name":"Ada Lovelace","email":"ada@example.test"}
```

The route still returns the same JSON. The lookup now lives in `Service.Find`, which you can [test directly](/testing/unit-tests).

<span id="inputs-and-outputs"></span>
<span id="infrastructure-access"></span>
<span id="transactions-and-consistency"></span>
<span id="next-steps"></span>

As the lookup grows, pass its repository into `NewService`. Keep HTTP parameters and status codes in the handler. The service can then use the same [repository](/data/repositories) and [transaction rules](/data/transactions) for every caller.
