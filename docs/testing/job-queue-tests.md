---
title: Job and Queue Tests
description: Check the blog post ID, job name, and retry budget without running a worker.
---

# Job and Queue Tests

Continue from [Count Words in a Blog Post](/async/post-job). Test payload encoding and job dispatch separately, then verify the real handler through the App. This keeps a broken queue contract distinguishable from a database or runtime failure.

## Payload Tests

Create `internal/posts/count_words_job_test.go`. Verify the stable job name and wire format so workers can still read jobs from earlier deployments.

<!-- go-example: illustrative-fragment -->
```go
package posts

import (
	"testing"

	"goforj.dev/queue"
)

// TestCountWordsJobPayload protects the job name and stored JSON contract.
func TestCountWordsJobPayload(t *testing.T) {
	job := CountWordsJob.New(CountWords{PostID: 42})
	if job.Type != "posts:count-words" || string(job.PayloadBytes()) != `{"post_id":42}` {
		t.Fatalf("unexpected job %s %s", job.Type, job.PayloadBytes())
	}
}
```

## Dispatch Tests

Append this test to the same file. Bind the controller's sender to a recording fake so you can inspect the job without running it.

<!-- go-example: illustrative-fragment -->
```go
// TestCountWordsJobDispatch checks the payload and retry budget without a running worker.
func TestCountWordsJobDispatch(t *testing.T) {
	fake := queue.NewFake()
	send := CountWordsJob.Sender(fake.Dispatcher())
	if err := send(t.Context(), CountWords{PostID: 42}); err != nil {
		t.Fatal(err)
	}
	fake.AssertCount(t, 1)
	fake.AssertDispatchedOn(t, "default", CountWordsJob.Name())
	job := fake.Records()[0].Job
	payload, err := job.PayloadAs[CountWords]()
	if err != nil || payload.PostID != 42 {
		t.Fatalf("payload = %+v, error = %v", payload, err)
	}
	if retries := queue.DriverOptions(job).MaxRetry; retries == nil || *retries != 1 {
		t.Fatal("expected one retry")
	}
}
```

The fake records the request. Use a running worker to check the repository lookup and the retry itself.

## Worker Tests

Use the [word count example](/async/post-job#verify-the-worker) to exercise generated registration, the real repository lookup, and completion after the HTTP response. Its [retry demonstration](/async/post-job#observe-one-retry) proves one failure followed by success with the local driver.

For a production broker, add backend integration coverage for acknowledgement, redelivery, restart recovery, and shutdown with work in flight. Keep retry, backoff, timeout, and idempotency checks tied to the selected driver's behavior. The local test above establishes none of those broker guarantees.

## Verify

From the Project root:

```bash
go test ./internal/posts -run 'TestCountWordsJob(Payload|Dispatch)$'
```

Both tests should pass without a broker or a database connection.

## Next Steps

- [Count Words in a Blog Post](/async/post-job) owns the runnable handler and App verification.
- [Retries and Idempotency](/async/retries-idempotency) explains retry-safe behavior.
- [Integration Tests](/testing/integration-tests) covers real backend checks.
