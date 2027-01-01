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

Start with a working GoForj Project, the Project's build tools, the Docker CLI with its Compose plugin, and SSH access to a supported Linux host. The host needs the pinned Alpine image for the App runtime and for reading deployment state. It must be cached locally or available from Docker Hub, including after image cleanup. Back up production data before a schema change. Use a different Project name for each stack on a shared host.

GoForj generates production Compose services from the Apps and components in `.goforj.yml`. Services you add only to the development `docker-compose.yml` stay in development. Put extra production services in `deploy/production/compose.override.yaml`.

## Deploy the Project

If the App needs an existing database, [prepare its connection settings](#connect-an-existing-database) first.

From the Project root, run the guided deployment. The first interactive run asks for a host and, when the default App serves HTTP, a public domain. You can keep HTTP private by leaving the domain blank.

```bash
forj deploy
```

On a new SSH host, GoForj offers to install missing Docker packages and shows the changes before asking for approval. GoForj builds the release for the host architecture, runs configured migrations, starts the services, and checks readiness. On later deploys, confirm the full Compose project name when prompted.

On Debian 13 and Ubuntu 24.04, you can review the host changes separately.

```bash
forj host:provision deploy@shop.example.com --dry-run
```

For a fresh Docker Engine install, sign in as root or use an account with passwordless sudo and explicitly grant it Docker group membership. Membership gives root-equivalent access. If you approve that access for `deploy`, run the following command.

```bash
forj deploy --host deploy@shop.example.com --provision --grant-docker-access
```

For a root login, use `forj deploy --host root@shop.example.com --provision`. If the SSH user can already run Docker and only Compose is missing, use `--provision` alone. GoForj installs the matching plugin and leaves Docker group membership unchanged.

After deployment, check the URL printed for a public App. For a private HTTP App, an SSH host or SSH-backed Docker context can provide a tunnel command. If a tunnel is shown, run it in another terminal before opening the readiness URL. Otherwise, open the loopback URL on the Docker host. For a worker or scheduler, check the running role and its logs.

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

Edit `next.env`. Keep the generated App keys and database passwords. The export shows a preview command for the original `.env`. To check your edited copy offline, use its path instead.

```bash
forj deploy --target production --env-file "$HOME/shop-settings/next.env" --dry-run
```

Check that nobody else has changed the host settings since your export. When you are ready to replace them, run the command from the preview.

```bash
forj deploy --target production --env-file "$HOME/shop-settings/next.env"
```

Choose a new directory outside Git and GoForj Projects for each export. It contains plaintext secrets, the Compose override and any files the override references. Store an encrypted backup off the host. Save App data and databases separately.

If the **first deploy** failed after saving settings on the host, `deploy:settings` labels the export as pending. Check the services and any migration logs before retrying. Follow the same steps to correct the file and preserve the generated keys and passwords. If an active release and a pending update both exist, finish recovery before exporting settings.

`APP_NAME` sets the display name. For an App named `admin`, set `ADMIN_APP_NAME` to give it a different name. You still run `forj admin about`.

Set `APP_SHUTDOWN_TIMEOUT` in the production settings before deploying. The default gives the App 30 seconds to drain work and 30 seconds to clean up resources. GoForj adds five seconds for the process to exit, so Docker waits up to 65 seconds. For example, `ADMIN_APP_SHUTDOWN_TIMEOUT=45s` gives `admin` up to 95 seconds. If a Compose override changes the timeout, set its `stop_grace_period` too. Rollback uses the saved policy.

When you omit `DB_SUPPORTED_DRIVERS`, GoForj infers each App's driver from its settings and components. Setting `DB_DRIVER` for the default App still lets a `reports` App use its own PostgreSQL component. Before deployment, GoForj checks that the generated App and its migration support the production driver.

To develop with SQLite and deploy with PostgreSQL, include `postgres` in `DB_SUPPORTED_DRIVERS` in your Project's `.env.example` and `.env`, then run `forj generate --db`. Commit `.env.example` so CI builds with the same driver list. Set `DB_DRIVER=postgres` in the production file. The App and its migration use the same connection. Switching drivers does not move existing data.

### Connect an Existing Database

You can supply `DB_DRIVER=postgres` and a complete `DB_DSN` in the private settings file. Leave `DB_HOST` unset when you use a DSN. The App and its migration use the same external connection. GoForj skips the managed database for that App.

To make a named connection the default, set `DB_DEFAULT=reports`, `DB_REPORTS_DRIVER=postgres` and `DB_REPORTS_DSN`. Prefix those keys with `ADMIN_` to select the connection only for the `admin` App. Check `forj deploy --dry-run --env-file PATH` before deploying. The preview shows the driver and who manages the database. It omits the connection string.

For SQLite, GoForj stores the database in the App's persistent volume. Keep explicit `DB_DSN` or `DB_SQLITE_DATABASE` paths under `/data/` so migrations and the running App share one file.

A Project with `database_postgres` and no `docker` component expects an external database. For a **first deploy**, create a private settings file outside Git. Use an address the App container can reach. Replace the host, database and username below.

```bash
settings=$(mktemp -d "$HOME/shop-settings.XXXXXXXX")
cat > "$settings/.env.example" <<'ENV'
APP_KEY=
APP_DIAG_TOKEN=
API_JWT_SECRET_KEY=
DB_HOST=db.example.com
DB_PORT=5432
DB_DATABASE=shop
DB_USERNAME=shop
DB_PASSWORD=
ENV
(cd "$settings" && forj env:init && forj env:set DB_PASSWORD)
```

`env:init` creates fresh App secrets. Enter the database password at the hidden prompt. Add any other settings the App requires to `$settings/.env`. For a named App such as `admin`, use `ADMIN_DB_HOST`, `ADMIN_DB_PORT`, `ADMIN_DB_DATABASE`, `ADMIN_DB_USERNAME` and `ADMIN_DB_PASSWORD`. Prefix `DB_DRIVER` too if you override it. For MariaDB, use the `mysql` driver and the server's port, usually `3306`.

```bash
forj deploy --host deploy@shop.example.com --env-file "$settings/.env" --dry-run
forj deploy --host deploy@shop.example.com --env-file "$settings/.env"
```

GoForj skips the managed database for this connection. Later deploys reuse the host settings. To change an existing deployment, export its current settings before using `--env-file` again.

### Customize Compose Services

Put optional Compose changes in `deploy/<target>/compose.override.yaml`. GoForj saves the override and its referenced files on the host. A clone without an override reuses that snapshot. Supply a complete replacement to change it or deploy a zero-byte `compose.override.yaml` to remove it.

Give each build a dedicated context directory, including builds with `dockerfile_inline`. GoForj restores executable scripts and readable assets for non-root images. Keep credentials outside build contexts. GoForj saves `.dockerignore` and public assets under `.well-known/`. It skips other dotfiles, hidden directories and entries named `private`.

GoForj saves relative `env_file` and build inputs under the target directory. Keep build contexts in their own subdirectories. Runtime files must survive removal of the temporary build directory. Use named volumes for persistent data. For a settings file, create it on the Docker host first, then mount its absolute path read-only.

```yaml
services:
  app:
    volumes:
      - /srv/shop/settings.json:/etc/shop/settings.json:ro
```

If you replace the App image, include `/bin/sh`, `/bin/mv -fT`, `/usr/bin/head -c` and a writable `/dev/shm` or `/tmp`. GoForj uses these to confirm when an App command that can change data finishes. It checks the image before starting the command.

Managed deployments reject relative binds and service-level `configs` or `secrets` backed by files. If an earlier preview saved one, export the settings with `forj deploy:settings --target production --out "$HOME/shop-settings"` to a new directory outside Git. Replace the mount in the target override and redeploy. Keep the exported credentials private.

### Preview a Deployment

Preview the plan without building or contacting the host. Include a host and domain when you want to inspect a new destination.

```bash
forj deploy --dry-run --host deploy@shop.example.com --domain shop.example.com
```

Review the Apps, migrations, public ports, target, and generated command. A Project needs at least one HTTP App, worker, or scheduler. GoForj skips CLI-only Apps and lists them in the preview.

### Select a Runtime Target

Run `forj use` to list targets without connecting to a host. An asterisk (`*`) marks your selection. If you see `!`, review the changed destination before selecting it again. The list shows configured domains. Run `forj deploy:status` to check the live deployment.

Select production once for this checkout. GoForj saves the selection in your user configuration directory. It persists across terminals. Other clones and worktrees start local, even if you reuse the old path.

```bash
forj use
forj use production
```

With `local` selected, the first `forj up` initializes a missing `.env` from `.env.example`. An existing `.env` with an empty `COMPOSE_PROFILES` keeps local services disabled.

Runtime commands such as `ps`, `logs`, `about`, and `down` print the selected destination to standard error and run against that deployment. Development commands such as `build`, `dev`, and `make:controller` continue to use the local checkout. Framework backup commands use the checkout's database and storage configuration. Check it with `forj backup:plan`.

```bash
forj ps
forj about
forj admin about
forj build
```

`forj logs -f` starts with the last 100 lines per service, both locally and on a target. Use `forj logs --tail all app` for the full log. To run the default App's own `logs` command, use `forj app logs`.

Use `forj stop app` and `forj start app` to stop and start an existing container. `forj restart app` restarts it. These commands skip generated migrations.

Use `forj up` to recreate missing services and wait for readiness. GoForj reuses verified images on the host and downloads build inputs only for generated images that need repair. Compose can rerun migration dependencies during `up`.

If an App shares a CLI command name, put `--` before the App name. For example, `forj -- logs --help` shows help for the deployed App named `logs`. The command `forj logs --help` shows how to read service logs.

An App prefix gives the App its own commands. For example, `forj admin deploy` runs the `admin` App's command named `deploy`. Run `forj deploy` to ship the Project.

On a selected target, `forj admin down` stops with a hint. Use `forj stop admin` for one service or `forj down` for the whole stack. If the App defines its own `down` command, run `forj use production -- admin down`.

GoForj checks the saved Docker daemon identity even when you name the selected target again. If you move production to a new host, review `deploy.yaml` and run `forj use production` again to verify the new destination.

To check staging while production stays selected, put `use staging` before the command. These examples assume both targets are in `deploy.yaml`.

```bash
forj use staging about
forj use staging deploy:status
forj use staging deploy --dry-run
forj use staging logs -f
```

Press Ctrl+C to stop following logs. Run `forj use` to confirm that production is still selected. The preview uses the same settings as `forj deploy --target staging --dry-run`. Choose one way to name the target per command.

Run `forj use production --help` to see service controls, App commands and release examples. `forj use local` switches runtime commands back to your machine. If `deploy.yaml` contains one target, `forj deploy` still defaults to that destination. Run `forj use` to see both choices.

Before changing an existing deployment, type the Compose project name when prompted. This also applies when you specify `--host` from a checkout without `deploy.yaml`. GoForj asks before running App commands it cannot identify as read-only.

CI ignores personal selections and cannot set or clear them. Name the target on each command. For changes, pass `--no-interaction` to confirm the operation.

| Task | CI command |
| --- | --- |
| Inspect services | `forj use production ps` |
| Restart services | `forj use production --no-interaction restart` |
| Deploy | `forj deploy --target production --no-interaction` |
| Roll back | `forj deploy:rollback --target production --no-interaction` |

### Inspect a Database or Cache

The generated App image leaves out database and cache clients. With production selected, `local` in a client command refers to the App container. Add `--print` to see the client invocation without opening a shell. GoForj may ask you to confirm the target before running the App command.

```bash
forj db --method local --print
forj cache --method local --print
```

Use the command for your configured driver. An in-memory cache has no external client. For Redis or an external database, use a trusted client that can reach the private endpoint and supply credentials separately. For SQLite, inspect a consistent backup with `sqlite3`.

For the generated PostgreSQL service, run the following on the Docker host. Replace `shop-production` with the Compose project shown by `forj deploy:status`. Check that the lookup returns one container.

```bash
db=$(docker ps -q --filter label=com.docker.compose.project=shop-production \
  --filter label=com.docker.compose.service=database_app)
docker exec -it "$db" psql -U app -d app
```

For the generated MariaDB service, use `docker exec -it "$db" mariadb -u app -p app` and enter the password at the prompt.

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

GoForj sets `APP_URL` on the default HTTP App to the managed HTTPS URL. Password reset links and OAuth callbacks follow the domain on the next deployment. For a separate frontend, set `APP_URL` in the target settings or Compose override. An explicit value takes precedence. Withdrawing a route leaves the running App's environment unchanged.

For an eligible HTTP-only default App, GoForj starts the replacement, checks readiness, and switches HTTPS to it before retiring the old container. A single generated HTTP App with migrations can also use this handoff. Keep the schema compatible with both versions. Plan separately for changes to combined worker roles, custom Compose overrides, and raw port listeners.

Check `forj deploy --dry-run` for handoff eligibility. The preview works offline, so the actual deploy checks the active route and any saved override on the host. **Any Compose override disables the handoff**, even one that only supplies `env_file`. Compose can stop the old container before the new one is ready. The CLI warns before replacement. Plan for an interruption with combined worker or scheduler roles, external proxies and raw ports.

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

GoForj checks the build workflow's push branch filters. Review and commit `deploy.yaml` and the generated workflow. At the repository root, production uses `.github/workflows/forj-deploy.yml`. Each other target gets a separate file. For example, to deploy staging after `Tests` succeeds on a push to `staging`, run the following command.

```bash
forj deploy:ci --target staging --workflow Tests --branch staging
```

Staging now has its own `.github/workflows/forj-deploy-staging.yml` and production stays enabled. A nested Project gets its own workflow and concurrency group per target. For example, deploying `services/shop` to production creates `.github/workflows/forj-deploy.services.shop.production.yml`.

For a new workflow, `--on push` deploys without waiting for a build and `--on release` deploys published releases.

To switch triggers, run `forj deploy:ci` with the same target and the new trigger. Follow the CLI's backup instructions for that target, rerun the command, then reapply your customizations and review the diff before committing. Regeneration updates the event, job condition and checked-out revision together.

If you rename a generated workflow, keep its deploy step `id` and `working-directory`. GoForj uses them to detect a second workflow for the same Project and target.

Without `--target`, GoForj uses the active target, the only shared target, or `production` for a new Project.

A Project in `apps/shop` can depend on a submodule in `libraries/shared`. With `--revision`, GoForj checks tracked changes across the repository and stages the pinned dependencies, including siblings. Run `git submodule update --init --recursive` in a trusted checkout first. Previews never fetch dependencies or copy ignored files. The generated GitHub Actions workflow checks out submodules recursively, so the runner needs read access to each repository.

Use a trusted self-hosted runner labeled `forj-deploy` with the GoForj CLI, Project build tools, Docker Compose, and SSH access to the host. A fresh CI checkout reads the committed target and uses production settings and release history stored on the Docker host. It does not need a copy of `deploy/production/.env`.

The GitHub environment for that target accepts `FORJ_DOMAIN`, `FORJ_INGRESS`, and `FORJ_PUBLISH` as optional routing settings. Set `FORJ_HOST` to change the SSH login for the same address. To move the target, edit `deploy.yaml`.

### Run a Signed Webhook Listener

For direct event delivery, run the signed webhook listener in a dedicated clean clone on the production branch. Deploy the first release before starting the listener. Set `FORJ_WEBHOOK_SECRET` to a random secret of at least 32 bytes in the listener process environment. Configure the same secret in GitHub.

```bash
forj deploy:listen owner/shop --target production
```

The listener fixes its destination at startup and checks it again after checkout updates. Without `--target`, it uses your selection or the only shared target. It defaults to successful `CI` runs on pushes to `main`. Use `--workflow Tests` for another build workflow or `--on push` for direct push events. Forward HTTPS `POST /deploy` to `http://127.0.0.1:9417/deploy` and preserve GitHub's signature headers and request body. A `202` response means the revision was queued. Check listener output and `forj deploy:status` for the result.

The listener updates submodules to the commits pinned by the verified branch tip. If a dependency update fails, stop the listener and check the repository URLs and access in its dedicated clone. Run `git submodule sync --recursive`, then `git submodule update --init --recursive --checkout`. Check `git status` before restarting.

The listener reports delivery counts at startup and retries queue errors after 1, 2 and 4 seconds. Redelivery wakes a pending revision and skips completed ones. If a timeout, lost connection or missing migration result leaves a delivery **unconfirmed**, the listener keeps its record across restarts and skips redelivery. Check `forj deploy:status --target production` and verify the migration result before deciding whether to deploy manually.

On Windows, a power loss can interrupt queue updates even after the listener has acknowledged an event. Check release history before redelivery.

The listener runs in the foreground. GitHub Actions works without it. For a persistent listener, run one supervised process per checkout. Keep the checkout and its `_data/forj/hooks` queue across restarts.

::: details Supervise the listener with systemd

On a systemd host, save this example as `/etc/systemd/system/shop-deploy.service`. Adjust the repository, paths and user. The service account needs a writable clone, Git and Docker access, the Project build tools and access to the target. Put `FORJ_WEBHOOK_SECRET` in the root-owned file `/etc/forj/shop-webhook.env` with mode `0600`.

```ini
[Unit]
Description=Shop deployment listener
Wants=network-online.target
After=network-online.target

[Service]
User=deploy
WorkingDirectory=/srv/shop
EnvironmentFile=/etc/forj/shop-webhook.env
Environment=PATH=/usr/local/go/bin:/usr/local/bin:/usr/bin:/bin
ExecStart=/usr/local/bin/forj deploy:listen owner/shop --target production
KillMode=mixed
TimeoutStopSec=6min
Restart=on-failure
RestartSec=10

[Install]
WantedBy=multi-user.target
```

On shutdown, `KillMode=mixed` signals the listener first. The six-minute grace period allows cleanup with the default App shutdown budget. Increase `TimeoutStopSec` for longer shutdowns. If the result of a change is still unknown, GoForj keeps the lock for inspection.

Enable the service, restart it while idle and check that the listener rejects an unsigned request with HTTP `401`. If startup fails, read `sudo journalctl -u shop-deploy -n 30`.

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now shop-deploy
sudo systemctl restart shop-deploy
systemctl is-active shop-deploy
curl --retry 10 --retry-connrefused -sS -o /dev/null -w '%{http_code}\n' \
  -X POST http://127.0.0.1:9417/deploy
```

:::

## Run a Portable Compose Bundle

Build a portable production bundle for the host architecture. The rendered files include Compose configuration and the files Docker needs to build each App image.

```bash
forj deploy:render --arch amd64
```

Transfer the listed files from `deploy/production/` privately. Include `.env`, `compose.yaml`, the target binding, image directories, and files referenced by a Compose override. Treat `.env` as secret material. Keep the portable bundle separate from the source checkout.

A standalone bundle has its own Compose lifecycle. Run `forj deploy` from the Project root when you need host-managed release history, rollback, or shared HTTPS.

For TCP or UDP, pass the complete list to `forj deploy:render`. A render does not inherit the target's saved public ports.

```bash
forj deploy:render --arch amd64 --publish 9000:7000/udp
```

Run `forj deploy` from the bundle directory to apply the rendered release. Here `forj ps` and `forj about` always use the bundle's binding. Switch targets from the source checkout. Keep the same Project name and host-side settings when replacing a bundle. Do not remove the named volumes.

Confirm changes by typing the Compose project name shown at the prompt. In scripts, put the name before the command, as in `forj --confirm shop-production deploy`. Inspection commands such as `forj ps` and `forj about` need no confirmation.

The bundle checks for host-managed release history under the Project lock. If it finds any, use the source checkout for changes, for example `forj use production migrate`. Direct `docker compose` commands bypass these checks.

### Use an Existing Compose Stack

To manage your own Compose files, create `deploy/qa.yml` in the directory where you run `forj`. Set the service name and binary path to match your running App.

```yaml
project: shop-qa
host: deploy@qa.example.com
files: [docker-compose.yml, compose.qa.yml]
apps:
  app: {service: api, binary: /app}
```

Run `forj use qa`, then `forj ps` and `forj about`. Your Compose files control the stack. You manage migrations and release history yourself. Use `forj use local` to clear the selection.

## Recover a Failed Deployment

Run `forj deploy:status` to inspect health, the active release, routes, and rollback availability. If status says a deployment is in progress, let it finish before checking again.

```bash
forj deploy:status
forj deploy:status --json
```

In JSON, `current` is the last completed release and `live_state` describes what Docker is running. If `pending` appears, check `pending.operation`, `pending.release` and `pending.recovery`. A healthy App can still be serving the old release. An unfinished first deploy returns JSON with `live_state: "unfinished"` and a nonzero exit code. Inspect services and logs before retrying.

If the connection dropped after a release started serving, `forj deploy` checks the services and any HTTPS route before building. When it can verify the pending release, it saves that release to history and exits with a nonzero status. Check `forj deploy:status`. Run `forj deploy` again only if you still want to ship the current checkout.

If status shows a different live release or a mix of builds, run `forj use production ps -a`. Wait for any active deployment to finish. Compare the live and recorded release IDs and check who owns the containers and the `forj-deploy-state-<compose-project>` volume. GoForj refuses to replace a release it cannot identify. If only services are missing and the remaining builds match, follow the `up` command in status.

A healthy container can run the wrong executable if someone moves its Docker image tag. If status reports `unverified` and suggests `up`, run the suggested command. Check status again. The live release ID should match the saved release.

If you press Ctrl+C or CI sends SIGTERM, let GoForj finish cleanup. After a confirmed failure, GoForj can restore the last compatible release. Recovery allows three minutes by default and more time for longer shutdown budgets. If Docker never confirms the outcome, GoForj keeps the lock. Check `forj deploy:status --target production` before retrying.

A database migration can keep running after the CLI exits. GoForj blocks changes to that deployment until the migration finishes. On failure, the CLI reports the service and exit code. App logs stay out of the default deployment output. To inspect the default App's migration on production, run these commands even if the first deployment failed.

```bash
forj use production ps -a
forj use production logs --tail 30 migrate_app
```

If the first deploy needs a configuration fix, [export and edit the pending settings](#supply-production-settings). For a failed update, GoForj reuses the password for a newly added managed database. Pass `--env-file` again for other settings you changed during that update. Once you know the migration outcome and have fixed the cause, retry with `forj deploy --target production`.

If you lose the connection during a command such as `forj migrate`, check its result before retrying. The command can finish inside the container. If GoForj cannot confirm its exit within 30 seconds, the error names the container and the deployment lock it kept.

### Check a Retained Deployment Lock

Docker can finish a service or ingress change after the client disconnects. GoForj keeps the deployment lock when it loses confirmation of a write. Run `forj use production ps -a` and check the operation, creation time and any GitHub Actions run ID in the lock error. Verify the Docker host and the Compose project before inspecting the lock. For example, on the target host for `shop-production`, run these commands.

```bash
docker volume inspect --format '{{json .Labels}}' forj-deploy-lock-shop-production
docker ps -a --filter label=com.docker.compose.project=shop-production
```

Check the CI run and ask other operators about active work. For an App command, inspect its process with `docker top <container-id> -eo pid,comm`. The lock's age cannot tell you whether the operation finished.

Only after confirming Docker has finished and the `dev.goforj.deploy.owner` label is unchanged, remove the specific `forj-deploy-lock-<compose-project>` volume named in the error. Keep the deployment state and App data volumes. Check status again and follow the recovery command for that target. If GoForj recovers a pending release, verify its ID before deploying again or rolling back.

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

GoForj checks the previous release's images on the host. For a generated stack without overrides, it reuses verified images and restores missing or mismatched ones from saved build inputs. A Compose override can require a full rebuild.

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

## Deploy a Binary Manually

Skip this section if you use `forj deploy`. It handles builds, migrations and service startup on the Compose host. Follow these steps only if you manage the binary and its supervisor yourself.

### Build the Release

By default, `forj build` targets the machine running the command. To build for a Linux x86-64 server, run this from the Project root.

```bash
GOOS=linux GOARCH=amd64 CGO_ENABLED=0 forj build
```

Use `GOARCH=arm64` for a 64-bit ARM server. If the App needs cgo, build on the target platform with the required C toolchain and libraries.

Expect an executable at `bin/app`. The build refreshes generated Project files, runs Wire, and prepares the API index before compiling.

<span id="apps-with-web-ui"></span>

For a web UI, configure the SPA under `dev.apps` so the build can refresh stale assets and embed them in the binary. If it embeds an old build, check the SPA configuration and whether external tooling preserved source modification times.

<span id="additional-apps"></span>

Build each additional App separately. For example, `forj admin build` creates `bin/admin`. Transfer the tested artifact and verify its checksum or image digest.

<span id="keep-configuration-outside-the-artifact"></span>

### Configure Production

Set `APP_ENV=production`, `APP_DEBUG=0`, and `APP_URL` to the public URL. Supply `APP_DIAG_TOKEN` and driver credentials through your secret store. For a reverse proxy on the same host, set `API_HTTP_HOST=127.0.0.1`. For a proxy on a separate container, use a listener the proxy can reach on the private network. See [HTTP settings](/reference/env-vars#http-and-openapi), [driver options](/reference/env-vars#driver-options), [App timezone](/reference/env-vars#app-timezone), and [production hardening](/security/production-hardening).

Keep configuration, SQLite databases, uploads, and backup sets outside the release directory. Use absolute paths for durable data so each release opens the same files. For example, your supervisor might run `/srv/example/current/bin/app` with configuration from `/etc/example/app.env` and data under `/var/lib/example/`.

<span id="prepare-data-before-traffic-moves"></span>
<span id="prepare-the-data"></span>

### Back Up and Migrate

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

### Verify the Release {#verify-before-sending-traffic}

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

### Roll Back Safely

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
