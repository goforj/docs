---
title: Jobs
description: Define a typed job, register a worker, and share a sender between services and schedules.
---

# Jobs

A job gives queued work a stable name and a typed payload. For example, a report request can carry a user ID. The worker loads the current user when it runs, even if the request waited in a queue.

## When to Use Jobs

Use a job when work can finish after the request or needs its own retry policy. Use a direct call when the caller needs the result immediately. Publish an [event](/async/events) when several subscribers can react independently to the same fact.

## Generate a Job

In a Project with the `jobs` component, run this command from the Project root.

```bash
forj make:job reports:generate
```

The command creates `internal/reports/generate_job.go` and adds one line to `registerJobHandlers` in `app/wire/inject_jobs_app.go`.

<!-- go-example: illustrative-fragment -->
```go
reports.GenerateJob.Register(queueManager, reports.HandleGenerate)
```

For an additional App, `forj admin make:job reports:generate` registers the handler in `app/admin/wire/inject_jobs_app.go`.

## Implement the Job

### Payload and Dependencies

Start with a small payload. Replace the generated file with this example, which logs each request. The definition sets a retry limit and a timeout for every delivery.

<!-- go-example: illustrative-fragment -->
```go
package reports

import (
	"context"
	"log"
	"time"

	"goforj.dev/queue"
)

// GenerateJob keeps the stored name stable across deployments.
var GenerateJob = queue.Define[Generate]("reports:generate").
	Retry(3).
	Timeout(2 * time.Minute)

// Generate identifies the user whose report the worker should build.
type Generate struct {
	UserID string `json:"user_id"`
}

// HandleGenerate logs the request after the worker decodes the payload.
func HandleGenerate(ctx context.Context, payload Generate) error {
	log.Printf("report requested for %s", payload.UserID)
	return nil
}
```

Retries are opt-in. A worker can receive the same job more than once. Choose a stable output path or another [idempotency strategy](/async/retries-idempotency) before adding side effects.

### Dispatch

From a service with an injected queue manager, submit work to the default queue.

<!-- go-example: illustrative-fragment -->
```go
return reports.GenerateJob.Enqueue(ctx, s.queues, reports.Generate{UserID: userID})
```

Pass the caller's context so cancellation can stop submission. With an in-process worker, see [Run a Photo Job](/async/photo-job#queue-from-a-separate-endpoint) for work that must continue after an HTTP response.

Use `--queue reports` when generating a new job for a [named queue](/async/queues#generate-a-named-queue). For an existing job, add `.OnQueue("reports")` to its definition. Use `New` for one delivery with different options or when you need the dispatch ID.

<!-- go-example: illustrative-fragment -->
```go
job := reports.GenerateJob.New(reports.Generate{UserID: userID}).Delay(time.Minute)
result, err := s.queues.Dispatch(ctx, job)
```

### Share a Sender

If a subscriber and a schedule both request reports, give each a function that submits this job. Add `reports.GenerateJob.Sender,` to `appSet` in `app/wire/inject_services_app.go`. Import your Project's `internal/reports` package there.

Wire calls the method with the App's queue manager. Each consumer can accept `queue.Sender[reports.Generate]` from `goforj.dev/queue`. For example, a notification service can send a job when a user signs up.

<!-- go-example: illustrative-fragment -->
```go
// Service requests reports for newly created users.
type Service struct {
	send queue.Sender[reports.Generate]
}

// NewService accepts the sender supplied by Wire.
func NewService(send queue.Sender[reports.Generate]) *Service {
	return &Service{send: send}
}

// HandleUserCreated passes the event's context and user ID to the queue.
func (s *Service) HandleUserCreated(ctx context.Context, userID string) error {
	return s.send(ctx, reports.Generate{UserID: userID})
}
```

Wire selects providers by type. Give each injected sender a distinct named payload type, even when two payloads have identical fields. A type alias keeps the original type and can cause a duplicate binding.

### Handling

When the worker needs a repository or storage disk, use a method on an existing service. For example, if `GenerateForUser` returns a report and an error, replace the standalone function with this method.

<!-- go-example: illustrative-fragment -->
```go
// HandleGenerate loads current data through the report service.
func (s *Service) HandleGenerate(ctx context.Context, payload Generate) error {
	_, err := s.GenerateForUser(ctx, payload.UserID)
	return err
}
```

Add `reportService *reports.Service` to the parameters of `registerJobHandlers`. Ensure the service constructor is in `appSet`. Replace the original registration with this one.

<!-- go-example: illustrative-fragment -->
```go
reports.GenerateJob.Register(queueManager, reportService.HandleGenerate)
```

## Test Dispatch and Handling

Run `forj build` to regenerate the injector and compile the App. To inspect a submission without starting a worker, bind the definition to a recording fake.

<!-- go-example: illustrative-fragment -->
```go
fake := queue.NewFake()
send := reports.GenerateJob.Sender(fake.Dispatcher())
if err := send(t.Context(), reports.Generate{UserID: "42"}); err != nil {
	t.Fatal(err)
}
fake.AssertDispatched(t, "reports:generate")
```

[Job and Queue Tests](/testing/job-queue-tests) checks the payload and retry budget. [Run a Photo Job](/async/photo-job) exercises a real worker, database lookup, and retry.

## Existing Job Registration

After upgrading the CLI and framework, run `forj render` and `forj build`. The sender example requires Queue v0.7.0 and Wire v1.4.0 or later. Update any pinned Wire command in CI too.

Existing `queueManager.Register` calls and `HandleTask` methods can stay in place. Keep raw `queue.Message` handlers for delivery metadata or non-JSON payloads. When migrating a JSON job, preserve its stored name, field tags, queue, and delivery options. Test an earlier payload before deploying the worker. Typed strings and byte slices use JSON encoding.

## Next Steps

- [Queues](/async/queues) covers driver configuration and worker processes.
- [Make Job](/reference/make-commands#make-job) covers naming, queue selection, and removal.
