---
title: Deploy an App
description: Build a GoForj release, run its migrations, and check the new instance before sending traffic.
---

<span id="operations"></span>

# Deploy an App

Deploy a Project with the [Compose preview](#deploy-with-docker-compose) or [build the App binary](#build-the-release) for your own platform. Keep the previous release available until the new one passes its checks.

## Before You Start

Have a working App and the production services it uses. Decide where to keep production secrets and which services should accept public traffic. The examples use the default App and the [post API](/data/save-posts).

## Deploy with Docker Compose

::: warning Unreleased preview
These commands require a preview build of the GoForj CLI with `forj deploy`. Check `forj deploy --help` before you start. For the released CLI, follow [Build the Release](#build-the-release).
:::

Install the Project's build tools, Docker CLI, and Compose plugin on your workstation. Use a distinct Project name for each stack on a shared host. Review migrations and back up existing databases before deploying.

From the Project root, run the same command for the first deployment and each source update. To see the plan first, use [`forj deploy --dry-run`](#preview-a-deployment).

```bash
forj deploy
```

The first interactive deployment asks where to run the App. If the default App serves HTTP, it also asks for a domain.

| Prompt | Press Enter | Or enter |
| --- | --- | --- |
| SSH host | Use the Docker context shown in the prompt. | An SSH destination such as `deploy@shop.example.com`. |
| Public domain | Keep HTTP private on the Docker host. | A hostname such as `shop.example.com` for [managed HTTPS](#use-a-public-domain). |

If the SSH host needs Docker or Compose, review the installation plan before you approve it. When Docker already works, GoForj can add just the missing Compose plugin. Adding the SSH login to the Docker group grants root-equivalent access.

GoForj builds Linux binaries, runs configured migrations, and waits for services to start.

- For **private HTTP**, open the link to the Web UI or check for `"status":"ready"` at `/-/ready` on an API. If GoForj prints an `ssh -N` command, start it first and leave it running in a second terminal.
- For **public HTTPS**, run the printed `curl` command to verify access.

The next `forj deploy` uses the saved destination. On the same host, `--ingress loopback` keeps a saved domain public. To withdraw HTTPS, run `forj deploy:unroute`. If you change hosts, specify the domain again or choose `--ingress loopback` for private HTTP. Preview the public ports before moving them.

Back up `deploy/production/.env` privately. It holds the App keys and database credentials. Restore it at the same path before deploying from a different checkout. If the file is missing and GoForj finds existing Project volumes on the host, `forj deploy` stops before starting services. This applies even after `down`.

::: details Docker Installation and Database Checks
On Debian 13 and Ubuntu 24.04, preview the installation plan with `forj host:provision deploy@shop.example.com --dry-run`. Installation requires root or passwordless sudo.

- **On a fresh host**, GoForj installs Docker Engine, Buildx and Compose. On Debian 13, it can keep the distribution's `docker-cli` package if the host has no local runtime or Docker data.
- **If Docker works and Compose is missing**, GoForj offers the plugin that matches the Docker CLI's apt package. It leaves the running engine and group membership alone. If the plugin is already installed but fails, check `docker compose version` on the host and fix the installation before retrying.

When you add a managed database from your checkout, GoForj generates its password and reminds you to update the backup. If an existing database's password is missing or blank, restore the key named in the error from your backup and rerun `forj deploy`.

GoForj reads database settings for each App and its migration from the production `.env`. If `DB_DSN` references another variable, define that variable earlier in the same file. Finish editing `.env` and `compose.override.yaml` before you deploy. If GoForj reports a change during deployment, review the files and rerun `forj deploy`.

For managed PostgreSQL and MariaDB, GoForj mounts an existing volume read-only to check which engine owns the data. To switch engines, migrate the data to a new database first.
:::

### Preview a Deployment

To check the plan first, run `forj deploy --dry-run` in the Project root. You can include the host and domain you plan to use.

```bash
forj deploy --dry-run --host deploy@shop.example.com --domain shop.example.com
```

Check the destination, public ports, resource defaults, and migrations. GoForj skips CLI-only Apps and lists them in the preview. A Project needs at least one HTTP App, worker, or scheduler.

If you rename or remove an App, its old container can keep running jobs. GoForj stops the deployment if that container is still active. Verify the listed containers on the Docker host. If you intended to retire them, run the printed `docker stop` command there and retry the deployment.

GoForj generates production Compose from the Project configuration. Add custom development services to `deploy/production/compose.override.yaml` if you need them in production. Review that file separately. Compose applies it during deployment.

The preview works offline and leaves your files untouched. If the plan looks right, copy the deployment command from the last line. Use `--json` to inspect the plan in CI. To check the server itself, run `forj host:provision deploy@shop.example.com --dry-run`.

### Check a Deployment

Run `forj deploy:status` from the checkout that shipped the release. Open its readiness link to check the App. A worker without a health check reports `running`. Check its restart count and logs if it stops processing jobs.

Open a console to run several commands against the same target. The prompt shows the target, Project, and host.

```text
$ forj use production
[production] shop · deploy@shop.example.com > ps
[production] shop · deploy@shop.example.com > about
[production] shop · deploy@shop.example.com > logs -f app
```

Type `logs -f`, a space, and the first letters of a service name. Press Tab to complete it. Press Ctrl+C to stop following logs.

Type `exit` or press Ctrl+D to return to your shell. The selection lasts only for this console. Switching Docker contexts in another terminal leaves the console on its original target.

| In the console | What it does |
| --- | --- |
| `help` | List service controls and Apps. |
| `ps` | Show service status and ports. Use `ps -a` to include stopped containers. |
| `logs -f app` | Follow the default App's logs. |
| `about` or `app about` | Check the running App's environment and internal address. |
| `admin about` | Inspect an App named `admin`. |
| `app --help` | List commands in the running App. |
| `route:list` | List HTTP routes. |
| `migrate --dry-run` | Check for pending migrations. |
| `up` | Start the stack and wait for readiness. |
| `restart app` | Restart one service. |
| `stop` and `start` | Stop and start existing containers. |
| `down` | Remove containers and networks. Keep named volumes. |

The console asks before changing services. Press Enter to cancel. For `down` and unfamiliar App commands, type the full Compose project name shown at confirmation, such as `shop-production`. If an App name conflicts with a command, put `--` first, as in `-- logs about`.

For **one command or a script**, pass the command after the target. This form skips the console and its confirmations. Inside a [portable bundle](#run-the-bundle-yourself), use `forj ps` or `forj about` directly.

```bash
forj use production ps
forj use production admin about
```

Run `forj use` to list targets offline. The first source deployment creates `deploy/production.yml`. You can supply separate Compose bindings such as `deploy/qa-eu.yml` and `deploy/qa-us.yml`. Each can select its own project and host while both Apps run with `APP_ENV=staging`. Opening a console leaves `APP_ENV` unchanged.

Run `forj deploy` and `forj deploy:status` outside the console. If CI shipped a newer release, use the checkout that shipped it to change services, run migrations, withdraw HTTPS, or roll back. You can still inspect the live stack from another checkout with `ps`, `logs`, `about`, or `route:list`.

If the Docker daemon differs from the saved deployment, check `docker context show`, `DOCKER_HOST`, `DOCKER_CONTEXT`, and your SSH alias. If repeated SSH connections slow down deployments, [configure connection reuse for that host](https://docs.docker.com/engine/security/protect-access/#ssh-tips).

For recent logs, run `forj deploy:status --logs`. For automation, run `forj deploy:status --json`. A zero exit code means the inspection succeeded. Check `services` for health, `live_state` for the release match, and `route_state` for managed HTTPS. If `rollback_available` is false, read `rollback_reason` before attempting recovery.

### Use a Public Domain

Point the domain at your host and allow inbound traffic on ports 80 and 443. To set both the host and the domain explicitly, run the following command with your own values.

```bash
forj deploy --host deploy@shop.example.com --domain shop.example.com
```

On a fresh host, `--domain` starts one shared [GoForj Ingress](https://github.com/goforj/ingress/tree/5e4b50079f418e4969d5f5e1b693a10bdd039f21) container using Go's standard HTTP library. GoForj verifies the pinned source and builds the image on the Docker host. The first build needs network access. Later deployments reuse the proxy. Give each Project its own domain. The shared proxy routes that domain to the default HTTP App.

GoForj Ingress uses CertMagic to obtain and renew Let's Encrypt certificates automatically. Register only domains you control. Registration accepts the [Let's Encrypt subscriber agreement](https://letsencrypt.org/repository/).

For Cloudflare DNS validation or a certificate you already own, [configure HTTPS on the Docker host](https://github.com/goforj/ingress/blob/5e4b50079f418e4969d5f5e1b693a10bdd039f21/docs/https.md) before registering the domain. The proxy reads `/etc/forj/ingress.yml`. Keep DNS tokens and private keys out of the Project. The deployment command stays the same.

Use `--ingress native` to require standard Go or `--ingress pooled` to select the [pooled HTTP/1.1 preview](https://github.com/goforj/ingress/blob/5e4b50079f418e4969d5f5e1b693a10bdd039f21/README.md#pooled-http11). The pooled path accepts GET, HEAD, POST, PUT, PATCH, DELETE and OPTIONS. Other HTTP/1.1 methods return 405. Its listener and each upstream pool allow up to 2,048 connections.

GoForj reuses the existing proxy. If you request a different engine, the deployment stops. Earlier Go previews need a [planned upgrade](https://github.com/goforj/ingress/blob/5e4b50079f418e4969d5f5e1b693a10bdd039f21/docs/migrate-nginx.md#update-an-existing-go-image) to use CertMagic. On NGINX v0.1.0, a route change can interrupt requests to any App. [Migrate the whole host to Go](https://github.com/goforj/ingress/blob/5e4b50079f418e4969d5f5e1b693a10bdd039f21/docs/migrate-nginx.md) during maintenance. Check the App's records before retrying an unanswered write.

GoForj checks the certificate at ingress for up to eight seconds. If issuance takes longer, check again with `forj deploy:status`. Look for `connected` on the HTTPS line. A valid certificate alone cannot tell you whether the proxy can reach the App. Verify DNS and HTTPS from outside the host.

```bash
curl -fsS https://shop.example.com/-/ready
```

To withdraw HTTPS while keeping the App running, run `forj deploy:unroute` from the checkout that deployed it. GoForj stops routing new requests, clears the saved domain and waits for active requests to finish before disconnecting the proxy. If the wait times out, retry `forj deploy:unroute` before deploying privately.

Clear `FORJ_DOMAIN` and `FORJ_INGRESS` in CI to keep HTTPS off. Published TCP and UDP ports stay open until you run `forj deploy --publish none`.

To use your own container proxy on a new deployment, run `forj deploy --ingress external` and connect the proxy to the Project network.

### Publish TCP and UDP Ports

If the default App listens on its container network interface at port 7000, use `--publish` to forward traffic from host port 9000. Add `--dry-run` to preview the mappings offline.

```bash
forj deploy \
  --publish 9000:7000/tcp \
  --publish 9000:7000/udp
forj deploy:status
```

Keep BuildKit enabled to build the port proxy. This separate GoForj Ingress container binds port 9000 on **all IPv4 interfaces** by default. The App handles authentication and encryption for these connections. For example, if the App serves HTTP on port 3000, `--publish 9000:3000` exposes that endpoint without TLS on port 9000, even with a managed domain.

| To do this | Run |
| --- | --- |
| Reuse the saved mappings | `forj deploy` |
| Keep only TCP on port 9000 | `forj deploy --publish 9000:7000` |
| Send only UDP to the `game` App | `forj deploy --publish 9000:game:7000/udp` |
| Close all TCP and UDP mappings | `forj deploy --publish none` |

Each explicit list replaces the previous one for this Project. TCP ports 80, 443, and 18081 are reserved. You can withdraw HTTPS and raw ports independently.

### Automate Deployments

Run `forj deploy:ci` to generate `.github/workflows/forj-deploy.yml`. By default it looks for a workflow named `CI` that runs on pushes to `main`. If the build has another name, run `forj deploy:ci --workflow Tests` with its exact name. Review branch and path filters before committing the generated file.

For a Project in a Git subdirectory, run the command there. GoForj writes the workflow at the repository root and runs the deployment step in the Project directory.

The workflow queues production deployments and runs one at a time. The default trigger waits for the build to pass. Use `--on push` to deploy without waiting for a build, or `--on release` for published releases. For a push or a successful build, the event commit must still match the branch when the runner checks it out.

Use a trusted self-hosted runner labeled `forj-deploy` with the CLI, build tools, Docker Compose, and SSH access. In the GitHub `production` environment, set `FORJ_HOST` to the SSH destination. For managed HTTPS, set `FORJ_DOMAIN` to the public hostname. If a live route exists, omitting or changing the domain stops the deployment before it replaces the App.

For a new stack, run `forj deploy` once to create `deploy/production/.env`. For an existing stack, restore the file from backup. Store its full contents as the `FORJ_PRODUCTION_ENV` secret. Keep the file out of Git. When you add a managed database, include its password in the secret. The runner deletes its temporary file, so the CLI stops and names any missing keys before deployment.

Set `FORJ_INGRESS` to `native` or `pooled` only if you need to require that engine. For TCP and UDP, set `FORJ_PUBLISH` to the full list, such as `9000:7000/tcp,9000:7000/udp`. Set it to `none` to close those ports. A checkout with no saved mappings stops if another checkout already published ports.

A fresh checkout can restart unchanged Apps and has no previous build for automatic rollback. If startup fails, redeploy a compatible commit with its original production settings.

To keep release history between deployments, run the signed webhook listener in a dedicated clone on a trusted machine. Check out the production branch and deploy the current commit once. Replace the host below and add `--domain shop.example.com` if you want managed HTTPS.

```bash
forj deploy --host deploy@shop.example.com --revision "$(git rev-parse HEAD)"
```

The revision flag builds in a temporary Git worktree. This keeps generated files out of the clone that receives updates. Check that `git status --short` is empty. Supply a dedicated random secret of at least 32 bytes in `FORJ_WEBHOOK_SECRET` and start the listener with your repository name.

```bash
forj deploy:listen owner/shop
```

Check the workflow and branch in the startup message. The listener waits for a successful `CI` run on a push to `main` by default. If your workflow is named `Tests`, restart with `forj deploy:listen owner/shop --workflow Tests`. A warning about a missing local workflow leaves the listener running with the original settings.

Forward only `POST /deploy` from an HTTPS endpoint to `http://127.0.0.1:9417/deploy`. Configure the GitHub webhook to send JSON workflow run events with the same secret. Preserve the body and signature headers. For direct pushes, use `--on push` and subscribe to push events. A 202 response means the revision was queued. Check the listener output and `forj deploy:status` for the result.

After a restart, the listener resumes work for the same repository, branch, trigger, and workflow. If you switch from `--on push` to `--on success`, a queued push needs a matching successful workflow event before it can deploy.

### Run the Bundle Yourself

To package a release offline, build a portable directory for the target architecture. For an existing stack, restore the original `deploy/production/.env` first. For a Linux amd64 host, run the following in your checkout.

```bash
forj deploy:render --arch amd64
```

Transfer the listed paths from `deploy/production/` privately, including the hidden `.env` file, the Compose file, the binding, and the listed `image-*` directories. Include any files referenced by your override. Keep earlier builds needed for rollback in your checkout.

If the render creates credentials, it records a random identifier in `.env` and the Compose volume labels. Keep them together. Preserve the `dev.goforj.volume` label when restoring data. The CLI checks these identifiers against existing volumes before starting the bundle.

If a generated Dockerfile or executable is missing, repeat the render with the same inputs. GoForj restores missing files when the build matches. If you edited a file in an `image-*` directory, move that directory aside and retry. Use `compose.override.yaml` for custom service settings.

The portable bundle leaves out the original host's shared HTTPS network. In the original checkout, `forj use production up` can restart the saved release when its settings and live state still match. Use `forj deploy` from the Project root to ship source edits. In a portable bundle, `forj deploy` applies that bundle's build.

For TCP or UDP, supply the complete list to `forj deploy:render`. For example, `forj deploy:render --arch amd64 --publish 9000:7000/udp` includes only that mapping. A render never inherits the checkout's saved public ports.

If the new bundle drops all TCP and UDP mappings, Compose can leave the previous port proxy running. Keep the same Project name and production `.env`.

- **With the preview CLI**, run `forj deploy --publish none` in the **new** bundle. GoForj removes the old proxy and its network once the replacement is ready.
- **With Docker Compose alone**, run `docker compose down` in the **old** bundle before starting the new one. This briefly stops the Project and keeps its named volumes. Leave out `--volumes`.

On the host, run these commands inside the transferred directory with the preview CLI.

```bash
forj deploy
forj ps
```

The CLI builds the images and runs configured migrations before replacing Apps. Check the service state and ports.

In a generated bundle, `forj up` starts the stack and waits for readiness. If the host has a different release, even `forj up --build` stops. To replace that release, verify the new bundle and run `forj deploy` in its directory. In a development checkout, bare `forj up` starts development Compose services.

On a host with Docker Compose alone, use `docker compose up -d --build --wait` and `docker compose ps`. This skips GoForj's host lock and volume checks. Verify the volumes and unset matching shell variables such as `ADMIN_DB_HOST` first. [Compose gives shell values precedence during interpolation](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/).

### Recover a Failed Deployment

Run `forj deploy:status` in the checkout that deployed the App. If a deployment is in progress, let it finish and check again.

| What you see | What to do |
| --- | --- |
| A stopped App named `admin` | Start just that service with `forj use production up admin`. |
| SSH exits with `Address already in use` | Change only the local port in the printed command. For example, `-L 127.0.0.1:8080:127.0.0.1:41000` lets you use `http://127.0.0.1:8080/-/ready` while the Docker host keeps port 41000. |
| `db` or `cache` cannot find its client | App commands run inside the container. The default image omits SQL clients and `redis-cli`. Use `db --method local --print` to preview the client command. The cache shell requires a Redis-backed store. |
| The live release differs from this checkout | Check the release in the checkout that deployed it. If a traffic switch stopped midway, follow the recovery steps below. |
| A missing or changed build for rollback | Restore the `image-*` directory named in the report from backup. |
| A withdrawn route still has a connected proxy | Wait for active requests to finish, then retry `forj deploy:unroute` in the same checkout. |
| Ingress is disconnected or unavailable | To restore public HTTPS, run `forj deploy` from the checkout with the intended domain. To finish removing HTTPS, retry `forj deploy:unroute`. |
| A traffic switch timed out | Leave both containers in place until outstanding requests finish. Retry the interrupted command from the same checkout, either `forj deploy` or `forj deploy:rollback`. |
| The previous release is running but GoForj could not save its history | Fix the write error in `_data/forj/`. Run `forj deploy:status` in the same checkout. If it offers to finish the rollback, run `forj deploy:rollback` again. |
| The route exists but the certificate is unavailable | Check the domain's DNS records and inbound ports 80 and 443, then run `forj deploy:status` again. |

When `forj deploy:status` offers a rollback, restore the previous release from the same checkout.

```bash
forj deploy:rollback
```

Check the restored release ID. For an HTTP App, open the printed readiness link. If GoForj cannot read the new address, run `forj deploy:status`. Fix or revert your source changes before the next deployment. Rollback leaves your working files untouched.

If the CLI reports that rollback completed but cleanup failed, use the displayed `docker rm` command on the host. Repeating the rollback would switch releases again.

Keep `_data/forj/` and the generated image directories. Recovery requires the same Docker host, Apps, routing, environment file, and overrides. Releases with migration services need a separate database recovery plan.

Behind GoForj Ingress, a temporary container can serve HTTPS during updates and rollbacks of an HTTP-only default App. Allow space for two App instances. Before rollback, GoForj checks the roles in the saved build. If it cannot confirm an HTTP-only App, or if you use a Compose override, replacement can briefly interrupt traffic. Long connections may close after 30 seconds. Loopback ports can change.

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
