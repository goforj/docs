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

From the Project root, run one command to deploy.

```bash
forj deploy
```

Enter an SSH destination such as `deploy@shop.example.com`, or press Enter to use your active Docker context. GoForj offers to install Docker on a fresh Debian 13 or Ubuntu 24.04 host. If Debian 13 already has the distribution’s `docker-cli` package and no local runtime or Docker data, GoForj keeps the client and installs the missing engine and tools. Preview the plan with `forj host:provision deploy@shop.example.com --dry-run`. Adding the SSH login to the Docker group grants root-equivalent access.

For a default HTTP App, enter a domain or press Enter to keep the App private. GoForj builds Linux binaries for the destination, runs migrations, and waits for services to start. Use the printed SSH tunnel command to open private HTTP endpoints from your workstation.

Back up `deploy/production/.env` privately. It holds the App keys and database credentials. Restore it at the same path before deploying from a different checkout. If the file is missing and GoForj finds existing Project volumes on the host, `forj deploy` stops before starting services. This applies even after `down`.

When you add a managed database, GoForj generates its password and reminds you to update the backup. If an existing database's password is missing or blank, restore the key named in the error from your backup and rerun `forj deploy`.

### Preview a Deployment

To check the plan first, run `forj deploy --dry-run` in the Project root. You can include the host and domain you plan to use.

```bash
forj deploy --dry-run --host deploy@shop.example.com --domain shop.example.com
```

Check which Apps will run, which ports will accept traffic, who manages the database, and which migrations will run before replacement. Review any `deploy/production/compose.override.yaml` separately. Compose applies those overrides during deployment.

The preview works offline and leaves your files untouched. Use `--json` to inspect the plan in CI. To check the server itself, run `forj host:provision deploy@shop.example.com --dry-run`.

### Check a Deployment

Run these commands from the same checkout.

```bash
forj deploy:status
forj --env production about
```

Check the host, service health, and published ports. The App should report `production`. Release history belongs to this checkout. Deployments from other checkouts can change the running containers independently.

If the Docker daemon differs from the saved deployment, check `docker context show`, `DOCKER_HOST`, `DOCKER_CONTEXT`, and your SSH alias. Preview and help flag conflicting Docker settings without displaying the endpoint URL. Use a separate checkout for another host.

