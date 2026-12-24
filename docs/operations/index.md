---
title: Deploy an App
description: Build a GoForj release, run its migrations, and check the new instance before sending traffic.
---

<span id="operations"></span>

# Deploy an App

Build the App binary, migrate from the staged release, and verify a new instance before sending it traffic. Keep the previous binary available until the new release passes its checks.

## Before You Start

Have a working App and the production services it uses. Your deployment platform supplies secrets, TLS, traffic routing, and process supervision. The examples use the default App and the [post API](/data/save-posts).

## Deploy with Docker Compose

::: warning Unreleased preview
These commands require a preview build of the GoForj CLI with `forj deploy`. Check `forj deploy --help` before you start. For the released CLI, follow [Build the Release](#build-the-release).
:::

Start with a Project that has a web App, worker, or scheduler. Install the Project's build tools and Docker with the Compose plugin on your workstation. Confirm that your SSH login can run Docker on the Linux host. From the Project root, run the following command with your SSH destination.

```bash
forj deploy --host deploy@shop.example.com
```

GoForj builds each App for the host's architecture and starts a Compose stack. Database-backed Apps run migrations before startup. Review schema changes and back up existing databases before deploying. Web Apps listen on private loopback ports by default. Use the printed SSH command to open those URLs from your workstation.

Check the deployed App from the same checkout.

```bash
forj --env production ps
forj --env production about --json
```

Expect the web service to be healthy and the App to report `production`. Run `forj deploy` to update the saved target. To share a host across Projects, give each Project a distinct name. Add `--domain shop.example.com` to start a shared HTTPS proxy on ports 80 and 443. Point DNS at the host first. For an existing container proxy, use `--ingress external` and connect the proxy to your Project's network.

### Run the Bundle Yourself

To deploy without a GoForj installation on the server, build a portable directory for the target architecture. For a Linux amd64 host, run the following in your checkout.

```bash
forj deploy:render --arch amd64
```

Transfer `deploy/production/` privately to the host, including its hidden `.env` file and image directories. Keep the same production keys and database credentials across releases. On the host, run these commands inside the transferred directory.

```bash
docker compose up -d --build --wait
docker compose ps
```

With the preview CLI installed there, `forj up` starts the stack and `forj about` runs inside the deployed App. From a development checkout, `forj up` starts only development Compose services.

### Recover a Failed Deployment

For deployments from the same source checkout, `forj deploy:rollback` restores a previous compatible release. Keep `_data/forj/` and the generated image directories. Recovery requires the same Docker host, Apps, routing, environment file, and overrides. Releases with migration services need a separate database recovery plan. Replacing a container can interrupt traffic and change its loopback port.

## Build the Release

From the Project root, build for the operating system and architecture of your production host.

```bash
forj build
```

Expect an executable at `bin/app`. The build refreshes generated Project files, runs Wire, and prepares the API index before compiling.

<span id="apps-with-web-ui"></span>

For a web UI, configure the SPA under `dev.apps` so the build can refresh stale assets and embed them in the binary. If it embeds an old build, check the SPA configuration and whether external tooling preserved source modification times.

<span id="additional-apps"></span>

Build each additional App separately. For example, `forj admin build` creates `bin/admin`. Transfer the tested artifact and verify its checksum or image digest.

<span id="keep-configuration-outside-the-artifact"></span>

## Configure Production

Set `APP_ENV=production`, `APP_DEBUG=0`, and `APP_URL` to the public URL. Supply `APP_DIAG_TOKEN` and driver credentials through your secret store. For a reverse proxy on the same host, set `API_HTTP_HOST=127.0.0.1`. For a proxy on a separate container, use a listener the proxy can reach on the private network. See [HTTP settings](/reference/env-vars#http-and-openapi), [driver options](/reference/env-vars#driver-options), [App timezone](/reference/env-vars#app-timezone), and [production hardening](/security/production-hardening).

Keep configuration, SQLite databases, uploads, and backup sets outside the release directory. Use absolute paths for durable data so each release opens the same files. For example, your supervisor might run `/srv/example/current/bin/app` with configuration from `/etc/example/app.env` and data under `/var/lib/example/`.

<span id="prepare-data-before-traffic-moves"></span>
<span id="prepare-the-data"></span>

## Back Up and Migrate

[Verify a backup](/operations/backups#verify-a-backup), then run migrations once for each App that owns a migration stream. Use the staged binary with its production environment loaded.

```bash
/srv/example/releases/2026-12-03/bin/app migrate
```

Wait for exit status zero before replacing any instances. During a rolling release, use schema changes both versions can read and write.

<span id="activate-the-release"></span>
<span id="choose-the-processes-to-run"></span>
<span id="give-the-process-to-a-supervisor"></span>
<span id="start-supervised-processes"></span>
<span id="production-checklist"></span>

## Verify the Release {#verify-before-sending-traffic}

1. Point your supervisor at the new binary or image. The default command, `./bin/app`, starts the enabled runtime roles. Use an unprivileged service account, capture standard output and standard error, and configure restarts. See [Run the App](/operations/runtime-processes) for split services and graceful shutdown.
2. For each HTTP instance, take it out of traffic, replace it, and check readiness at its listener. If worker contracts changed, drain running jobs first and keep queued payloads readable. Preserve a single scheduler owner unless you use [shared locking](/operations/runtime-processes#scheduler).
3. Check that a real application request succeeds before returning the instance to traffic.

On the new instance, run the following from a terminal with the App's environment loaded. This example uses the default HTTP port.

```bash
./bin/app health --url http://127.0.0.1:3000 --timeout-ms 10000 --fail &&
  curl --fail http://127.0.0.1:3000/api/v1/posts
```

Expect `ready` and the post records saved before deployment. If the response is unexpectedly empty, verify the configured database path before accepting writes. Use `./bin/app route:list` if the route is missing. If readiness fails, [inspect the failed dependency](/operations/health-readiness#authorized-readiness).

<span id="failure-modes"></span>

## Roll Back Safely

Take the failing release out of traffic, restart the previous binary, and repeat the readiness and application checks. Save the failing instance's logs for investigation.

::: warning
A binary rollback leaves database migrations in place. Check that the previous version can read the deployed schema and handle any jobs already queued.
:::

## Use Maintenance Mode

Run maintenance commands in the HTTP instance's host or container network namespace with `APP_DIAG_TOKEN` loaded.

```bash
./bin/app maintenance:enable
```

Check that a new application request returns HTTP 503. Browsers receive a maintenance page and API clients receive JSON. In-flight requests can finish. Workers, schedules, and enabled operational routes keep running. Take the instance out of traffic explicitly because readiness can still pass.

When the work is complete, run `./bin/app maintenance:disable` and repeat the application request. Target additional Apps through their own binaries, such as `./bin/admin maintenance:enable`.

With several HTTP replicas, use the [shared maintenance cache settings](/reference/env-vars#app-and-runtime). The namespace depends on `APP_KEY`, `APP_ENV`, and the App name. After changing the key or environment, enable maintenance again in the new namespace. If `APP_MAINTENANCE_ENABLED=true` forces maintenance on startup, clear the setting and restart to resume traffic.

::: warning
Maintenance control requires the diagnostic token and a loopback peer. Deny `/-/maintenance/*` at any proxy that connects over loopback.
:::

<span id="choose-an-operational-task"></span>
<span id="related-sections"></span>

## Next Steps

[Verify workers and schedules](/operations/runtime-processes#verify-runtime-work) if you deploy them separately. Set up a [scrape for each process](/operations/metrics#endpoints) to monitor the release.
