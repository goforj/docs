---
title: Apps
description: See what the App behind your first route owns, how GoForj builds it, and when to add another App.
---

<span id="core-concepts"></span>
<span id="choose-a-concept"></span>

# Apps

The `photodrop` Project from [Quickstart](/getting-started/quickstart) has one App named `app`. The App owns the binary that serves `GET /api/v1/users/42` from [Your First Route](/getting-started/first-route), along with its commands and the dependencies those commands use.

<span id="apps-and-runtimes"></span>
<span id="why-apps-exist"></span>
<span id="the-default-app"></span>
<span id="what-belongs-where"></span>

## What the App Owns {#app-owned-composition}

Keep feature code under `internal/` and choose what the App exposes under `app/`. Most Projects can start with one App and add packages as they grow.

| Location | What It Owns |
| --- | --- |
| `internal/users/` | The user controller, service, and tests |
| `app/` | Routes, commands, schedules, and lifecycle hooks for the default App |
| `app/wire/` | Providers and the code that constructs the App |
| `cmd/app/main.go` | The binary entrypoint |

Enabled components determine which files exist. Edit [App-owned files](/reference/generated-files#application-and-app-composition) such as `app/routes.go` and `app/wire/inject_services_app.go`. GoForj preserves them when it renders the Project again. Files marked `DO NOT EDIT`, such as `app/wire/wire_gen.go`, are regenerated from their inputs.

## Build the App

Run `forj build` from the Project root to refresh component code, run Wire and API indexing, and compile `bin/app`. In [Local Development](/developer-tools/forj-dev), `forj dev` runs that build as needed.

- Render after changing the selected components or starter kit in `.goforj.yml`, then build. See the [SQLite setup](/data/migrations#enable-sqlite) for an example.
- Build after changing Go source, provider sets, supported drivers, or named resources. These changes can affect constructor calls, generated accessors, or API artifacts.
- Restart after changing startup settings such as a port or the active driver when the binary already supports it.

See [Build and Generate](/reference/cli#build-and-generate) for individual generators and [Configuration](/getting-started/configuration#choose-the-right-layer) for setting ownership. If a generated file needs to change for every Project, update its framework template or generator and [verify the rendered output](/testing/rendered-app-smoke-tests).

<span id="work-with-the-app-model"></span>
<span id="add-a-named-app"></span>
<span id="add-another-app"></span>

## When to Add Another App

Add an App when part of the Project needs its own binary, routes, or dependency graph. A staff API can share feature packages with the default App while controlling its own access and deployment.

```bash
forj make:app admin --components web-api
```

The command creates `cmd/admin/`, `app/admin/`, and `app/admin/wire/` in the same Go module and records the selected components in `.goforj.yml`. Running `forj admin make:controller reports` puts its code in `internal/reports` and connects its provider and routes to `admin`. See the [`make:app` reference](/reference/make-commands#make-app) for flags and development enrollment.

## Select an App {#app-identity-and-command-selection}

An unprefixed App command selects `app`. After adding an HTTP-enabled `admin` App, list the registered routes for each.

```bash
forj route:list
forj admin route:list
```

The first table shows the users route from Your First Route if you added it. The second shows the routes registered in `admin`. Each App builds to its own binary, `bin/app` or `bin/admin`.

<span id="discovery-and-stable-ordering"></span>

GoForj discovers additional Apps through entrypoints such as `cmd/admin/main.go` and their composition files. The [App metadata](/reference/configuration#render-metadata-for-apps) in `.goforj.yml` records component and starter kit choices. [`dev.apps`](/developer-tools/forj-dev#choose-which-apps-participate) selects which Apps run under `forj dev`. The default App comes first, followed by additional Apps alphabetically. Their [default listener ports](/operations/runtime-processes#runtime-defaults) follow that order.

<span id="common-mistakes"></span>

## Runtime and Resource Boundaries

One App can run HTTP, workers, and schedules together or in separate processes. A runtime-capable binary launched without arguments starts its combined `run` command. A CLI-only binary shows help. See [Run the App](/operations/runtime-processes) for process choices and shared backends.

If multiple Apps use one physical database, give one App ownership of the [migration stream](/data/migrations#multi-app-projects). See [Resources](/core/named-resources) for logical resource names and how additional Apps scope them.

<span id="related-sections"></span>
<span id="next-steps"></span>
<span id="related-concepts"></span>

Continue with [Dependency Injection](/core/dependency-injection) to follow the constructor calls behind the users route.
