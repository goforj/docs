---
title: Build Frontend Assets
description: Build your frontend into the Go binary and check that the binary serves it.
---

# Build Frontend Assets {#frontend-integration}

A GoForj app can serve its frontend from the same binary as its API. All three [starter kits](/getting-started/starter-kits) set this up for you. For a custom frontend, first configure its [build directory and command](/reference/configuration#spa-fields).

<span id="source-and-build-output"></span>

## Build the Binary {#build-and-deployment}

From the project root, build the app.

```bash
forj build
```

GoForj installs frontend dependencies as needed, builds the browser assets in `cmd/app/frontend/dist/`, and embeds them in `bin/app`. A later build reuses assets that are still current.

## Verify the Frontend

Stop `forj dev` to free the app's port. From the project root, start the binary you just built.

```bash
./bin/app api
```

Open `http://localhost:3000`, or the address you configured. Open a page and refresh it. For Vue and React, try a nested route such as `/settings/profile`. If the page calls your API, try that action too. Once the page and API work from the binary, follow [Deploy an App](/operations/).

<span id="development-lifecycle"></span>
<span id="kit-guides"></span>

## During Development

Run `forj dev` while editing. For Vue and React with `vite: true`, open **Frontend (hot reload)** to see edits as you save. For templ + htmx, GoForj rebuilds the app when you edit a template. For files to edit and examples, see the [Vue](/frontend/vue-starter-kit), [React](/frontend/react-starter-kit), or [templ + htmx](/frontend/templ-htmx-starter-kit) guide.

<span id="backend-boundary"></span>

Vue and React expose `FRONTEND_` settings to browser code as `import.meta.env.VITE_*`. Use those settings for public values. Keep credentials in the Go app.

::: details Building another app
An app named `admin` has its own frontend in `cmd/admin/frontend/`. Run `forj admin build` to embed its assets in `bin/admin`.
:::
