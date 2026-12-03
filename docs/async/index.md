---
title: Background Work
description: Queue jobs, respond to events, schedule recurring work, and run GoForj workers.
---

# Background Work {#async-and-workflows}

When a request uploads a file, return the response before a worker creates the thumbnail. Use a queued job for that unit of work, an event to notify other features that the file arrived, or a schedule for periodic cleanup.

[Run a Photo Job](/async/photo-job) picks up from the SQLite lesson. Send an existing photo ID to a local worker and observe how a retry works.

## Choose How Work Runs {#recommended-path}

- [Jobs](/async/jobs) and [Queues](/async/queues) cover what you send to a worker and how you dispatch it.
- [Events versus Queues](/async/events-vs-queues) helps you choose the right mechanism. See [Events](/async/events) and [Event Subscribers](/async/event-subscribers) when other features need to react to something that happened.
- [Task Scheduling](/async/scheduler) shows how to run work on an interval or at a set time.

## Run and Test Background Work {#all-async-pages}

- [Workers](/async/workers) explains local execution and when a separate process needs a shared backend.
- [Retries and Idempotency](/async/retries-idempotency) explains how to make a handler safe to run again.
- [Job and Queue Tests](/testing/job-queue-tests) shows how to verify dispatch and handler behavior.

## Related Sections

- [Queue Workers](/operations/runtime-processes#workers) and [Scheduler Processes](/operations/runtime-processes#scheduler) cover production deployment.
- [Libraries](/libraries/) includes standalone Queue, Events, and Scheduler documentation.
