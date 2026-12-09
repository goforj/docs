---
title: Application Services
description: How to organize business behavior behind controllers, commands, jobs, events, and schedules.
---

# Application Services

Application Services own business behavior.

Controllers, commands, jobs, events, and schedules should call services rather than each reimplementing workflows at their own runtime boundary.

## Service Shape

<!-- go-example: illustrative-fragment -->
```go
package reports

type Service struct {
	repo   *Repository
	queue  Queue
	cache  Cache
	events Events
}

func NewService(repo *Repository, queue Queue, cache Cache, events Events) *Service {
	return &Service{
		repo:   repo,
		queue:  queue,
		cache:  cache,
		events: events,
	}
}
```

Required dependencies stay required. Optional dependencies should be modeled explicitly.

<span id="one-service-multiple-callers"></span>

## Share the User Lookup

If a command also needs the user from [Your First Route](/getting-started/first-route), move the lookup into a service that both callers can use. Keep the existing `User` type in the `users` package.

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

In `app/wire/inject_services_app.go`, import your module's `internal/users` package and add `users.NewService,` to the existing `appSet`. This supplies the new constructor dependency. See [Dependency Injection](/core/dependency-injection) for how Wire connects the two constructors.

Verify a service-first change before running the HTTP runtime:

```bash
forj build
go test ./...
```

Expected result: generated wiring succeeds and service tests pass without starting a listener, worker, or scheduler. To confirm the HTTP boundary, [request the route from the running app](/getting-started/first-route#try-the-route).

## Inputs and Outputs

Use typed inputs for service operations. This illustrative excerpt omits the workflow inside `Create`:

<!-- go-example: illustrative-fragment -->
```go
type CreateReportInput struct {
	Name      string
	OwnerID   string
	Immediate bool
}

func (s *Service) Create(ctx context.Context, input CreateReportInput) (Report, error) {
	// ...
}
```

This keeps service APIs independent from HTTP request structs, CLI flag structs, and queue payload structs.

## Runtime Boundaries

Multiple entry points may call the same service:

- HTTP controller
- CLI command
- queue job handler
- event subscriber
- scheduler entry

The service should not need to know whether HTTP, a command, a job, or a schedule called it unless that distinction is part of the business behavior.

## Infrastructure Access

Services should receive infrastructure through constructor injection.

Prefer generated accessors and interfaces at the consumer boundary:

- cache accessors for derived data
- storage disks for files and blobs
- queues for background work
- event buses for fan-out
- repositories for persistence
- metrics wrappers for application metrics

Avoid importing backend driver packages into services.

## Transactions and Consistency

Keep consistency decisions close to the service method that owns the workflow.

If a workflow writes to the database, dispatches a job, updates cache, and publishes an event, document the ordering and failure behavior in the service or feature docs. Do not hide consistency policy in controllers or middleware.

## Next Steps

- [Controllers](/applications/controllers) explains HTTP callers.
- [Console Commands](/applications/commands) explains CLI callers.
- [Jobs, Events, and Schedules](/async/events-vs-queues) explains async callers.
