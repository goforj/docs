---
title: Job and Queue Tests
description: Test the photo job's payload and generated-manager dispatch separately from repository and broker behavior.
---

# Job and Queue Tests

Continue from [Run a Photo Job](/async/photo-job). Test payload encoding and job dispatch separately, then verify the real handler through the App. This keeps a broken queue contract distinguishable from a database or runtime failure.

## Payload Tests

Create `internal/photos/check_job_test.go`. Check the stable job name and wire format so workers can still read jobs from earlier deployments.

<!-- go-example: illustrative-fragment -->
```go
package photos

import (
	"testing"

	"goforj.dev/queue"
)

// TestCheckJobPayload protects the job name and stored JSON contract.
func TestCheckJobPayload(t *testing.T) {
	job := CheckJob.New(Check{PhotoID: 42})
	if job.Type != "photos:check" || string(job.PayloadBytes()) != `{"photo_id":42}` {
		t.Fatalf("unexpected job %s %s", job.Type, job.PayloadBytes())
	}
}
```

## Dispatch Tests

Append this test to the same file. The recording fake accepts the same typed sender as the controller. Its `Dispatcher()` adapter preserves the fake's original single-error `Dispatch` method.

<!-- go-example: illustrative-fragment -->
```go
// TestCheckJobDispatch checks the payload and retry budget without a running worker.
func TestCheckJobDispatch(t *testing.T) {
	fake := queue.NewFake()
	send := CheckJob.Sender(fake.Dispatcher())
	if err := send(t.Context(), Check{PhotoID: 42}); err != nil {
		t.Fatal(err)
	}
	fake.AssertCount(t, 1)
	fake.AssertDispatchedOn(t, "default", CheckJob.Name())
	job := fake.Records()[0].Job
	payload, err := job.PayloadAs[Check]()
	if err != nil || payload.PhotoID != 42 {
		t.Fatalf("payload = %+v, error = %v", payload, err)
	}
	if retries := queue.DriverOptions(job).MaxRetry; retries == nil || *retries != 1 {
		t.Fatal("expected one retry")
	}
}
```

The fake records the request. Use a running worker to check the repository lookup and the retry itself.

## Worker Tests

Use the [Photo Job verification](/async/photo-job#verify-the-worker) to exercise generated registration, the real repository lookup, and completion after the HTTP response. Its [retry demonstration](/async/photo-job#observe-one-retry) proves one failure followed by success with the local driver.

For a production broker, add backend integration coverage for acknowledgement, redelivery, restart recovery, and shutdown with work in flight. Keep retry, backoff, timeout, and idempotency checks tied to the selected driver's behavior. The local test above establishes none of those broker guarantees.

## Verify

From the Project root:

```bash
go test ./internal/photos -run 'TestCheckJob(Payload|Dispatch)$'
```

Expected result: both tests pass without a broker or a database connection. `make:job photos:check` places the job in `internal/photos`, so run that feature package rather than the framework-owned `internal/jobs` package.

## Next Steps

- [Run a Photo Job](/async/photo-job) owns the runnable handler and App verification.
- [Retries and Idempotency](/async/retries-idempotency) explains retry-safe behavior.
- [Integration Tests](/testing/integration-tests) covers real backend checks.
