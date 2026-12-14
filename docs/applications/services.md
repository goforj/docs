---
title: Application Services
description: Move the user lookup into a Go service that a handler, command, or job can call.
---

# Application Services

When a handler and a job both need the same lookup, put it in a service. Both can call `service.Find("42")`. Only the handler needs to know that a missing user means `404`.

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

// ErrUserNotFound lets callers distinguish a missing user from a failed lookup.
var ErrUserNotFound = errors.New("user not found")

// Service owns user lookup.
type Service struct{}

// NewService provides the lookup service to Wire.
func NewService() *Service {
	return &Service{}
}

// Find returns the sample user for ID 42.
func (*Service) Find(id string) (User, error) {
	if id != "42" {
		return User{}, ErrUserNotFound
	}
	return User{ID: id, Name: "Ada Lovelace", Email: "ada@example.test"}, nil
}
```

## Call the Service from the Handler

In `internal/users/controller.go`, replace the controller struct, its constructor, and `Show`. Replace the unused logger import with `"errors"`.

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

// Show returns a 404 only when the user is missing.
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

Keep any [query-specific response](/applications/requests#read-a-path-or-query-parameter) after the error checks.

## Register the Service

In `app/wire/inject_services_app.go`, import your module's `internal/users` package. Add one line inside the existing `wire.NewSet` call.

<!-- go-example: illustrative-fragment -->
```go
users.NewService,
```

[Wire](/apps/dependency-injection) can now supply `*Service` to `NewController`.

## Try the Lookup

With `forj dev` running, request the same user as before.

```bash
curl http://localhost:3000/api/v1/users/42
# {"id":"42","name":"Ada Lovelace","email":"ada@example.test"}
```

You can now [test `Service.Find` directly](/testing/unit-tests) without starting an HTTP server.

<span id="inputs-and-outputs"></span>
<span id="infrastructure-access"></span>
<span id="transactions-and-consistency"></span>
<span id="next-steps"></span>

When the lookup needs a database, inject a [repository](/data/repositories) into `NewService`.
