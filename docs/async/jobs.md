---
title: Jobs
description: Define a typed job, register a worker, and share a sender between services and schedules.
---

# Jobs

A blog editor requests a word count. The App queues the post ID and returns immediately. The worker can then load the latest text, even if an author edited the post while it waited.

## When to Use Jobs

Use a job when work can finish after the request or needs its own retry policy. Use a direct call when the caller needs the result immediately. Publish an [event](/async/events) when several subscribers can react independently to the same fact.

## Generate a Job

In a Project with the `jobs` component, run this command from the Project root.

```bash
forj make:job posts:count-words
```

The command creates `internal/posts/count_words_job.go` and adds one line to `registerJobHandlers` in `app/wire/inject_jobs_app.go`.

<!-- go-example: illustrative-fragment -->
```go
posts.CountWordsJob.Register(queueManager, posts.HandleCountWords)
```

For an additional App, `forj admin make:job posts:count-words` registers the handler in `app/admin/wire/inject_jobs_app.go`.

## Implement the Job

### Payload and Dependencies

Start with a small payload. Replace the generated file with this example, which logs each request. The definition sets a retry limit and a timeout for every delivery.

<!-- go-example: illustrative-fragment -->
```go
package posts

import (
	"context"
	"log"
	"time"

	"goforj.dev/queue"
)

// CountWordsJob keeps the stored name stable across deployments.
var CountWordsJob = queue.Define[CountWords]("posts:count-words").
	Retry(1).
	Timeout(10 * time.Second)

// CountWords identifies the post whose words the worker should count.
type CountWords struct {
	PostID int `json:"post_id"`
}

// HandleCountWords logs the request after the worker decodes the payload.
func HandleCountWords(ctx context.Context, payload CountWords) error {
	log.Printf("word count requested for post %d", payload.PostID)
	return nil
}
```

Retries are opt-in. A worker can receive the same job more than once. Choose a stable output path or another [idempotency strategy](/async/retries-idempotency) before adding side effects.

### Dispatch

From a service with an injected queue manager, submit work to the default queue.

<!-- go-example: illustrative-fragment -->
```go
return posts.CountWordsJob.Enqueue(ctx, s.queues, posts.CountWords{PostID: postID})
```

Pass the caller's context so cancellation can stop submission. With an in-process worker, see [Count Words in a Blog Post](/async/post-job#queue-from-a-separate-endpoint) for work that must continue after an HTTP response.

Use `--queue posts` when generating a new job for a [named queue](/async/queues#generate-a-named-queue). For an existing job, add `.OnQueue("posts")` to its definition. Use `New` for one delivery with different options or when you need the dispatch ID.

<!-- go-example: illustrative-fragment -->
```go
job := posts.CountWordsJob.New(posts.CountWords{PostID: postID}).Delay(time.Minute)
result, err := s.queues.Dispatch(ctx, job)
```

### Share a Sender

If a controller and an event subscriber both request word counts, add `posts.CountWordsJob.Sender,` to `appSet` in `app/wire/inject_services_app.go`. Import your Project's `internal/posts` package there.

Wire binds the queue manager once. In the `posts` package, the subscriber only needs the typed function from `goforj.dev/queue`.

<!-- go-example: illustrative-fragment -->
```go
// SavedSubscriber requests a word count after each save.
type SavedSubscriber struct {
	countWords queue.Sender[CountWords]
}

// NewSavedSubscriber shares the same sender as the controller.
func NewSavedSubscriber(countWords queue.Sender[CountWords]) *SavedSubscriber {
	return &SavedSubscriber{countWords: countWords}
}
```

The [subscriber handler](/async/event-subscribers#dispatch-durable-follow-up-work) passes the post ID to `s.countWords`. Wire selects providers by type. Give each job its own named payload type, even when two payloads have identical fields.

### Handling

When the worker needs a repository, register a method on a type that receives it through Wire. [Count Words in a Blog Post](/async/post-job#load-the-saved-post) shows the complete `WordCounter` implementation.

<!-- go-example: illustrative-fragment -->
```go
posts.CountWordsJob.Register(queueManager, counter.HandleCountWords)
```

Typed jobs encode payloads as JSON, including strings and byte slices. Use a raw `queue.Message` handler when you need delivery metadata or a non-JSON payload.

## Test Dispatch and Handling

Run `forj build` to regenerate the injector and compile the App. To inspect a submission without starting a worker, bind the definition to a recording fake.

<!-- go-example: illustrative-fragment -->
```go
fake := queue.NewFake()
send := posts.CountWordsJob.Sender(fake.Dispatcher())
if err := send(t.Context(), posts.CountWords{PostID: 42}); err != nil {
	t.Fatal(err)
}
fake.AssertDispatched(t, "posts:count-words")
```

[Job and Queue Tests](/testing/job-queue-tests) checks the payload and retry budget. [Count Words in a Blog Post](/async/post-job) exercises a real worker, database lookup, and retry.

## Next Steps

- [Queues](/async/queues) covers driver configuration and worker processes.
- [Make Job](/reference/make-commands#make-job) covers naming, queue selection, and removal.
