---
title: Jobs, Events, and Schedules
description: Choose an event, queued job, or schedule for work that follows a GoForj request.
---

# Jobs, Events, and Schedules {#events-versus-queues}

Start with what needs to happen. Saving a photo is a fact other features can observe. Checking a saved photo is a unit of work a worker can perform. Checking the saved photo count every day is a schedule.

## Default Recommendation

| Need | Use | Photo example |
| --- | --- | --- |
| Announce a fact to subscribers | [Event](/async/events) | Publish `photos.saved` after the record is written |
| Execute work with a worker, timeout, or retry | [Job](/async/jobs) | Queue `photos:check` with a saved photo ID |
| Start work at recurring times | [Schedule](/async/scheduler) | Run `photos:audit` at a set interval |

## Events

A typed event belongs to the feature that publishes it. It can have several subscribers, each reacting independently. Use [Event Subscribers](/async/event-subscribers) to add a reaction through the App's registration.

## Queues and Jobs

A job carries work for a registered handler. Keep the payload small, such as the photo ID in [Run a Photo Job](/async/photo-job), so the worker can load the current record. The generated queue manager selects the requested backend and `make:job` registers the handler with the App.

## How They Work Together

After a successful database write, publish a fact if other features need to hear about it. A subscriber can turn one reaction into its own queued job. For example, a photo subscriber can pass the saved ID to a worker that checks the record. The event identifies the fact and the job carries the work.

When a database commit and follow-up delivery must succeed as one durable workflow, use the [outbox design](/data/transactions#side-effects) to record pending deliveries in the same transaction.

## Scheduler

A schedule starts work at a time or interval. It can call a service for a short read or enqueue a job for work that needs worker capacity or retries. Give the schedule its own name so operators can see when it ran.

## Driver Support

Use `inproc` events and the `workerpool` queue in a combined local App. If HTTP and workers run in separate processes, choose a shared queue backend. Choose a transport-backed event bus when the subscribers must run in other processes. See [Driver Selection](/data/driver-selection) for build support and configuration.

## Operational Differences

The backend determines persistence, delivery, and retry behavior. A job must use a durable backend to survive a process restart. A subscriber should handle repeated messages when its transport can redeliver them. A scheduler needs singleton operation or shared locking when runs across replicas can overlap.

## Next Steps

- [Events](/async/events) publishes `photos.saved` from the existing photo feature.
- [Run a Photo Job](/async/photo-job) shows dispatch and retry with a local worker.
- [Task Scheduling](/async/scheduler) adds a recurring task to the same App.
- [Verify background work in production](/operations/runtime-processes#verify-runtime-work) checks that workers and schedules execute as expected.
