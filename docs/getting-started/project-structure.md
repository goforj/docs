---
title: Project Structure
description: Find your feature code, see what GoForj registers automatically, and locate the project settings.
---

# Project Structure

Keep code for each feature in its own package under `internal/`. The `app/` directory connects those packages to the routes and commands your app exposes.

<span id="three-ownership-rules"></span>

## Inside the Default App {#default-app-layout}

To change the response from [your first route](/getting-started/first-route), edit `internal/users/controller.go`.

```text:no-line-numbers
my-app/
├── internal/users/controller.go  # Returns the user as JSON
├── app/
│   ├── routes.go                 # Collects the app's routes
│   └── wire/                     # Wires up the app's dependencies
└── cmd/app/main.go               # Starts the app
```

`forj make:controller users` registers the controller and its routes automatically.

## Find the File to Edit {#where-common-changes-go}

For a blog, keep publishing code in `internal/posts/` and comment handling in `internal/comments/`.

| To change | Example file |
| --- | --- |
| [The users route](/applications/controllers) | `internal/users/controller.go` |
| [User lookup logic](/applications/services#share-the-user-lookup) | `internal/users/service.go` |
| [The post model and repository](/data/repositories) | `internal/posts/post.go` |
| [The command to publish a post](/applications/commands) | `internal/posts/publish_cmd.go` |
| [When to publish scheduled posts](/async/scheduler) | `internal/posts/publish_drafts_schedule.go` |
| [The data in a comment-added event](/async/events) | `internal/comments/added_event.go` |
| [How a subscriber responds to a new comment](/async/event-subscribers) | `internal/comments/added_subscriber.go` |
| [The job that notifies the post's author](/async/jobs) | `internal/comments/notify_author_job.go` |
| [Startup or shutdown hooks](/apps/app-lifecycle) | `app/lifecycle.go` |

<span id="component-owned-packages"></span>

Configured resources live under `internal/resources/`. For example, `internal/resources/caches/` supplies cache stores. The feature that uses a store owns its cache keys and decides when to invalidate them.

## Files You Can Edit {#which-files-can-i-edit}

<span id="application-owned-files"></span>

The users controller is yours to edit. `forj render` preserves your changes to `internal/users/controller.go`, your timestamped migration files, and app registration files such as `app/routes.go`.

<span id="framework-managed-files"></span>
<span id="tool-owned-and-build-output"></span>
<span id="build-and-verify-changes"></span>
<span id="starter-kit-and-demo-scaffold"></span>

If a file says `DO NOT EDIT`, GoForj regenerates it. Check [File Ownership](/reference/generated-files) for a specific path or [Starter Kits](/getting-started/starter-kits#understand-ownership) before rerendering a customized frontend.

## Root Configuration {#configuration-at-the-project-root}

| File | Purpose |
| --- | --- |
| `.goforj.yml` | Settings the `forj` CLI uses during development and builds. The compiled app runs without it. |
| `.env` and `.env.host` | Private runtime settings and host-specific overrides. |
| `.env.example` | Settings to share with anyone setting up the project. |
| `.env.testing` | Settings for tests. |
| `.env.local` | Local development defaults that a full render regenerates. |
| `go.mod` | The Go module path and dependencies. |

<span id="growing-the-project"></span>

## Additional Apps

An additional app shares the project's Go module and feature packages. Add one when you need a separate binary, such as a staff API named `admin`.

| | Default app | Staff API |
| --- | --- | --- |
| Entrypoint | `cmd/app/main.go` | `cmd/admin/main.go` |
| Routes and wiring | `app/` and `app/wire/` | `app/admin/` and `app/admin/wire/` |
| Binary | `bin/app` | `bin/admin` |

<span id="multiple-apps-and-spas"></span>

See [Add another app](/apps/#when-to-add-another-app) for the command and [Multi-App Migrations](/data/migrations#multi-app-projects) for database ownership.

<span id="next-steps"></span>

Continue to [Configuration](/getting-started/configuration) to change the app's port.
