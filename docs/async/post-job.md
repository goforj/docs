---
title: Count Words in a Blog Post
description: Send a blog post ID to a local worker, count the words in its body, and see a failed attempt retry.
---

# Count Words in a Blog Post

In [Save and List Posts](/data/save-posts), you saved a blog post in SQLite. Now let an editor request a word count with `POST /api/v1/posts/:id/word-count`. The App returns `202 Accepted` and a worker reads the latest post body.

## Enable Jobs

Stop `forj dev` and add `jobs` to the `render.components` list in `.goforj.yml`.

```yaml
render:
  components: [cli, web_api, database_sqlite, jobs]
```

From the Project root, render the added component and generate the job.

```bash
forj render &&
  forj make:job posts:count-words
```

The generator creates `internal/posts/count_words_job.go` and registers a standalone handler in `app/wire/inject_jobs_app.go`. Confirm `QUEUE_DRIVER=workerpool` in `.env`. This local driver needs the HTTP producer and worker in the same App process.

## Load the Saved Post

Replace `internal/posts/count_words_job.go` with the following code. Pass only the ID so edits made while the job waits are included in the count.

<!-- go-example: illustrative-fragment -->
```go
package posts

import (
	"context"
	"log"
	"strings"
	"time"

	"goforj.dev/queue"
)

// CountWordsJob allows one retry after the initial attempt.
var CountWordsJob = queue.Define[CountWords]("posts:count-words").
	Retry(1).
	Backoff(time.Second).
	Timeout(10 * time.Second)

// CountWords identifies the saved post to load.
type CountWords struct {
	PostID int `json:"post_id"`
}

// WordCounter reads the current post body when the worker runs.
type WordCounter struct {
	repo *PostRepo
}

// NewWordCounter receives the repository generated for the posts table.
func NewWordCounter(repo *PostRepo) *WordCounter {
	return &WordCounter{repo: repo}
}

// HandleCountWords counts words separated by whitespace in the post body.
func (w *WordCounter) HandleCountWords(ctx context.Context, payload CountWords) error {
	post, err := w.repo.ByID(ctx, payload.PostID)
	if err != nil {
		return err
	}
	log.Printf("post id=%d words=%d", payload.PostID, len(strings.Fields(post.Body)))
	return nil
}
```

Add two providers to `appSet` in `app/wire/inject_services_app.go`. Import your Project's `internal/posts` package there.

<!-- go-example: illustrative-fragment -->
```go
posts.NewWordCounter,
posts.CountWordsJob.Sender,
```

In `app/wire/inject_jobs_app.go`, add `counter *posts.WordCounter` to the parameters of `registerJobHandlers`. Replace the generated registration for this job with the following line.

<!-- go-example: illustrative-fragment -->
```go
posts.CountWordsJob.Register(queueManager, counter.HandleCountWords)
```

`Retry(1)` allows one more attempt if the lookup fails. With `workerpool`, the ten-second timeout includes both attempts and the wait between them.

## Queue from a Separate Endpoint

In `internal/posts/controller.go`, import `goforj.dev/queue` and replace the `Controller` struct and `NewController` with the following. Keep the existing `Index` and `Store` handlers and routes. If you already publish [post events](/async/events), keep the event bus field and constructor argument too.

<!-- go-example: illustrative-fragment -->
```go
// Controller lets authors save posts and request word counts.
type Controller struct {
	repo       *PostRepo
	countWords queue.Sender[CountWords]
}

// NewController receives the repository and the sender bound to the queue manager.
func NewController(repo *PostRepo, countWords queue.Sender[CountWords]) *Controller {
	return &Controller{repo: repo, countWords: countWords}
}
```

Append this entry to the slice returned by `Routes`.

<!-- go-example: illustrative-fragment -->
```go
web.NewRoute(http.MethodPost, "/posts/:id/word-count", c.CountWords),
```

Create `internal/posts/word_count.go`.

<!-- go-example: illustrative-fragment -->
```go
package posts

import (
	"context"
	"net/http"
	"strconv"

	"goforj.dev/web"
)

// CountWords queues a word count without waiting for the worker.
func (c *Controller) CountWords(ctx web.Context) error {
	id, err := strconv.Atoi(ctx.Param("id"))
	if err != nil || id <= 0 {
		return ctx.JSON(http.StatusBadRequest, map[string]string{"error": "invalid_post_id"})
	}
	if err := c.countWords(context.WithoutCancel(ctx.Context()), CountWords{PostID: id}); err != nil {
		return err
	}
	return ctx.JSON(http.StatusAccepted, map[string]any{"post_id": id, "status": "queued"})
}
```

`context.WithoutCancel` lets an accepted job outlive its HTTP response while preserving context values. The job's timeout still bounds the worker run.

## Verify the Worker

Start the combined App from the Project root.

```bash
forj dev
```

After `Dev ready`, use a second terminal to request a word count. Use the same port as in Save and List Posts. Replace `1` with the numeric ID saved in that lesson.

```bash
curl -i -X POST http://localhost:3000/api/v1/posts/1/word-count
```

Expect `202 Accepted` with the queued post ID in the response body.

```json
{"post_id":1,"status":"queued"}
```

For the sample body `Welcome to the blog.`, look for `post id=1 words=4` in the App terminal. The worker excludes the title. A missing post can still return `202` because the lookup happens after dispatch.

## Observe One Retry

For a local demonstration, stop `forj dev` and create `internal/posts/retry_demo.go`.

<!-- go-example: illustrative-fragment -->
```go
package posts

import (
	"errors"
	"log"
	"sync/atomic"
)

// retryDemoFailed limits the local demonstration to one simulated failure per process.
var retryDemoFailed atomic.Bool

// retryDemo fails once so the worker can demonstrate its configured retry.
func retryDemo(postID int) error {
	if retryDemoFailed.CompareAndSwap(false, true) {
		log.Printf("post retry demo id=%d", postID)
		return errors.New("temporary post lookup failure")
	}
	return nil
}
```

Temporarily insert this block in `HandleCountWords` after the repository lookup and before the success log.

<!-- go-example: illustrative-fragment -->
```go
if err := retryDemo(payload.PostID); err != nil {
	return err
}
```

Start `forj dev` again and send the same request once from a second terminal. The App terminal should show these messages about one second apart.

```text
post retry demo id=1
post id=1 words=4
```

The first attempt returns the simulated error. Its one retry loads the record again and succeeds. Stop the App, remove the temporary block and `retry_demo.go`, then restart with `forj dev` to restore the normal handler.

`workerpool` holds pending work in memory. Use a [shared queue backend](/async/queues#driver-configuration) before splitting HTTP and workers into separate processes, and verify durability against that backend. See [Retries and Idempotency](/async/retries-idempotency) before adding side effects such as sending mail or writing files.

## Next Steps

Add [job dispatch tests](/testing/job-queue-tests#dispatch-tests) to check what the app queues before starting a worker. Use [Deploy an App](/operations/) to build and check this app as a release.
