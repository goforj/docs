---
title: Vue Starter Kit
description: How the Vue starter kit is generated, owned, built, and served inside a GoForj App.
---

# Vue Starter Kit

The Vue starter kit is a generated frontend scaffold for apps that enable the Web UI component.

It gives the app a frontend project with Vue, Vite, TypeScript, routing, and styling. The development lifecycle or an explicit frontend build creates the initial `dist` artifact.

## Select the Kit

Start with the interactive Project wizard:

```bash
forj new
```

Enable Web UI and choose Vue when prompted. Leave the component library On for the full dashboard and component showcase, or turn it Off for a smaller shell with an empty dashboard and no showcase routes. The new default app will include the Vue starter kit without requiring you to know component or starter-kit flags up front.

The Vue kit requires Web UI. Starter kits remain optional; choose `none` when the App owns a different frontend.

If you select the demo App, the demo supplies its own frontend and the wizard skips the normal starter-kit selection.

## What the Kit Creates

The Vue starter kit creates:

```text
cmd/app/frontend/
  package.json
  vite.config.ts
  src/
    App.vue
    main.ts
    router.ts
    style.css
```

These files are application source. Edit components, routes, and styles as you would in any Vue project.

## Rendering Behavior

When the Vue starter kit is scaffolded, the existing app frontend directory can be replaced.

Do not select the starter kit over an existing custom frontend unless replacing it is intentional.

## Development

From the Project root, start the Go App and Vite together.

```bash
forj dev
```

Open the URL labeled **Frontend (hot reload)** for your App. Edit a Vue component and save it. Vite updates the page while the Go API keeps running. Relative `/api` requests go through Vite to Go. Open **Go App (embedded frontend)** to see the frontend bundled into the running Go binary.

Each frontend reports its own URL after it starts. If another App already uses the preferred port, use the address printed for this App. Press `u` in the interactive terminal to show the URLs again.

New Vue Apps enable this with `vite: true` under `dev.apps.<app>.spas.frontend` in `.goforj.yml`. To opt in with an existing Vue App, add the same field to its [SPA configuration](/reference/configuration#spa-fields) and restart `forj dev`.

## Build for Deployment

The default deployment remains one App binary. Vue compiles into `frontend/dist`, then `forj build` embeds those assets alongside the Go application.

To package your latest frontend edits, run the Project build from the root directory.

```bash
forj build
```

Expected result: GoForj installs npm dependencies and rebuilds Vue when its source or output is stale, `cmd/app/frontend/dist` contains the production frontend, and `bin/app` contains the App that serves it. An unchanged build skips the npm work. The default deployment does not need a separate frontend server or static-site release.

Verify both halves of that handoff before release:

```bash
npm --prefix cmd/app/frontend run build
npm --prefix cmd/app/frontend run preview
```

The first command must finish without Vue, TypeScript, or Vite errors. The second serves `dist` for a browser smoke test of direct navigation and client-side route refreshes. Stop the preview server after that frontend-only check; it is not the deployment process.

Then build and run the actual artifact:

```bash
forj build
./bin/app api
```

Open the App URL and request one nested client route directly. Expected result: the built Go binary serves the Vue entry point and the router renders that route without a Vite development server. Also verify one API request from the production bundle so an incorrect API origin or cookie policy is caught before rollout.

## Additional Apps

To create an additional App and include its frontend in the dev session, run this from the Project root.

```bash
forj make:app admin --components web-api,web-ui --starter-kit vue --dev-run run
```

Its frontend lives in `cmd/admin/frontend/`.

## Next Steps

- [Choose a Starter Kit](/getting-started/starter-kits)
- [forj dev](/developer-tools/forj-dev)
- [HTTP Runtime](/operations/runtime-processes#http)
- [`make:app` Reference](/reference/make-commands#make-app) lists starter-kit and component options.
