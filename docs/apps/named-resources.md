---
title: Resources
description: Give a queue its own settings and choose a backend that fits where your app runs.
---

# Resources

The [photo job](/async/photo-job) runs on the default queue. If photo checks need their own workers, give them a queue named `photos`. The name is what your code uses. The driver determines where the jobs run.

<span id="named-resources"></span>
<span id="common-named-resources"></span>
<span id="default-and-named-scopes"></span>

## Give the Photo Queue Its Own Settings

In the app from [Run a Photo Job](/async/photo-job), stop `forj dev`. From the project root, create the queue and rebuild the app.

```bash
forj make:queue photos --workers 2
forj build
```

The first command adds `QUEUE_PHOTOS_NAME=photos` and `QUEUE_PHOTOS_WORKERS=2` to `.env`. The build adds `Photos()` to the queue manager. The new queue uses `QUEUE_DRIVER` unless you set `QUEUE_PHOTOS_DRIVER`.

<span id="generated-accessors"></span>
<span id="use-a-named-resource-in-a-service"></span>
<span id="dispatch-by-logical-name"></span>

## Send a Job to the Queue

In `internal/photos/check_job.go`, change `OnQueue("default")` to `OnQueue("photos")`. Keep dispatching through the queue manager. It resolves the name for the current app, so the same code in an `admin` app uses the backend queue `admin_photos` by default.

Restart `forj dev`. From a second terminal, [request a photo check](/async/photo-job#verify-the-worker). The API returns `202 Accepted`. When the worker handles the job, it logs `photo checked` with the photo ID. To see the queue's driver and worker count, run `forj about`.

<span id="operational-naming"></span>
<span id="metrics-and-labels"></span>
<span id="keep-names-stable"></span>
<span id="common-mistakes"></span>

Use names that describe a lasting purpose, such as `photos` or `uploads`. Caches, storage disks, event buses, mailers, and database connections also support [named settings](/reference/make-commands#naming-resources).

<span id="change-a-driver-without-changing-the-service"></span>
<span id="fail-fast-invariants"></span>

## Choose a Backend {#local-shared-and-durable-resources}

The local `workerpool` driver keeps pending jobs in memory. The API and worker must run in the same process, and pending jobs are lost when it stops.

If you run the API and worker separately, choose a queue backend both processes can reach. If jobs must survive a restart, choose one that persists them. When switching backends, drain or migrate pending jobs first. They stay in the old queue.

<span id="know-which-change-needs-a-build"></span>

| Change | What to do |
| --- | --- |
| Add or rename a resource | Rebuild to generate its accessor. |
| Enable support for another driver | Rebuild to include the driver. |
| Select a driver already in the binary | Change its settings and restart the app. |

<span id="drivers-and-http-adapters"></span>

::: details How does a driver differ from an HTTP adapter?
A driver connects a resource to its backend. For example, a disk named `uploads` can use local files in development and S3 in production. An HTTP adapter connects a handler to a web framework. GoForj uses `echoweb` to run `web.Context` handlers with Echo.
:::

<span id="next-steps"></span>

See [Driver Selection](/data/driver-selection) for backend tradeoffs and the [Environment Reference](/reference/env-vars#driver-options) for supported drivers.
