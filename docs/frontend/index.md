---
title: Build Frontend Assets
description: Build frontend assets into the Go app binary and verify the deployment artifact.
---

# Build Frontend Assets {#frontend-integration}

Run `forj build` from your Project root to build frontend assets into the Go app binary. First-party starter kits configure this build for you. For a custom frontend, configure its [SPA path and build command](/reference/configuration#spa-fields) first.

## Build and Verify {#build-and-deployment}

```bash
forj build
```

Expect current production assets in `cmd/app/frontend/dist/` and an executable at `bin/app`. The build checks every SPA configured under `dev.apps`, including additional apps. For npm-based SPAs, it installs dependencies and rebuilds stale assets before compiling Go. An unchanged build reuses assets from a successful `forj dev` or `forj build`.

Stop any running development app, then start the built HTTP server:

```bash
./bin/app api
```

Open your app URL. Verify that `/` serves the frontend and that one frontend action reaches its backend route. For client-side routing, open a nested route directly and refresh it. These requests check the embedded assets without a frontend development server.

Deploy the tested binary using [Deploy an App](/operations/). The embedded frontend does not need a separate static-file service. Build additional apps separately, such as `forj admin build` for `bin/admin`.

## Source and Build Output

The default app uses:

```text
cmd/app/frontend/       frontend source and package configuration
cmd/app/frontend/dist/  browser assets produced by the frontend build
cmd/app/main.go         embeds and registers the built assets before App launch
```

An additional app uses the same layout under `cmd/<app>/frontend/` and embeds only its own `dist` directory. Preserve asset registration in the framework-managed `main.go`. It runs before Wire assembles the HTTP server. Keep application routes and services under `app/` and `internal/`.

## Development Lifecycle

Use [Local Development](/developer-tools/forj-dev) for frontend watch ordering, rebuilds, and failure behavior. Vue and React also support a Vite development server with a proxy for relative `/api` requests. Follow the selected kit's guide for that workflow.

## Backend Boundary

Keep business behavior in Go services. Keep server-only credentials out of `FRONTEND_` variables because their values become browser-visible build inputs.

Vue and React use the generated JSON API and cookie-based Auth routes. The templ + htmx kit owns server-rendered browser routes and calls the same app services from Go controllers.

<span id="kit-guides"></span>

Use [Choose a Starter Kit](/getting-started/starter-kits) to compare kits and find their framework-specific commands.
