---
title: Apps
description: Learn what belongs to the default app and when to add another binary to the same Go project.
---

<span id="core-concepts"></span>
<span id="choose-a-concept"></span>

# Apps

A GoForj project starts with one app named `app`. It builds to one binary, `bin/app`, which can serve HTTP requests, run console commands, and process background jobs.

<span id="apps-and-runtimes"></span>
<span id="why-apps-exist"></span>
<span id="the-default-app"></span>
<span id="what-belongs-where"></span>

## What the App Owns {#app-owned-composition}

In [Your First Route](/getting-started/first-route), `internal/users/controller.go` handles the request for a user. The controller generator registers its routes in `app/routes.go`.

Keep feature code in packages under `internal/`. Use `app/` to choose the routes, commands, and schedules the app exposes. See [Project Structure](/getting-started/project-structure) to find the file for a particular change.

## Build the App

During development, `forj dev` rebuilds the app when you edit Go code. To build the binary yourself, run `forj build` from the project root. It generates the dependency wiring and compiles `bin/app`.

| Change | What to do |
| --- | --- |
| Components or starter kit in `.goforj.yml` | Run `forj render`, then build. |
| Supported drivers or named resources | Rebuild the binary. |
| Port or another runtime setting | Restart the app with the new value. |

<span id="work-with-the-app-model"></span>
<span id="add-a-named-app"></span>
<span id="add-another-app"></span>
<span id="runtime-and-resource-boundaries"></span>

## When to Add Another App

Keep new features in the default app while they deploy together. Even HTTP and background jobs can [run in separate processes](/operations/runtime-processes) using the same binary.

Add a second app when you want a separate binary. For example, a staff API can reuse the public API's user lookup code and expose its own routes. From the project root, create an app named `admin`.

```bash
forj make:app admin --components web-api
```

The staff API builds to `bin/admin`. It has its own routes in `app/admin/routes.go` and can import the same packages under `internal/`.

<span id="app-identity-and-command-selection"></span>
<span id="discovery-and-stable-ordering"></span>

Run `forj admin route:list` to list the staff API's routes. Run `forj route:list` to list the default app's routes.

<span id="common-mistakes"></span>
<span id="related-sections"></span>
<span id="next-steps"></span>
<span id="related-concepts"></span>

See [Local Development](/developer-tools/forj-dev#choose-which-apps-participate) to choose which apps run under `forj dev`. Continue to [Dependency Injection](/apps/dependency-injection) to see how GoForj connects a controller to the service it uses.
