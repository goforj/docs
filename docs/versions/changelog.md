---
title: Changelog
description: GoForj framework and library release history, compiler requirements, and upgrade notes.
---

# Changelog

[Framework releases](#v0-60-0) · [Library versions and Go requirements](#library-release-lines) · [Drivers and helpers](#driver-and-test-hygiene) · [Upgrade guide](/getting-started/upgrading)

Upgrading a [public beta](/versions/#public-beta) Project? Read the entries between your installed version and your target. **Standalone** marks library updates released separately during that period. Check `go.mod` for the versions your App uses.

Jump to [v0.50](#v0-50-0), [v0.40](#v0-40-0), [v0.30](#v0-30-0), [v0.20](#v0-20-0), [v0.10](#v0-10-0) or the [first releases](#v0-1-x).

## v0.60.0

[2026-12-24 release](https://github.com/goforj/goforj/releases/tag/v0.60.0)

**See what a render is doing**

`forj render` shows the active phase while it works. When it finishes, dot leaders line up the file counts. Build timings use the same layout. On narrow terminals the dots give way to the values, and resource headings wrap to keep the App name visible.

<a href="/assets/releases/render.gif" target="_blank" rel="noopener">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="/assets/releases/render.png">
    <img src="/assets/releases/render.gif" width="1094" height="302" loading="lazy" alt="Before and after forj render. The new line shows each phase before reporting one file created and 114 skipped.">
  </picture>
</a>

**Scan migrations by database**

After you render and rebuild, `forj migrate` prints the App and connection once above the migrations for that target. In this run, both tables belong to the default connection. Select the image to replay the migration.

<a href="/assets/releases/migrate-apply.gif" target="_blank" rel="noopener"><img src="/assets/releases/migrate-apply.png" width="1497" height="482" loading="lazy" alt="The same two migrations before and after grouping. The new output shows the target once, lists orders and customers and reports two applied migrations."></a>

Redirected migration lines still identify their target. Check scripts that parse `make:migration`, `make:model` or `make:subscriber` output. [Compare the six CLI recordings](https://github.com/goforj/goforj/pull/444).

**ORM v0.6.0 · Read a SQL report into structs**

Database Projects move from [ORM v0.4.1 to v0.6.0](#orm). Suppose you need the most recent failed check for each monitor. With `RawAs`, a SQL alias maps the aggregate to a Go field. You can return the rows directly without a scan loop.

```go
type Failure struct {
    MonitorID int64
    CheckID   int64
}

func latestFailures(ctx context.Context, db orm.DB) ([]Failure, error) {
    const query = `SELECT monitor_id, MAX(id) AS check_id
        FROM checks WHERE status = ? GROUP BY monitor_id`
    return db.RawAs[Failure](ctx, query, "down")
}
```

This SQLite example assumes check IDs increase over time. For monitor 7 with failed checks 41 and 43, the result is one row with `MonitorID: 7` and `CheckID: 43`. With PostgreSQL, use `$1` for the placeholder.

**Transaction behavior.** Inside a transaction, ordinary `Raw` and `RawAs` calls now reuse it and save two database round trips. Calls with hooks still use a savepoint. Return query and scan errors from the callback. To recover and continue, [isolate the operation in a nested transaction](https://github.com/goforj/goforj/blob/v0.60.0/UPGRADING.md#review-raw-sql-in-transactions).

## v0.59.0

[2026-12-23 release](https://github.com/goforj/goforj/releases/tag/v0.59.0)

**Run the next command without rebuilding**

In the [Lantern comparison](https://github.com/goforj/goforj/pull/436), the median time for `forj lantern:resolve` fell from **2.21 seconds to 32 milliseconds**. Each version ran ten times after one warm-up on the same Apple Silicon machine with the same SQLite database.

On macOS and Linux, an unchanged App skips generation, API indexing and Go subprocesses. Try these commands in a Project with HTTP routes.

```bash
forj route:list
forj route:list
```

The second run reuses the executable if the build inputs still match. A current binary from `forj dev` works too. Edit a command description and run `forj` to see the updated help. Use `forj --help` for source discovery without a build.

**Console v0.8.0 · See which steps are still running**

When asset preparation and Wire run together, the [build line](https://github.com/goforj/goforj/pull/438) names both. Each step disappears as it finishes. Builds under 150 ms skip the loader. The [Console example](https://github.com/goforj/console/blob/v0.8.0/README.md#steploader) shows the same control with compile and test steps.

<a href="/assets/releases/steps.gif" target="_blank" rel="noopener">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="/assets/releases/steps.png">
    <img src="/assets/releases/steps.gif" width="916" height="102" loading="lazy" alt="A single Console line moves through Compile and Test, then reports Tests passed.">
  </picture>
</a>

For your own commands, use the [summary builder](#console) behind `forj resources:show`. The dots adjust to the terminal width. Here is the output at 40 columns.

```go
console.Summary().
    Row("Workers", 12).
    Row("Failed jobs", 0).
    Dotted().
    Print()
// Workers ............................. 12
// Failed jobs .......................... 0
```

**Authz v0.3.0 · Transfer a role in one transaction**

With [Authz and ormrbac](#authz), removing Alice's role and giving it to Bob can succeed or fail together. In an authorized service, use the revision you checked when approving the edit. The actor identifies who made the change in the audit history.

```go
roles := store.Scope("north").As(actor)
return roles.Apply(ctx, revision,
    rbac.Remove("alice", "reader"),
    rbac.Assign("bob", "reader"),
)
```

If another writer changes the revision, reload the assignments and check permissions again. Existing RBAC Projects can [update the dependencies](https://github.com/goforj/goforj/blob/v0.59.0/UPGRADING.md#update-authorization-dependencies) without another database migration.

**Standalone.** [ORM v0.5.0](#orm) added `RawAs`. Generated Projects still select v0.4.1 here. See the [report example in v0.60.0](#v0-60-0).

## v0.58.0

[2026-12-23 release](https://github.com/goforj/goforj/releases/tag/v0.58.0)

- Select `authorization` for policies and route permissions. Add `rbac` to store editable roles with GoForj ORM. [Test a permission](/security/authorization#test-a-permission) by transferring a role between two signed-in accounts.
- New Projects with Auth use `github.com/goforj/auth/authapp`. Rendering preserves an existing local Auth service. Follow the [Auth upgrade guide](https://github.com/goforj/goforj/blob/v0.58.0/UPGRADING.md#authentication-in-new-projects) before switching providers. Stop old writers before migrating. Pending password resets, email confirmations and OAuth callbacks become invalid.
- [Web v0.14.0](#web) discovers mounted controllers by import path. As a result, `forj build --api-index-strict` includes routes supplied by dependencies such as Auth.

## v0.57.0

[2026-12-20 release](https://github.com/goforj/goforj/releases/tag/v0.57.0)

Generated database Apps use [ORM v0.4.1](#orm). Use `ormtest` to insert fixtures and check the rows a query returns. Run one operation at a time on each transaction and pass the innermost session to helpers. Follow the [GORM migration guide](https://github.com/goforj/goforj/blob/v0.57.0/docs/upgrades/orm.md) before rendering an existing Project.

The CLI you invoke now runs every command, so pin its version in CI.

**Queue v0.8.1 · Check the job your App dispatched**

A count of one can still mean you queued the wrong invoice. In a Go test, use the job definition to read the typed payload without starting a worker.

```go
jobs := queue.NewFake()
invoice := queue.Define[int]("invoice").OnQueue("billing")
if err := invoice.Enqueue(t.Context(), jobs.Dispatcher(), 42); err != nil {
    t.Fatal(err)
}
if id := jobs.RequirePayload(t, invoice); id != 42 {
    t.Fatalf("invoice ID = %d, want 42", id)
}
```

`RequirePayload` fails the test if there is no matching job or more than one. You can also run a recorded handler on demand.

**More testing changes**

- With httpclient v0.6.0, check recorded requests and unused replies. Mail v0.4.1 checks accepted messages and Notification v0.2.1 lets tests script delivery outcomes.
- Events v0.5.2 copies mutable event fields so later edits leave earlier assertions intact.
- Cache v0.10.2 supports virtual time for expiration tests. Releasing an expired lock handle leaves its successor intact.

## v0.56.0

[2026-12-18 release](https://github.com/goforj/goforj/releases/tag/v0.56.0)

Atlas added migration guidance for foreign keys, composite indexes, defaults, named constraints and rollbacks.

**Standalone.** ORM v0.3.0 lets you inspect SQL for one query or log an entire session.

## v0.55.0

[2026-12-18 release](https://github.com/goforj/goforj/releases/tag/v0.55.0)

Atlas began selecting the CLI from the target Project's `go.mod`, even when the agent started in another directory. v0.57.0 changed this behavior.

**Standalone.** ORM v0.2.0 adds grouped reports and scoped writes for existing models. It requires Go 1.27.

## v0.54.0

[2026-12-15 release](https://github.com/goforj/goforj/releases/tag/v0.54.0)

- Vue, React, and templ + htmx starter kits can omit the sign-in UI while keeping Go Auth enabled. Use `forj new --frontend-auth off` to make that choice.
- Commands created by `forj make:command` now pass the command context to the logger with `c.logger.WithContext(ctx)`.

## v0.53.0

[2026-12-14 release](https://github.com/goforj/goforj/releases/tag/v0.53.0)

- Apps use `goforj.dev/otlp` to export traces and logs over HTTP/protobuf. If you use gRPC and adopt the new telemetry files, build with the `otlpgrpc` tag. See the [OTLP upgrade steps](https://github.com/goforj/goforj/blob/v0.53.0/UPGRADING.md#v0530).
- Resource creation and `auth:create-user` use Console prompts. Password entry stays hidden.
- Lighthouse embeds 823 KB less image data. Calls to `lighthouseui.ReadAsset` for `goforj-favicon.png` or `lighthouse-logo-1.png` now return an error that matches `fs.ErrNotExist`.

## v0.52.0

[2026-12-14 release](https://github.com/goforj/goforj/releases/tag/v0.52.0)

[`forj make:command` now generates a `Define` method](/applications/commands#bind-arguments-and-flags). Bind arguments and flags directly to Go fields and expose wired commands through `CommandList()`. Upgrade the CLI and the Project's `goforj.dev` module together. [Convert existing commands](https://github.com/goforj/goforj/blob/v0.52.0/docs/upgrades/commands.md) before rendering.

New Projects include Redis drivers alongside the local defaults. Cache, Events, Queue, Scheduler and Storage now use Redigo for Redis. If you already use Redis queues, [drain existing jobs before upgrading](https://github.com/goforj/goforj/blob/v0.52.0/UPGRADING.md#drain-existing-redis-queues-before-upgrading). Queue v0.8.0 workers cannot consume Asynq jobs.

**Command v0.4.0 · Keep the flag beside its default**

For a command with an integer `Workers` field, the same declaration supplies help, parsing and the fallback value. Shell completion looks up the selected command before loading suggestions.

```go
func (c *ImportCmd) Define(cmd *command.Command) {
    cmd.Name("users:import").Summary("Import users from a file")
    cmd.Flag(&c.Workers).Default(4).Short('w').Env("IMPORT_WORKERS")
}
```

**Cache v0.10.1 · Share a cache miss**

Reuse one cache across requests. If several requests miss the same key in this process, one calls `loadName` and the others share the result.

```go
users := cache.NewMemory().WithCoalescing()
name, err := users.Remember[string](ctx, "user:42", time.Minute, loadName)
```

Here `loadName` has the signature `func() (string, error)`.

**Redis connections.** For Events v0.5.0 and Scheduler v2.6.0, use Redigo pools when supplying your own Redis connections. Storage v0.21.0 keeps existing Redis object hashes and directory indexes.

## v0.51.0

[2026-12-13 release](https://github.com/goforj/goforj/releases/tag/v0.51.0)

New Projects default to an in-memory cache, in-process events, and a worker pool. Existing Projects keep their driver selections.

Scheduler v2.5.0 keeps go-redis out of default builds. Web v0.13.0 adds opt-in htmx request helpers on `web.Context`.

**Web v0.13.0 · Return just the list that changed**

In a handler with a `web.Context` named `r`, check the htmx target before choosing a template. A regular visit or a history restore gets the full page.

```go
if r.IsHTMXTarget("post-list") {
    return render(r, postList(posts))
}
return render(r, postsPage(posts))
```

## v0.50.0

[2026-12-13 release](https://github.com/goforj/goforj/releases/tag/v0.50.0)

GoForj adopts [httpclient v0.5.0](/httpclient), which uses Go's `net/http` and has no external dependencies. A measured CLI and API app with SQLite compiled 95 fewer packages after the update. The monitoring demo keeps `req` as a direct dependency for its Chrome profile and HTTP/1 fallback.

Existing v0.4.0 callers must move constructor and request options onto derived client methods. `HTTP_TRACE` no longer enables dumps. Review redirect and retry behavior, then use `Trace(&timing)` and `DumpTo(writer)` for explicit diagnostics. The Go requirement stays at 1.27. See the [HTTP Client guide](/applications/http-clients) and [library migration guide](https://github.com/goforj/httpclient/blob/v0.5.0/docs/migration/from-v0.4.md).

Run `forj render` with the upgraded CLI to refresh the health command. Update Project-owned clients and tests, then run `go mod tidy`, `go test ./...`, and `forj build` from the Project root.

**Standalone.** ORM v0.1.0 introduced model queries over an existing `database/sql` pool. Generated database Apps still used GORM.

**httpclient v0.5.0 · Decode the response at the call site**

With a client created by `httpclient.New()`, the type argument tells `Get` which Go value to return. This example expects a JSON object with a numeric `id`.

```go
type Order struct {
    ID int64 `json:"id"`
}

order, err := client.Get[Order](ctx, baseURL+"/orders/42")
```

## v0.49.0

[2026-12-13 release](https://github.com/goforj/goforj/releases/tag/v0.49.0)

GoForj v0.49.0 uses [GoForj SQLite](/sqlite) for generated GORM connections and database backups. In a CLI and web API app on an Apple M4 Max, compiling and linking took 3.11 seconds instead of 4.73 seconds with SQLite uncached. Warm builds took about 0.9 seconds with either driver.

Run `forj render` after upgrading to refresh generated imports. Keep your existing SQLite files and connection settings. The [upgrade notes](https://github.com/goforj/goforj/blob/v0.49.0/UPGRADING.md#v0490) cover Project-owned database code.

**Libraries.** Console v0.7.0 adds optional text labels to messages. This includes the validated prompts, task progress and status summaries introduced in v0.6.0.

### CLI and development workflow

- Inspect configured resources without starting the App using `forj resources:list` and `forj resources:show`. Both commands support `--json`.
- Project help and shell completion discover registered commands from source. Use `forj render --verbose` to see file counts or `--timings` for durations.
- `forj dev` starts Docker Compose alongside the App build. Optional services can finish starting after the App launches.

## v0.48.1

[2026-12-13 release](https://github.com/goforj/goforj/releases/tag/v0.48.1)

GoForj v0.48.1 starts Docker Compose services while `forj dev` builds the App. A source edit during startup can trigger a rebuild before the App launches. Custom setup tasks keep their configured order.

Lighthouse now logs a warning after three failed reconnect rounds. Rejected requests still return HTTP 401 and count toward HTTP metrics. Regenerate the HTTP and logger templates to pick up the logging change in an existing Project.

## v0.48.0

[2026-12-13 release](https://github.com/goforj/goforj/releases/tag/v0.48.0)

GoForj v0.48.0 generates typed queue jobs and uses Env v3 and Crypt v2.

**Libraries.** Web v0.12.0 adds typed path and query helpers and an in-process client for HTTP tests. Wire v1.4.0 accepts methods on package variables as providers, so a job definition can supply its own sender.

### Typed Queue Jobs

`forj make:job` generates a typed payload, a definition, and one handler registration. Services and schedules can share a `queue.Sender[T]` through Wire. Existing message handlers can stay registered. [Upgrade Queue to v0.7.0 and Wire to v1.4.0](https://github.com/goforj/goforj/blob/v0.48.0/UPGRADING.md#typed-queue-jobs) before regenerating bindings. [Count Words in a Blog Post](/async/post-job)

For example, declare the job once in the billing package. Give workers and callers the same job name and payload type.

```go
type SendInvoice struct {
    InvoiceID int64 `json:"invoice_id"`
}

var SendInvoiceJob = queue.Define[SendInvoice]("billing:send-invoice").
    Retry(3).
    Timeout(time.Minute)
```

In a service with a queue named `q`, send a typed payload.

```go
send := SendInvoiceJob.Sender(q)
return send(ctx, SendInvoice{InvoiceID: 42})
```

### Cache, Feature and Search

Cache v0.8.0 creates an isolated cache with `cache.NewMemory()`. Feature v0.3.0 evaluates ordered rules against a shared revision. Search v0.3.0 adds reusable queries and `UpsertAndWait` for tests that read a document immediately after indexing.

**Feature v0.3.0 · Test a rollout in memory**

Enable the checkout for Pro customers and keep it off by default. The target supplies the same plan attribute you would read from a tenant.

```go
flags, err := feature.NewMemory(ctx, map[string]feature.Flag{
    "checkout": feature.Default(false).When("plan", "pro", true),
})
if err != nil {
    return err
}
target := feature.Target{
    Key:        "tenant:acme",
    Attributes: map[string]any{"plan": "pro"},
}
fmt.Println(flags.For(target).Enabled(ctx, "checkout"))
// true
```

Test [cache hits](/data/cache-patterns#check-a-cache-hit-in-a-test) and [flag rules](/applications/feature-flags#test-a-targeted-rollout) in memory. Use [typed search](/applications/search#provision-and-query-the-index) to index and query blog posts through the App's existing manager.

### Settings and encrypted fields

Read a port with `env.Get("PORT", 8080)` and a required value with `env.MustGet[string]("TOKEN")`. [Env](/env) infers the return type from the default. Use [Crypt](/security/encryption) to decrypt a post draft with `crypt.Decrypt[string](token)`.

## v0.47.13

[2026-12-12 release](https://github.com/goforj/goforj/releases/tag/v0.47.13)

GoForj v0.47.13 cleans up temporary binaries when a legacy `forj dev` watcher exits. A later launch of the same App removes abandoned copies while preserving binaries in use and the macOS warm-start cache.

## v0.47.12

[2026-12-12 release](https://github.com/goforj/goforj/releases/tag/v0.47.12)

**How soon can you open the App?**

`forj dev` overlaps more of the Go build, frontend startup and database setup. [PR #380](https://github.com/goforj/goforj/pull/380) measured the median time to the first HTTP 200 across four warm starts per CLI on an M4 Max.

| Project | Before | v0.47.12 |
| --- | ---: | ---: |
| SQLite API | 629 ms | 280 ms |
| Vue | 1,277 ms | 573 ms |
| React | 1,046 ms | 618 ms |

The Vue and React runs waited for both the Go App and Vite. First runs still need to install dependencies and initialize the database.

## v0.47.11

[2026-12-12 release](https://github.com/goforj/goforj/releases/tag/v0.47.11)

Choose a Full Stack, Web App, API, CLI or Custom preset in `forj new`. Press Space to change individual components.

With `dev.down_on_exit` enabled, Ctrl+C stops generated Compose services and keeps containers and networks for reuse. Use `forj down` to remove them.

## v0.47.10

[2026-12-12 release](https://github.com/goforj/goforj/releases/tag/v0.47.10)

Project creation installs frontend dependencies while Go generation runs. Starter builds can overlap Docker Compose startup.

Web v0.11.2 closes unused HTTP connections during graceful shutdown.

## v0.47.9

[2026-12-12 release](https://github.com/goforj/goforj/releases/tag/v0.47.9)

Unchanged Vite Projects reuse installed packages and embedded assets. Lighthouse added support for named queue drivers.

## v0.47.8

[2026-12-12 release](https://github.com/goforj/goforj/releases/tag/v0.47.8)

Development startup groups the frontend and Go App URLs together.

## v0.47.7

[2026-12-12 release](https://github.com/goforj/goforj/releases/tag/v0.47.7)

Generated frontends use `import.meta.dirname` and explicit TypeScript extensions for Vite's native config loader.

## v0.47.6

[2026-12-12 release](https://github.com/goforj/goforj/releases/tag/v0.47.6)

On macOS, CLI builds with cgo use native file events. Lighthouse editor links no longer pull in the Go type checker.

Web v0.11.1 lets API index writes overlap. Wire v1.3.2 reuses generated code after edits to dependency function bodies. A changed provider signature still triggers generation.

**Standalone.** Authz v0.2.0 supports cached permission lookups. Console v0.6.0 adds validated prompts. The new httpclient v0.5.0 uses Go's standard HTTP client. GoForj adopts it in [v0.50.0](#v0-50-0).

## v0.47.5

[2026-12-11 release](https://github.com/goforj/goforj/releases/tag/v0.47.5)

**Smaller App binaries.** Removing the CLI's Project templates cut the [sample SQLite API binary](https://github.com/goforj/goforj/pull/358) from 59.8 MiB to 47.6 MiB on macOS arm64. Lighthouse and OpenAPI assets stay embedded.

## v0.47.4

[2026-12-11 release](https://github.com/goforj/goforj/releases/tag/v0.47.4)

With [Web v0.11.0](#web), warm builds update affected API contracts and verify the index and embedded OpenAPI document.

## v0.47.3

[2026-12-11 release](https://github.com/goforj/goforj/releases/tag/v0.47.3)

Generated Apps use the v0.20.1 Storage patches for S3, Redis, rclone and test helpers.

The S3 driver updates the AWS S3 client to v1.117.1. The Redis driver updates its client to v9.24.1. The rclone driver and test helpers update provider and test server dependencies.

## v0.47.2

[2026-12-11 release](https://github.com/goforj/goforj/releases/tag/v0.47.2)

Scheduler v2.4.1 fixes the imports used to generate examples and updates Lip Gloss. The React and Vue starter kits use Lucide 1.87.0, and the Vue templates and Lighthouse use Vue 3.5.47.

## v0.47.1

[2026-12-11 release](https://github.com/goforj/goforj/releases/tag/v0.47.1)

New Apps use `goforj.dev/cli/help`. Existing `goforj.dev/clihelp` imports and custom formatters still work.

## v0.47.0

[2026-12-11 release](https://github.com/goforj/goforj/releases/tag/v0.47.0)

The framework module moved to `goforj.dev` and the CLI to `goforj.dev/forj`. [Update imports and module requirements](https://github.com/goforj/goforj/blob/v0.47.0/UPGRADING.md#v0470) before rendering. Wire stays at `github.com/goforj/wire`.

Validation v0.5.0 shares field rules between Go models and JSON. Web v0.10.1 keeps conditional fields out of the required list in OpenAPI and describes selected timestamp fields.

Scheduler v2.4.0 adopts context-first Cache calls. In httpclient v0.4.0, call HTTP methods on a client instance. The package-level verb functions were removed in v0.3.0.

## v0.46.1

[2026-12-10 release](https://github.com/goforj/goforj/releases/tag/v0.46.1)

Atlas now follows generated resource packages, HTTP test helpers and field-first JSON binding. Evaluations check SQLite migrations and transaction rollback.

**Standalone.** The first-party libraries began moving to `goforj.dev` imports. Collection v4.1.0, Process v0.6.0, Secret v0.2.0 and Workflow v0.2.0 use the new paths. Projects on this framework version can keep their GitHub imports.

## v0.46.0

[2026-12-10 release](https://github.com/goforj/goforj/releases/tag/v0.46.0)

With [Web v0.9.0](#web) and [Validation v0.3.0](#validation), Web API handlers can validate writable fields and receive a populated model with `web.BindValid`. The release also adds typed Go migrations, shared repository transactions, and an embedded OpenAPI reference. Database-backed Projects must translate their SQL migrations before the first render. [Save a post](/data/save-posts#save-the-title-and-body) · [Upgrade guide](https://github.com/goforj/goforj/blob/v0.46.0/UPGRADING.md)

Console v0.4.0 includes runtime selection of output modes. Execx v1.2.2 marks the package deprecated. Existing calls still work. Use [Process](#process) for new subprocess code.

**Standalone.** httpclient v0.4.0 moved to `goforj.dev/httpclient`.

**Web v0.9.0 · Choose which fields a client may write**

A post has an ID and a title, but only the title belongs in a create request. With Validation v0.3.0, define that rule once and use it in the handler.

```go
type Post struct {
    ID    int    `json:"id"`
    Title string `json:"title"`
}

var createPost = input.Define(func(p *Post, rules *input.Rules) {
    rules.Field(&p.Title).NotBlank()
})
```

In the handler, `post, err := web.BindValid(ctx, createPost)` returns the populated model or an error. Handle the error before saving. The client cannot set `ID` through this binding.

## v0.45.6

[2026-12-10 release](https://github.com/goforj/goforj/releases/tag/v0.45.6)

Install the CLI with `go install goforj.dev/forj@latest`. The existing GitHub install path builds the same command. [Install guide](/forj)

**Standalone.** Cache v0.6.1 updates OpenTelemetry Trace in its tooling modules.

## v0.45.5

[2026-12-08 release](https://github.com/goforj/goforj/releases/tag/v0.45.5)

New projects use `internal/resources` and omit `resource_layout` from `.goforj.yml`. Existing settings still work. Use `forj resources:migrate --diff` to preview changes before applying them. [Upgrade notes](https://github.com/goforj/goforj/blob/v0.45.5/UPGRADING.md#resource-layout-settings)

**Standalone.** Process v0.5.0 simplifies fake responses and assertions in `processtest`.

## v0.45.4

[2026-12-07 release](https://github.com/goforj/goforj/releases/tag/v0.45.4)

File-generating `make:*` commands open an editor on request. Use `--open` for one run or set `FORJ_MAKE_OPEN=auto` for interactive sessions outside CI. Refresh the generated maker files to pick up the new default. [Upgrade notes](https://github.com/goforj/goforj/blob/v0.45.4/UPGRADING.md#editor-opening-is-opt-in)

## v0.45.3

[2026-12-07 release](https://github.com/goforj/goforj/releases/tag/v0.45.3)

New model repositories take the caller's context on reads, writes, and `Builder`. Refresh the Project's model template before generating new repositories. Existing repositories keep their signatures until you update them and their callers. [Upgrade notes](https://github.com/goforj/goforj/blob/v0.45.3/UPGRADING.md#model-repository-methods-take-context)

**Standalone.** Queue v0.5.1 corrects how Redis enqueue replies are matched to submitted jobs.

## v0.45.2

[2026-12-07 release](https://github.com/goforj/goforj/releases/tag/v0.45.2)

GoForj lowers the cost of warm HTTP, Events, Cache, Storage, and Scheduler metrics and updates its Metrics dependency to v0.2.1. Run `forj render` from an existing v0.45.x Project and rebuild its Apps to pick up the changes. [Benchmark results](/observability#telemetry-overhead)

**Standalone.** Workflow v0.1.0 records named steps for long-running approvals and reminders. Its v0.1.1 adapter supports context-first dispatch with Queue v0.5.0.

## v0.45.1

[2026-12-06 release](https://github.com/goforj/goforj/releases/tag/v0.45.1)

Cache and Storage reuse counters and latency histograms for repeated operations. [Queue v0.5.0](#queue) removes workflow registration, chains and batches. Temporal still runs individual jobs. Finish existing chains and batches on v0.4.1 before replacing workers.

## v0.45.0

[2026-12-06 release](https://github.com/goforj/goforj/releases/tag/v0.45.0)

Requires Go 1.27 or newer.

### Internal resource packages

New Projects generate configured resource packages under `internal/resources/`. The configured event bus uses `internal/resources/eventbus`. Domain events can stay with the application code that owns them.

Existing Projects with the flat layout must migrate before building or regenerating with v0.45.0. Preview the source changes with `forj resources:migrate --diff` before applying them. [Upgrade notes](https://github.com/goforj/goforj/blob/v0.45.0/UPGRADING.md#internal-resource-packages)

## v0.44.1

[2026-12-05 release](https://github.com/goforj/goforj/releases/tag/v0.44.1)

GoForj adopts Web v0.8.0. Render to refresh framework-owned HTTP files. In application-owned code, update `github.com/goforj/web/webmiddleware` imports to `github.com/goforj/web/middleware` and use the `middleware` qualifier.

## v0.44.0

[2026-12-05 release](https://github.com/goforj/goforj/releases/tag/v0.44.0)

Supported Web API Apps generate an `app.New(t)` helper for in-process HTTP tests. Each test gets its own cookie jar, and SQLite Apps run migrations in a temporary database.

**Catch a response that no longer matches the API**

Web v0.7.0 adds `webtest.NewOpenAPIContract` to check real responses against your schema. In CI, build the route index in strict mode and validate the generated document before running the App's tests.

```bash
forj build:api-index --strict
forj openapi:validate
```

[Upgrade notes](https://github.com/goforj/goforj/blob/v0.44.0/UPGRADING.md)

## v0.43.1

[2026-12-05 release](https://github.com/goforj/goforj/releases/tag/v0.43.1)

Renders preserve standalone commands under `cmd/`. Render plans report customized App launchers, and rendering or App removal stops before changing them. [Upgrade notes](https://github.com/goforj/goforj/blob/v0.43.1/UPGRADING.md)

Storage v0.19.1 supports signed requests, streaming transfers and bounded reads. S3 directory listings now fail if the response is incomplete. Execx v1.2.0 fixes pipelines that could hang when a downstream command stopped early.

**Storage v0.19.1 · Bound a file read**

For a CSV importer that keeps the report in memory, cap the read at 8 MiB. A larger file returns `storage.ErrTooLarge` without a partial report.

```go
data, err := storage.GetWithLimit(ctx, disk, "reports/annual.csv", 8<<20)
```

## v0.43.0

[2026-12-05 release](https://github.com/goforj/goforj/releases/tag/v0.43.0)

Typed HTTP handlers, job handlers, and commands can access the resources configured for the App that runs them.

- Cache v0.6.0, Events v0.3.0, and Queue v0.4.1 take the caller's context directly. Update application-owned calls and custom event transports after regenerating.
- Queue dispatch preserves producer-to-worker traces and uses legacy job envelopes during the upgrade. Replace old SQL workers before starting new ones.
- Requires Go 1.27 or newer. Review `forj render --plan` before regenerating and rebuilding an existing Project.

**Standalone.** Process v0.4.0 adds execution limits and helpers for testing subprocesses. Storage v0.19.1 fixes incomplete S3 listings.

[Upgrade notes](https://github.com/goforj/goforj/blob/v0.43.0/UPGRADING.md)

## v0.42.2

[2026-12-04 release](https://github.com/goforj/goforj/releases/tag/v0.42.2)

This release updates Lighthouse.

- The active sidebar link has a straight accent rail and square leading corners in both themes.
- Lighthouse enforces preview and download size limits while reading files from storage.
- Upgrade the CLI, then run `forj render` and `forj build` to update Lighthouse in an existing App.

**Standalone.** Storage v0.18.0 extends bounded reads across drivers and keeps eligible large S3 copies on the provider.

## v0.42.1

[2026-12-04 release](https://github.com/goforj/goforj/releases/tag/v0.42.1)

This release improves the local Grafana stack.

- vmagent uses a writable directory for its remote-write queue.
- Logs Overview can query all named services in Loki.
- Mail failure rates show 0% when all recorded sends succeed.
- New Projects include an upgrade skill for coding agents and link to the upgrade guide in the README.

**Standalone.** Process v0.3.0 adds bounded command groups and scoped background work.

[Upgrade guide](/getting-started/upgrading)

## v0.42.0

[2026-12-04 release](https://github.com/goforj/goforj/releases/tag/v0.42.0)

Lighthouse has a redesigned dashboard and request inspector in light and dark mode.

- The request inspector puts duration, status, and trace identifiers alongside the event timeline. The Request and Response tabs show captured HTTP data.
- GoForj requires Go 1.27 or newer. Generated health checks and demo monitoring use [httpclient v0.2.0](#httpclient). Requests take a context first, so canceling a check also interrupts retry delays.
- After upgrading the CLI, run `forj render` and `forj build` to update an existing App.

GoDump v1.10.0 can hide field types and redact fields by serialization tag. Default dump output stays the same.

**Standalone.** Storage v0.16.0 through v0.17.1 add signed requests, GCS cursors and streaming cloud writes. Process v0.2.0 adds reusable runners. The old GitHub module retracts its unintended v1 versions. In httpclient v0.3.0, HTTP verbs are methods on a client.

[Upgrade notes](https://github.com/goforj/goforj/blob/v0.42.0/UPGRADING.md)

**GoDump v1.10.0 · Hide fields excluded from JSON**

For a struct with a credential field tagged `json:"-"`, tell the dumper to respect the tag. The field name stays visible while the value is redacted.

```go
d := godump.NewDumper(godump.WithRedactTags("json"))
d.Dump(account)
```

## v0.41.0

[2026-12-03 release](https://github.com/goforj/goforj/releases/tag/v0.41.0)

Storage v0.15.0 adds S3 cursors and includes streaming reads and read limits. Pass a context to disk operations and close disks after use. Custom disks must implement `Close`.

- Lighthouse loads S3 folders one page at a time. The S3 filter searches the entries already loaded. Disks without cursor support keep numbered pages and folder-wide filtering.
- Regenerate and rebuild existing Apps to pick up the Storage providers and Lighthouse updates. If your app pins Storage modules directly, upgrade those pins together and follow the [Storage upgrade guide](https://github.com/goforj/storage/blob/v0.15.0/README.md#upgrading-to-v013).
- Requires Go 1.26 or newer.

**Standalone.** [Process v0.1.0](#process) succeeds Execx for new subprocess integrations. [httpclient v0.2.0](#httpclient) succeeds HTTPX and supports cancellable retries. Existing Execx and HTTPX callers can migrate separately.

[Upgrade notes](https://github.com/goforj/goforj/blob/v0.41.0/UPGRADING.md) · [Changes since v0.40.0](https://github.com/goforj/goforj/compare/v0.40.0...v0.41.0)

## v0.40.0

[2026-12-02 release](https://github.com/goforj/goforj/releases/tag/v0.40.0)

This release adds [`APP_TZ`](/reference/env-vars#app-timezone) for the app and generated local Compose services.

- New projects leave `APP_TZ` blank. When it is blank, the runtime falls back to the existing `TZ` setting, then to UTC. Database sessions and automatic persistence continue to use UTC.
- This release supports `CRON_TZ` as a scheduler-only override. Cron expressions support a per-expression `CRON_TZ=` directive and retain support for the legacy `TZ=` directive.
- The app generator now pins Scheduler v2.3.0, which uses the same timezone for cron triggers and calendar filters. If you use distributed Scheduler locks, read the [upgrade guide](https://github.com/goforj/scheduler/blob/v2.3.0/README.md#upgrading).
- The minimum Go version remains 1.26.

**Standalone.** Secret v0.1.0 separates secret lookup from provider code. Storage v0.12.0 adds Azure Blob, SMB, Google Drive, OneDrive, SharePoint and WebDAV. Console v0.4.0 requires Go 1.26.

Mail v0.3.2 adds driver benchmarks. For Metrics v0.2.0, check consumers of histogram sums. They now receive `float64` values.

[Changes since v0.39.2](https://github.com/goforj/goforj/compare/v0.39.2...v0.40.0)

**Schedule jobs in local time**

Keep the App on UTC and run the scheduler on Chicago time. With these settings in `.env`, a daily 9 a.m. cron job follows local daylight saving changes.

```dotenv
APP_TZ=UTC
CRON_TZ=America/Chicago
```

## v0.39.2

[2026-12-01 release](https://github.com/goforj/goforj/releases/tag/v0.39.2)

This maintenance release refreshes framework and generated frontend dependencies while retaining Go 1.26 support.

- Updates terminal UI, database, compression, local service testing, and AWS dependencies, including generated projects and renderwarm pins.
- Fixes frontend dependency advisories and rebuilds Lighthouse, demo, Gopher Eats, and starter assets.
- Updates pinned GitHub Actions. No configuration or persisted-data migration is required.

**Standalone.** Storage v0.7.0 through v0.11.1 preserve S3 copy metadata, stream remote copies and consolidate driver constructors. Enable local `BufferedWrites` only for data you can rebuild.

Cache v0.5.0 scopes SQL flushes to the configured prefix. Events v0.2.3 and Web v0.6.6 update OpenTelemetry Trace and Gorilla WebSocket respectively.

[Changes since v0.39.1](https://github.com/goforj/goforj/compare/v0.39.1...v0.39.2)

## v0.39.1

[2026-11-27 release](https://github.com/goforj/goforj/releases/tag/v0.39.1)

- Updated Atlas guidance for enabling Feature Flags, Search, and Notifications in existing Apps. Run `forj atlas:update` to refresh installed guidance.
- Moved Search provisioning into a standalone tool that survives rerendering. The new-project wizard now preselects Feature Flags, Search, and Notifications.
- Made Gopher Eats start a local NATS broker when no external broker is configured and shortened the OpenTelemetry environment template for new Projects.

Atlas v0.4.14 distinguishes Teams recipients from email addresses.

**Standalone.** Storage v0.6.2 updates remote storage dependencies and OpenTelemetry.

## v0.39.0

[2026-11-26 release](https://github.com/goforj/goforj/releases/tag/v0.39.0)

- Added named senders and indexes with App-managed cleanup. Notification v0.1.0 shares one sender interface across chat, email, SMS and push. Search v0.1.1 supports embedded and remote indexes and speeds up SQL queries.
- Kept search schemas explicit, provisioning separate from startup, and notification sends synchronous without implicit retries or fallback.
- Preserved existing resource configuration and the Go 1.26 minimum.

**Keep the first search index local**

For an App with Search enabled and a `catalog` index in `SearchDefinitions()`, set these values in `.env` to store the index on disk with Bleve.

```dotenv
SEARCH_DRIVER=bleve
SEARCH_CATALOG_PATH=storage/search/catalog
```

Run `forj generate --search` to refresh the typed accessor. Use `searches.Catalog()` to select the index in application code.

## v0.38.0

[2026-11-26 release](https://github.com/goforj/goforj/releases/tag/v0.38.0)

- Feature v0.1.1 provides typed flags, tenant targeting and live file refresh. File sources avoid blocking when a configured path points to a named pipe.
- Hardened WebSocket client masking with cryptographic randomness.
- Preserved existing Projects and the Go 1.26 minimum; the default memory evaluator needs no file or background worker.

**Standalone.** Execx v1.2.0 fixes stalled pipelines after cancellation. Str v3.0.1 prevents overflow for large `Excerpt` radii.

## v0.37.0

[2026-11-12 release](https://github.com/goforj/goforj/releases/tag/v0.37.0)

- Added Gopher Eats, a runnable Vue example spanning three independent apps, queue retries, and service events.
- Added local Tempo, Loki, and Alloy configuration for Projects with Grafana, Observability, and Docker, including cross-service traces and contextual logs.
- Added experimental read-only upgrade inspection with `forj render --plan`.
- Preserved Go 1.26 support and existing `.env` files. Redis event deployments should upgrade subscribers before enabling publisher context propagation.

Events and Queue v0.2.2 carry trace context across service and worker boundaries. A subscriber or job handler can now appear in the same trace as the request that initiated the work.

**Standalone.** Notification v0.1.0 introduces a common sender across channels. Validation v0.2.0 checks exact decimal values, scale and allowed currencies.

[Upgrade notes](https://github.com/goforj/goforj/blob/v0.37.0/UPGRADING.md)

**Follow an order through three Apps**

From a parent directory, create the Gopher Eats example in a new folder. Start the development services, order a pizza and burn the first attempt in the kitchen. Follow the retry in the trace to see how one order moves between the storefront, kitchen and delivery Apps.

```bash
forj new --no-interaction \
  --name="Gopher Eats" --module=example.com/gophereats \
  --path=./gopher-eats --components=cli \
  --starter-kit=none --atlas=skip --example=gopher_eats
cd gopher-eats
forj dev
```

**Preview a render**

Run this in the Project root to inspect the proposed changes before writing files. The JSON form lets a review tool read the same plan.

```bash
forj render --plan --json
```

## v0.36.0

[2026-11-10 release](https://github.com/goforj/goforj/releases/tag/v0.36.0)

- Added OpenTelemetry tracing with optional OTLP export, HTTP context propagation, and correlated Lighthouse timelines.
- Kept framework-captured request bodies, raw SQL, cache keys, and job payloads local to Lighthouse.
- Preserved Go 1.26 support. Existing apps retain their `.env` files and can enable export with a collector endpoint after reviewing the upgrade notes.

**Standalone.** Search v0.1.1 supports embedded and remote indexes. Queue v0.3.0 adds Temporal execution and requires Go 1.27. That requirement applies to the standalone Queue upgrade.

[Upgrade notes](https://github.com/goforj/goforj/blob/v0.36.0/UPGRADING.md)

Check `SCHEDULER_SUBPROCESS_SHUTDOWN_TIMEOUT` in older Projects. [Review the previous 90-second default](https://github.com/goforj/goforj/blob/v0.60.0/UPGRADING.md#scheduler-subprocess-shutdown) before inheriting the App shutdown limit.

## v0.35.5

[2026-11-02 release](https://github.com/goforj/goforj/releases/tag/v0.35.5)

Fixed concurrent stderr access in Atlas MCP readiness diagnostics. This release includes the dependency updates in [v0.35.4](#v0-35-4) and retains Go 1.26 support.

## v0.35.4

[2026-11-01 source](https://github.com/goforj/goforj/commits/v0.35.4)

Wire v1.3.1 preserves cgo constructors during fresh and cached discovery. Storage v0.6.1 and the Cache v0.4.3 drivers update backend dependencies. Web v0.6.5 updates Echo and Go JOSE. If you use the Prometheus query client directly, [review its API changes](#web).

## v0.35.3

[2026-10-25 release](https://github.com/goforj/goforj/releases/tag/v0.35.3)

- Added matching light/dark favicons and Apple touch icons to Vue, React, and templ + htmx starter kits. Favicons follow the saved theme or the system theme.

## v0.35.2

[2026-10-25 release](https://github.com/goforj/goforj/releases/tag/v0.35.2)

- Aligned the React and templ + htmx starter logos with Vue, centered login branding, and updated Zod to address its security advisory.

**Standalone.** Wire v1.3.1 keeps cgo constructors visible during provider discovery, including when reusing a cache.

## v0.35.1

[2026-10-20 release](https://github.com/goforj/goforj/releases/tag/v0.35.1)

- Fixed first-boot MySQL and MariaDB development database preparation by waiting for the authenticated permanent server before provisioning.
- Preserved the existing preparation budget, custom hooks, and configuration. Existing projects do not need to be regenerated for this CLI fix.

## v0.35.0

[2026-10-20 release](https://github.com/goforj/goforj/releases/tag/v0.35.0)

Run `forj render --only openapi` to migrate the OpenAPI files without a full render.

## v0.34.1

[2026-10-20 release](https://github.com/goforj/goforj/releases/tag/v0.34.1)

The CLI checks MySQL and PostgreSQL readiness once per service. Custom `dev.pre` commands still run.

## v0.34.0

[2026-10-19 release](https://github.com/goforj/goforj/releases/tag/v0.34.0)

Setup tools can discover Project options with `forj new --schema` and create a Project with `forj new --no-interaction`.

## v0.33.1

[2026-10-19 release](https://github.com/goforj/goforj/releases/tag/v0.33.1)

Removed duplicate resource summaries from embedded development output.

## v0.33.0

[2026-10-19 release](https://github.com/goforj/goforj/releases/tag/v0.33.0)

Development tools can read startup steps, timings and results from an optional JSON Lines file. Check `project:describe --json` for `dev-startup-progress.v1`.

## v0.32.0

[2026-10-18 release](https://github.com/goforj/goforj/releases/tag/v0.32.0)

The App shutdown deadline now caps queue and scheduler cleanup. Check `about` for configured and effective timeouts.

## v0.31.0

[2026-10-18 release](https://github.com/goforj/goforj/releases/tag/v0.31.0)

Use `forj env:local` to choose local drivers or restore the previous settings.

## v0.30.0

[2026-10-18 release](https://github.com/goforj/goforj/releases/tag/v0.30.0)

Storage v0.6.0 adds streaming S3 operations. Select databases and disks together with `backup:create --resources`. Use `--copy-objects` to include S3 contents in the archive.

**Back up records and uploaded files together**

For a Project with a default database and a public S3 disk, this command includes the objects and caps the selected backup artifacts at 1 GiB in total. Restore verifies the archived contents before writing and reads back the restored objects to check them.

```bash
forj backup:create --resources db.default,storage.public \
  --copy-objects --max-bytes 1073741824
```

## v0.29.0

[2026-10-18 release](https://github.com/goforj/goforj/releases/tag/v0.29.0)

- Added MySQL and PostgreSQL development Compose profiles, preserving existing service selection on the first rerender of older projects.
- Adopted Web v0.6.4 with Echo 5.4 security fixes and fewer middleware allocations, updated library and frontend dependencies, and fixed zstd decoder crashes.
- Stabilized Wire parallelism and Lighthouse command-routing tests.

Requires Go 1.26 or newer. Review the [release notes and upgrade guidance](https://github.com/goforj/goforj/releases/tag/v0.29.0), especially HTTP proxy trust and database profile behavior, before upgrading.

Storage v0.5.1 changes the Go minimum for several drivers. Check the [driver requirements](#storage) if you build a disk separately. Events v0.2.1 updates compression and HTTP/2 dependencies across transports.

**Standalone.** GoDump v1.10.0 adds tag-based redaction. Wire v1.3.0 invalidates stale workspace provider caches and supports custom generation commands. Cache v0.4.2 refreshes dependencies while keeping the Redis timing defaults.

## v0.28.0

[2026-09-12 source](https://github.com/goforj/goforj/commits/v0.28.0)

Added interactive module renaming and updated starter dependencies. The framework now requires Go 1.26.

**Standalone.** Str v3.0.0 returns byte indexes for searches and an iterator for `Lines`. Review trimming behavior before switching to the `/v3` import.

## v0.27.1

[2026-09-03 source](https://github.com/goforj/goforj/commits/v0.27.1)

### Development Watchers

- Scoped macOS development watches to selected files so unrelated filesystem activity does not restart an App.

## v0.27.0

[2026-08-31 source](https://github.com/goforj/goforj/commits/v0.27.0)

Project creation validates Go module paths. Atlas v0.4.13 adds evaluations for data generation and workflows that span several parts of an App.

**Standalone.** Cache v0.4.1 protects lock ownership on release. Drain clients that still unlock unconditionally before relying on this guarantee. Collection v4.0.0 replaces the superseded v3 package with a corrected slice-backed module. Both upgrades require Go 1.27.

## v0.26.1

[2026-08-18 source](https://github.com/goforj/goforj/commits/v0.26.1)

Simplified the watcher output that identifies what triggered a rebuild.

## v0.26.0

[2026-08-18 source](https://github.com/goforj/goforj/commits/v0.26.0)

New Projects include a branded README generated by the renderer.

## v0.25.1

[2026-08-17 source](https://github.com/goforj/goforj/commits/v0.25.1)

Atlas v0.4.1 requires the MCP server to start for Codex and removes workspace-specific documentation paths. The CLI checks server readiness.

## v0.25.0

[2026-08-17 source](https://github.com/goforj/goforj/commits/v0.25.0)

Atlas v0.4.0 added staged evaluations and concurrent runs. The same release changed how Projects handle maintenance, frontend builds and environment files.

### Maintenance Mode

- Added live `maintenance:enable` and `maintenance:disable` commands that use an authenticated, loopback-only control endpoint to gate HTTP traffic while queue workers and scheduled tasks continue normally.
- Added a dependency-free memory backend for local use and a production-oriented named-cache backend that preserves maintenance state across process replacement and replicas.
- Added browser and JSON HTTP 503 responses shared by every official starter kit while keeping health, readiness, metrics, and Lighthouse routes reachable.
- Preserved environment-enforced maintenance for deployment policy and disabled shared maintenance state in generated test profiles.

### Project Builds

- Made `forj build` prepare every stale SPA configured under `dev.apps` before compiling the App, while reusing successful `forj dev` output and skipping unchanged frontend work.
- Kept the freshness check lightweight with metadata-only receipts and ran frontend preparation alongside independent backend build stages.

### Environment Contracts

- Added automatic private `.env` initialization with fresh values for present framework signing and diagnostic keys, plus hidden `forj env:set` value entry.
- Made generation the single owner that synchronizes committed `.env.example` and `.env.testing` contracts, blanks newly discovered application values by default, rejects ambiguous dotenv keys, and refuses unsafe legacy test-profile migration before changing ignore rules.
- Added deterministic test-friendly values and `forj env:check` so CI can verify and use the committed test profile instead of reconstructing a complete `.env`.

### Starter Kits and App Help

- Added a default-on component-library choice for Vue, React, and templ + htmx starter kits, with a smaller working shell when the showcase is disabled.
- Refreshed the Web UI placeholder used when a Project does not select a first-party starter kit.
- Built a missing conventional App binary before displaying source-aware root command help.

**Check the environment contract in CI**

Run this on a clean checkout. CI can check the committed environment files without copying a developer's private `.env`.

```bash
forj env:check
```

## v0.24.1

[2026-08-12 source](https://github.com/goforj/goforj/commits/v0.24.1)

**Libraries.** Env v2.6.1 accepts more boolean spellings in environment variables.

### HTTP Access Logs

- Kept successful SPA delivery and routine metrics scraping quiet by default while preserving failures and ordinary application requests.
- Added `HTTP_SPA_ACCESS_LOG_ENABLED` for Apps that need successful SPA requests in the access log.

## v0.24.0

[2026-08-09 source](https://github.com/goforj/goforj/commits/v0.24.0)

**Libraries.** Atlas v0.3.1 tailors the instructions, skills and MCP configuration to each agent. Console v0.2.0 can report progress to a supporting terminal without adding control sequences to redirected output.

### Development Lifecycle

- Reworked `forj dev` output around compact preparation, build, restart, and runtime transitions while preserving diagnostics when App or SPA builds fail.
- Coordinated build waves and runtime replacement so overlapping changes converge on the newest successful App binary.
- Preserved App lifecycle ownership boundaries and custom frontend files during rerendering.

### App Scaffolding

- Simplified framework-managed App entrypoint files and added typed job payload scaffolds.
- Rendered only the selected Atlas agent and stopped creating the retired root frontend directory.

## v0.23.1

[2026-07-28 source](https://github.com/goforj/goforj/commits/v0.23.1)

### PTY Handling

Execx v1.1.4 keeps reading after a transient pseudo-terminal read so command output no longer ends prematurely.

## v0.23.0

[2026-07-28 source](https://github.com/goforj/goforj/commits/v0.23.0)

### Generated Schedules

- Simplified generated recurring-schedule registration by collecting application-owned schedules directly through Wire.
- Kept legacy schedule wiring migration support while making new generated schedule collections explicit.

## v0.22.0

[2026-07-26 source](https://github.com/goforj/goforj/commits/v0.22.0)

**Libraries.** Env v2.6.0 gives process variables precedence over dotenv values. Check deployment overrides if you previously relied on a file to replace an exported value.

### Managed Development Environments

- Preserved the launcher environment through development builds and App runtimes, including explicit inherited build overrides.
- Kept dotenv precedence stable for build defaults while isolating each App runtime environment.
- Stabilized managed development lifecycle and Compose startup behavior.

## v0.21.0

[2026-07-22 source](https://github.com/goforj/goforj/commits/v0.21.0)

**Libraries.** Crypt v1.2.0 reads older ciphertext but changes the format of new writes. Upgrade readers before enabling new writers. Env v2.5.0 applies a file's values together so a failed load leaves the previous environment intact.

Web v0.6.2 caches the API index separately for each target. Mail v0.3.1 requires a sender after defaults apply. Metrics v0.2.0 changes histogram sums to `float64`. Review recording rules and dashboards when upgrading.

Str v2 removes aliases and standardizes Unicode handling. Execx v1.1.3 treats a terminal hangup as the end of the stream.

**Standalone.** Console v0.1.0 introduced prompts, tables and progress displays.

### Development Service Workflow

- Added development service and resource status reporting, plus a static project descriptor for tooling.
- Restored standard development environment precedence and allowed project dotenv topology to be read without mutation.
- Improved incremental builds and Vue production builds, while retaining the component showroom in production output.

## Earlier Framework Releases

## v0.20.0

[2026-06-27 source](https://github.com/goforj/goforj/commits/v0.20.0)

### Multi-App Development Runtime

- Reworked `forj dev` so discovered Apps use app-scoped build and runtime commands.
- Preserved one coordinated development session while keeping each App's runtime identity, binary, and configured launch command explicit.
- Honored configured development startup commands instead of replacing them with one hard-coded runtime shape.
- Kept default-app commands unprefixed while named Apps continue to use `forj <app> <command>`.

## v0.19.0

[2026-06-24 source](https://github.com/goforj/goforj/commits/v0.19.0)

**Libraries.** Atlas v0.3.0 expands guidance for framework workflows and updates the skills installed in Projects.

### Atlas and Agent Support

- Added first-class Atlas installation during project creation.
- Added project diagnostics and framework-aware local agent context.
- Added generated guidance and workflow skills for routes, jobs, schedules, events, data resources, Wire repair, runtime debugging, and multi-app changes.

### Starter Kits

- Added the React starter kit with React, Vite, TypeScript, Tailwind, and shadcn/ui.
- Added the templ + htmx starter kit with app-owned Go templates, htmx behavior, Tailwind, Basecoat, controller wiring, and generated tests.
- Preserved Vue as the existing client-side reference while giving all three kits the same generated ownership model.

### Command Experience

- Added configurable generated CLI help formats.
- Fixed Atlas rendering and updated the Atlas dependency used by new Projects.

## v0.18.1

[2026-06-20 source](https://github.com/goforj/goforj/commits/v0.18.1)

- Fixed generated build-link behavior after the multi-app layout release.

Atlas v0.2.0 adds Gemini support.

**Standalone.** Web v0.5.3 adds filters for the API index.

## v0.18.0

[2026-06-16 source](https://github.com/goforj/goforj/commits/v0.18.0)

**Libraries.** Web v0.5.2 scopes route indexing to each App and preserves request context through root middleware. Queue v0.2.1 includes physical queue name inference from driver defaults.

### Multi-App Architecture

- Added first-class support for one GoForj Project containing multiple runnable Apps.
- Added the default App at `app/` with its binary entrypoint at `cmd/app/main.go`.
- Added named Apps under `app/<name>/` with matching binary entrypoints under `cmd/<name>/main.go`.
- Added app-prefixed command routing such as `forj admin route:list`, `forj admin make:controller reports`, and `forj admin build`.
- Updated `make:*` commands so an app prefix writes generated code into the selected App's registration and Wire files.
- Moved App composition into app-owned files such as `commands.go`, `routes.go`, `schedules.go`, `lifecycle.go`, and `root_cmd.go`.
- Renamed the public domain model from app targets to Apps.
- Added app-aware rendering, discovery, configuration, runtime metadata, and generated tests.

**Compare routes across Apps**

In a Project with an `admin` App, inspect the default routes first and then the routes registered for the admin server.

```bash
forj route:list
forj admin route:list
```

### Runtime, Build, and Dev

- Added app-scoped build and run behavior.
- Added multi-app `forj dev` support.
- Added deterministic runtime ports for named Apps.
- Added app-scoped OpenAPI and API index output.
- Added app-scoped migrations.
- Added multi-app render and integration smoke coverage.
- Reduced render dependency sync work by avoiding unnecessary `go get` calls.
- Integrated `web v0.5.x` route composition support so route indexes and OpenAPI output can be scoped by App.

### Observability

- Added app identity to runtime metrics and Lighthouse metadata.
- Updated Grafana dashboards so app signals can be filtered and grouped.
- Updated Lighthouse display to show Apps and runtimes instead of target-oriented language.

## v0.17.0

[2026-06-03 source](https://github.com/goforj/goforj/commits/v0.17.0)

### Make Commands and App Composition Groundwork

- Added removal flow support for generated make command artifacts.
- Improved generated CLI ergonomics.
- Added app composition layout design work that became the basis for multi-app architecture.
- Added database and cache shell commands.
- Added event subscriber generation.
- Added queue resource maker workflow.
- Added editor-open hooks for generated controller and make command flows.
- Moved make generators deeper into the App command surface.
- Simplified generated CLI help output.
- Stabilized rendered app tests around the expanded generator surface.

## v0.16.0

[2026-06-01 source](https://github.com/goforj/goforj/commits/v0.16.0)

### App Command Ergonomics

- Added schedule generator support.
- Run App commands directly. For example, `forj route:list` replaces the longer `forj run route:list` form in the development workflow.
- Improved generated queue developer experience.
- Logged queue worker allocations on startup.
- Made Grafana bind mounts friendlier to rootless local development.
- Added the first app composition layout proposal.

## v0.15.0

[2026-05-26 source](https://github.com/goforj/goforj/commits/v0.15.0)

**Libraries.** Web v0.4.1 exposes adapter source names and shortens Echo request handling.

**Standalone.** Collection v2.0.2 expands contract tests and keeps examples in separate tooling modules.

### Runtime Command Aliases and Build Stabilization

- Added runtime aliases for App commands.
- Passed local app commands through the `forj` command surface.
- Made run progress transient so command output stays easier to scan.
- Simplified release version output.
- Added the MIT license.
- Added migration translation design notes.

## v0.14.0

[2026-05-22 source](https://github.com/goforj/goforj/commits/v0.14.0)

### Runtime Performance and Inspect Overhead

- Reduced inspect, logger, and metrics overhead on HTTP request paths.
- Streamlined Lighthouse inspect transport.
- Introduced structured logger pipeline and profiling harnesses.
- Moved maintainer benchmarks into internal packages.
- Tightened source and local error middleware paths.
- Refined frontend monitoring visuals and loading behavior.
- Restored SPA fallback routing under the web adapter.

## v0.13.0

[2026-05-20 source](https://github.com/goforj/goforj/commits/v0.13.0)

**Libraries.** Cache v0.3.0 gives observers structured event data.

### Lighthouse Execution Inspection

- Added Lighthouse execution inspection as a framework capability.
- Captured runtime behavior across HTTP, jobs, scheduler, mail, cache, storage, events, database, and logging paths.
- Added encrypted command routing and inspect transport integration.
- Added inspect browsing and detail views in Lighthouse.
- Added inspect dashboards and overhead benchmarks.
- Switched primitive integrations toward structured event records.
- Hardened render, Lighthouse, metrics, and generated inspect tests.
- Reduced slow integration outliers and reused integration database containers where possible.

## v0.12.0

[2026-05-06 source](https://github.com/goforj/goforj/commits/v0.12.0)

**Libraries.** Cache v0.2.2, Events v0.1.2, Queue v0.1.16 and Storage v0.4.6 let callers bind a context with `WithContext`. Scheduler v2.1.3 passes observer information through task contexts.

### Runtime Source Attribution

- Unified execution source attribution across framework ingress points.
- Propagated source identity through generated HTTP, command, queue, scheduler, and event paths.
- Verified source propagation with framework tests.
- Split generated primitive accessors into dedicated generated files.
- Refined context guidance for generated runtime behavior.
- Synced generated module pins and rendered auth tests.

## v0.11.0

[2026-05-02 source](https://github.com/goforj/goforj/commits/v0.11.0)

**Libraries.** Mail v0.1.0 adds message building, attachments and fake delivery. Metrics v0.1.0 exposes counters, gauges and histograms to Prometheus. Queue v0.1.8 reports job types consistently across drivers.

**Standalone.** Wire v1.2.0 uses a custom package loader to speed up generation.

### Metrics and Observability

- Added the metrics framework milestone.
- Introduced the standalone `metrics` library release line.
- Added database query fingerprinting.
- Added per-surface instrumentation toggles.
- Generated topology-aware metrics targets.
- Added overhead comparison commands for metrics.
- Refined observability dashboards across primitives.
- Moved metrics overhead guidance into maintainer docs.

## v0.10.0

[2026-04-27 source](https://github.com/goforj/goforj/commits/v0.10.0)

**Libraries.** Web v0.3.0 adds WebSocket routes. Cache v0.2.0 lets inspectors browse entries, and Storage v0.4.4 fixes listing order. Scheduler v2 makes handlers and hooks error-aware.

**Standalone.** Env v2.4.0 reloads changed environment files. Crypt v1.1.0 adds instance methods. Str v1.3.0 supports case-insensitive search indexes and counts.

### Vue Starter Kit

- Added the Vue starter kit foundation.
- Added generated auth registration and recovery screens.
- Added login loading and feedback behavior.
- Added starter kit auth strengthening.
- Added Mailpit local development support.
- Integrated `mail` library transport work into generated auth mail delivery.
- Refined sidebar, command menu, scrolling, and route overlay behavior.
- Added starter kit documentation and design context.

## v0.9.1

[2026-06-01 source](https://github.com/goforj/goforj/commits/v0.9.1)

The tag shares its commit with v0.16.0. The notes below describe the earlier development milestone.

### Lighthouse Polish and Atlas Groundwork

- Streamlined Lighthouse dashboard summaries.
- Improved env editor behavior and route editing affordances.
- Added validation for editor symbols in bulk operations.
- Continued Lighthouse UI and table styling cleanup.
- Added early Atlas MCP server design context.

## v0.9.0

[2026-05-26 source](https://github.com/goforj/goforj/commits/v0.9.0)

The tag shares its commit with v0.15.0. The notes below describe the earlier development milestone.

### Web, Auth, Mail, and Lighthouse Foundations

- Expanded generated web, auth, mail, and Lighthouse foundations.
- Integrated the standalone `web`, `mail`, `queue`, `cache`, `storage`, and `scheduler` libraries into the GoForj App model.
- Added generated auth implementation, including users, sessions, password reset, email verification, login attempts, and OAuth provider scaffolding.
- Added generated auth commands for creating users and setting passwords.
- Added generated mail support and auth delivery integration.
- Expanded Lighthouse templates, UI, transport, project config, and generated routes.
- Added generated lifecycle behavior and runtime timeout handling.
- Added generated readiness, health, Swagger, route list, and HTTP server improvements.
- Added a component catalog and project renderer module replacement support.
- Added integration testkit helpers for containers, compose, temp dirs, render harnesses, and repo setup.
- Added substantial design and context documentation for auth, mail, metrics, runtime architecture, observability, and repository boundaries.

## v0.8.5

[2026-06-20 source](https://github.com/goforj/goforj/commits/v0.8.5)

The tag points to the same commit as [v0.18.1](#v0-18-1). It includes the build link and monitoring stack fixes.

## v0.8.0

[2026-02-13 source](https://github.com/goforj/goforj/commits/v0.8.0)

### Events, API Index, OpenAPI, and Lifecycle

- Added eventing support.
- Added API index generation and build commands.
- Added OpenAPI and Swagger generation hardening.
- Added startup and lifecycle hooks.
- Added health and readiness probes.
- Added queue and cache abstractions.
- Adopted standalone `queue`, `events`, and `cache` package behavior for App primitives.
- Added graceful workerpool and dispatcher shutdown behavior.
- Ported database integration tests.
- Added `test:openapi`.
- Added `run` to start API, scheduler, and jobs together.

## v0.7.0

[2026-02-11 source](https://github.com/goforj/goforj/commits/v0.7.0)

**Standalone.** Env v2.0.3 moves loader diagnostics to `ENV_DEBUG`. Set it separately from `APP_DEBUG`.

### Demo Monitoring Stack and Native Dev Loop

- Added the demo monitoring stack.
- Added monitor operations tooling.
- Added native `wgo`-based local development loop behavior.
- Added monitor polling, incidents, notification providers, channel validation, and settings.
- Added demo persistence and repository consolidation.
- Added demo seeding and diagnostics pages.
- Avoided embedding frontend node dependencies in rendered output.
- Exercised the database, queue, scheduler, cache, storage, command, and frontend paths through a realistic App.

## v0.6.0

[2026-02-06 source](https://github.com/goforj/goforj/commits/v0.6.0)

### Dev Console Runtime

- Shipped Dev Console UI and runtime.
- Refactored template embedding.
- Hardened command generation.
- Added command console coloring fixes.
- Added `DEVCONSOLE_ENABLED` gating.
- Overhauled `forj new` after the first dev console pass.
- Built on the first standalone command execution and watcher utility work that later became part of the developer toolchain.

## v0.5.0

[2026-01-14 source](https://github.com/goforj/goforj/commits/v0.5.0)

**Libraries.** Env v2.0.1 corrects the `/v2` module path and standardizes the `dev` environment name.

### Application Logging

- Added structured application logging.
- Improved logging behavior in GoForj Apps.
- Prepared the local runtime surface for richer dev console and watcher behavior.

## v0.4.0

[2026-01-13 source](https://github.com/goforj/goforj/commits/v0.4.0)

**Standalone.** Collection v2 borrows input slices by default. Copy explicitly when the caller needs independent storage. GoDump v1.9.0 adds field redaction, and Wire v1.1.0 adds watch mode.

Execx v1.1.0 supports pseudo-terminals. Scheduler v1 introduces recurring jobs. Storage v0.0.1 includes rclone, and HTTPX v1.1.0 adds proxy and cookie support.

### Database Architecture

- Re-architected database connections.
- Added connection-aware migrations.
- Added model and repository generation pairing.
- Added repository Wire injection.
- Added many-to-many and polymorphic relationship support.
- Added field encryption and decryption support.
- Added PostgreSQL and SQLite support.
- Added migration docs and database render/integration coverage.

## v0.3.0

[2025-12-16 source](https://github.com/goforj/goforj/commits/v0.3.0)

**Standalone.** Collection v1 adds fluent slice operations. Env v1 loads environment values, and Crypt v1 supports key rotation. GoDump v1.7.1 reverts the previous Windows color change.

### Project Creation and Command UX

- Improved the `forj new` flow with validation, path selection, cancellation, hotkeys, and clearer terminal presentation.
- Ran Wire generation after project creation.
- Check which CLI the shell selected with `forj --version`.
- Added route listing on boot.
- Refined CLI help alignment and command grouping.
- Moved environment and crypt packages toward first-party module ownership.
- Established early use of `env`, `crypt`, `execx`, and `wire` as project-owned building blocks instead of hidden framework internals.

## v0.2.0

[2025-05-28 source](https://github.com/goforj/goforj/commits/v0.2.0)

**Standalone.** GoDump v1.0.1 identifies the first caller outside GoDump in the output header.

### Renderer and Generator Foundation

- Expanded the project renderer.
- Added render-once templates.
- Added route list command support.
- Split registration points for commands, controllers, schedules, and HTTP wiring.
- Added initial CI render coverage.
- Added many missing App templates.
- Improved `make:command` and `make:controller` injection behavior.
- Hardened rendered test coverage around generated projects.

## v0.1.x

**Standalone.** The first GoDump releases added output to writers, JSON and hex dumps, and control over type names. Null v6.0.1 introduced nullable SQL and JSON values under the GoForj module path.

| Version | Date | Changes |
| --- | --- | --- |
| [v0.1.10](https://github.com/goforj/goforj/releases/tag/v0.1.10) | 2025-12-07 (release) | Added the environment runtime and moved Crypt to the repository root. |
| [v0.1.9](https://github.com/goforj/goforj/releases/tag/v0.1.9) | 2025-12-07 (release) | Loaded `.env.host` in Docker-in-Docker environments. |
| [v0.1.8](https://github.com/goforj/goforj/releases/tag/v0.1.8) | 2025-12-07 (release) | Fixed environment imports in generated Go files. |
| [v0.1.7](https://github.com/goforj/goforj/releases/tag/v0.1.7) | 2025-12-07 (release) | Moved the environment package to the repository root. |
| [v0.1.6](https://github.com/goforj/goforj/releases/tag/v0.1.6) | 2025-12-06 (release) | Moved the command path and updated render tests and the CI toolchain. |
| [v0.1.5](https://github.com/goforj/goforj/releases/tag/v0.1.5) | 2025-12-06 (release) | Tagged the same commit as v0.1.4. |
| [v0.1.4](https://github.com/goforj/goforj/releases/tag/v0.1.4) | 2025-12-06 (release) | Fixed the development watcher, Docker-in-Docker setup and a missing import. |
| [v0.1.3](https://github.com/goforj/goforj/releases/tag/v0.1.3) | 2025-12-06 (release) | Added Wire and watcher installation to development setup. |
| [v0.1.2](https://github.com/goforj/goforj/releases/tag/v0.1.2) | 2025-12-06 (release) | Tested the release workflow and revised build files. |
| [v0.1.1](https://github.com/goforj/goforj/commits/v0.1.1) | 2025-11-26 (source) | Added a command wrapper and kept the CLI's own `APP_` values out of the launched App. |
| [v0.1.0](https://github.com/goforj/goforj/commits/v0.1.0) | 2025-05-26 (source) | Established the Project renderer, templates and table package. |

## First-Party Library Ecosystem

### Library Release Lines

Select a library for its history or a version for its source or release notes. The Go minimum comes from the root module at the latest non-retracted numbered tag. [Drivers and helpers](#driver-and-test-hygiene) can differ. See the [Library Catalog](/libraries/) for installation and examples.

| Library | Version | Minimum Go | What it provides |
| --- | --- | --- | --- |
| [Atlas](#atlas) | [v0.4.15](https://github.com/goforj/atlas/releases/tag/v0.4.15) | 1.26.0 | Project guidance, skills, MCP tools, and agent evaluations. |
| [Authz](#authz) | [v0.3.0](https://github.com/goforj/authz/releases/tag/v0.3.0) | 1.24.0 | Permission checks, scoped roles and audited role changes. |
| [Cache](#cache) | [v0.10.2](https://github.com/goforj/cache/releases/tag/v0.10.2) | 1.27.0 | Cache helpers, locks, inspectors, and local, distributed, and SQL drivers. |
| [Collection](#collection) | [v4.1.0](https://github.com/goforj/collection/releases/tag/v4.1.0) | 1.27.0 | Slice-backed collections, fluent transformations, and explicit mutation. |
| [Command](#command) | [v0.4.0](https://github.com/goforj/command/releases/tag/v0.4.0) | 1.27.0 | Typed commands, flags, arguments and shell completion. |
| [Console](#console) | [v0.8.0](https://github.com/goforj/console/releases/tag/v0.8.0) | 1.26.0 | Semantic CLI output, layouts, prompts, loaders, and progress. |
| [Crypt](#crypt) | [v2.0.0](https://github.com/goforj/crypt/releases/tag/v2.0.0) | 1.27.0 | Typed decryption for text, bytes, and JSON values with key rotation. |
| [Env](#env) | [v3.0.0](https://github.com/goforj/env/releases/tag/v3.0.0) | 1.24.4 | Typed environment values, layered loading, scoped keys, and reloads. |
| [Events](#events) | [v0.5.2](https://github.com/goforj/events/releases/tag/v0.5.2) | 1.24.0 | Typed event delivery with local and distributed transports. |
| [Execx](#execx) | [v1.2.2](https://github.com/goforj/execx/releases/tag/v1.2.2) | 1.27.0 | Legacy subprocess helpers. See [Process](#process). |
| [Feature](#feature) | [v0.3.0](https://github.com/goforj/feature/releases/tag/v0.3.0) | 1.24.0 | Typed flags, targeting and live refresh. |
| [GoDump](#godump) | [v1.11.0](https://github.com/goforj/godump/releases/tag/v1.11.0) | 1.18 | Debug dumps, diffs, type controls, and field redaction. |
| [httpclient](#httpclient) | [v0.6.0](https://github.com/goforj/httpclient/releases/tag/v0.6.0) | 1.27.0 | Typed outbound HTTP requests, retries, and a recording test transport. |
| [HTTPX](#httpx) | [v2.1.4](https://github.com/goforj/httpx/releases/tag/v2.1.4) | 1.27.0 | Legacy HTTP client. See [httpclient](#httpclient). |
| [Mail](#mail) | [v0.4.1](https://github.com/goforj/mail/releases/tag/v0.4.1) | 1.24.0 | Message building, attachments, and mail delivery transports. |
| [Metrics](#metrics) | [v0.3.0](https://github.com/goforj/metrics/releases/tag/v0.3.0) | 1.24.0 | Registries, counters, gauges, histograms, and Prometheus exposition. |
| [Notification](#notification) | [v0.2.1](https://github.com/goforj/notification/releases/tag/v0.2.1) | 1.24.0 | Email, SMS, chat, push and on-call delivery. |
| [Null](#null) | [v6.0.2](https://github.com/goforj/null/commits/v6.0.2) | 1.22.12 | Compatibility fork for nullable SQL and JSON values. |
| [ORM](#orm) | [v0.6.0](https://github.com/goforj/orm/releases/tag/v0.6.0) | 1.27.0 | Model queries, transactions and SQL result mapping. |
| [Process](#process) | [v0.6.0](https://github.com/goforj/process/releases/tag/v0.6.0) | 1.27.0 | Subprocesses, pipelines, streaming and test fakes. |
| [Queue](#queue) | [v0.8.1](https://github.com/goforj/queue/releases/tag/v0.8.1) | 1.27.0 | Typed jobs, workers, retries and backend drivers. |
| [Scheduler](#scheduler) | [v2.6.0](https://github.com/goforj/scheduler/releases/tag/v2.6.0) | 1.27.0 | Recurring work, locks, execution controls, and task contexts. |
| [Search](#search) | [v0.3.0](https://github.com/goforj/search/releases/tag/v0.3.0) | 1.24.0 | Typed document search, filters, facets and highlights. |
| [Secret](#secret) | [v0.2.0](https://github.com/goforj/secret/releases/tag/v0.2.0) | 1.24.4 | Secret lookup across files and cloud providers. |
| [SQLite](#sqlite) | [v1.0.0](https://github.com/goforj/sqlite/releases/tag/v1.0.0) | 1.26.0 | Pure Go SQLite driver. |
| [Storage](#storage) | [v0.21.0](https://github.com/goforj/storage/releases/tag/v0.21.0) | 1.24.4 | File and object storage, driver capabilities, and streaming S3 operations. |
| [Str](#str) | [v3.1.0](https://github.com/goforj/str/releases/tag/v3.1.0) | 1.24.0 | Fluent string operations with standard-library contracts and application helpers. |
| [Validation](#validation) | [v0.5.0](https://github.com/goforj/validation/releases/tag/v0.5.0) | 1.24.0 | Typed rules, JSON binding and field errors. |
| [Web](#web) | [v0.14.0](https://github.com/goforj/web/releases/tag/v0.14.0) | 1.26.0 | HTTP contracts, the Echo adapter, middleware, testing, and API indexing. |
| [Wire](#wire) | [v1.4.0](https://github.com/goforj/wire/releases/tag/v1.4.0) | 1.25.0 | Compile-time dependency generation, caching, and watch mode. |
| [Workflow](#workflow) | [v0.2.0](https://github.com/goforj/workflow/releases/tag/v0.2.0) | 1.26.0 | Durable steps, retries and approvals. |

### Reading the History

Entries follow version order. **Release** dates come from GitHub in UTC. **Source** dates identify the tagged commit when there is no published release. Some early framework tags were assigned retrospectively.

The tables cover numbered root tags, including documentation updates and tags that share a commit. They omit moving aliases and prereleases. [Auth](https://github.com/goforj/auth) has no numbered root release yet. See [v0.58.0](#v0-58-0) for its framework integration.

### Atlas {#atlas}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.4.15](https://github.com/goforj/atlas/releases/tag/v0.4.15) | 2026-12-01 (release) | Updated dependencies and refreshed the README artwork. |
| [v0.4.14](https://github.com/goforj/atlas/commits/v0.4.14) | 2026-11-27 (source) | Distinguished Teams recipients from email addresses and respected explicit Notification resource requests. Requires Go 1.26. |
| [v0.4.13](https://github.com/goforj/atlas/commits/v0.4.13) | 2026-08-20 (source) | Added composed application workflows and data-generation evaluations. |
| [v0.4.12](https://github.com/goforj/atlas/commits/v0.4.12) | 2026-08-19 (source) | Initialized validated write-probe repositories. |
| [v0.4.11](https://github.com/goforj/atlas/commits/v0.4.11) | 2026-08-19 (source) | Removed stale event-probe imports. |
| [v0.4.10](https://github.com/goforj/atlas/commits/v0.4.10) | 2026-08-19 (source) | Verified resilient job boundaries structurally. |
| [v0.4.9](https://github.com/goforj/atlas/commits/v0.4.9) | 2026-08-19 (source) | Aligned evaluations with App layouts. |
| [v0.4.8](https://github.com/goforj/atlas/commits/v0.4.8) | 2026-08-19 (source) | Calibrated evaluation contracts. |
| [v0.4.7](https://github.com/goforj/atlas/commits/v0.4.7) | 2026-08-19 (source) | Scoped event-context verification. |
| [v0.4.6](https://github.com/goforj/atlas/commits/v0.4.6) | 2026-08-19 (source) | Included event subscriptions in verifier scope. |
| [v0.4.5](https://github.com/goforj/atlas/commits/v0.4.5) | 2026-08-19 (source) | Decoupled domain-event behavior probes. |
| [v0.4.4](https://github.com/goforj/atlas/commits/v0.4.4) | 2026-08-19 (source) | Accepted equivalent evaluation implementations. |
| [v0.4.3](https://github.com/goforj/atlas/commits/v0.4.3) | 2026-08-19 (source) | Scoped domain-event context validation. |
| [v0.4.2](https://github.com/goforj/atlas/commits/v0.4.2) | 2026-08-19 (source) | Accepted equivalent implementations and documented evaluation handoff state. |
| [v0.4.1](https://github.com/goforj/atlas/commits/v0.4.1) | 2026-08-17 (source) | Required Codex Atlas MCP startup and removed workspace-specific documentation paths. |
| [v0.4.0](https://github.com/goforj/atlas/commits/v0.4.0) | 2026-08-17 (source) | Added evaluation coverage mapping, guidance treatments, framework verifiers, and executable calibration. |
| [v0.3.1](https://github.com/goforj/atlas/commits/v0.3.1) | 2026-08-07 (source) | Kept agent-specific guideline, skill, and MCP projections intentional. |
| [v0.3.0](https://github.com/goforj/atlas/commits/v0.3.0) | 2026-06-24 (source) | Expanded framework workflow guidance. |
| [v0.2.2](https://github.com/goforj/atlas/commits/v0.2.2) | 2026-06-21 (source) | Corrected skills and refreshed documentation. |
| [v0.2.0](https://github.com/goforj/atlas/commits/v0.2.0) | 2026-06-16 (source) | Added Gemini support. |
| [v0.1.2](https://github.com/goforj/atlas/commits/v0.1.2) | 2026-06-16 (source) | Added project skill helpers. |
| [v0.1.1](https://github.com/goforj/atlas/commits/v0.1.1) | 2026-06-16 (source) | Loaded documentation through the runtime Git cache. |
| [v0.1.0](https://github.com/goforj/atlas/commits/v0.1.0) | 2026-06-16 (source) | Established project-local agent guidance and tooling. |

### Authz {#authz}

The core module uses the Go standard library. The separate [GoForj ORM adapter](https://github.com/goforj/authz/tree/v0.3.0/rbac/ormrbac) requires Go 1.27. Installing `github.com/goforj/authz/rbac/ormrbac@v0.1.0` selects authz v0.3.0.

| Version | Date | Changes |
| --- | --- | --- |
| [v0.3.0](https://github.com/goforj/authz/releases/tag/v0.3.0) | 2026-12-23 (release) | [Move from `authzadmin` to `rbac`](https://github.com/goforj/authz/blob/v0.3.0/docs/administration.md#move-from-authzadmin). Keep the existing tables and audit history. Transfer a role between members in one transaction. |
| [v0.2.0](https://github.com/goforj/authz/releases/tag/v0.2.0) | 2026-12-12 (release) | Configure a cache once for subsequent grant lookups. |
| [v0.1.0](https://github.com/goforj/authz/releases/tag/v0.1.0) | 2026-12-12 (release) | Define roles in Go, compose policies and check permissions in memory. |

### Cache {#cache}

The root module requires Go 1.27 from v0.4.1 onward. In v0.4.3, `cachecore`, `cachetest`, and most driver modules retain Go 1.24.4; PostgreSQL and SQLite require Go 1.25, and NATS requires Go 1.26. Applications retaining Go 1.26 can keep the root at v0.4.0 and select newer core and driver modules as documented in the [v0.4.3 release](https://github.com/goforj/cache/releases/tag/v0.4.3). For ownership-safe locks, drain older binaries with unconditional unlock behavior before relying on the new release semantics. Direct lock acquisition and release must use the same Cache instance.

| Version | Date | Changes |
| --- | --- | --- |
| [v0.10.2](https://github.com/goforj/cache/releases/tag/v0.10.2) | 2026-12-19 (release) | The fake supports virtual time for expiration tests. Releasing an expired lock leaves its successor intact. |
| [v0.10.1](https://github.com/goforj/cache/releases/tag/v0.10.1) | 2026-12-13 (release) | Pipelined Redis inspection and made counter changes and TTL refreshes atomic. |
| [v0.10.0](https://github.com/goforj/cache/releases/tag/v0.10.0) | 2026-12-13 (release) | Reduced read overhead, added optional coalescing for concurrent loads and fixed driver pagination and deletes. |
| [v0.9.0](https://github.com/goforj/cache/releases/tag/v0.9.0) | 2026-12-13 (release) | Switched Redis connections to Redigo. Review how you supply an existing connection pool. |
| [v0.8.0](https://github.com/goforj/cache/releases/tag/v0.8.0) | 2026-12-13 (release) | Added `cache.NewMemory()` to create an isolated cache with default settings in one call. |
| [v0.7.0](https://github.com/goforj/cache/releases/tag/v0.7.0) | 2026-12-10 (release) | Moved the root and driver imports to `goforj.dev/cache`. |
| [v0.6.1](https://github.com/goforj/cache/releases/tag/v0.6.1) | 2026-12-10 (release) | Updated OpenTelemetry Trace in the tooling modules. |
| [v0.6.0](https://github.com/goforj/cache/releases/tag/v0.6.0) | 2026-12-05 (release) | Pass a context as the first argument to cache operations so cancellation reaches the driver. |
| [v0.5.1](https://github.com/goforj/cache/releases/tag/v0.5.1) | 2026-12-01 (release) | Updated DynamoDB, MySQL, PostgreSQL and NATS dependencies. |
| [v0.5.0](https://github.com/goforj/cache/releases/tag/v0.5.0) | 2026-11-27 (release) | Scoped SQL inspection and flushes to the configured prefix. Drain older clients before relying on atomic PostgreSQL counter initialization or shared locks across Memcached peers. |
| [v0.4.3](https://github.com/goforj/cache/releases/tag/v0.4.3) | 2026-11-02 (release) | Updated DynamoDB, NATS, PostgreSQL, SQLite, and compression dependencies across eleven modules, preserving their Go requirements. |
| [v0.4.2](https://github.com/goforj/cache/releases/tag/v0.4.2) | 2026-10-17 (release) | Coordinated dependency updates across eleven published modules, preserving Redis timing defaults. Compiler requirements vary by module. |
| [v0.4.1](https://github.com/goforj/cache/releases/tag/v0.4.1) | 2026-08-31 (release) | Added ownership-safe lock release and Go 1.27 generic Cache methods; retained package-level helpers. |
| [v0.4.0](https://github.com/goforj/cache/commits/v0.4.0) | 2026-07-16 (source) | Unified Cache shaping and cross-driver behavior, with coordinated module publication. |
| [v0.3.0](https://github.com/goforj/cache/commits/v0.3.0) | 2026-05-20 (source) | Adopted structured observer event payloads. |
| [v0.2.2](https://github.com/goforj/cache/commits/v0.2.2) | 2026-05-06 (source) | Added cross-driver observer-context tests. |
| [v0.2.1](https://github.com/goforj/cache/commits/v0.2.1) | 2026-05-05 (source) | Adopted context-bound Cache facades through `WithContext`. |
| [v0.2.0](https://github.com/goforj/cache/commits/v0.2.0) | 2026-04-08 (source) | Added Cache inspectors for browsing stored entries. |
| [v0.1.5](https://github.com/goforj/cache/commits/v0.1.5) | 2026-03-06 (source) | Renamed context-aware variants from `Ctx` to `Context`. |
| [v0.1.4](https://github.com/goforj/cache/commits/v0.1.4) | 2026-03-01 (source) | Added readiness probes. |
| [v0.1.3](https://github.com/goforj/cache/commits/v0.1.3) | 2026-02-26 (source) | Corrected module references and generated examples. |
| [v0.1.2](https://github.com/goforj/cache/releases/tag/v0.1.2) | 2026-02-25 (release) | Decoupled the driver API from the Redis client. |
| [v0.1.1](https://github.com/goforj/cache/releases/tag/v0.1.1) | 2026-02-25 (release) | Separated examples into their own module. |
| [v0.1.0](https://github.com/goforj/cache/releases/tag/v0.1.0) | 2026-02-23 (release) | Established the modular Cache facade and driver packages, replacing the legacy root factory and options. |

### Collection {#collection}

The slice-backed v4 line requires Go 1.27. Use `goforj.dev/collection/v4` starting at v4.1.0. v3 is superseded because its module archive included a repository-only test. Existing v2 consumers can retain `/v2`; moving to v4 also changes API and ownership semantics. See the [v4 migration guide](https://github.com/goforj/collection/blob/v4.0.0/MIGRATING_TO_V4.md).

| Version | Date | Changes |
| --- | --- | --- |
| [v4.1.0](https://github.com/goforj/collection/releases/tag/v4.1.0) | 2026-12-10 (release) | Update imports to `goforj.dev/collection/v4` and run `go mod tidy`. |
| [v4.0.0](https://github.com/goforj/collection/releases/tag/v4.0.0) | 2026-08-23 (release) | Published the corrected slice-backed module at `/v4`, excluding repository-only tests from consumer downloads. Requires Go 1.27. |
| [v3.0.0](https://github.com/goforj/collection/releases/tag/v3.0.0) | 2026-08-23 (release) | Introduced slice-backed collections and generic methods. Superseded by v4 because a repository-only test was included in the module archive. |
| [v2.0.2](https://github.com/goforj/collection/commits/v2.0.2) | 2026-05-26 (source) | Strengthened collection contracts and CI coverage. |
| [v2.0.1](https://github.com/goforj/collection/commits/v2.0.1) | 2026-05-26 (source) | Separated documentation and executable examples into tooling modules; refreshed examples and API documentation. |
| [v2.0.0](https://github.com/goforj/collection/releases/tag/v2.0.0) | 2026-01-02 (release) | Made constructors borrow slices by default, made copying explicit, and simplified transformation, filtering, and mutation APIs. |
| [v1.3.0](https://github.com/goforj/collection/releases/tag/v1.3.0) | 2026-01-01 (release) | Added `Where` as an alias for `Filter` in the v1 API. |
| [v1.2.0](https://github.com/goforj/collection/releases/tag/v1.2.0) | 2025-12-30 (release) | Tagged the same source commit as v1.1.0; no additional source changes. |
| [v1.1.0](https://github.com/goforj/collection/releases/tag/v1.1.0) | 2025-12-20 (release) | Refreshed API examples and benchmark documentation. |
| [v1.0.0](https://github.com/goforj/collection/releases/tag/v1.0.0) | 2025-12-16 (release) | Established fluent slice pipelines, set operations, grouping, map conversion, windows, partitioning, and explicit cloning. |

### Command {#command}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.4.0](https://github.com/goforj/command/releases/tag/v0.4.0) | 2026-12-13 (release) | Scoped completion to the selected command and allowed commands to share static suggestions. |
| [v0.3.0](https://github.com/goforj/command/releases/tag/v0.3.0) | 2026-12-13 (release) | Chain metadata calls such as `Name` and `Summary`. Separate calls still work. |
| [v0.2.0](https://github.com/goforj/command/releases/tag/v0.2.0) | 2026-12-13 (release) | Implement `command.Definition` with a `Define` method. Set the command name and summary explicitly. |
| [v0.1.0](https://github.com/goforj/command/releases/tag/v0.1.0) | 2026-12-13 (release) | Bound typed flags and arguments to Go fields and supported shell completion. |

### Console {#console}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.8.0](https://github.com/goforj/console/releases/tag/v0.8.0) | 2026-12-23 (release) | Build trees, tables, boxes and dotted summaries with chained calls. Finish with `Print()` or `Render()`. A step loader can show overlapping work on one line. |
| [v0.7.0](https://github.com/goforj/console/releases/tag/v0.7.0) | 2026-12-13 (release) | Added optional text labels for messages. |
| [v0.6.0](https://github.com/goforj/console/releases/tag/v0.6.0) | 2026-12-12 (release) | Added task progress, validated prompts and status summaries. |
| [v0.5.0](https://github.com/goforj/console/releases/tag/v0.5.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/console`. |
| [v0.4.0](https://github.com/goforj/console/releases/tag/v0.4.0) | 2026-12-02 (release) | Updated terminal dependencies and raised the minimum to Go 1.26. |
| [v0.3.0](https://github.com/goforj/console/releases/tag/v0.3.0) | 2026-12-02 (release) | Added output modes on existing consoles. Requires Go 1.25. |
| [v0.2.0](https://github.com/goforj/console/commits/v0.2.0) | 2026-08-08 (source) | Added opt-in OSC 9;4 terminal progress indicators for loaders and determinate progress, without control sequences in redirected output. |
| [v0.1.1](https://github.com/goforj/console/commits/v0.1.1) | 2026-07-16 (source) | Linked the API index to generated executable examples. |
| [v0.1.0](https://github.com/goforj/console/commits/v0.1.0) | 2026-07-16 (source) | Established semantic messages, ANSI-aware layouts, tables, trees, prompts, loaders, progress, and isolated console instances. |

### Crypt {#crypt}

v1.2.0 preserves Go signatures and reads of old ciphertext, but new writes use a different CBC envelope. Older readers cannot read those new writes. Roll out compatible readers before switching writers, or pause writes for a coordinated upgrade. Retain needed historical keys. Existing ciphertext does not generally need re-encryption. See the [wire-format migration](https://github.com/goforj/crypt/blob/v1.2.0/README.md#wire-format-migration).

| Version | Date | Changes |
| --- | --- | --- |
| [v2.0.0](https://github.com/goforj/crypt/releases/tag/v2.0.0) | 2026-12-12 (release) | Unified encryption under `Encrypt` and typed `Decrypt[T]` in `goforj.dev/crypt/v2`. Requires Go 1.27. |
| [v1.4.0](https://github.com/goforj/crypt/releases/tag/v1.4.0) | 2026-12-12 (release) | Added JSON helpers and support for encoded application keys. |
| [v1.3.0](https://github.com/goforj/crypt/releases/tag/v1.3.0) | 2026-12-10 (release) | Moved the module to `goforj.dev/crypt`. |
| [v1.2.0](https://github.com/goforj/crypt/commits/v1.2.0) | 2026-07-15 (source) | Changed CBC writes to the interoperable hex-MAC envelope, retained reads of historical ciphertext, and hardened key rotation. |
| [v1.1.0](https://github.com/goforj/crypt/releases/tag/v1.1.0) | 2026-02-26 (release) | Added instance-based Cipher methods and separated examples from runtime dependencies. |
| [v1.0.0](https://github.com/goforj/crypt/releases/tag/v1.0.0) | 2025-12-16 (release) | Established encryption, environment-backed key generation, and key rotation helpers. |

### Env {#env}

v2.0.3 moves loader debugging to `ENV_DEBUG`. v2.5.0 makes loading transactional, and v2.6.0 makes process environment variables override dotenv values. Review code that depended on file values overriding an existing process variable.

| Version | Date | Changes |
| --- | --- | --- |
| [v3.0.0](https://github.com/goforj/env/releases/tag/v3.0.0) | 2026-12-12 (release) | Consolidated scalar reads into `Get` and `MustGet[T]`. See the [migration guide](https://github.com/goforj/env/blob/v3.0.0/UPGRADING.md). |
| [v2.8.0](https://github.com/goforj/env/releases/tag/v2.8.0) | 2026-12-12 (release) | Added `Value` to infer the result type from a Go default. |
| [v2.7.0](https://github.com/goforj/env/releases/tag/v2.7.0) | 2026-12-10 (release) | Moved the module to `goforj.dev/env/v2`. |
| [v2.6.1](https://github.com/goforj/env/commits/v2.6.1) | 2026-08-12 (source) | Expanded accepted boolean environment values. |
| [v2.6.0](https://github.com/goforj/env/commits/v2.6.0) | 2026-07-23 (source) | Made process environment variables take precedence over dotenv files. |
| [v2.5.0](https://github.com/goforj/env/commits/v2.5.0) | 2026-07-16 (source) | Made environment loading transactional and clarified its failure behavior. |
| [v2.4.0](https://github.com/goforj/env/commits/v2.4.0) | 2026-04-03 (source) | Added reload support for changed environment files. |
| [v2.3.1](https://github.com/goforj/env/commits/v2.3.1) | 2026-03-13 (source) | Fixed scoped discovery of multi-word child names. |
| [v2.3.0](https://github.com/goforj/env/commits/v2.3.0) | 2026-03-11 (source) | Added `Load` as an entry point for layered environment loading. |
| [v2.2.0](https://github.com/goforj/env/commits/v2.2.0) | 2026-03-10 (source) | Added scoped prefixes. |
| [v2.1.0](https://github.com/goforj/env/commits/v2.1.0) | 2026-03-06 (source) | Added integer-map parsing through `GetMapInt`. |
| [v2.0.4](https://github.com/goforj/env/releases/tag/v2.0.4) | 2026-02-26 (release) | Separated examples from the runtime dependency tree. |
| [v2.0.3](https://github.com/goforj/env/releases/tag/v2.0.3) | 2026-02-10 (release) | Moved environment-loader debug output from `APP_DEBUG` to `ENV_DEBUG`. |
| [v2.0.2](https://github.com/goforj/env/releases/tag/v2.0.2) | 2026-01-14 (release) | Corrected examples and documentation. |
| [v2.0.1](https://github.com/goforj/env/releases/tag/v2.0.1) | 2026-01-14 (release) | Corrected the `/v2` module path and consolidated the `dev` environment name into `local`. |
| [v1.1.0](https://github.com/goforj/env/releases/tag/v1.1.0) | 2026-01-13 (release) | Added environment-context loading. |
| [v1.0.1](https://github.com/goforj/env/releases/tag/v1.0.1) | 2026-01-12 (release) | Corrected environment loading order. |
| [v1.0.0](https://github.com/goforj/env/releases/tag/v1.0.0) | 2025-12-16 (release) | Established the standalone environment-loading package and refined its behavior and tests. |
| [v0.0.1](https://github.com/goforj/env/releases/tag/v0.0.1) | 2025-12-15 (release) | Established the initial environment helper package. |

### Events {#events}

v0.2.1 publishes ten runtime and helper modules. The root, core, test and fake helpers, Redis, and SNS retain Go 1.24. Kafka requires Go 1.25; Google Pub/Sub, NATS, and JetStream require Go 1.26. These compiler requirements depend on the modules imported. The release preserves the event serialization contract and requires no message-data migration.

| Version | Date | Changes |
| --- | --- | --- |
| [v0.5.2](https://github.com/goforj/events/releases/tag/v0.5.2) | 2026-12-20 (release) | Updated driver dependencies and retained each module's Go minimum. |
| [v0.5.1](https://github.com/goforj/events/releases/tag/v0.5.1) | 2026-12-19 (release) | Fakes copy mutable event fields so later edits leave earlier assertions intact. Redis reuses the driver lifetime for background publishes. |
| [v0.5.0](https://github.com/goforj/events/releases/tag/v0.5.0) | 2026-12-13 (release) | Switched Redis Pub/Sub to Redigo. Update injected Redis clients when upgrading. |
| [v0.4.1](https://github.com/goforj/events/releases/tag/v0.4.1) | 2026-12-10 (release) | Updated HTTP dependencies across the published modules. |
| [v0.4.0](https://github.com/goforj/events/commits/v0.4.0) | 2026-12-10 (source) | Moved the bus and driver imports to `goforj.dev/events`. |
| [v0.3.0](https://github.com/goforj/events/releases/tag/v0.3.0) | 2026-12-05 (release) | Pass a context to event bus operations. |
| [v0.2.4](https://github.com/goforj/events/releases/tag/v0.2.4) | 2026-12-01 (release) | Refreshed transport dependencies without raising module Go requirements. |
| [v0.2.3](https://github.com/goforj/events/releases/tag/v0.2.3) | 2026-11-30 (release) | Updated OpenTelemetry Trace to a patched version. |
| [v0.2.2](https://github.com/goforj/events/releases/tag/v0.2.2) | 2026-11-11 (release) | Propagated trace context across event transports. |
| [v0.2.1](https://github.com/goforj/events/releases/tag/v0.2.1) | 2026-10-17 (release) | Updated compression and HTTP/2 dependencies across ten runtime and helper modules. Compiler requirements vary by driver. |
| [v0.2.0](https://github.com/goforj/events/commits/v0.2.0) | 2026-07-15 (source) | Hardened event delivery and teardown behavior while retaining Go 1.24 support. |
| [v0.1.3](https://github.com/goforj/events/commits/v0.1.3) | 2026-05-06 (source) | Added delivery-context propagation tests. |
| [v0.1.2](https://github.com/goforj/events/commits/v0.1.2) | 2026-05-05 (source) | Preserved delivery contexts in transport drivers. |
| [v0.1.1](https://github.com/goforj/events/commits/v0.1.1) | 2026-05-05 (source) | Adopted context-bound event facades through `WithContext`. |
| [v0.1.0](https://github.com/goforj/events/commits/v0.1.0) | 2026-03-10 (source) | Established typed events and transport drivers, including SNS and NATS JetStream. |

### Execx {#execx}

| Version | Date | Changes |
| --- | --- | --- |
| [v1.2.2](https://github.com/goforj/execx/releases/tag/v1.2.2) | 2026-12-03 (release) | Marked Execx deprecated. Use [Process](#process) for new integrations. |
| [v1.2.1](https://github.com/goforj/execx/releases/tag/v1.2.1) | 2026-12-01 (release) | Updated dependencies and build tooling. |
| [v1.2.0](https://github.com/goforj/execx/releases/tag/v1.2.0) | 2026-11-24 (release) | Fixed pipelines that hung when a downstream process exited early or was canceled. Requires Go 1.27. |
| [v1.1.4](https://github.com/goforj/execx/releases/tag/v1.1.4) | 2026-12-03 (release) | Waited through transient PTY reads instead of treating them as completed output. |
| [v1.1.3](https://github.com/goforj/execx/releases/tag/v1.1.3) | 2026-12-03 (release) | Handled PTY hangup as EOF. |
| [v1.1.2](https://github.com/goforj/execx/releases/tag/v1.1.2) | 2026-12-03 (release) | Made subprocess and pipeline lifecycles failure-safe. |
| [v1.1.1](https://github.com/goforj/execx/releases/tag/v1.1.1) | 2026-12-03 (release) | Excluded documentation and examples from runtime module downloads. |
| [v1.1.0](https://github.com/goforj/execx/releases/tag/v1.1.0) | 2026-01-09 (release) | Added PTY support. |
| [v1.0.1](https://github.com/goforj/execx/releases/tag/v1.0.1) | 2026-01-09 (release) | Fixed TTY passthrough. |
| [v1.0.0](https://github.com/goforj/execx/releases/tag/v1.0.0) | 2026-01-03 (release) | Standardized shadow-print spacing. |
| [v0.1.0](https://github.com/goforj/execx/releases/tag/v0.1.0) | 2026-01-03 (release) | Added decoder pipelines. |
| [v0.0.1](https://github.com/goforj/execx/releases/tag/v0.0.1) | 2025-12-31 (release) | Established command execution and configurable shadow printing. |

### Feature {#feature}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.3.0](https://github.com/goforj/feature/releases/tag/v0.3.0) | 2026-12-13 (release) | Added `feature.NewMemory` and ordered `Default(...).When(...)` rules. Clients can share a compiled memory revision until they refresh. |
| [v0.2.0](https://github.com/goforj/feature/releases/tag/v0.2.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/feature`. |
| [v0.1.1](https://github.com/goforj/feature/commits/v0.1.1) | 2026-11-25 (source) | Prevented file sources from blocking on named pipes. |
| [v0.1.0](https://github.com/goforj/feature/releases/tag/v0.1.0) | 2026-11-14 (release) | Added typed flags, targeted rollouts and live refresh. |

### GoDump {#godump}

| Version | Date | Changes |
| --- | --- | --- |
| [v1.11.0](https://github.com/goforj/godump/releases/tag/v1.11.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/godump`. |
| [v1.10.0](https://github.com/goforj/godump/releases/tag/v1.10.0) | 2026-10-17 (release) | Added opt-in `WithoutTypes` and serialization-tag-based redaction while preserving default output and Go 1.18 support. |
| [v1.9.1](https://github.com/goforj/godump/releases/tag/v1.9.1) | 2026-02-27 (release) | Removed the Testify dependency and separated examples from the runtime module. |
| [v1.9.0](https://github.com/goforj/godump/releases/tag/v1.9.0) | 2025-12-24 (release) | Added field redaction and `WithoutHeader`, and fixed maximum-depth handling. |
| [v1.8.0](https://github.com/goforj/godump/releases/tag/v1.8.0) | 2025-12-20 (release) | Added diff output, no-color configuration, and documentation generation. |
| [v1.7.1](https://github.com/goforj/godump/releases/tag/v1.7.1) | 2025-12-07 (release) | Reverted the Windows ANSI color change introduced in v1.7.0. |
| [v1.7.0](https://github.com/goforj/godump/releases/tag/v1.7.0) | 2025-12-02 (release) | Added type-display and Stringer controls, plus Windows ANSI color support subsequently reverted in v1.7.1. |
| [v1.6.0](https://github.com/goforj/godump/releases/tag/v1.6.0) | 2025-08-11 (release) | Established Go 1.18 compatibility and refined caller and color handling. |
| [v1.5.0](https://github.com/goforj/godump/releases/tag/v1.5.0) | 2025-07-04 (release) | Added configurable stack-frame skipping and corrected HTML and struct rendering. |
| [v1.4.0](https://github.com/goforj/godump/releases/tag/v1.4.0) | 2025-06-30 (release) | Displayed function parameter and return types. |
| [v1.3.0](https://github.com/goforj/godump/releases/tag/v1.3.0) | 2025-06-29 (release) | Added JSON dumping and customization, and corrected embedded-field and HTML output. |
| [v1.2.0](https://github.com/goforj/godump/commits/v1.2.0) | 2025-06-20 (source) | Added hex dumping. |
| [v1.1.0](https://github.com/goforj/godump/releases/tag/v1.1.0) | 2025-06-01 (release) | Documented writer-directed dumping through `Fdump`. |
| [v1.0.7](https://github.com/goforj/godump/commits/v1.0.7) | 2025-06-01 (source) | Added `Fdump` for writer-directed output. |
| [v1.0.6](https://github.com/goforj/godump/releases/tag/v1.0.6) | 2025-06-01 (release) | Fixed an out-of-bounds field index. |
| [v1.0.5](https://github.com/goforj/godump/releases/tag/v1.0.5) | 2025-05-31 (release) | Improved handling of custom types. |
| [v1.0.4](https://github.com/goforj/godump/commits/v1.0.4) | 2025-05-30 (source) | Improved custom-type handling and modernized implementation details. |
| [v1.0.3](https://github.com/goforj/godump/commits/v1.0.3) | 2025-05-30 (source) | Recovered safely from panicking `String` methods. |
| [v1.0.2](https://github.com/goforj/godump/commits/v1.0.2) | 2025-05-29 (source) | Used `String` methods when present. |
| [v1.0.1](https://github.com/goforj/godump/commits/v1.0.1) | 2025-05-28 (source) | Located the first caller outside GoDump when printing headers. |
| [v1.0.0](https://github.com/goforj/godump/releases/tag/v1.0.0) | 2025-05-26 (release) | Established the standalone GoDump package and its dump output. |
| [v0.1.2](https://github.com/goforj/godump/commits/v0.1.2) | 2025-05-26 (source) | Corrected the initial tests. |
| [v0.1.1](https://github.com/goforj/godump/commits/v0.1.1) | 2025-05-26 (source) | Renamed the package to `godump`. |
| [v0.1.0](https://github.com/goforj/godump/commits/v0.1.0) | 2025-05-26 (source) | Established the initial dumping implementation and documentation. |

### httpclient {#httpclient}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.6.0](https://github.com/goforj/httpclient/releases/tag/v0.6.0) | 2026-12-19 (release) | Added assertions for recorded requests and unused test replies. |
| [v0.5.0](https://github.com/goforj/httpclient/releases/tag/v0.5.0) | 2026-12-12 (release) | Replaced req with Go's `net/http`. Move options to derived clients and enable diagnostics explicitly. See the [migration guide](https://github.com/goforj/httpclient/blob/v0.5.0/docs/migration/from-v0.4.md). |
| [v0.4.0](https://github.com/goforj/httpclient/releases/tag/v0.4.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/httpclient`. |
| [v0.3.0](https://github.com/goforj/httpclient/releases/tag/v0.3.0) | 2026-12-03 (release) | Removed package-level HTTP verb functions. Call the methods on a client. |
| [v0.2.0](https://github.com/goforj/httpclient/releases/tag/v0.2.0) | 2026-12-03 (release) | Made context the first argument on request calls and removed the `Ctx` variants. Added cancellable retry delays, `Client.Send`, and `httpclienttest.Transport`. |
| [v0.1.0](https://github.com/goforj/httpclient/releases/tag/v0.1.0) | 2026-12-03 (release) | Published the first release under `github.com/goforj/httpclient`. |

### HTTPX {#httpx}

v2.1.0 raises the minimum from Go 1.24.4 to Go 1.27 for generic client methods; existing package-level request helpers remain. Consumers on older compilers should retain v2.0.1. The historical `v1` compatibility alias is separate from the numbered versions below.

| Version | Date | Changes |
| --- | --- | --- |
| [v2.1.4](https://github.com/goforj/httpx/releases/tag/v2.1.4) | 2026-12-03 (release) | Deprecated HTTPX without changing runtime behavior. [Migrate to httpclient](https://github.com/goforj/httpclient/blob/v0.6.0/docs/migration/from-httpx.md). |
| [v2.1.3](https://github.com/goforj/httpx/releases/tag/v2.1.3) | 2026-12-03 (release) | Updated compression dependencies. |
| [v2.1.2](https://github.com/goforj/httpx/releases/tag/v2.1.2) | 2026-12-03 (release) | Updated Brotli to a patched release. |
| [v2.1.1](https://github.com/goforj/httpx/releases/tag/v2.1.1) | 2026-12-03 (release) | Updated GoDump and compression dependencies. Requires Go 1.27, unchanged. |
| [v2.1.0](https://github.com/goforj/httpx/releases/tag/v2.1.0) | 2026-12-03 (release) | Added generic client methods, fixed named string and byte-slice response decoding, and updated compression and network dependencies. Requires Go 1.27. |
| [v2.0.1](https://github.com/goforj/httpx/commits/v2.0.1) | 2026-03-08 (source) | Refreshed v2 tagging guidance, API documentation, and examples. |
| [v2.0.0](https://github.com/goforj/httpx/releases/tag/v2.0.0) | 2026-12-03 (release) | Introduced the v2 request API and refreshed its executable documentation. |
| [v1.1.0](https://github.com/goforj/httpx/commits/v1.1.0) | 2025-12-28 (source) | Added proxy, cookie, redirect, tracing, HEAD, OPTIONS, browser-profile, and fingerprinting helpers. |
| [v1.0.0](https://github.com/goforj/httpx/releases/tag/v1.0.0) | 2026-12-03 (release) | Established the HTTP client helpers, request API, and examples. |

### Mail {#mail}

v0.3.0 makes validation stricter: a sender must remain after defaults, unsafe headers and attachment metadata are rejected, fake and log delivery honor cancellation, and malformed custom endpoints fail at construction. Configure a default sender or provide one per message. Only the root and `mailses` are separately published modules; the other transport packages ship in the root module. See the [tagged compatibility notes](https://github.com/goforj/mail/blob/v0.3.0/README.md#unreleased-compatibility-notes), whose heading predates the tag.

| Version | Date | Changes |
| --- | --- | --- |
| [v0.4.1](https://github.com/goforj/mail/releases/tag/v0.4.1) | 2026-12-19 (release) | Added assertions for accepted messages directly on the mail fake. |
| [v0.4.0](https://github.com/goforj/mail/releases/tag/v0.4.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/mail`. |
| [v0.3.2](https://github.com/goforj/mail/releases/tag/v0.3.2) | 2026-12-02 (release) | Added reproducible driver benchmarks and refreshed transport dependencies. |
| [v0.3.1](https://github.com/goforj/mail/releases/tag/v0.3.1) | 2026-12-02 (release) | Isolated attachment test fixtures and staged SES dependency checksums. |
| [v0.3.0](https://github.com/goforj/mail/releases/tag/v0.3.0) | 2026-12-02 (release) | Enforced portable sender, header, attachment, endpoint, and cancellation contracts across bundled transports. |
| [v0.2.0](https://github.com/goforj/mail/releases/tag/v0.2.0) | 2026-12-02 (release) | Expanded core, fake, SMTP, and provider edge-case coverage. |
| [v0.1.0](https://github.com/goforj/mail/releases/tag/v0.1.0) | 2026-12-02 (release) | Established message building, attachments, fake and log delivery, SMTP, SES, Mailgun, Postmark, Resend, and SendGrid transports. |

### Metrics {#metrics}

v0.2.0 tightens registration and exposition validation and changes `Histogram.Sum` and `HistogramSnapshot.Sum` from `int64` to `float64`. Counter unit suffixes and escaped label values can change exported series identities. Review typed sum consumers, dashboards, and recording rules using the [migration guide](https://github.com/goforj/metrics/blob/v0.2.0/MIGRATING.md).

| Version | Date | Changes |
| --- | --- | --- |
| [v0.3.0](https://github.com/goforj/metrics/releases/tag/v0.3.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/metrics`. |
| [v0.2.1](https://github.com/goforj/metrics/releases/tag/v0.2.1) | 2026-12-06 (release) | Reduced lookup cost for counters, gauges and histograms with previously seen labels. |
| [v0.2.0](https://github.com/goforj/metrics/releases/tag/v0.2.0) | 2026-12-02 (release) | Hardened descriptor, label, and exposition validation; made histogram snapshots coherent and changed histogram sums to `float64`. |
| [v0.1.0](https://github.com/goforj/metrics/releases/tag/v0.1.0) | 2026-12-02 (release) | Established registries, counters, gauges, histograms, snapshots, and Prometheus exposition. |

### Notification {#notification}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.2.1](https://github.com/goforj/notification/releases/tag/v0.2.1) | 2026-12-19 (release) | Added scripted delivery results and assertions for recorded attempts. |
| [v0.2.0](https://github.com/goforj/notification/releases/tag/v0.2.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/notification`. |
| [v0.1.0](https://github.com/goforj/notification/releases/tag/v0.1.0) | 2026-11-10 (release) | Introduced a shared sender for chat, email, SMS, push and on-call notifications. |

### Null {#null}

This fork retains nullable SQL and JSON behavior from the upstream v6 lineage under `github.com/goforj/null/v6`. The two numbered tags resolve to the same source commit; the source date of v6.0.2 is not evidence that it was published before v6.0.1.

| Version | Date | Changes |
| --- | --- | --- |
| [v6.0.2](https://github.com/goforj/null/commits/v6.0.2) | 2025-07-15 (source) | Tagged the same source commit as v6.0.1; no additional source changes. |
| [v6.0.1](https://github.com/goforj/null/releases/tag/v6.0.1) | 2025-07-16 (release) | Established the GoForj module path for the nullable SQL and JSON compatibility fork, retaining the upstream v6 implementation. |

### ORM {#orm}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.6.0](https://github.com/goforj/orm/releases/tag/v0.6.0) | 2026-12-24 (release) | `Raw` and `RawAs` reuse the active transaction. Return query and scan errors to the caller. To recover and continue, isolate the operation in a nested transaction. |
| [v0.5.0](https://github.com/goforj/orm/releases/tag/v0.5.0) | 2026-12-23 (release) | Mapped explicit SQL results into Go structs. |
| [v0.4.1](https://github.com/goforj/orm/releases/tag/v0.4.1) | 2026-12-20 (release) | Rejected overlapping operations across savepoints and preserved custom key encoders. |
| [v0.4.0](https://github.com/goforj/orm/releases/tag/v0.4.0) | 2026-12-20 (release) | Added `ormtest` fixtures and query assertions and reduced compilation work for generated code. |
| [v0.3.0](https://github.com/goforj/orm/releases/tag/v0.3.0) | 2026-12-18 (release) | Added per-query SQL debugging and session logging. |
| [v0.2.0](https://github.com/goforj/orm/releases/tag/v0.2.0) | 2026-12-17 (release) | Added grouped reports, scoped writes and support for existing models. Requires Go 1.27. |
| [v0.1.0](https://github.com/goforj/orm/releases/tag/v0.1.0) | 2026-12-13 (release) | Added model queries over existing `database/sql` pools. Requires Go 1.25. |

### Process {#process}

| Version | Date | Changes |
| --- | --- | --- |
| [v1.0.1](https://github.com/goforj/process/commits/v1.0.1) | 2026-12-03 (source) | Retracted the unintended v1.0.0 and v1.0.1 versions on the old GitHub path. Use the v0 line. |
| [v0.6.0](https://github.com/goforj/process/releases/tag/v0.6.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/process`. |
| [v0.5.0](https://github.com/goforj/process/releases/tag/v0.5.0) | 2026-12-08 (release) | Simplified fake responses and assertions in `processtest`. |
| [v0.4.0](https://github.com/goforj/process/releases/tag/v0.4.0) | 2026-12-05 (release) | Added execution limits and helpers for testing applications that run subprocesses. |
| [v0.3.0](https://github.com/goforj/process/releases/tag/v0.3.0) | 2026-12-04 (release) | Added bounded command groups and scoped background work. |
| [v0.2.0](https://github.com/goforj/process/releases/tag/v0.2.0) | 2026-12-03 (release) | Added reusable runners and worker cleanup. |
| [v0.1.0](https://github.com/goforj/process/releases/tag/v0.1.0) | 2026-12-03 (release) | Added subprocess control, pipelines and streaming output. |

### Queue {#queue}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.8.1](https://github.com/goforj/queue/releases/tag/v0.8.1) | 2026-12-19 (release) | Added typed payload assertions and on-demand execution of recorded handlers in tests. |
| [v0.8.0](https://github.com/goforj/queue/releases/tag/v0.8.0) | 2026-12-13 (release) | Replaced Asynq with a native Redis queue using Redigo. Drain Asynq jobs with the old workers before switching. |
| [v0.7.0](https://github.com/goforj/queue/releases/tag/v0.7.0) | 2026-12-13 (release) | Added typed job definitions and senders bound to a queue. |
| [v0.6.0](https://github.com/goforj/queue/releases/tag/v0.6.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/queue`. |
| [v0.5.1](https://github.com/goforj/queue/releases/tag/v0.5.1) | 2026-12-07 (release) | Fixed Redis enqueue reply handling. |
| [v0.5.0](https://github.com/goforj/queue/releases/tag/v0.5.0) | 2026-12-06 (release) | Removed chains, batches and workflow registration. Finish accepted workflows on v0.4.1 before replacing workers. Temporal still runs individual jobs. |
| [v0.4.1](https://github.com/goforj/queue/releases/tag/v0.4.1) | 2026-12-05 (release) | Restored context propagation across queue transports. See the [delivery migration guide](https://github.com/goforj/queue/blob/v0.4.1/docs/direct-delivery-migration.md). |
| [v0.4.0](https://github.com/goforj/queue/releases/tag/v0.4.0) | 2026-12-05 (release) | Pass a context when dispatching jobs. |
| [v0.3.2](https://github.com/goforj/queue/releases/tag/v0.3.2) | 2026-12-01 (release) | Refreshed driver dependencies and CI tooling. |
| [v0.3.1](https://github.com/goforj/queue/releases/tag/v0.3.1) | 2026-11-25 (release) | Updated driver dependencies. |
| [v0.3.0](https://github.com/goforj/queue/releases/tag/v0.3.0) | 2026-11-10 (release) | Added Temporal execution and durable follow-up jobs. Requires Go 1.27. |
| [v0.2.2](https://github.com/goforj/queue/releases/tag/v0.2.2) | 2026-11-11 (release) | Propagated trace context through queued work. |
| [v0.2.1](https://github.com/goforj/queue/commits/v0.2.1) | 2026-06-07 (source) | Aligned integration-test queue names with physical queue naming. |
| [v0.2.0](https://github.com/goforj/queue/commits/v0.2.0) | 2026-06-07 (source) | Tagged the same source commit as v0.1.17; no additional source changes. |
| [v0.1.17](https://github.com/goforj/queue/commits/v0.1.17) | 2026-06-07 (source) | Inferred physical queue names from driver defaults. |
| [v0.1.16](https://github.com/goforj/queue/commits/v0.1.16) | 2026-05-06 (source) | Added cross-driver coverage for handler context propagation. |
| [v0.1.15](https://github.com/goforj/queue/commits/v0.1.15) | 2026-05-06 (source) | Regenerated examples from the updated dispatch documentation. |
| [v0.1.14](https://github.com/goforj/queue/commits/v0.1.14) | 2026-05-06 (source) | Decorated handler contexts before process-observer events. |
| [v0.1.13](https://github.com/goforj/queue/commits/v0.1.13) | 2026-05-06 (source) | Corrected examples. |
| [v0.1.12](https://github.com/goforj/queue/commits/v0.1.12) | 2026-05-06 (source) | Adopted context-bound dispatch through `WithContext`. |
| [v0.1.11](https://github.com/goforj/queue/commits/v0.1.11) | 2026-05-05 (source) | Exposed queue event constants. |
| [v0.1.10](https://github.com/goforj/queue/commits/v0.1.10) | 2026-05-05 (source) | Completed observer context propagation in drivers. |
| [v0.1.9](https://github.com/goforj/queue/commits/v0.1.9) | 2026-05-05 (source) | Propagated contexts through queue observer events. |
| [v0.1.8](https://github.com/goforj/queue/commits/v0.1.8) | 2026-04-22 (source) | Normalized observed job types across drivers. |
| [v0.1.7](https://github.com/goforj/queue/commits/v0.1.7) | 2026-04-06 (source) | Aligned Redis worker shutdown timeout handling. |
| [v0.1.6](https://github.com/goforj/queue/commits/v0.1.6) | 2026-03-16 (source) | Added shared driver logger configuration and stabilized Redis tests. |
| [v0.1.5](https://github.com/goforj/queue/commits/v0.1.5) | 2026-03-02 (source) | Added administration contracts and Redis and SQL backend operations. |
| [v0.1.4](https://github.com/goforj/queue/commits/v0.1.4) | 2026-03-01 (source) | Added readiness checks. |
| [v0.1.3](https://github.com/goforj/queue/commits/v0.1.3) | 2026-02-27 (source) | Removed coupling to a specific driver implementation. |
| [v0.1.2](https://github.com/goforj/queue/commits/v0.1.2) | 2026-02-27 (source) | Added lifecycle event hooks. |
| [v0.1.1](https://github.com/goforj/queue/commits/v0.1.1) | 2026-02-26 (source) | Stabilized initialization through readiness handling. |
| [v0.1.0](https://github.com/goforj/queue/releases/tag/v0.1.0) | 2026-02-25 (release) | Established queue dispatch, workers, recovery policies, workflow primitives, fakes, and separately packaged backends. |

### Scheduler {#scheduler}

Early v2 releases made handlers and hooks error-aware and used the `github.com/goforj/scheduler/v2` module path. Update callback signatures when moving from v1. Tables follow version order; tagged-source dates are not necessarily monotonic.

| Version | Date | Changes |
| --- | --- | --- |
| [v2.6.0](https://github.com/goforj/scheduler/releases/tag/v2.6.0) | 2026-12-13 (release) | Use a Redigo pool for Redis locks. |
| [v2.5.0](https://github.com/goforj/scheduler/releases/tag/v2.5.0) | 2026-12-13 (release) | Removed go-redis from default builds. |
| [v2.4.1](https://github.com/goforj/scheduler/releases/tag/v2.4.1) | 2026-12-11 (release) | Updated terminal dependencies and module references. |
| [v2.4.0](https://github.com/goforj/scheduler/releases/tag/v2.4.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/scheduler/v2` and adopted context-first Cache calls. Requires Go 1.27. |
| [v2.3.0](https://github.com/goforj/scheduler/releases/tag/v2.3.0) | 2026-12-02 (release) | Added shared pauses and occurrence claims across replicas. Drain workers that share lock keys before adopting owner-aware leases. |
| [v2.2.0](https://github.com/goforj/scheduler/releases/tag/v2.2.0) | 2026-12-01 (release) | Updated gocron and the Redis cache driver. Requires Go 1.25. |
| [v2.1.4](https://github.com/goforj/scheduler/commits/v2.1.4) | 2026-07-17 (source) | Updated cache dependencies used by scheduler locking and refreshed API links. |
| [v2.1.3](https://github.com/goforj/scheduler/commits/v2.1.3) | 2026-05-05 (source) | Passed observer information through task context handling. |
| [v2.1.2](https://github.com/goforj/scheduler/commits/v2.1.2) | 2026-05-06 (source) | Added task context decorators. |
| [v2.1.1](https://github.com/goforj/scheduler/commits/v2.1.1) | 2026-05-05 (source) | Adapted cache-backed locking to the Cache `WithContext` API. |
| [v2.1.0](https://github.com/goforj/scheduler/commits/v2.1.0) | 2026-04-10 (source) | Added scheduler administration primitives. |
| [v2.0.0](https://github.com/goforj/scheduler/commits/v2.0.0) | 2026-04-10 (source) | Made handlers and hooks error-aware and moved the module to `/v2`. |
| [v1.4.0](https://github.com/goforj/scheduler/commits/v1.4.0) | 2026-03-06 (source) | Updated the Cache dependency and installation guidance. |
| [v1.3.0](https://github.com/goforj/scheduler/commits/v1.3.0) | 2026-03-03 (source) | Added pause and resume controls, shared runtime state, and paused-job metadata and execution semantics. |
| [v1.2.0](https://github.com/goforj/scheduler/commits/v1.2.0) | 2026-03-03 (source) | Added the Scheduler facade and command execution targets. |
| [v1.1.1](https://github.com/goforj/scheduler/commits/v1.1.1) | 2026-02-27 (source) | Refined documentation and maintenance fixes. |
| [v1.1.0](https://github.com/goforj/scheduler/commits/v1.1.0) | 2026-02-27 (source) | Added cache-backed locking and explicit empty-job-list output. |
| [v1.0.0](https://github.com/goforj/scheduler/releases/tag/v1.0.0) | 2025-12-17 (release) | Established the scheduling DSL, job registration, and examples. |

### Search {#search}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.3.0](https://github.com/goforj/search/releases/tag/v0.3.0) | 2026-12-13 (release) | Added typed collections, reusable queries and `UpsertAndWait`. The optional Bleve driver also ships at v0.3.0 and requires Go 1.25. |
| [v0.2.0](https://github.com/goforj/search/releases/tag/v0.2.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/search`. |
| [v0.1.1](https://github.com/goforj/search/releases/tag/v0.1.1) | 2026-11-09 (release) | Improved SQL query performance and Redis startup. |
| [v0.1.0](https://github.com/goforj/search/releases/tag/v0.1.0) | 2026-11-09 (release) | Added lexical search across embedded indexes and remote services. |

### Secret {#secret}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.2.0](https://github.com/goforj/secret/releases/tag/v0.2.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/secret`. |
| [v0.1.0](https://github.com/goforj/secret/releases/tag/v0.1.0) | 2026-12-02 (release) | Added secret lookup through a common interface with separate file and cloud drivers. |

### SQLite {#sqlite}

| Version | Date | Changes |
| --- | --- | --- |
| [v1.0.0](https://github.com/goforj/sqlite/releases/tag/v1.0.0) | 2026-12-13 (release) | Split the pure Go SQLite implementation across packages so Go can compile them in parallel. |

### Storage {#storage}

v0.6.1 publishes twelve runtime and helper modules. The root, core, FTP, memory, and S3 modules require Go 1.24.4; Dropbox and local storage require Go 1.25; GCS, rclone, Redis, SFTP, and `storagetest` require Go 1.26. These differences were introduced by v0.5.1, not the streaming addition. Streaming is an optional capability: existing `Storage`, buffered operations, and stored objects remain compatible. See [v0.5.1 upgrade requirements](https://github.com/goforj/storage/releases/tag/v0.5.1) and [v0.6.0 streaming contracts](https://github.com/goforj/storage/releases/tag/v0.6.0).

| Version | Date | Changes |
| --- | --- | --- |
| [v0.21.0](https://github.com/goforj/storage/releases/tag/v0.21.0) | 2026-12-13 (release) | Switched Redis storage to Redigo. Existing disk configuration, object hashes and directory indexes remain compatible. |
| [v0.20.0](https://github.com/goforj/storage/releases/tag/v0.20.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/storage`. |
| [v0.19.1](https://github.com/goforj/storage/releases/tag/v0.19.1) | 2026-12-05 (release) | Rejected incomplete S3 directory listings. |
| [v0.19.0](https://github.com/goforj/storage/releases/tag/v0.19.0) | 2026-12-04 (release) | Simplified pagination across storage drivers. |
| [v0.18.0](https://github.com/goforj/storage/releases/tag/v0.18.0) | 2026-12-04 (release) | Extended bounded reads across drivers and kept eligible large S3 copies on the provider. |
| [v0.17.1](https://github.com/goforj/storage/releases/tag/v0.17.1) | 2026-12-03 (release) | Reused Azure Blob upload buffers. |
| [v0.17.0](https://github.com/goforj/storage/releases/tag/v0.17.0) | 2026-12-03 (release) | Added GCS cursors, streaming cloud writes and typed S3 operations. |
| [v0.16.0](https://github.com/goforj/storage/releases/tag/v0.16.0) | 2026-12-03 (release) | Added streaming transfers and signed request helpers. |
| [v0.15.0](https://github.com/goforj/storage/releases/tag/v0.15.0) | 2026-12-03 (release) | Added cursor pagination for S3 listings. |
| [v0.14.0](https://github.com/goforj/storage/releases/tag/v0.14.0) | 2026-12-03 (release) | Added streaming reads and read limits. |
| [v0.13.0](https://github.com/goforj/storage/releases/tag/v0.13.0) | 2026-12-03 (release) | Pass a context to disk operations and close disks when finished. Custom implementations must implement `Close`. |
| [v0.12.0](https://github.com/goforj/storage/releases/tag/v0.12.0) | 2026-12-02 (release) | Added Azure Blob, SMB, Google Drive, OneDrive, SharePoint and WebDAV support. |
| [v0.11.1](https://github.com/goforj/storage/releases/tag/v0.11.1) | 2026-12-01 (release) | Updated driver dependencies. |
| [v0.11.0](https://github.com/goforj/storage/releases/tag/v0.11.0) | 2026-11-28 (release) | Added opt-in local `BufferedWrites` for rebuildable data. Keep the default for writes that need durability. |
| [v0.10.0](https://github.com/goforj/storage/releases/tag/v0.10.0) | 2026-11-28 (release) | Documented shared file operations across drivers and published performance measurements. |
| [v0.9.0](https://github.com/goforj/storage/releases/tag/v0.9.0) | 2026-11-27 (release) | Consolidated each driver's constructors into one. Update driver initialization before upgrading. |
| [v0.8.0](https://github.com/goforj/storage/releases/tag/v0.8.0) | 2026-11-27 (release) | Streamed remote copies to avoid buffering entire files. |
| [v0.7.0](https://github.com/goforj/storage/releases/tag/v0.7.0) | 2026-11-27 (release) | Checked the source before deleting moved directories and preserved S3 copy metadata. |
| [v0.6.2](https://github.com/goforj/storage/releases/tag/v0.6.2) | 2026-11-27 (release) | Updated four backend dependencies and OpenTelemetry. |
| [v0.6.1](https://github.com/goforj/storage/releases/tag/v0.6.1) | 2026-11-02 (release) | Patched Go JOSE and Chi security issues while preserving each module's Go requirement. |
| [v0.6.0](https://github.com/goforj/storage/releases/tag/v0.6.0) | 2026-10-18 (release) | Added optional streaming object storage, S3 pagination, metadata, conditional operations, and explicit bucket preparation across twelve coordinated module tags. |
| [v0.5.1](https://github.com/goforj/storage/releases/tag/v0.5.1) | 2026-10-17 (release) | Updated driver dependencies and compression, preserved Redis timing defaults, and clarified optional paging tests. Compiler requirements vary by module. |
| [v0.5.0](https://github.com/goforj/storage/commits/v0.5.0) | 2026-07-16 (source) | Hardened storage driver contracts and lifecycle behavior. |
| [v0.4.6](https://github.com/goforj/storage/commits/v0.4.6) | 2026-05-06 (source) | Added cross-driver context-handling tests and refreshed examples. |
| [v0.4.5](https://github.com/goforj/storage/commits/v0.4.5) | 2026-05-05 (source) | Adopted context-bound storage facades through `WithContext`. |
| [v0.4.4](https://github.com/goforj/storage/commits/v0.4.4) | 2026-04-07 (source) | Corrected listing sort behavior. |
| [v0.4.3](https://github.com/goforj/storage/commits/v0.4.3) | 2026-04-07 (source) | Updated coordinated release metadata. |
| [v0.4.2](https://github.com/goforj/storage/commits/v0.4.2) | 2026-04-07 (source) | Added directory operations and file counting, and made local listing order deterministic. |
| [v0.3.0](https://github.com/goforj/storage/commits/v0.3.0) | 2026-04-07 (source) | Added paged listing and corrected SFTP readiness. |
| [v0.2.5](https://github.com/goforj/storage/commits/v0.2.5) | 2026-03-11 (source) | Extracted `storagecore` so driver modules no longer depend on the root facade. |
| [v0.2.4](https://github.com/goforj/storage/commits/v0.2.4) | 2026-03-11 (source) | Refined module replacements and coverage maintenance. |
| [v0.2.3](https://github.com/goforj/storage/commits/v0.2.3) | 2026-03-11 (source) | Refined release metadata and repository maintenance. |
| [v0.2.2](https://github.com/goforj/storage/commits/v0.2.2) | 2026-03-11 (source) | Split storage modules. |
| [v0.2.1](https://github.com/goforj/storage/commits/v0.2.1) | 2026-03-08 (source) | Corrected module references. |
| [v0.2.0](https://github.com/goforj/storage/commits/v0.2.0) | 2026-03-08 (source) | Added Redis blob storage, improved listing and walking, and renamed local configuration from `Remote` to `Root`. |
| [v0.1.0](https://github.com/goforj/storage/commits/v0.1.0) | 2026-03-06 (source) | Added memory storage and fake interfaces, expanded examples, and corrected module builds. |
| [v0.0.1](https://github.com/goforj/storage/commits/v0.0.1) | 2025-12-21 (source) | Established the storage package, separate rclone integration, and remote-filesystem integration tests. |

### Str {#str}

v3 retains Go 1.24 as its minimum, but requires `/v3` imports and behavior review. Search indexes use bytes; trimming uses standard cutset semantics; `Lines` returns an iterator. Changing the import alone is insufficient. See the [v2 to v3 migration guide](https://github.com/goforj/str/blob/v3.0.0/MIGRATING.md).

| Version | Date | Changes |
| --- | --- | --- |
| [v3.1.0](https://github.com/goforj/str/releases/tag/v3.1.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/str/v3`. |
| [v3.0.1](https://github.com/goforj/str/releases/tag/v3.0.1) | 2026-11-24 (release) | Prevented overflow when `Excerpt` receives a large radius. |
| [v3.0.0](https://github.com/goforj/str/releases/tag/v3.0.0) | 2026-09-12 (release) | Aligned fluent operations with the standard `strings` contracts, including byte-based search indexes, cutset trimming, and iterator-based `Lines`. Requires import migration to `/v3`. |
| [v2.0.1](https://github.com/goforj/str/releases/tag/v2.0.1) | 2026-07-13 (release) | Excluded documentation and examples from runtime module downloads. |
| [v2.0.0](https://github.com/goforj/str/releases/tag/v2.0.0) | 2026-07-13 (release) | Simplified the API, removed aliases, standardized names, and clarified Unicode behavior. Requires import migration to `/v2` and method updates. |
| [v1.3.0](https://github.com/goforj/str/releases/tag/v1.3.0) | 2026-03-10 (release) | Added folded search indexes and counts, character predicates, affix helpers, common prefixes and suffixes, initials, and native-type parsing. |
| [v1.2.0](https://github.com/goforj/str/releases/tag/v1.2.0) | 2025-12-28 (release) | Added a `TrimSpace` wrapper to the v1 API. |
| [v1.1.2](https://github.com/goforj/str/releases/tag/v1.1.2) | 2025-12-28 (release) | Removed the negated predicate variants from the v1 API. |
| [v1.1.1](https://github.com/goforj/str/releases/tag/v1.1.1) | 2025-12-28 (release) | Removed the GoDump runtime dependency. |
| [v1.1.0](https://github.com/goforj/str/releases/tag/v1.1.0) | 2025-12-28 (release) | Added matching, pluralization, singularization, transliteration, normalization, and additional replacement helpers. |
| [v1.0.0](https://github.com/goforj/str/releases/tag/v1.0.0) | 2025-12-18 (release) | Established immutable fluent string construction, transformations, and executable examples. |

### Validation {#validation}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.5.0](https://github.com/goforj/validation/releases/tag/v0.5.0) | 2026-12-10 (release) | Shared rules between models and JSON and added format and time-window checks. |
| [v0.4.0](https://github.com/goforj/validation/releases/tag/v0.4.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/validation`. |
| [v0.3.0](https://github.com/goforj/validation/releases/tag/v0.3.0) | 2026-12-10 (release) | Restricted JSON binding to selected model fields and simplified PATCH validation. |
| [v0.2.0](https://github.com/goforj/validation/releases/tag/v0.2.0) | 2026-11-10 (release) | Added exact decimal, scale and currency checks. |
| [v0.1.0](https://github.com/goforj/validation/releases/tag/v0.1.0) | 2026-11-10 (release) | Added reusable typed rules and field errors. |

### Web {#web}

v0.6.3 raises the minimum from Go 1.25 to Go 1.26. Review TLS-terminating proxies before adopting v0.6.3 or later: forwarded scheme headers now depend on trusted proxy configuration. Public-address proxies and `100.64.0.0/10` need explicit trusted CIDRs where applicable. Client-IP extraction is a separate setting. See the [tagged proxy guidance](https://github.com/goforj/web/blob/v0.6.3/README.md#request-scheme-and-proxy-trust). v0.6.5 preserves the Web API and minimum compiler version. Applications using the Prometheus query client directly should review the [v0.6.5 release notes](https://github.com/goforj/web/releases/tag/v0.6.5) for its query API changes.

| Version | Date | Changes |
| --- | --- | --- |
| [v0.14.0](https://github.com/goforj/web/releases/tag/v0.14.0) | 2026-12-23 (release) | Discovered controllers mounted from dependencies by import path. |
| [v0.13.0](https://github.com/goforj/web/releases/tag/v0.13.0) | 2026-12-13 (release) | Added optional htmx helpers on `web.Context`. |
| [v0.12.0](https://github.com/goforj/web/releases/tag/v0.12.0) | 2026-12-12 (release) | Added typed path and query helpers and an in-process test client. |
| [v0.11.2](https://github.com/goforj/web/releases/tag/v0.11.2) | 2026-12-12 (release) | Closed unused connections during graceful shutdown. |
| [v0.11.1](https://github.com/goforj/web/releases/tag/v0.11.1) | 2026-12-12 (release) | Allowed API index writes to overlap. |
| [v0.11.0](https://github.com/goforj/web/releases/tag/v0.11.0) | 2026-12-11 (release) | Reused verified API contracts across builds. |
| [v0.10.1](https://github.com/goforj/web/releases/tag/v0.10.1) | 2026-12-10 (release) | Fixed OpenAPI descriptions for selected timestamp fields. |
| [v0.10.0](https://github.com/goforj/web/releases/tag/v0.10.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/web` and kept conditional fields out of OpenAPI's required list. |
| [v0.9.0](https://github.com/goforj/web/releases/tag/v0.9.0) | 2026-12-10 (release) | Added validated JSON binding and loaded API index type information on demand. |
| [v0.8.0](https://github.com/goforj/web/releases/tag/v0.8.0) | 2026-12-05 (release) | Rename `webmiddleware` imports to `middleware`. Echo forwards response headers directly. |
| [v0.7.0](https://github.com/goforj/web/releases/tag/v0.7.0) | 2026-12-05 (release) | Added OpenAPI response contract tests and indexed typed ingress handlers. |
| [v0.6.7](https://github.com/goforj/web/releases/tag/v0.6.7) | 2026-12-01 (release) | Refreshed Go dependencies and CI tooling. |
| [v0.6.6](https://github.com/goforj/web/releases/tag/v0.6.6) | 2026-11-30 (release) | Updated Gorilla WebSocket to a patched release. |
| [v0.6.5](https://github.com/goforj/web/releases/tag/v0.6.5) | 2026-11-02 (release) | Updated Echo security fixes and HTTP dependencies. Requires Go 1.26; direct Prometheus query-client users should review the release notes. |
| [v0.6.4](https://github.com/goforj/web/releases/tag/v0.6.4) | 2026-10-18 (release) | Reused middleware dispatch continuations to remove one allocation per benchmarked middleware operation. |
| [v0.6.3](https://github.com/goforj/web/releases/tag/v0.6.3) | 2026-10-17 (release) | Adopted Echo 5.4 security fixes and repaired Go 1.27 API indexing. Requires Go 1.26 and a review of forwarded-scheme proxy trust. |
| [v0.6.2](https://github.com/goforj/web/commits/v0.6.2) | 2026-07-21 (source) | Added and hardened incremental API-index caching and target-specific cache reads. |
| [v0.6.1](https://github.com/goforj/web/commits/v0.6.1) | 2026-07-18 (source) | Optimized Echo dispatch, expanded adapter guard-path tests, and added reproducible benchmarks. |
| [v0.6.0](https://github.com/goforj/web/commits/v0.6.0) | 2026-07-13 (source) | Hardened App-scoped API indexing, schema generation, and build-context handling. |
| [v0.5.3](https://github.com/goforj/web/commits/v0.5.3) | 2026-06-20 (source) | Added API-index filters. |
| [v0.5.2](https://github.com/goforj/web/commits/v0.5.2) | 2026-06-05 (source) | Preserved request context reuse through root middleware. |
| [v0.5.1](https://github.com/goforj/web/commits/v0.5.1) | 2026-06-05 (source) | Tightened target-scoped route indexing. |
| [v0.5.0](https://github.com/goforj/web/commits/v0.5.0) | 2026-06-05 (source) | Scoped API indexing to route composition. |
| [v0.4.2](https://github.com/goforj/web/commits/v0.4.2) | 2026-06-04 (source) | Inferred middleware names for route reporting and refined middleware examples. |
| [v0.4.1](https://github.com/goforj/web/commits/v0.4.1) | 2026-05-22 (source) | Improved Echo request fast paths and exposed adapter source names. |
| [v0.4.0](https://github.com/goforj/web/commits/v0.4.0) | 2026-04-20 (source) | Expanded adapter and middleware contract coverage and refreshed package documentation. |
| [v0.3.0](https://github.com/goforj/web/commits/v0.3.0) | 2026-04-09 (source) | Added first-class WebSocket routes. |
| [v0.2.0](https://github.com/goforj/web/commits/v0.2.0) | 2026-04-08 (source) | Added handler contexts for the `webtest` testing package. |
| [v0.1.0](https://github.com/goforj/web/commits/v0.1.0) | 2026-04-06 (source) | Established HTTP contracts, the Echo v5 adapter, declarative routes, lifecycle handling, response visibility, and Prometheus telemetry. |

### Wire {#wire}

v1.3.0 raises the minimum from Go 1.19 to Go 1.25 because of tooling dependencies. Provider APIs and the default generation command remain compatible. Custom generation commands are opt-in. v1.3.1 fixes cgo discovery without another minimum-Go increase.

| Version | Date | Changes |
| --- | --- | --- |
| [v1.4.0](https://github.com/goforj/wire/releases/tag/v1.4.0) | 2026-12-12 (release) | Accepted methods on package variables as providers. |
| [v1.3.2](https://github.com/goforj/wire/releases/tag/v1.3.2) | 2026-12-12 (release) | Reused generated output after dependency function bodies changed. Provider signature changes still trigger generation. |
| [v1.3.1](https://github.com/goforj/wire/releases/tag/v1.3.1) | 2026-10-21 (release) | Preserved cgo constructors during fresh and cached discovery and refreshed older discovery caches automatically. |
| [v1.3.0](https://github.com/goforj/wire/releases/tag/v1.3.0) | 2026-10-17 (release) | Invalidated stale workspace-provider caches and added opt-in custom generation commands. Requires Go 1.25. |
| [v1.2.0](https://github.com/goforj/wire/commits/v1.2.0) | 2026-04-28 (source) | Added the custom package loader and generation performance improvements. |
| [v1.1.0](https://github.com/goforj/wire/releases/tag/v1.1.0) | 2026-01-08 (release) | Added watch mode. |
| [v1.0.0](https://github.com/goforj/wire/releases/tag/v1.0.0) | 2026-01-08 (release) | Established the GoForj-maintained Wire fork and its generation-cache work. |

### Workflow {#workflow}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.2.0](https://github.com/goforj/workflow/releases/tag/v0.2.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/workflow`. |
| [v0.1.1](https://github.com/goforj/workflow/releases/tag/v0.1.1) | 2026-12-06 (release) | Updated the Queue adapter for context-first dispatch and Queue v0.5.0. |
| [v0.1.0](https://github.com/goforj/workflow/releases/tag/v0.1.0) | 2026-12-06 (release) | Added durable Go workflows with named steps for approvals, reminders and other long-running work. |

### Drivers and helpers {#driver-and-test-hygiene}

Each nested module has its own tags. For example, Queue v0.8.1 added test helpers in the root module. Its Redis driver remains at v0.8.0. The table lists the latest numbered tags for runtime modules and developer tools. Paths are relative to each repository.

| Library | Version | Minimum Go | Modules |
| --- | --- | --- | --- |
| [Authz](#authz) | v0.1.0 | 1.27.0 | [`rbac/ormrbac`](https://github.com/goforj/authz/tree/rbac/ormrbac/v0.1.0) |
| [Cache](#cache) | v0.10.2 | 1.24.4 | [`cachecore`](https://github.com/goforj/cache/tree/cachecore/v0.10.2), [`cachetest`](https://github.com/goforj/cache/tree/cachetest/v0.10.2), [`driver/dynamocache`](https://github.com/goforj/cache/tree/driver/dynamocache/v0.10.2), [`driver/memcachedcache`](https://github.com/goforj/cache/tree/driver/memcachedcache/v0.10.2), [`driver/mysqlcache`](https://github.com/goforj/cache/tree/driver/mysqlcache/v0.10.2), [`driver/rediscache`](https://github.com/goforj/cache/tree/driver/rediscache/v0.10.2), [`driver/sqlcore`](https://github.com/goforj/cache/tree/driver/sqlcore/v0.10.2) |
| [Cache](#cache) | v0.10.2 | 1.25.0 | [`driver/postgrescache`](https://github.com/goforj/cache/tree/driver/postgrescache/v0.10.2), [`driver/sqlitecache`](https://github.com/goforj/cache/tree/driver/sqlitecache/v0.10.2) |
| [Cache](#cache) | v0.10.2 | 1.26.0 | [`driver/natscache`](https://github.com/goforj/cache/tree/driver/natscache/v0.10.2) |
| [Events](#events) | v0.5.2 | 1.24.0 | [`driver/redisevents`](https://github.com/goforj/events/tree/driver/redisevents/v0.5.2), [`driver/snsevents`](https://github.com/goforj/events/tree/driver/snsevents/v0.5.2), [`eventscore`](https://github.com/goforj/events/tree/eventscore/v0.5.2), [`eventsfake`](https://github.com/goforj/events/tree/eventsfake/v0.5.2), [`eventstest`](https://github.com/goforj/events/tree/eventstest/v0.5.2) |
| [Events](#events) | v0.5.2 | 1.25.0 | [`driver/kafkaevents`](https://github.com/goforj/events/tree/driver/kafkaevents/v0.5.2) |
| [Events](#events) | v0.5.2 | 1.26.0 | [`driver/gcppubsubevents`](https://github.com/goforj/events/tree/driver/gcppubsubevents/v0.5.2), [`driver/natsevents`](https://github.com/goforj/events/tree/driver/natsevents/v0.5.2), [`driver/natsjetstreamevents`](https://github.com/goforj/events/tree/driver/natsjetstreamevents/v0.5.2) |
| [Feature](#feature) | v0.3.0 | 1.25.0 | [`driver/launchdarklyfeature`](https://github.com/goforj/feature/tree/driver/launchdarklyfeature/v0.3.0) |
| [Feature](#feature) | v0.3.0 | 1.26.0 | [`driver/openfeaturefeature`](https://github.com/goforj/feature/tree/driver/openfeaturefeature/v0.3.0) |
| [Mail](#mail) | v0.4.0 | 1.24.0 | [`mailses`](https://github.com/goforj/mail/tree/mailses/v0.4.0) |
| [Notification](#notification) | v0.2.0 | 1.24.0 | [`driver/apns`](https://github.com/goforj/notification/tree/driver/apns/v0.2.0), [`driver/mail`](https://github.com/goforj/notification/tree/driver/mail/v0.2.0), [`driver/sns`](https://github.com/goforj/notification/tree/driver/sns/v0.2.0), [`driver/webpush`](https://github.com/goforj/notification/tree/driver/webpush/v0.2.0) |
| [ORM](#orm) | v0.4.0 | 1.26.0 | [`cmd/ormgen`](https://github.com/goforj/orm/tree/cmd/ormgen/v0.4.0), [`gorm`](https://github.com/goforj/orm/tree/gorm/v0.4.0) |
| [ORM](#orm) | v0.4.0 | 1.27.0 | [`plugins/dberrors`](https://github.com/goforj/orm/tree/plugins/dberrors/v0.4.0), [`plugins/gormbridge`](https://github.com/goforj/orm/tree/plugins/gormbridge/v0.4.0), [`plugins/otel`](https://github.com/goforj/orm/tree/plugins/otel/v0.4.0), [`plugins/prometheus`](https://github.com/goforj/orm/tree/plugins/prometheus/v0.4.0) |
| [Queue](#queue) | v0.8.0 | 1.27.0 | [`driver/mysqlqueue`](https://github.com/goforj/queue/tree/driver/mysqlqueue/v0.8.0), [`driver/natsqueue`](https://github.com/goforj/queue/tree/driver/natsqueue/v0.8.0), [`driver/postgresqueue`](https://github.com/goforj/queue/tree/driver/postgresqueue/v0.8.0), [`driver/rabbitmqqueue`](https://github.com/goforj/queue/tree/driver/rabbitmqqueue/v0.8.0), [`driver/redisqueue`](https://github.com/goforj/queue/tree/driver/redisqueue/v0.8.0), [`driver/sqlitequeue`](https://github.com/goforj/queue/tree/driver/sqlitequeue/v0.8.0), [`driver/sqlqueuecore`](https://github.com/goforj/queue/tree/driver/sqlqueuecore/v0.8.0), [`driver/sqsqueue`](https://github.com/goforj/queue/tree/driver/sqsqueue/v0.8.0), [`driver/temporalqueue`](https://github.com/goforj/queue/tree/driver/temporalqueue/v0.8.0) |
| [Search](#search) | v0.3.0 | 1.25.0 | [`driver/blevesearch`](https://github.com/goforj/search/tree/driver/blevesearch/v0.3.0) |
| [Secret](#secret) | v0.2.0 | 1.24.4 | [`driver/awssecret`](https://github.com/goforj/secret/tree/driver/awssecret/v0.2.0), [`secrettest`](https://github.com/goforj/secret/tree/secrettest/v0.2.0) |
| [Secret](#secret) | v0.2.0 | 1.25.12 | [`driver/filesecret`](https://github.com/goforj/secret/tree/driver/filesecret/v0.2.0) |
| [Secret](#secret) | v0.2.0 | 1.26.0 | [`driver/gcpsecret`](https://github.com/goforj/secret/tree/driver/gcpsecret/v0.2.0), [`driver/vaultsecret`](https://github.com/goforj/secret/tree/driver/vaultsecret/v0.2.0) |
| [Secret](#secret) | v0.2.1 | 1.26.0 | [`driver/azuresecret`](https://github.com/goforj/secret/tree/driver/azuresecret/v0.2.1) |
| [Storage](#storage) | v0.21.0 | 1.24.4 | [`driver/ftpstorage`](https://github.com/goforj/storage/tree/driver/ftpstorage/v0.21.0), [`driver/googledrivestorage`](https://github.com/goforj/storage/tree/driver/googledrivestorage/v0.21.0), [`driver/memorystorage`](https://github.com/goforj/storage/tree/driver/memorystorage/v0.21.0), [`driver/onedrivestorage`](https://github.com/goforj/storage/tree/driver/onedrivestorage/v0.21.0), [`driver/s3storage`](https://github.com/goforj/storage/tree/driver/s3storage/v0.21.0), [`driver/webdavstorage`](https://github.com/goforj/storage/tree/driver/webdavstorage/v0.21.0), [`storagecore`](https://github.com/goforj/storage/tree/storagecore/v0.21.0) |
| [Storage](#storage) | v0.21.0 | 1.25.0 | [`driver/localstorage`](https://github.com/goforj/storage/tree/driver/localstorage/v0.21.0), [`driver/smbstorage`](https://github.com/goforj/storage/tree/driver/smbstorage/v0.21.0) |
| [Storage](#storage) | v0.21.0 | 1.26.0 | [`driver/azureblobstorage`](https://github.com/goforj/storage/tree/driver/azureblobstorage/v0.21.0), [`driver/dropboxstorage`](https://github.com/goforj/storage/tree/driver/dropboxstorage/v0.21.0), [`driver/gcsstorage`](https://github.com/goforj/storage/tree/driver/gcsstorage/v0.21.0), [`driver/rclonestorage`](https://github.com/goforj/storage/tree/driver/rclonestorage/v0.21.0), [`driver/redisstorage`](https://github.com/goforj/storage/tree/driver/redisstorage/v0.21.0), [`driver/sftpstorage`](https://github.com/goforj/storage/tree/driver/sftpstorage/v0.21.0) |
| [Storage](#storage) | v0.21.1 | 1.26.0 | [`storagetest`](https://github.com/goforj/storage/tree/storagetest/v0.21.1) |
| [Workflow](#workflow) | v0.2.0 | 1.26.0 | [`driver/mysql`](https://github.com/goforj/workflow/tree/driver/mysql/v0.2.0), [`driver/postgres`](https://github.com/goforj/workflow/tree/driver/postgres/v0.2.0), [`driver/sqlite`](https://github.com/goforj/workflow/tree/driver/sqlite/v0.2.0), [`driver/temporal`](https://github.com/goforj/workflow/tree/driver/temporal/v0.2.0) |
| [Workflow](#workflow) | v0.2.0 | 1.27.0 | [`adapter/queue`](https://github.com/goforj/workflow/tree/adapter/queue/v0.2.0) |

#### Releases outside the root version sequence

- [Azure Key Vault v0.2.1](https://github.com/goforj/secret/releases/tag/driver/azuresecret/v0.2.1) updated the networking dependency independently of Secret v0.2.0.
- Storage issued v0.20.1 dependency updates for [Azure Blob](https://github.com/goforj/storage/releases/tag/driver/azureblobstorage/v0.20.1), [rclone](https://github.com/goforj/storage/releases/tag/driver/rclonestorage/v0.20.1), [Redis](https://github.com/goforj/storage/releases/tag/driver/redisstorage/v0.20.1), [S3](https://github.com/goforj/storage/releases/tag/driver/s3storage/v0.20.1) and [storagetest](https://github.com/goforj/storage/releases/tag/storagetest/v0.20.1). The Azure Blob module now requires Go 1.26. [Azure Blob v0.20.2](https://github.com/goforj/storage/releases/tag/driver/azureblobstorage/v0.20.2) updated the Azure SDK.
- [storagetest v0.21.1](https://github.com/goforj/storage/releases/tag/storagetest/v0.21.1) added shared assertions for file existence and content without importing cloud clients.
