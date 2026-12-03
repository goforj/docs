---
title: Deploy an App
description: Build, configure, release, verify, and roll back a GoForj App.
---

# Deploy an App

A GoForj release is a compiled App binary plus its production configuration. The same binary can run on a virtual machine, in a container, or under an orchestrator. GoForj does not require a particular hosting provider or process supervisor.

The normal release path is:

```mermaid
flowchart LR
    source["Project source"] --> build["Build release"]
    build --> migrate["Run migrations once"]
    migrate --> start["Start supervised processes"]
    start --> ready["Pass readiness"]
    ready --> traffic["Receive traffic"]
```

Use this path for the photo App from [Save and List Photos](/data/save-photos), with the optional worker from [Run a Photo Job](/async/photo-job), or for your own App. The photo example starts as one process with SQLite and an in-memory worker queue. Decide how to preserve its data and pending work before deploying it.

## Before You Start

Decide which Apps belong in the release and where they will run. Provision the production database, queue, cache, storage, and other external services selected by those Apps. The deployment platform must also own DNS, TLS termination, network policy, process supervision, and secret delivery.

Choose a build environment compatible with the deployment target. If the Project uses native dependencies, prove the resulting binary on the same operating system and architecture used in production.

## Build the Release

Build the default App:

```bash
forj build &&
  test -x ./bin/app
```

Expected result: `bin/app` exists and is executable. The build refreshes generated Project files, ensures configured SPA assets are current, runs Wire, prepares the API index, and compiles the default App.

### Apps with Web UI

The same `forj build` command includes configured frontend source. GoForj checks all SPAs configured under `dev.apps` and runs only stale SPA builds before compiling Go. It also installs dependencies for npm-based builds. A successful `forj dev` frontend build is reused by this check. Expected result: every configured `dist` directory contains current frontend output and `bin/app` embeds the default App's output. The deployed release does not need a separate frontend server unless the application was deliberately designed around one.

### Additional Apps

Build each independently deployable App:

```bash
forj admin build &&
  test -x ./bin/admin
```

Expected result: `bin/admin` contains the staff-facing App selected by the command prefix. Repeat the build for every App included in the release.

Keep the artifact immutable after it has been tested. If a release is transferred to another host or registry, verify its checksum or image digest before activation.

## Keep Configuration Outside the Artifact

Supply production configuration through the process environment or the secret and configuration mechanism provided by the deployment platform.

A small HTTP deployment might start with:

```text
APP_ENV=production
APP_DEBUG=false
APP_URL=https://api.example.com
API_HTTP_HOST=0.0.0.0
API_HTTP_PORT=3000
APP_SHUTDOWN_TIMEOUT=30s
APP_DIAG_TOKEN=<value-from-your-secret-store>
```

Configure the selected database, queue, cache, storage, event, mail, and observability drivers with production values. Check the active drivers rather than relying on local defaults.

