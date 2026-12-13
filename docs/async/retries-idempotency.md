---
title: Retries and Idempotency
description: How to design jobs, subscribers, and schedules that can safely run more than once.
---

# Retries and Idempotency

Any background work that can fail should be designed with retry behavior in mind.

Idempotent work can run more than once without corrupting state or duplicating irreversible side effects.

## Where Retries Appear

Retries can appear in:

- queue drivers
- job handlers
- scheduled work
- external API clients
- database transaction retry loops
- manual operator reruns

Design the workflow, not just the transport.

## Configure Job Retries

Set the retry policy on the [job definition](/async/jobs#implement-the-job) so every sender uses the same budget. The [blog post worker](/async/post-job#load-the-saved-post) retries a failed lookup once.

<!-- go-example: illustrative-fragment -->
```go
var CountWordsJob = queue.Define[CountWords]("posts:count-words").
	Retry(1).
	Backoff(time.Second).
	Timeout(10 * time.Second)
```

`Retry(1)` allows a second attempt if the first fails. `Backoff` controls the delay between attempts. With `workerpool`, `Timeout` covers the full job run, including retries and backoff. A broker can redeliver work after an acknowledgement or connection failure even when the application uses the default zero retry budget. Keep the handler safe to run more than once.

Use `queue.Permanent(err)` when retrying a known terminal error would waste the remaining budget:

<!-- go-example: illustrative-fragment -->
```go
if errors.Is(err, ErrInvalidPost) {
	return queue.Permanent(err)
}
return err
```

Retry, delay, acknowledgement, and restart durability vary by driver. Prove the behavior against the production backend when those guarantees matter.

## Test Retry Policy

Create `internal/posts/retry_test.go`. The synchronous driver finishes every attempt before returning. Shorten the wait between attempts and keep the retry limit from `CountWordsJob`.

<!-- go-example: illustrative-fragment -->
```go
package posts

import (
	"context"
	"errors"
	"testing"
	"time"

	"goforj.dev/queue"
)

// TestCountWordsRetryLimit pins the configured application retry budget.
func TestCountWordsRetryLimit(t *testing.T) {
	q, err := queue.NewSync()
	if err != nil {
		t.Fatalf("new sync queue: %v", err)
	}

	attempts := 0
	lookupErr := errors.New("temporary post lookup failure")
	job := CountWordsJob.Backoff(time.Millisecond)
	job.Register(q, func(context.Context, CountWords) error {
		attempts++
		return lookupErr
	})
	if err := q.StartWorkers(context.Background()); err != nil {
		t.Fatalf("start workers: %v", err)
	}
	t.Cleanup(func() { _ = q.Shutdown(context.Background()) })

	err = job.Enqueue(t.Context(), q, CountWords{PostID: 42})
	if !errors.Is(err, lookupErr) {
		t.Fatalf("dispatch error = %v, want %v", err, lookupErr)
	}
	if attempts != 2 {
		t.Fatalf("attempts = %d, want 2", attempts)
	}
}
```

Run the test from the Project root.

```bash
go test ./internal/posts -run TestCountWordsRetryLimit
```

The test passes when the handler runs twice and the caller receives the lookup error. Add a backend integration test when restart recovery, acknowledgement, delay durability, or dead-job state matters.

<span id="common-mistakes"></span>

## Job Idempotency

A worker can stop partway through a job. Have long-running handlers observe context cancellation and make it safe for the next attempt to process the same payload.

Common techniques:

- use stable IDs in payloads
- check current durable state before writing
- record processed operation IDs
- make external calls with idempotency keys when supported
- separate irreversible side effects from retryable preparation work

## Event Subscribers

Do not assume event subscriber errors are durable retry signals.

If a subscriber must perform retryable work, dispatch a job from the subscriber and let the queue own worker lifecycle and retry behavior.

## Scheduled Work

Schedules should tolerate overlap, missed runs, and reruns.

Use stable schedule names and explicit locking or overlap protection when the work must not run concurrently.

## Side Effects

Be explicit when work sends email, charges money, writes files, calls external APIs, or publishes additional events.

Ask:

- What happens if the handler runs twice?
- What happens if the process stops halfway through?
- What durable state proves completion?
- What can be retried safely?
- What must be compensated manually?

## Next Steps

- [Jobs](/async/jobs) explains handler structure.
- [Workers](/async/workers) explains worker lifecycle.
- [Task Scheduling](/async/scheduler) explains recurring work.
