---
title: React Starter Kit
description: How the React starter kit is generated, owned, built, and served inside a GoForj App.
---

# React Starter Kit

The React starter kit gives Apps with Web UI enabled an App-owned client-side shell.

It uses React 19, Vite, TypeScript, Tailwind CSS, shadcn/ui, and React Router. Its product surface matches the Vue kit so choosing a frontend framework does not create a different GoForj application model.

## Select the Kit

Start with the interactive Project wizard:

```bash
forj new
```

Enable Web UI and choose React when prompted. Leave the component library On for the full dashboard and component showcase, or turn it Off for a smaller shell with an empty dashboard and no showcase routes. The new default app will include the React starter kit without requiring you to know component or starter-kit flags up front.

The React kit requires Web UI. Starter kits remain optional; choose `none` when the App owns a different frontend.

## What the Kit Creates

The default App receives:

```text
cmd/app/frontend/
  components.json
  goforj.env.ts
  package.json
  vite.config.ts
  src/
    App.tsx
    main.tsx
    style.css
    components/ui/
    lib/
```

These files are application source. Edit components, routes, forms, styles, and API calls as you would in any React project.

## Backend Integration

`goforj.env.ts` resolves the active App and backend URL from Project configuration. Vite proxies `/api` to that backend during development.

Project variables prefixed with `FRONTEND_` become `VITE_` values for the frontend.

Keep credentials and server-only secrets out of frontend variables.

## Development

From the Project root, start the Go App and Vite together.

```bash
forj dev
```

Open the URL labeled **Frontend (hot reload)** for your App. Edit a React component and save it. Vite updates the page while the Go API keeps running. Relative `/api` requests go through Vite to Go. Open **Go App (embedded frontend)** to see the frontend bundled into the running Go binary.

Each frontend reports its own URL after it starts. If another App already uses the preferred port, use the address printed for this App. Press `u` in the interactive terminal to show the URLs again.

New React Apps enable this with `vite: true` under `dev.apps.<app>.spas.frontend` in `.goforj.yml`. To opt in with an existing React App, add the same field to its [SPA configuration](/reference/configuration#spa-fields) and restart `forj dev`.

## Build for Deployment

The default deployment remains one App binary. React compiles into `frontend/dist`, then `forj build` embeds those assets alongside the Go application.

To package your latest frontend edits, run the Project build from the root directory.

```bash
forj build
```

Expected result: GoForj installs npm dependencies and rebuilds React when its source or output is stale, `cmd/app/frontend/dist` contains the production frontend, and `bin/app` contains the App that serves it. An unchanged build skips the npm work. The default deployment does not need a separate frontend server or static-site release.

## Auth-Aware Surfaces

When Auth is enabled, the starter contains login, registration, password reset, settings, and session-aware application patterns. The browser uses the generated `HttpOnly` cookie model; it should not move access or refresh tokens into local storage.

When Auth is disabled, auth-specific behavior should not become a hidden frontend requirement.

## Testing

Use normal React component and route tests for App-owned behavior. Verify backend integration against relative `/api` paths so development proxying and embedded production serving use the same browser contract.

Run a production frontend build before shipping changes that affect routing, assets, or environment resolution.

::: warning Rendering again
Rendering the React starter kit writes its conventional frontend files. Review and preserve customized files before rerendering the kit into an existing app.
:::

## Additional Apps

To create an additional App and include its frontend in the dev session, run this from the Project root.

```bash
forj make:app admin --components web-api,web-ui --starter-kit react --dev-run run
```

Its frontend lives in `cmd/admin/frontend/`. App-specific frontend variables use the app prefix, such as `ADMIN_FRONTEND_BACKEND_URL`.

## Next Steps

- [Choose a Starter Kit](/getting-started/starter-kits) compares the available choices.
- [HTTP Runtime](/operations/runtime-processes#http) explains the backend API boundary.
- [Auth](/security/auth) explains generated browser authentication.
- [forj dev](/developer-tools/forj-dev) explains the coordinated development loop.
- [`make:app` Reference](/reference/make-commands#make-app) lists starter-kit and component options.
