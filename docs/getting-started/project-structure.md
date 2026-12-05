---
title: Project Structure
description: Find the files behind your first route and see where to put your next change.
---

# Project Structure

Put feature code in `internal/`. Use `app/` to register the routes, commands, and dependencies that the App exposes.

<span id="three-ownership-rules"></span>

## Default App Layout

These are the files behind the users endpoint in [Your First Route](/getting-started/first-route), along with the main Project settings.

```text:no-line-numbers
.
├── .goforj.yml
├── .env
├── go.mod
├── cmd/app/main.go
├── app/
│   ├── routes.go
│   └── wire/
└── internal/users/
    ├── controller.go
    ├── service.go
    └── service_test.go
```

The controller handles HTTP and calls the service. The provider files connect their constructors, and `app/routes.go` registers the routes. GoForj owns the entrypoint in `cmd/app/main.go`, which launches the App.

## Where Common Changes Go

| Change | Implementation | App Registration |
| --- | --- | --- |
| [Route or controller](/applications/controllers) | `internal/<domain>/controller.go` | `app/routes.go` and `inject_http_controllers_app.go` |
| [Service](/core/dependency-injection) | `internal/<domain>/service.go` | `inject_services_app.go` |
| [Model or repository](/data/repositories) | `internal/models/` or the feature package | `inject_repositories_app.go` |
| [Console command](/applications/commands) | `internal/cmd/` or the feature package | `app/commands.go` and `inject_cmd_app.go` |
| [Queue job](/async/jobs) | `internal/jobs/` or the feature package | `inject_jobs_app.go` |
| [Scheduled task](/async/scheduler) | `internal/schedules/` or the feature package | `inject_schedules_app.go` for generated tasks, `app/schedules.go` for direct registrations |
| [Startup or shutdown hook](/core/app-lifecycle) | In the service that owns the resource | `app/lifecycle.go` |

The provider files in the last column live under `app/wire/`. Make commands create implementations and update their registrations. For example, `forj make:command reports:sync` puts the command in `internal/reports/sync_cmd.go`. See [Package Placement](/reference/make-commands#organize-by-package-ownership) and [Wiring Recipes](/developer-tools/wiring-recipes#quick-map).

<span id="component-owned-packages"></span>

Enabled resources add packages under `internal/resources/`. For example, Wire supplies the configured cache stores from `internal/resources/caches/`. Keep cache keys and invalidation alongside the domain that uses them. The [File Ownership reference](/reference/generated-files#generated-go-output) lists the generated resource packages.

Application events and subscribers can use `internal/events/` or their owning domain. They use the bus from `internal/resources/eventbus/`. [Database migrations](/data/migrations#create-a-migration) start in `migrations/`, and the [HTTP server](/operations/runtime-processes#http) lives under `internal/http/`.

If your Project still has generated resource packages directly under `internal/`, follow the [migration steps](/getting-started/upgrading#migrate-resource-packages) before rendering or generating.

## Files You Can Edit {#which-files-can-i-edit}

<span id="application-owned-files"></span>

Edit your feature code, migrations, and App-owned registration files normally. GoForj preserves App registration files on a render. Make commands can update them when they add a route, command, or provider.

<span id="framework-managed-files"></span>
<span id="tool-owned-and-build-output"></span>

Change the inputs to generated files and rebuild. GoForj refreshes files such as `app/root_cmd.go` and `app/wire/wire.go` when it renders. It writes the Wire graph, resource accessors, API artifacts under `build/`, and binaries under `bin/` during the build. See [File Ownership](/reference/generated-files).

<span id="starter-kit-and-demo-scaffold"></span>

When a starter kit is selected, a full render refreshes kit files under `cmd/app/frontend/`. The templ + htmx kit also refreshes framework-owned files under `internal/starterui/`. Demo rendering refreshes its example packages and migrations. Keep feature code in your own packages and review the [starter-kit render rules](/getting-started/starter-kits#change-a-kit-deliberately) before rerendering a customized kit.

<span id="build-and-verify-changes"></span>

[Local Development](/developer-tools/forj-dev#what-happens-when-you-save) rebuilds after watched changes. Run `forj build` for an explicit build, or `forj route:list` to check route registration against current source.

## Root Configuration {#configuration-at-the-project-root}

| File | What It Controls |
| --- | --- |
| `.goforj.yml` | Components, App metadata, development tasks, and [module replacements](/reference/configuration#module-replaces) |
| `.env` and `.env.host` | Private runtime settings and host overrides |
| `.env.example` and `.env.testing` | Committed key inventory and test configuration |
| `.env.local` | Development overrides that a full render regenerates |

Keep private values you need to preserve in `.env` or `.env.host`. See [Configuration](/getting-started/configuration#choose-the-right-layer) for when changes require a restart, build, or render.

<span id="growing-the-project"></span>

## Additional Apps

One App can expose many feature packages. If you need a second binary, [add an App](/core/#when-to-add-another-app) such as `admin`. It gets its own entrypoint in `cmd/admin/` and registration files in `app/admin/`, including its Wire graph under `app/admin/wire/`.

The two Apps share `go.mod` and can import the same packages under `internal/`. Each App constructs its own services and builds its own binary. HTTP API artifacts go under `build/admin/` for `admin`. See [Multi-App Migrations](/data/migrations#multi-app-projects) for the App and connection directories.

<span id="multiple-apps-and-spas"></span>

With a starter kit, the `admin` App has its own frontend under `cmd/admin/frontend/`. `forj dev` builds the configured frontends before rebuilding their owning App. One App can manage several [SPA entries](/reference/configuration#spa-fields). The App controls how it serves or deploys their output.

<span id="next-steps"></span>

Follow [Dependency Injection](/core/dependency-injection) to see how the provider files turn the users service and controller into constructor calls.
