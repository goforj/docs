---
title: Deploy an App
description: Deploy a GoForj Project, select a runtime target, and recover a release with Docker Compose.
---

<span id="operations"></span>

# Deploy an App

Deploy a working Project with `forj deploy`. GoForj builds and checks the release, keeps production settings and rollback data on the Docker host, and lets each operator select a shared target from their own checkout.

::: warning Unreleased preview
These commands require the [GoForj CLI preview](https://github.com/goforj/goforj/pull/453#user-content-try-it). Run `forj deploy --help` to check your installation.
:::

## Before You Start

Start with a working GoForj Project, the Project's build tools, the Docker CLI with its Compose plugin, and SSH access to a supported Linux host. Back up production data before a schema change. Use a different Project name for each stack on a shared host.

## Deploy the Project

From the Project root, run the guided deployment. The first interactive run asks for a host and, when the default App serves HTTP, a public domain. You can keep HTTP private by leaving the domain blank.

```bash
forj deploy
```

On a new SSH host, GoForj offers to install missing Docker packages and shows the changes before asking for approval. GoForj builds the release for the host architecture, runs configured migrations, starts the services, and checks readiness. On later deploys, confirm the full Compose project name when prompted.

To provision a fresh Debian 13 or Ubuntu 24.04 host explicitly, review the plan first and then request installation with `--provision`. You need root or passwordless sudo.

```bash
forj host:provision deploy@shop.example.com --dry-run
forj deploy --host deploy@shop.example.com --provision
```

Add `--grant-docker-access` only when the SSH user should have root-equivalent control of the host. If Docker already runs on the host and only Compose is missing, GoForj installs the matching Compose plugin without replacing the running engine.

After deployment, check the URL printed for a public App. A private HTTP deployment prints a local forwarding command. Start that command in another terminal, then open its readiness URL. For a worker or scheduler, check the running role and its logs.

```bash
forj use production
forj deploy:status
forj logs -f
```

`deploy.yaml` records shared target details such as the host, Docker context, domain, ingress mode, and published ports. During guided setup, GoForj saves the target once the host has the release, before migrations run. Review and commit this file so another checkout can use the destination. It contains no production secrets.

```yaml
targets:
  production:
    host: deploy@shop.example.com
    domain: shop.example.com
```

The Docker host stores production settings, deployment history, and rollback artifacts in a Docker volume. A clean clone can deploy or recover the Project without a copied `.env` file or release directory. Keep the host's Docker volumes when removing containers. Back up the deployment volume, the App data volumes, and the Ingress volume separately.

### Supply Production Settings

On the first deploy, GoForj reads `deploy/<target>/.env` if present or creates settings on the host. Later deploys reuse the host copy. **`--env-file` replaces the complete file.** To change one value, save the current settings first.

```bash
forj deploy:settings --target production --out "$HOME/shop-settings"
cp "$HOME/shop-settings/.env" "$HOME/shop-settings/next.env"
```

Edit `next.env`. Keep the generated App keys and database passwords. Check that nobody else has changed the settings since your export, then deploy the edited file.

```bash
forj deploy --target production --env-file "$HOME/shop-settings/next.env"
```

Choose a new directory outside Git and GoForj Projects for each export. It contains plaintext secrets, the Compose override and any files the override references. Store an encrypted backup off the host. Save App data and databases separately.

To develop with SQLite and deploy with PostgreSQL, include `postgres` in `DB_SUPPORTED_DRIVERS` in your Project's `.env.example` and `.env`, then run `forj generate --db`. Commit `.env.example` so CI builds with the same driver list. Set `DB_DRIVER=postgres` in the production file. The App and its migration use the same connection. Switching drivers does not move existing data.

For an existing PostgreSQL or MariaDB server, supply `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, and `DB_PASSWORD` in that file. For a named App, prefix every connection setting, including the driver. For example, the `admin` App uses `ADMIN_DB_DRIVER`, `ADMIN_DB_HOST`, and the other `ADMIN_DB_*` keys. This keeps its migrations separate from the default App's database.

Put optional Compose changes in `deploy/<target>/compose.override.yaml`. GoForj saves the override and its referenced files on the host. A clone without an override reuses that snapshot. Supply a complete replacement to change it or deploy a zero-byte `compose.override.yaml` to remove it.

### Preview a Deployment

Preview the plan without building or contacting the host. Include a host and domain when you want to inspect a new destination.

```bash
forj deploy --dry-run --host deploy@shop.example.com --domain shop.example.com
```

Review the Apps, migrations, public ports, target, and generated command. A Project needs at least one HTTP App, worker, or scheduler. GoForj skips CLI-only Apps and lists them in the preview.

### Select a Runtime Target

Run `forj use` to list targets without connecting to a host. An asterisk (`*`) marks your selection. If you see `!`, review the changed destination before selecting it again. The list shows configured domains. Run `forj deploy:status` to check the live deployment.

Select production once for this checkout. GoForj saves the selection in your user configuration directory. It persists across terminals. Other checkouts start in local development.

```bash
forj use
forj use production
```

Runtime commands such as `ps`, `logs`, `about`, and `down` print the selected destination to standard error and run against that deployment. Development commands such as `build`, `dev`, and `make:controller` continue to use the local checkout. Framework backup commands use the checkout's database and storage configuration. Check it with `forj backup:plan`.

```bash
forj ps
forj about
forj admin about
forj build
```

Use `forj stop app` and `forj start app` to stop and start an existing container. `forj restart app` restarts it. These commands skip generated migrations.

Use `forj up` to recreate missing services and wait for readiness. GoForj reuses verified images on the host and downloads build inputs only for generated images that need repair. Compose can rerun migration dependencies during `up`.

If an App shares a CLI command name, put `--` before the App name. For example, `forj -- logs --help` shows help for the deployed App named `logs`. The command `forj logs --help` shows how to read service logs.

GoForj checks the saved Docker daemon identity even when you name the selected target again. If you move production to a new host, review `deploy.yaml` and run `forj use production` again to verify the new destination.

If the Project also has a staging target, name it before a runtime command to run it once and keep production selected.

```bash
forj use staging about
forj use staging logs -f
```

Run `forj use production --help` to see the available service controls and App command syntax. Run `forj use local` to return this checkout to local development.

Before changing an existing deployment, type the Compose project name when prompted. This also applies when you specify `--host` from a checkout without `deploy.yaml`. GoForj asks before running App commands it cannot identify as read-only.

CI ignores personal selections and cannot set or clear them. Name the target on each command. For changes, pass `--no-interaction` to confirm the operation.

| Task | CI command |
| --- | --- |
| Inspect services | `forj use production ps` |
| Restart services | `forj use production --no-interaction restart` |
| Deploy | `forj deploy --target production --no-interaction` |
| Roll back | `forj deploy:rollback --target production --no-interaction` |

### Deploy to Multiple Targets

Add a target for each environment or host. Select one for day-to-day runtime inspection, or name it on a single command.

```yaml
targets:
  production:
    host: deploy@shop.example.com
    domain: shop.example.com
  staging:
    context: staging-docker
    ingress: external
```

Each target gets its own Compose project and host-side release history. Generated deployments set `APP_ENV=production`, even for a target named `staging`. Give teammates the SSH hostname and access through their own credentials. For Docker contexts, each operator needs the named context.

## Configure Public Traffic

### Use HTTPS

Point the domain at the Docker host and allow inbound traffic on ports 80 and 443. Set the target's `domain` in `deploy.yaml` or pass `--domain` during deployment.

```bash
forj deploy --target production --domain shop.example.com
```

On a new host, GoForj starts GoForj Ingress and routes the default HTTP App through managed HTTPS. The proxy obtains and renews Let's Encrypt certificates. The first build needs network access. Existing hosts keep their current proxy.

To use Cloudflare DNS validation or a certificate you manage, [configure HTTPS on the Docker host](https://github.com/goforj/ingress/blob/v0.3.0/docs/https.md) before registering the domain. Keep DNS tokens and private keys on the host. Back up the `forj-ingress-data` volume because it contains routes and certificate data for every Project on that host.

For an eligible HTTP-only default App, GoForj starts the replacement, checks readiness, and switches HTTPS to it before retiring the old container. A single generated HTTP App with migrations can also use this handoff. Keep the schema compatible with both versions. Plan separately for changes to combined worker roles, custom Compose overrides, and raw port listeners.

Verify the public endpoint from outside the host.

```bash
curl -fsS https://shop.example.com/-/ready
```

Use `forj deploy:unroute` to withdraw managed HTTPS and leave the App running. If CI sets `FORJ_DOMAIN`, clear it first. The generated workflow passes it as an explicit request to enable HTTPS.

```bash
forj deploy:unroute --target production
forj deploy:status --target production
```

Confirm the target when prompted. If the command times out while requests are draining, run it again after they finish. Check that the domain is gone from the status report. HTTPS stays off across deployments, even if another checkout still lists the domain in `deploy.yaml`. To restore it, deploy with `--domain shop.example.com`.

Use `--ingress external` when your own container proxy will connect to the Project network. Use `--ingress loopback` for private host access. If you already published a managed domain, withdraw it with `forj deploy:unroute` first.

### Publish TCP and UDP Ports

Use `--publish` to forward host ports to an App listening on its container network interface. Repeat the flag for each mapping. The default protocol is TCP. To route UDP to a named App, use a mapping such as `9001:game:7000/udp`. The App name must fit Docker's 63-character DNS label limit.

```bash
forj deploy --target production \
  --publish 9000:7000/tcp \
  --publish 9001:7000/udp
```

The separate GoForj Ingress port proxy binds published ports on all IPv4 interfaces by default. The App handles authentication and encryption for these connections. A published HTTP port does not use managed HTTPS.

Each explicit `--publish` list replaces all saved mappings for the target. To keep only TCP in the example above, deploy with `--publish 9000:7000/tcp`. Later deploys reuse that list even if `deploy.yaml` still includes UDP. Clear `FORJ_PUBLISH` in CI before removing any mappings. Use `--publish none` to close all raw ports.

```bash
forj deploy --target production --publish none
```

Raw ports stay closed until you explicitly pass `--publish` again. Withdrawing HTTPS leaves raw ports open, including any that forward plain HTTP. Keep `deploy.yaml` current for new hosts and offline previews. GoForj reserves TCP ports 80, 443, and 18081.

## Automate Deployments

If you already have a workflow named `CI` that runs on pushes to `main`, generate a deployment that waits for it to succeed. Replace `production` with your target in `deploy.yaml`.

```bash
forj deploy:ci --target production
```

GoForj checks the existing workflow's branch filters. Review and commit `.github/workflows/forj-deploy.yml` and `deploy.yaml`. If you omit `--target`, the command uses the active target, the only shared target, or `production` for a new Project.

Use a trusted self-hosted runner labeled `forj-deploy` with the GoForj CLI, Project build tools, Docker Compose, and SSH access to the host. A fresh CI checkout reads the committed target and uses production settings and release history stored on the Docker host. It does not need a copy of `deploy/production/.env`.

Use `--workflow` when your build has another exact workflow name. Use `--on push` to deploy without waiting for a build, or `--on release` to deploy published releases. The GitHub environment for that target accepts `FORJ_DOMAIN`, `FORJ_INGRESS`, and `FORJ_PUBLISH` as optional routing settings. Set `FORJ_HOST` to change the SSH login for the same address. To move the target, edit `deploy.yaml`.

```bash
forj deploy:ci --target staging --workflow Tests --branch staging
forj deploy:ci --target production --on push
forj deploy:ci --target production --on release
```

For direct event delivery, run the signed webhook listener in a dedicated clean clone on the production branch. Deploy the first release before starting the listener. Set `FORJ_WEBHOOK_SECRET` to a random secret of at least 32 bytes in the listener process environment. Configure the same secret in GitHub.

```bash
forj deploy:listen owner/shop --target production
```

The listener fixes its destination at startup and checks it again after checkout updates. Without `--target`, it uses your selection or the only shared target. It defaults to successful `CI` runs on pushes to `main`. Use `--workflow Tests` for another build workflow or `--on push` for direct push events. Forward HTTPS `POST /deploy` to `http://127.0.0.1:9417/deploy` and preserve GitHub's signature headers and request body. A `202` response means the revision was queued. Check listener output and `forj deploy:status` for the result.

## Run a Portable Compose Bundle

Build a portable production bundle for the host architecture. The rendered files include Compose configuration and the files Docker needs to build each App image.

```bash
forj deploy:render --arch amd64
```

Transfer the listed files from `deploy/production/` privately. Include `.env`, `compose.yaml`, the target binding, image directories, and files referenced by a Compose override. Treat `.env` as secret material. Keep the portable bundle separate from the source checkout.

You can use Docker Compose directly with these files. A standalone bundle has its own Compose lifecycle. Run `forj deploy` from the Project root when you need host-managed release history, rollback, or shared HTTPS.

For TCP or UDP, pass the complete list to `forj deploy:render`. A render does not inherit the target's saved public ports.

```bash
forj deploy:render --arch amd64 --publish 9000:7000/udp
```

Run `forj deploy` from the bundle directory to apply the rendered release. Here `forj ps` and `forj about` always use the bundle's binding. Switch targets from the source checkout. Keep the same Project name and host-side settings when replacing a bundle. Do not remove the named volumes.

## Recover a Failed Deployment

Run `forj deploy:status` to inspect health, the active release, routes, and rollback availability. If status says a deployment is in progress, let it finish before checking again.

```bash
forj deploy:status
forj deploy:status --json
```

In JSON, `current` is the last completed release and `live_state` describes what Docker is running. If `pending` appears, check `pending.operation`, `pending.release` and `pending.recovery`. A healthy App can still be serving the old release. An unfinished first deploy returns JSON with `live_state: "unfinished"` and a nonzero exit code. Inspect services and logs before retrying.

A healthy container can run the wrong executable if someone moves its Docker image tag. If status reports `unverified` and suggests `up`, run the suggested command. Check status again. The live release ID should match the saved release.

If you press Ctrl+C or CI sends SIGTERM during activation, give GoForj up to three minutes to restore a compatible release. Check the live release ID before rolling back.

A database migration can keep running after the CLI exits. GoForj blocks changes to that deployment until the migration finishes. On failure, the CLI reports the service and exit code. App logs stay out of the default deployment output. To inspect the default App's migration on production, run these commands even if the first deployment failed.

```bash
forj use production ps -a
forj use production logs --tail 30 migrate_app
```

Correct the failure and retry with `forj deploy --target production`. If the failed update added a managed database, GoForj reuses its saved password. Pass `--env-file` again for other settings you changed during that update.

If you lose the connection during a command such as `forj migrate`, check its result before retrying. The command can finish inside the container. If GoForj cannot confirm its exit within 30 seconds, the error names the container and the deployment lock it kept.

Lock errors show the operation and creation time when available. Age alone cannot tell you whether an operation finished. On the target Docker host, use `docker top <container-id> -eo pid,comm` and check with other operators and CI. Only after the operation has stopped, remove the specific `forj-deploy-lock-<compose-project>` volume named in the error. Keep the state and App data volumes.

### Recover a Database App

Generated database Apps run a migration service on every deployment. **Both automatic rollback and `forj deploy:rollback` are disabled, even for code-only updates.** To recover, choose a revision that works with the current database schema. If the schema needs repair, follow your database recovery plan first.

Set `GOOD_REVISION` to the tested commit. In a clean checkout, confirm that its `deploy.yaml` still points to the right host before deploying. The `--revision` flag verifies the checkout.

```bash
git switch --detach "$GOOD_REVISION"
forj use
forj deploy --target production --revision "$(git rev-parse HEAD)"
forj deploy:status --target production
```

### Roll Back a Compatible Release

When `rollback_available` is true, restore the previous release interactively. Check the restored release ID and readiness URL before returning traffic.

```bash
forj deploy:rollback
```

For unattended recovery, name the target and confirm the operation explicitly.

```bash
forj deploy:rollback --target production --no-interaction
```

If an update stops during handoff, leave both containers in place, check status, and follow the retry command for the same target.

For recent logs, use the selected target or name one for a single command.

```bash
forj use production logs -f
forj use staging ps
```

### Replace a Docker Host

Keep the original `forj-deploy-state-<compose-project>` volume for recovery on the original daemon. A replacement daemon starts a new release history. Copying that volume cannot transfer the old daemon's identity.

Keep the replacement isolated until you have verified it. Restore `forj-ingress-data` only when replacing the whole shared proxy. It contains routes and private keys for every Project. Review each route before accepting traffic.

1. [Save the deployed settings](#supply-production-settings) and record the domain, ingress mode and published ports from `forj deploy:status --target production --json`. Settings exports exclude routing. Back up databases, App volumes, Ingress data and custom HTTPS configuration separately. Keep the backups private.
2. Stop writes on the old host before the final backup. Restore the data under the original Compose project and volume names, preserving ownership and labels. If the export contains `compose.override.yaml`, copy it and its referenced files into `deploy/production/`. Preserve relative paths and executable permissions. Review any ports the override exposes. Keep private files out of Git.
3. Run `forj use local` and verify the replacement destination. Update `deploy.yaml`. **Remove stale domains and port mappings.** Only the old daemon remembers withdrawals. For a private first deploy, remove `domain` from the target. The `loopback` setting alone leaves a configured domain public.

```bash
forj deploy --target production --ingress loopback --publish none \
  --env-file "$HOME/shop-settings/.env"
forj use production
forj deploy:status
```

Check a known database row and App file. Once ready, restore the intended [HTTPS route](#use-https) with `--domain` and pass the [complete port list](#publish-tcp-and-udp-ports) with `--publish`. Keep `--publish none` when no additional listeners are needed. Verify public access before retiring the old host.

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
