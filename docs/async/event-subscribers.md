---
title: Event Subscribers
description: Register a typed subscriber and verify its reaction to a saved post.
---

# Event Subscribers

A subscriber reacts to one typed event. Add a subscriber to the [post save event](/async/events) that logs the ID of the saved record.

## Generate a Subscriber

First generate `SavedEvent` in the `posts` package and add its payload as shown in [Events](/async/events#add-the-payload). From the Project root, run the matching subscriber generator.

```bash
forj make:subscriber posts:saved
```

GoForj creates `internal/posts/saved_subscriber.go` and registers the constructor and its handler in `app/wire/inject_subscribers_app.go`. For an additional App, the App-owned injector lives under `app/<name>/wire/`. See [`make:subscriber`](/reference/make-commands#make-subscriber) for registration paths and removal options.

The generator subscribes on the default bus. Use `--bus audit` for a configured named bus such as `audit`, and publish to that same bus.

Add `"log"` to the imports in `saved_subscriber.go` and replace `Handle`.

<!-- go-example: illustrative-fragment -->
```go
// Handle records the ID delivered by the posts.saved event.
func (s *SavedSubscriber) Handle(_ context.Context, event SavedEvent) error {
	log.Printf("posts.saved id=%d", event.PostID)
	return nil
}
```

## Dispatch Durable Follow-up Work

To [count words](/async/post-job#load-the-saved-post) after each save, add a `countWords queue.Sender[CountWords]` field to `SavedSubscriber`. Import `goforj.dev/queue` and initialize the field from a matching constructor argument. Name the handler's context parameter `ctx` and replace `return nil` with this line.

<!-- go-example: illustrative-fragment -->
```go
return s.countWords(context.WithoutCancel(ctx), CountWords{PostID: event.PostID})
```

Use the same `posts.CountWordsJob.Sender` provider as the controller. Detaching the handler cancellation lets accepted work continue in the local queue after the publisher returns. Use a durable queue backend when the work must survive a process restart.

## Registration Timing

Wire constructs the subscriber and registers its handler before the event runtime starts. Place manual subscriptions in the App-owned injector beside the generated entries. Event values are created by the publisher when it has a fact to send.

## Error Handling

Return a dependency error so the configured bus can report the outcome. Subscriber error behavior depends on the driver. Put retryable work in a job and make repeated delivery safe for the operation it performs.

## Test the Reaction

Finish [publishing from the posts controller](/async/events#publishing), then run `forj dev`. Save a post and compare the `id` in the HTTP response with the `posts.saved id=…` line in the App terminal. This verifies the generated registration and the in-process bus together.

Test a subscriber's handler directly for its own dependency failures. For a distributed bus, send a test event across the deployed publisher and subscriber processes and verify the topic and outcome. See [Event Tests](/testing/event-tests).

## Good Uses

Use subscribers for reactions that can run independently, such as recording an audit fact, updating a derived view, or asking a queue worker to do follow-up work. Keep the workflow that must complete before the response in the service that owns it.

## Next Steps

- [Count Words in a Blog Post](/async/post-job) shows a typed job and its retry policy.
- [Retries and Idempotency](/async/retries-idempotency) helps make a repeated delivery safe.
