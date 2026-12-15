---
title: React Starter Kit
description: Edit the React dashboard, work with React Router, and call the Go API during development.
---

# React Starter Kit

The React kit serves a React app from your Go binary. It includes React Router, TypeScript, Tailwind CSS, and shadcn/ui components.

<span id="select-the-kit"></span>
<span id="development"></span>

## Run the App

In `forj new`, enable **Web UI** and [choose React](/getting-started/starter-kits). With Node.js and npm installed, run this from the new project directory.

```bash
forj dev
```

Open the URL labeled **Frontend (hot reload)** for your app. Vite prints the port it actually bound. Press `u` to show the URLs again. Sign in if your app requires it.

<span id="what-the-kit-creates"></span>

## Try a Dashboard Edit

Open `cmd/app/frontend/src/App.tsx` and find `DashboardView`. Add this line inside the outer `<section>` it returns.

```tsx
<h1>Recent posts</h1>
```

Save the file. Vite updates the dashboard to show **Recent posts** while the Go API keeps running.

| To change | Edit under `cmd/app/frontend/src/` |
| --- | --- |
| A page or its URL | Its view and `<Route>` in `App.tsx` |
| Shared UI | Components in `components/ui/` |
| App-wide styles | `style.css` |

Commit frontend edits before [rendering a different kit](/getting-started/starter-kits#understand-ownership). A render can replace matching files.

<span id="backend-integration"></span>

## Use Vite While Editing

New React apps enable `vite: true` under `dev.apps.<app>.spas.frontend` in `.goforj.yml`. For an existing app, add that setting to its [SPA configuration](/reference/configuration#spa-fields) and restart `forj dev`.

Use relative `/api` URLs in your components. Vite forwards those requests to Go during development. Open **Go App (embedded frontend)** to see the assets bundled into the running binary.

<span id="auth-aware-surfaces"></span>

With [frontend Auth](/getting-started/starter-kits#select-a-kit) enabled, [Go Auth](/security/auth) manages the browser session with an `HttpOnly` cookie.

<span id="testing"></span>
<span id="build-for-deployment"></span>
<span id="next-steps"></span>

When you're ready to ship, [build and verify the Go binary](/frontend/#build-and-deployment).

<span id="additional-apps"></span>

::: details Add a React frontend to another app
Run `forj make:app admin --components web-api,web-ui --starter-kit react --dev-run run`. Its React source lives in `cmd/admin/frontend/`. To override the Vite proxy target for that app, set `ADMIN_FRONTEND_BACKEND_URL`.
:::
