---
title: Make Command Reference
description: Lookup reference for GoForj make commands, generated files, registration changes, shared options, and naming conventions.
---

# Make Command Reference

This reference lists make commands, output paths, registration changes, removal behavior, and shared options. Linked feature guides cover implementation and testing.

In a multi-app Project, prefix the command with the owning app, such as `forj admin make:controller users`. The command writes source under `internal/...` and registers it in `app/admin/...`.

## Choose a Command or Workflow

| Command | Creates | Implementation guide |
| --- | --- | --- |
| [`make:app`](#make-app) | An additional runnable app | [Apps](/apps/) |
| [`make:controller`](#make-controller) | A controller and route registration | [Handlers](/applications/controllers) |
| [`make:command`](#make-command) | An App command with typed inputs | [Console Commands](/applications/commands#create-a-command) |
| [`make:job`](#make-job) | A queue job and handler registration | [Jobs](/async/jobs#implement-the-job) |
| [`make:queue`](#make-queue) | Named queue configuration | [Queues](/async/queues#generate-a-named-queue) |
| [`make:schedule`](#make-schedule) | A recurring task and registration | [Task Scheduling](/async/scheduler#generate-a-schedule) |
| [`make:policy`](#make-policy) | A domain policy that denies access by default | [Authorization](/security/authorization) |
| [`make:event`](#make-event) | A typed event | [Events](/async/events#generate-an-event) |
| [`make:subscriber`](#make-subscriber) | A subscriber and subscription | [Event Subscribers](/async/event-subscribers#generate-a-subscriber) |
| [`make:model`](#make-model) | A model and typed queries for an existing table | [GoForj ORM upgrade guide](https://github.com/goforj/goforj/blob/v0.58.0/docs/upgrades/orm.md) |
| [`make:migration`](#make-migration) | One Go file with forward and rollback methods | [Migrations](/data/migrations#create-a-migration) |

See [package placement](#how-package-placement-works), [shared options](#shared-options), [ownership and verification](#ownership-and-verification), and [naming conventions](#naming-conventions) for rules across commands.

<span id="command-map"></span>

## Command Reference

Use the `forj` prefix for native GoForj and App commands. Native commands win on name collisions. Otherwise, GoForj delegates to the active app through the same source-aware path as `forj run`.

<span id="examples"></span>
<span id="what-gets-wired"></span>

### `make:app`

```bash
forj make:app admin --components web-api,jobs --dev-run run
```

Without selection flags in an interactive terminal, the command opens the app wizard. Flag-driven and non-interactive creation use explicit selections or Project-derived defaults.

| Option | Behavior |
| --- | --- |
| `--components` | Select comma-separated components, such as `web-api,jobs`. |
| `--without` | Remove components from the Project-derived default selection. |
| `--starter-kit` | Select a frontend starter kit for an app with Web UI. |
| `--frontend-auth auto`, `on`, or `off` | Follow Go Auth by default. Use `on` to enable login and Go Auth together, or `off` for a public dashboard. |
| `--component-library on` or `off` | Include or omit the selected first-party starter kit's component showcase. Omission uses the Project-derived, default-on selection. |
| `--help-format` | Select `framework`, `external_cli`, or `guided` App command help. |
| `--dev-run` | Enroll the app in `forj dev` with the specified command. Select its runtime components through `--components`. |
| `--skip-wire` | Render without regenerating Wire, for workflows that run Wire separately. |
| `--remove` | Remove conventional App files and metadata. Preserve unknown app-owned files and migration history. |

The command creates `cmd/admin/`, `app/admin/`, and `app/admin/wire/`, with files determined by selected components. It records `components` and `starter_kit` under `apps.admin` in `.goforj.yml`. An explicitly disabled component showcase is recorded as `starter_kit_options.component_library: false`.

The wizard enrolls apps with HTTP, jobs, or schedules in `forj dev` and proposes `run`. CLI-only apps remain unenrolled. Flag-driven creation requires explicit `--dev-run` enrollment. A runtime-capable binary already defaults to `run` without arguments.

See [Apps](/apps/) for ownership and [development app selection](/developer-tools/forj-dev#choose-which-apps-participate) for lifecycle configuration.

### `make:controller`

<span id="make-controller-card"></span><span id="make-controller-usage-tab"></span><span id="make-controller-usage-panel"></span>

```bash
forj make:controller reports
```

The name selects the package and starter route, `/reports`.

<span id="make-controller-files"></span><span id="make-controller-card-files"></span><span id="make-controller-files-tab"></span><span id="make-controller-files-panel"></span>

| File | Change |
| --- | --- |
| `internal/reports/controller.go` | Create `Controller`, its constructor, `Routes`, and a starter handler. |
| `app/wire/inject_http_controllers_app.go` | Add the constructor provider. |
| `app/routes.go` | Add the controller dependency and its routes. |

<span id="make-controller-generated"></span><span id="make-controller-card-generated"></span><span id="make-controller-generated-tab"></span><span id="make-controller-generated-panel"></span>

`--remove` deletes the controller and managed registrations. [Handlers](/applications/controllers#generate-a-controller) shows the generated controller, service injection, and route verification.

### `make:command`

<span id="make-command-card"></span><span id="make-command-usage-tab"></span><span id="make-command-usage-panel"></span>

```bash
forj make:command reports:sync
```

`--name` (`-n`, alias `--signature`) overrides the public command name independently of the generated type and filename.

<span id="make-command-files"></span><span id="make-command-card-files"></span><span id="make-command-files-tab"></span><span id="make-command-files-panel"></span>

| File | Change |
| --- | --- |
| `internal/reports/sync_cmd.go` | Create `SyncCmd` with `Define` and `Run`. |
| `app/wire/inject_cmd_app.go` | Add the constructor provider. |
| `app/commands.go` | Add the wired instance to `Commands` and its address to `CommandList()`. |

<span id="make-command-generated"></span><span id="make-command-card-generated"></span><span id="make-command-generated-tab"></span><span id="make-command-generated-panel"></span>

`--remove` deletes the command and both managed registrations. [Console Commands](/applications/commands#create-a-command) shows the generated code and wiring.

### `make:job`

<span id="make-job-card"></span><span id="make-job-usage-tab"></span><span id="make-job-usage-panel"></span>

```bash
forj make:job posts:count-words --queue posts
```

`--queue` (`-q`) selects the job definition's destination. The default is `default`.

<span id="make-job-files"></span><span id="make-job-card-files"></span><span id="make-job-files-tab"></span><span id="make-job-files-panel"></span>

| File | Change |
| --- | --- |
| `internal/posts/count_words_job.go` | Create the `CountWordsJob` definition, `CountWords` payload, and `HandleCountWords` handler. |
| `app/wire/inject_jobs_app.go` | Add `posts.CountWordsJob.Register(queueManager, posts.HandleCountWords)`. |

<span id="make-job-generated"></span><span id="make-job-card-generated"></span><span id="make-job-generated-tab"></span><span id="make-job-generated-panel"></span>

The job name is `posts:count-words`. The generator leaves customized files intact. `--remove` deletes the job file and its generated registration. Remove any custom sender providers and callers yourself. [Jobs](/async/jobs#implement-the-job) covers payloads, dispatch, handling, and tests. See [identifier compatibility](#naming-jobs) before regenerating older jobs.

### `make:queue`

<span id="make-queue-card"></span><span id="make-queue-usage-tab"></span><span id="make-queue-usage-panel"></span>

```bash
forj make:queue posts --workers 2
```

Without a name in an interactive terminal, the command opens the resource wizard. `--workers` sets worker allocation. `--name production-post-jobs` changes the backend name while the logical resource remains `posts`. `--env-file` selects the file to update and defaults to `.env`.

<span id="make-queue-files"></span><span id="make-queue-card-files"></span><span id="make-queue-files-tab"></span><span id="make-queue-files-panel"></span>

The command adds `QUEUE_POSTS_NAME=posts` and `QUEUE_POSTS_WORKERS=2` to `.env`. The next `forj build` or `forj generate --queue` regenerates `internal/resources/queues/accessors_gen.go`, including `Posts()`. No Wire file changes.

<span id="make-queue-generated"></span><span id="make-queue-card-generated"></span><span id="make-queue-generated-tab"></span><span id="make-queue-generated-panel"></span>

`--remove` deletes the queue's environment keys. Pass the same `--env-file` used for creation. Use [Queues](/async/queues#generate-a-named-queue) to dispatch to the new queue and [Jobs](/async/jobs#payload-and-dependencies) to implement the work.

### `make:schedule`

<span id="make-schedule-card"></span><span id="make-schedule-usage-tab"></span><span id="make-schedule-usage-panel"></span>

```bash
forj make:schedule reports:daily --every 24h
```

`--every` accepts a Go duration. The default starter interval is `1h`.

<span id="make-schedule-files"></span><span id="make-schedule-card-files"></span><span id="make-schedule-files-tab"></span><span id="make-schedule-files-panel"></span>

| File | Change |
| --- | --- |
| `internal/reports/daily_schedule.go` | Create `DailySchedule` with `Name`, `Interval`, and `Handle`. |
| `app/wire/inject_schedules_app.go` | Add the constructor and `AppSchedules` collection entry. |

<span id="make-schedule-generated"></span><span id="make-schedule-card-generated"></span><span id="make-schedule-generated-tab"></span><span id="make-schedule-generated-panel"></span>

`app/schedules.go` already calls `AppSchedules.Register`; the generator does not modify it. Registration uses each task's `Name`, `Interval`, and `Handle`. Manual fluent schedules can follow that call for cron or calendar rules.

`--remove` deletes the schedule and managed Wire entries. [Task Scheduling](/async/scheduler#generate-a-schedule) shows the task implementation and scheduler lifecycle.

### `make:policy`

With Authorization enabled, run `forj make:policy articles:edit` to create `internal/articles/edit_policy.go`. Use `--diff` or `--dry-run` to preview it. The maker preserves existing edits. Call the policy from the service that changes the record.

### `make:event`

<span id="make-event-card"></span><span id="make-event-usage-tab"></span><span id="make-event-usage-panel"></span>

```bash
forj make:event billing:invoice-paid
```

<span id="make-event-files"></span><span id="make-event-card-files"></span><span id="make-event-files-tab"></span><span id="make-event-files-panel"></span>

The command creates `internal/billing/invoice_paid_event.go` with `InvoicePaidEvent`, `InvoicePaidEventTopic = "billing.invoice-paid"`, and `Topic()`. Events are plain application types, so no Wire or registration file changes.

<span id="make-event-generated"></span><span id="make-event-card-generated"></span><span id="make-event-generated-tab"></span><span id="make-event-generated-panel"></span>

`--remove` deletes the type file but leaves application references. [Events](/async/events#add-the-payload) shows payloads and publishing. See [event naming](#naming-events) and the [older identifier warning](#naming-jobs) before regenerating published contracts.

### `make:subscriber`

<span id="make-subscriber-card"></span><span id="make-subscriber-usage-tab"></span><span id="make-subscriber-usage-panel"></span>

```bash
forj make:subscriber billing:invoice-paid --bus audit
```

Generate the matching event type first. `--bus` defaults to `default`. A named bus such as `audit` must be configured, for example with `EVENTS_AUDIT_DRIVER`.

<span id="make-subscriber-files"></span><span id="make-subscriber-card-files"></span><span id="make-subscriber-files-tab"></span><span id="make-subscriber-files-panel"></span>

| File | Change |
| --- | --- |
| `internal/billing/invoice_paid_subscriber.go` | Create the typed `InvoicePaidSubscriber.Handle` handler and constructor. |
| `app/wire/inject_subscribers_app.go` | Add the provider and subscription through `ProvideEventSubscribers`. |

<span id="make-subscriber-generated"></span><span id="make-subscriber-card-generated"></span><span id="make-subscriber-generated-tab"></span><span id="make-subscriber-generated-panel"></span>

The provider resolves `eventManager.Named("audit")`, returns an error if the bus is missing, and subscribes the handler before the event runtime starts. `--remove` deletes the subscriber, provider, and subscription block. Pass the same `--bus` used for creation.

[Event Subscribers](/async/event-subscribers#generate-a-subscriber) shows handler implementation, registration timing, and verification.

### `make:model`

<span id="make-model-card"></span><span id="make-model-usage-tab"></span><span id="make-model-usage-panel"></span>

```bash
forj make:model invoices --package billing
```

Use the exact name of a table on the App's default database connection. Run [migrations](/data/migrations) first. The command reads the schema and leaves the table unchanged.

<span id="make-model-files"></span><span id="make-model-card-files"></span><span id="make-model-files-tab"></span><span id="make-model-files-panel"></span>

The first run creates `Invoice` in `internal/billing/invoice.go`. GoForj ORM generates `InvoiceQuery` and typed column selectors in `internal/billing/queries_gen.go`. All models in the package share that file. Commit both files.

| Option | Behavior |
| --- | --- |
| `--package` (`-p`) | Select a package under `internal`. Models use this instead of `-d`. |
| `--output` | Set the output directory when `--package` is absent. The default is `./internal/models`. |
| `--encrypt` | Add encryption hooks for string fields when creating the model. |
| `--compress` | Add compression hooks for string fields when creating the model. |

For either hook, separate field or column names with commas. Run `go mod tidy` to resolve the hook imports.

If your Project uses GORM and `app/wire/inject_repositories_app.go`, follow the [ORM upgrade guide](https://github.com/goforj/goforj/blob/v0.58.0/docs/upgrades/orm.md) before regenerating models. The current command reads database foreign keys. It no longer accepts `--config` or reads `.db-relationships.yaml`.

<span id="make-model-generated"></span><span id="make-model-card-generated"></span><span id="make-model-generated-tab"></span><span id="make-model-generated-panel"></span>

When the schema changes, update the fields in `Invoice`, keep `//orm:columns` and `TableName`, then rerun the command to refresh the queries. Use `--diff` to preview the changes.

Run `forj make:model invoices --package billing --remove --dry-run` to preview removal. Move any extra declarations, including hooks, out of the model file before removing it. Without `--dry-run`, the command deletes the model file and refreshes the remaining queries. Removing the last model also removes `queries_gen.go`.

### `make:migration`

<span id="make-migration-card"></span><span id="make-migration-usage-tab"></span><span id="make-migration-usage-panel"></span>

```bash
forj make:migration create_posts
```

The maker writes one timestamped Go file for the selected App and connection. The default connection is `default`. To select another stream, run `forj admin make:migration create_posts --connection archive`.

<span id="make-migration-files"></span><span id="make-migration-card-files"></span><span id="make-migration-files-tab"></span><span id="make-migration-files-panel"></span>

The unqualified example writes this file. The timestamp uses UTC in `YYYY_MM_DD_HHMMSS` format.

```text
migrations/app/default/<timestamp>_create_posts.go
```

On first use, commit the new stream's `migration_stream_gen.go` and the updated `migrations/migration_catalog_gen.go`. Each later migration in that stream adds only its own Go file.

<span id="make-migration-generated"></span><span id="make-migration-card-generated"></span><span id="make-migration-generated-tab"></span><span id="make-migration-generated-panel"></span>

The file declares `CreatePosts` and registers it with `Migrations.Add(CreatePosts{})` in `init`. Edit `Up` and `Down` to describe the schema change and rollback. See [Create a Migration](/data/migrations#create-a-migration) for a working example.

Use `--remove --dry-run` to list matching migration files in the selected stream and `--remove` to delete them. Removal changes the source tree. Use `migrate:rollback` to reverse an applied migration, and keep files whose names are still recorded in a deployed database.

Projects on v0.45.5 generate `.up.sql` and `.down.sql` pairs. See [Upgrade Existing SQL Migrations](/data/migrations#upgrade-existing-sql-migrations) when moving those files to Go.

<span id="package-placement"></span>

## How Package Placement Works

Grouped names use leading segments for package placement and the final segment for the entry point. `reports:sync` creates `internal/reports/sync_cmd.go`; `reports:daily` creates `internal/reports/daily_schedule.go`. Controllers use the full grouped name as their package path.

### Bare commands

An ungrouped command such as `sync` creates `internal/cmd/sync_cmd.go`. A grouped command such as `reports:sync` belongs to `internal/reports`. Keep the operator-facing name short. Use `-d ./internal/billing/reports` for deeper placement without changing its exposed identity.

### Go package names

Package declarations use compact lowercase identifiers. `BillingPortal` becomes `billingportal`. Filenames can contain underscores.

<span id="common-mistakes"></span>

### Organize by package ownership

Colocate related entry points and services under their owning package, such as `internal/reports`. A controller, command, job, and schedule translate input and call application services. Services own workflows and receive dependencies through constructors. [Application Services](/applications/services) and [Wiring Recipes](/developer-tools/wiring-recipes) show this organization.

## Shared Options

### Previewing Generated Resources

Use `--dry-run` to list the files a resource generator would change. Use `--diff` to preview the source changes for creation. Neither writes the files. For example, run `forj make:command reports:sync --diff` to inspect the command and its registrations. For removal, use `--remove --dry-run` instead. These preview flags do not apply to `make:app`.

### Removing Generated Resources

Use `--remove` with the same name, package, connection, bus, output, and environment-file options used during creation. The resource generators support `--dry-run` to preview removal. `make:app` has its own conservative removal behavior and does not offer `--dry-run`.

Removal deletes the file at the conventional path even if you edited it, plus matching managed registration entries. Preserve application changes and inspect the preview first. Removal does not search for tests, manual references, or business code elsewhere. After removing a wired resource, run `forj build` to regenerate the graph and expose remaining dependencies.

### Opening Generated Files

Commands that generate source files print their paths. Pass `--open` (`-o`) to open a file in your editor. For a migration, the flag opens the first up file. Pass `--no-open` to override your editor-opening preference for one run.

| `FORJ_MAKE_OPEN` | Behavior |
| --- | --- |
| `never` (default) | Open only with explicit `--open` or `-o`. |
| `auto` | Open only in an interactive terminal outside CI. |
| `always` | Try to open after every successful run. |

Automatic opening stays quiet if no editor is found. Explicit `--open` or `always` prints a warning instead.

`FORJ_EDITOR` selects an editor command, such as `code --reuse-window --goto {location}` or `goland --line {line} {file}`. Placeholders are `{file}` for the absolute path, `{line}` for the line number, and `{location}` for `path:line`.

Without `FORJ_EDITOR`, detection checks terminal hints, running GUI editors, then `PATH`. It prefers an already-running editor. The editor preference is GoLand, Cursor, VS Code, Zed, then IntelliJ IDEA.

Projects with older generated maker files can set `FORJ_MAKE_OPEN=never` immediately. Refresh those files with GoForj v0.45.4 or later to pick up the default. [Upgrade notes](https://github.com/goforj/goforj/blob/v0.45.4/UPGRADING.md#editor-opening-is-opt-in)

### Output Overrides

`-d` controls the output directory and package for controllers, commands, jobs, schedules, events, and subscribers. It does not change the grouped runtime identity. Models use `--package` or `--output` instead.

| Command | Ungrouped default output |
| --- | --- |
| `make:controller` | `./internal` |
| `make:command` | `./internal/cmd` |
| `make:job` | `./internal/jobs` |
| `make:schedule` | `./internal/schedules` |
| `make:event`, `make:subscriber` | `./internal/events` |
| `make:model` | `./internal/models` |

## Ownership and Verification

### What Belongs to You

Generated files are application-owned starting points. You own business logic, constructor dependencies, route behavior, command parsing and output, job payloads, schedule intervals, event contracts, subscribers, migration SQL, model relationships, and repository options. Add service constructors to the appropriate provider set so Wire can pass dependencies explicitly.

### Verify

Run `forj build` after changing wiring. Use `forj route:list` to confirm controller registration. Run an App command with `forj <command>` or force App execution with `forj run <command>`. The linked feature guides cover behavior tests for each resource.

## Next Steps

Use [Wiring Recipes](/developer-tools/wiring-recipes) for provider changes and [CLI Reference](/reference/cli) for project commands and App execution. The command table above links to each feature workflow.

## Naming Conventions

Names appear in logs, metrics, inspects, queue state, route lists, environment variables, and Lighthouse. Choose stable, bounded, lowercase runtime identifiers. Go types, constructors, and accessors use Go naming conventions.

| Resource | Convention | Examples |
| --- | --- | --- |
| Commands and jobs | `category:action` | `reports:sync`, `emails:send` |
| Schedules | `category:cadence` or `category:action` | `reports:daily`, `sessions:cleanup` |
| Events | `domain.past-tense` | `users.created`, `billing.invoice-paid` |
| Routes | Resource paths with HTTP methods | `GET /api/v1/users/:id`, `POST /api/v1/reports` |
| Named resources | Bounded nouns | `profiles`, `uploads`, `critical`, `audit` |

<span id="naming-commands"></span>

Commands name operator actions. Use extra segments only when operators need them. Select deeper packages with `-d`.

<span id="naming-jobs"></span>

Jobs name units of work rather than queues or handler types. `posts:count-words` produces `CountWordsJob` with the name `posts:count-words`. Ungrouped names retain compact identities for compatibility, such as `SyncReports` becoming `syncreports`.

::: warning Regenerating older grouped resources
Older generators compacted grouped job and event names too. Regeneration now adopts the grouped identity documented here. Coordinate queued job names, subscriber topics, broker state, dashboards, and external publishers before replacing an older file.
:::

<span id="naming-schedules"></span>

Schedules use names that describe the action or cadence. Configure [overlap protection](/async/scheduler#production) when concurrent runs are unsafe.

<span id="naming-events"></span>

Events name facts that happened. `users:created` produces `CreatedEventTopic = "users.created"`. Grouped names use kebab-case within segments and dots between segments. Ungrouped names retain older compact topics. Review topic constants before publication and treat published topics as contracts. Use commands or jobs for imperative work such as `users:create`.

<span id="naming-routes"></span>

Routes name resources. Prefer `POST /api/v1/users` to `/api/v1/create-user`. Use bounded path parameter names such as `:id`, `:user_id`, or `:report_id`.

<span id="naming-resources"></span>

Named resource keys become environment variables and accessors: `CACHE_PROFILES_DRIVER` becomes `Caches().Profiles()`, `STORAGE_UPLOADS_DRIVER` becomes `Storage().Uploads()`, `QUEUE_CRITICAL_DRIVER` becomes `Queues().Critical()`, and `EVENTS_AUDIT_DRIVER` becomes `Events().Audit()`. See [Named Resources](/apps/named-resources).

<span id="naming-mistakes"></span>

Do not derive operational names from users, tenants, emails, request IDs, filenames, or payload values. Use the same name for the same behavior in code, metrics, and documentation. Keep published job identities and event topics stable.