From the source checkout, put `--env production` before the command. Inside the [portable bundle](#run-the-bundle-yourself), omit the environment flag.

| Task | Source checkout | Bundle on the host |
| --- | --- | --- |
| List stack commands and Apps offline | `forj --env production --help` | `forj --help` |
| Start the stack and wait for readiness | `forj --env production up` | `forj up` |
| Check service state and ports | `forj --env production ps` | `forj ps` |
| Follow logs for the default App | `forj --env production logs -f app` | `forj logs -f app` |
| Inspect the running App | `forj --env production about` | `forj about` |
| List commands in the running App | `forj --env production app --help` | `forj app --help` |
| List HTTP routes | `forj --env production route:list` | `forj route:list` |
| Check pending database migrations | `forj --env production migrate --dry-run` | `forj migrate --dry-run` |

For a named App, put its name before the App command. For example, `forj --env production admin about` runs `about` inside the deployed `admin` App.

For recent logs, run `forj deploy:status --logs`. For a machine-readable report without logs, run `forj deploy:status --json`. It includes private HTTP addresses and an SSH tunnel command when available. Run `forj deploy` again to update the saved destination. If repeated SSH connections slow down deployments, [configure connection reuse for that host](https://docs.docker.com/engine/security/protect-access/#ssh-tips).

### Use a Public Domain

Point the domain at your host and allow inbound traffic on ports 80 and 443. To set both the host and the domain explicitly, run the following command with your own values.

```bash
forj deploy --host deploy@shop.example.com --domain shop.example.com
```

On a fresh host, GoForj installs one shared [GoForj Ingress](https://github.com/goforj/ingress) container. The default v0.1.0 image uses NGINX and handles Let's Encrypt certificates and renewals. Register only domains you control. Registration accepts the [Let's Encrypt subscriber agreement](https://letsencrypt.org/repository/). Other Apps stay private. Existing managed Caddy hosts keep Caddy.

To try the native Go proxy on a fresh host, add `--ingress native` to the first deployment.

```bash
forj deploy \
  --host deploy@shop.example.com \
  --domain shop.example.com \
  --ingress native
```

The `native` preview uses Go's standard HTTP library. For pooled HTTP/1.1, use `--ingress pooled` instead. It accepts GET, HEAD, POST, PUT, PATCH, DELETE and OPTIONS. Other HTTP/1.1 methods return 405. The pooled build allows 2,048 concurrent TLS connections and 1,024 upstream connections per route. [Compare the two builds](https://github.com/goforj/ingress/blob/486fccaabb65c4ecd4469b97a4a3f2bd06413183/bench/README.md#compare-the-two-go-images).

GoForj verifies the pinned source and builds the selected image on the Docker host. Later deployments reuse the proxy. Other Projects on the same host can use just `--domain` for HTTPS. If you select a different proxy, GoForj stops the deployment and leaves the current proxy running.

GoForj checks the certificate at ingress for up to eight seconds. If issuance takes longer, check again with `forj deploy:status`. Verify DNS and HTTPS from outside the host.

```bash
curl -fsS https://shop.example.com/-/ready
```

To withdraw HTTPS while keeping the App running, use `forj deploy:unroute`. Clear the domain and any native proxy selection in CI. To use your own container proxy on a new deployment, run `forj deploy --ingress external` and connect the proxy to the Project network.

### Publish TCP and UDP Ports

If the default App listens on its container network interface at port 7000, use `--publish` to forward traffic from host port 9000. Add `--dry-run` to preview the mappings offline.

```bash
forj deploy \
  --publish 9000:7000/tcp \
  --publish 9000:7000/udp
forj deploy:status
```

Keep BuildKit enabled to build the port proxy. This separate GoForj Ingress container binds port 9000 on **all IPv4 interfaces** by default. The App handles authentication and encryption for these connections.

| To do this | Run |
| --- | --- |
| Reuse the saved mappings | `forj deploy` |
| Keep only TCP on port 9000 | `forj deploy --publish 9000:7000` |
| Send only UDP to the `game` App | `forj deploy --publish 9000:game:7000/udp` |
| Close all TCP and UDP mappings | `forj deploy --publish none` |

Each explicit list replaces the previous one for this Project. TCP ports 80, 443, and 18081 are reserved. You can withdraw HTTPS and raw ports independently.

### Automate Deployments

Run `forj deploy:ci` to generate `.github/workflows/forj-deploy.yml`. Review it before committing. By default it deploys a successful push build named `CI` on `main`. Use `--on push` for direct pushes or `--on release` for published releases.

Use a trusted runner labeled `forj-deploy` with the CLI, build tools, Docker Compose, and SSH access. In the GitHub `production` environment, set `FORJ_HOST` and optionally `FORJ_DOMAIN`. Store the contents of `deploy/production/.env` as the `FORJ_PRODUCTION_ENV` secret. Keep that file out of Git.

For a Go HTTPS preview, set `FORJ_INGRESS` to `native` or `pooled` alongside `FORJ_DOMAIN`. For TCP and UDP, set `FORJ_PUBLISH` to the full list, such as `9000:7000/tcp,9000:7000/udp`. Set it to `none` to close those ports. A checkout with no saved mappings stops if another checkout already published ports.

To deploy directly from signed GitHub events instead, use a dedicated clone on a trusted machine. Check out the production branch and deploy the current commit once. Replace the host below and add `--domain shop.example.com` if you want managed HTTPS.

```bash
forj deploy --host deploy@shop.example.com --revision "$(git rev-parse HEAD)"
```

The revision flag builds in a temporary Git worktree. This keeps generated files out of the clone that receives updates. Check that `git status --short` is empty. Supply a dedicated random secret of at least 32 bytes in `FORJ_WEBHOOK_SECRET` and start the listener with your repository name.

```bash
forj deploy:listen owner/shop
```

Forward only `POST /deploy` from an HTTPS endpoint to `http://127.0.0.1:9417/deploy`. Configure the GitHub webhook to send JSON workflow run events with the same secret. Preserve the body and signature headers. For direct pushes, use `--on push` and subscribe to push events. A 202 response means the revision was queued. Check the listener output and `forj deploy:status` for the result.

### Run the Bundle Yourself

To deploy without a GoForj installation on the server, build a portable directory for the target architecture. For a Linux amd64 host, run the following in your checkout.

```bash
forj deploy:render --arch amd64
```

Transfer `deploy/production/` privately to the host, including its hidden `.env` file and image directories. The offline render cannot check the host's volumes. For an existing stack, restore the original `deploy/production/.env` **before** running `forj deploy:render`.

If a generated Dockerfile or executable is missing, repeat the render with the same inputs. GoForj restores missing files when the build matches. If you edited a file in an `image-*` directory, move that directory aside and retry. Use `compose.override.yaml` for custom service settings.

If this checkout already manages HTTPS, the portable bundle leaves out the original host's ingress network. Use `forj --env production up` to restart the deployed release. GoForj uses its saved Compose file when the production `.env` and overrides still match, leaving the portable bundle untouched. To publish changes, run `forj deploy` from the Project root.

For TCP or UDP, supply the complete list to `forj deploy:render`. For example, `forj deploy:render --arch amd64 --publish 9000:7000/udp` includes only that mapping. A render never inherits the checkout's saved public ports.

If the new bundle drops all TCP and UDP mappings, Compose can leave the previous port proxy running. Keep the same Project name and production `.env`.

- **With the preview CLI**, run `forj deploy --publish none` in the **new** bundle. GoForj removes the old proxy and its network once the replacement is ready.
- **With Docker Compose alone**, run `docker compose down` in the **old** bundle before starting the new one. This briefly stops the Project and keeps its named volumes. Leave out `--volumes`.

The GoForj CLI uses `.env` for the database settings referenced by the generated stack. Before running Docker Compose directly, unset any matching shell variables such as `ADMIN_DB_HOST`. [Compose gives shell values precedence during interpolation](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/).

On the host, run these commands inside the transferred directory.

```bash
docker compose up -d --build --wait
docker compose ps
```

With the preview CLI installed on the host, `forj deploy` in the bundle builds the images and runs configured migrations before replacing Apps. Use `forj up` to start the stack and `forj about` to inspect the running App. From a development checkout, bare `forj up` starts only development Compose services.

### Recover a Failed Deployment

Run `forj deploy:status` in the checkout that deployed the App. If a deployment is in progress, let it finish and check again.

| What the report shows | What to do |
| --- | --- |
| A missing or stopped App | Start the stack with `forj --env production up`. |
| A missing or changed build for rollback | Restore the `image-*` directory named in the report from backup. |
| Ingress is unavailable or still points to a temporary App | Run `forj deploy` from the checkout you want to serve. Starting the App alone cannot restore the HTTPS route. |
| The route exists but the certificate is unavailable | Check the domain's DNS records and inbound ports 80 and 443, then run `forj deploy:status` again. |

When the report lists a previous release, check the rollback line. To restore a compatible release and see its current ports, run the following commands.

```bash
forj deploy:rollback
forj deploy:status
```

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