For the photo App, preserve the SQLite database across releases. Its `workerpool` queue keeps pending work in memory and requires the HTTP producer and worker to share a process. Use a [shared queue backend](/async/queues#driver-configuration) when pending checks must survive a restart or workers run separately. Changing drivers does not transfer pending jobs.

Bind to `127.0.0.1` when a reverse proxy on the same host owns public traffic. Bind to `0.0.0.0` only when a container network, firewall, or host network policy controls access.

If the App intentionally uses SQLite, local storage, uploads, or another writable filesystem path, place that data outside the versioned release directory and configure an absolute path. Replacing an immutable release must not replace or orphan durable application data.

See [Environment Reference](/reference/env-vars) for the complete generated configuration surface and [Production Hardening](/security/production-hardening) for security-sensitive settings.

## Choose the Processes to Run

Most initial deployments can supervise the combined runtime:

```bash
./bin/app
```

A runtime-capable binary selects `run` when launched without a command. It starts the enabled HTTP, worker, and scheduler runtimes together.

Split the runtimes only when they need different scaling, resource limits, restart behavior, or ownership. [Runtime Processes](/operations/runtime-processes#common-processes) lists the commands to supervise.

Changing the command does not change application behavior or make in-memory drivers shared between processes. Split processes that exchange work or state need cross-process queue, cache, event, storage, or database drivers.

Run one scheduler process unless the schedules use deliberate cross-process locking. See [Runtime Processes](/operations/runtime-processes) before introducing a split topology.

## Give the Process to a Supervisor

The deployment platform should:

- run the binary as an unprivileged identity;
- provide its environment without placing secrets in the artifact;
- capture standard output and standard error;
- restart the process according to an explicit failure policy;
- deliver `SIGTERM` during shutdown;
- allow the App enough time to finish its graceful-stop path;
- keep liveness and readiness separate; and
- remove an instance from traffic before terminating it.

This contract applies equally to systemd, a container runtime, Kubernetes, Nomad, or another supervisor. The exact service unit or workload manifest belongs to that platform.

Set and test the supervisor's stop grace period using the [effective shutdown budgets](/operations/runtime-processes#shutdown). Allow margin for the complete shutdown path and test with real in-flight jobs.

The long-running command must be the deployed binary:

```text
/srv/example/releases/2026-07-28/bin/app
```

Do not use `forj dev`, `go run`, or a source checkout as the production process.

## Prepare Data Before Traffic Moves

Database migrations are explicit. An App with database support does not migrate automatically when its runtime starts.

Create and verify a recovery point, then run migrations from the staged release:

```bash
/srv/example/releases/2026-07-28/bin/app migrate
```

Expected result: the migration command exits successfully before processes from that release receive traffic.

Run the command once per migration-owning App, not once per HTTP replica. During a rolling deployment, prefer additive schema changes that work with both the old and new binaries.

Use stable paths for backup output rather than writing backup sets inside a versioned release directory. [Backup and Restore](/operations/backups) covers discovery, verification, retention, and restore safeguards.

## Activate the Release

A useful filesystem layout separates immutable releases from mutable state:

```text
/srv/example/releases/2026-07-28/   immutable release
/srv/example/current                active release reference
/etc/example/app.env                configuration and secrets
/var/lib/example/                   intentionally local durable data
/var/backups/example/               backup sets
```

Activation should be one platform-level operation: update the active release reference or deploy the new image, then ask the supervisor to replace the old process.

For more than one HTTP replica:

1. Remove one instance from traffic.
2. Install and start the new release.
3. Wait for readiness and run a smoke request.
4. Return the instance to traffic.
5. Continue with the next instance.

Workers may need to drain when a release changes an enqueued payload or handler contract. Keep scheduler ownership singular throughout the rollout.

## Verify Before Sending Traffic

First verify the artifact's command surface without starting a listener:

```bash
./bin/app route:list
```

Expected result: the release prints the routes expected for this App.

Then check the running process:

```bash
curl --fail http://127.0.0.1:3000/-/health &&
  curl --fail http://127.0.0.1:3000/-/ready &&
  ./bin/app health --url http://127.0.0.1:3000 \
    --probe ready \
    --timeout-ms 10000 \
    --fail
```

Expected result:

- health returns HTTP 200 because the HTTP process is alive;
- public readiness returns HTTP 200 only after required dependencies pass; and
- the `health` command exits zero and includes authorized diagnostic detail when `APP_DIAG_TOKEN` is configured in the operator environment.

Readiness checks have per-resource timeouts. Give the operator command and deployment probe enough total time for the number of configured resources, while keeping the load balancer's failure threshold bounded.

If metrics are enabled on a combined App with HTTP, verify the route on the HTTP listener:

```bash
curl --fail http://127.0.0.1:3000/metrics
```

Expected result: the response uses Prometheus text format. Split runtimes may expose dedicated metrics listeners; use [Metrics](/operations/metrics) to select the endpoint that matches the process topology.

For the photo App, read the saved metadata from the new process:

```bash
curl --fail http://127.0.0.1:3000/api/v1/photos
```

Expected result: the JSON array contains the records saved before the release. An empty array when records previously existed can mean the process opened a different SQLite file.

If you added the photo worker, repeat [Verify the Worker](/async/photo-job#verify-the-worker) with a saved ID. Expect HTTP 202 and `photo checked id=<id>` in the worker log. This checks dispatch and execution as well as HTTP. For another App, choose an equivalent workflow that exercises its required dependencies.

## Roll Back Safely

Keep the previous artifact until the new release has passed readiness and application smoke checks.

If verification fails:

1. Remove the failed release from traffic.
2. Reactivate the previous artifact or image.
3. Restart the affected processes.
4. Repeat health, readiness, metrics, and application checks.
5. Preserve the failed release's logs and diagnostics for investigation.

A binary rollback does not reverse a database migration. Plan schema rollback separately, and avoid destructive or incompatible migrations while old binaries may still run.

Queue payloads are another compatibility boundary. A previous worker binary must still understand queued work if it may be restored during rollback.

## Use Maintenance Mode

Use the built App when application work must pause during a deployment or planned operation:

```bash
./bin/app maintenance:enable
```

The command calls the running App over `127.0.0.1` at its configured HTTP port using `APP_DIAG_TOKEN`, without booting the dependency graph. Run it on the same host or with an execution facility such as `docker exec` or `kubectl exec` inside the HTTP runtime's network namespace. The control route returns the same empty `404 Not Found` as an absent route to non-loopback callers, even when they present the diagnostic token. The HTTP process changes its configured maintenance backend.

If a reverse proxy or sidecar connects to the App over loopback, explicitly deny `/-/maintenance/*` at that proxy. The App can only identify its immediate socket peer, so public traffic relayed by a loopback peer is indistinguishable from the local CLI.

| Runtime | While maintenance is active |
| --- | --- |
| HTTP | Application routes return HTTP 503. Browser navigation receives a self-contained page; `/api` routes and explicit JSON clients receive a stable JSON error. |

Queue workers and scheduled tasks continue normally. Use their own operational controls when they need to be paused independently.

No binary or frontend rebuild is required.

Health, readiness, metrics, and Lighthouse routes stay available during maintenance when enabled. Readiness still reflects dependency checks, so it can pass while application routes return HTTP 503. Use maintenance-aware traffic policy when that distinction matters.

Verify an application request returns HTTP 503, then restore normal work when the operation is complete:

```bash
./bin/app maintenance:disable
```

Additional Apps own separate state through their binaries, such as `./bin/admin maintenance:enable`. Their App-scoped environment selects the appropriate HTTP port and diagnostic token.

`APP_MAINTENANCE_DRIVER=memory` is the dependency-free local default. It changes only the process reached by the command and loses its state when that process exits. Do not use memory mode as production maintenance state. Production deployments should use `APP_MAINTENANCE_DRIVER=cache`. Maintenance reuses the cache manager already owned by the App runtime, and `APP_MAINTENANCE_STORE` selects one of its generated resources, defaulting to `default`. Use a shared, persistent cache backend to keep maintenance active across process replacement and make replicas observe the same App-scoped state. For example, `APP_MAINTENANCE_STORE=operations` uses the existing `CACHE_OPERATIONS_*` configuration; maintenance does not duplicate its manager, driver, connections, or credentials.

Cache-backed maintenance keys include a one-way namespace derived from `APP_KEY`, `APP_ENV`, and the selected App name. Separate projects, environments, and Apps therefore remain isolated when they intentionally share cache infrastructure, without placing `APP_KEY` itself in backend metadata.

Rotating `APP_KEY` or changing `APP_ENV` changes that namespace. If cache-backed maintenance is active during either change, run `maintenance:enable` again after the rollout reaches the new namespace.

Set `APP_MAINTENANCE_ENABLED=true` when deployment policy must force maintenance from process startup. That environment value is authoritative: `./bin/app maintenance:disable` cannot override it, and clearing it requires restarting the affected processes.

## Failure Modes

| Symptom | Likely cause | What to check |
| --- | --- | --- |
| The new binary serves an older frontend | The SPA is not listed under `dev.apps`, or external tooling preserved both file size and modification time while replacing source contents | Add the SPA lifecycle configuration, or update the source modification time and rerun `forj build`. |
| Health passes but readiness fails | The process is alive, but a required dependency is unavailable | Run the authorized `health` command and inspect the failed check without exposing its detail publicly. |
| A migration is missing | The old or active release ran `migrate` instead of the staged release | Run the staged binary explicitly and confirm the migration-owning App. |
| Local data disappears after activation | A relative SQLite or storage path resolved inside the replaced release | Move durable data to a stable directory and configure an absolute path. |
| The supervisor kills the App during shutdown | Its stop grace period is shorter than the real graceful-stop path | Measure shutdown with in-flight work and increase the supervisor margin or make work resumable. |
| Metrics return connection refused | The scrape target does not match combined or split topology | Use the HTTP `/metrics` route for a combined HTTP App and the configured runtime port for split processes. |

## Production Checklist

Before activating a release, confirm these outcomes:

- The tested artifact contains every App and configured frontend you intend to deploy.
- Configuration selects the intended drivers, and durable data survives release replacement.
- Backups are verified, and the staged binary has applied compatible migrations once.
- The supervisor owns each required process, scheduler ownership, and tested shutdown grace periods.
- The instance passes probes and an application smoke check before it receives traffic.
- The previous artifact remains available, with a plan for schema and queued-payload compatibility.

## Next Steps

- [Runtime Processes](/operations/runtime-processes) covers combined and split process ownership.
- [Health and Readiness](/operations/health-readiness) explains public and authorized probes.
- [Metrics](/operations/metrics) maps scrape endpoints to runtime topology.
- [Queue Workers](/operations/queue-workers) covers draining and worker shutdown.
- [Scheduler Processes](/operations/scheduler-processes) covers singleton ownership and locks.
- [Backup and Restore](/operations/backups) covers recovery workflows.
- [Production Hardening](/security/production-hardening) covers runtime security settings.
