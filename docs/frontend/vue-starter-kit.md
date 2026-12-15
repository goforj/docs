---
title: Vue Starter Kit
description: Edit the Vue dashboard, add client-side routes, and call the Go API during development.
---

# Vue Starter Kit

The Vue kit serves a Vue 3 app from your Go binary. Pages are Vue components, Vue Router handles navigation, and the kit includes Tailwind CSS and shadcn-vue components.

<span id="select-the-kit"></span>
<span id="development"></span>

## Run the App

In `forj new`, enable **Web UI** and [choose Vue](/getting-started/starter-kits). With Node.js and npm installed, run this from the new project directory.

```bash
forj dev
```

Open the URL labeled **Frontend (hot reload)** for your app. Vite prints the port it actually bound. Press `u` to show the URLs again. If [frontend Auth](/getting-started/starter-kits#select-a-kit) is on, sign in to open the dashboard.

<span id="what-the-kit-creates"></span>

## Try a Dashboard Edit

Open `cmd/app/frontend/src/views/DashboardView.vue`. Add this line just inside the dashboard's `<section>`.

```html
<h1>Recent posts</h1>
```

Save the file. Vite updates the dashboard to show **Recent posts** while the Go API keeps running.

| To change | Edit under `cmd/app/frontend/src/` |
| --- | --- |
| Pages and their URLs | Page components in `views/` and route definitions in `router.ts` |
| Shared UI | Vue components in `components/` |
| App-wide styles | `style.css` |

<span id="rendering-behavior"></span>

Commit frontend edits before [rendering a different kit](/getting-started/starter-kits#understand-ownership). A render can replace matching files.

## Use Vite While Editing

New Vue apps enable `vite: true` under `dev.apps.<app>.spas.frontend` in `.goforj.yml`. For an existing app, add that setting to its [SPA configuration](/reference/configuration#spa-fields) and restart `forj dev`.

Use relative `/api` URLs in your components. Vite forwards those requests to Go during development. Open **Go App (embedded frontend)** to see the assets bundled into the running binary.

<span id="build-for-deployment"></span>
<span id="next-steps"></span>

When you're ready to ship, [build and verify the Go binary](/frontend/#build-and-deployment).

<span id="additional-apps"></span>

::: details Add a Vue frontend to another app
Run `forj make:app admin --components web-api,web-ui --starter-kit vue --dev-run run`. Its Vue source lives in `cmd/admin/frontend/`.
:::
