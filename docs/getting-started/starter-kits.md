---
title: Choose a Starter Kit
description: Choose a frontend starting point and understand what changing it replaces.
---

# Choose a Starter Kit

A starter kit supplies the first frontend for an app with Web UI enabled. Choose it during app creation based on where you want rendering and interaction logic to live.

## Choose the Rendering Model

| Starter kit | Rendering model | Choose it when |
| --- | --- | --- |
| [Vue](/frontend/vue-starter-kit) | Vue 3 client application with Vite, TypeScript, Tailwind, and shadcn-vue | Your team wants Vue components and client-side routing. |
| [React](/frontend/react-starter-kit) | React 19 client application with Vite, TypeScript, Tailwind, and shadcn/ui | Your team wants React components and client-side routing. |
| [templ + htmx](/frontend/templ-htmx-starter-kit) | Server-rendered templ pages with htmx, Tailwind, and Basecoat | Your team wants routes, view models, and HTML rendering to remain in Go. |
| None | Plain Web UI placeholder | You already have a frontend or want to build one without starter scaffolding. |

All three first-party kits produce app-owned source. The choice changes the frontend implementation, not GoForj's route, service, configuration, or dependency-injection model.

## Select a Kit

All three first-party kits use Node.js and npm to install packages and build browser assets. Run the Project wizard:

```bash
forj new
```

Enable **Web UI** on the **Components** screen to see the **Starter Kit** screen. It is skipped when **Web UI** is off.

Highlight a first-party kit, then choose whether to include its **Component library** on the same screen. Leave it **On** for the full dashboard and component showcase, or press `Space` to switch it **Off** for a smaller shell with an empty dashboard and no showcase pages. Press `Enter` to continue. The component library defaults to `On` when omitted from configuration.

On the following **Extras · Demo App** screen, choosing **Uptime Gopher** replaces your starter-kit selection with the demo's own frontend (`none`). Choosing **Gopher Eats** selects the Vue starter kit with `component_library` turned off.

The default app places frontend source under `cmd/app/frontend/`. An additional app such as `admin` uses `cmd/admin/frontend/`.

## Run It

For the default app:

```bash
forj dev
```

The generated development configuration installs the kit's frontend dependencies and runs its App-owned SPA build. A successful build writes browser assets to `cmd/app/frontend/dist`, then the Go build embeds them in the app binary. Outside the development loop, `forj build` installs dependencies and rebuilds stale SPA assets before compiling the binary.

Open `http://localhost:3000` after `forj dev` reports that the app is ready. The page you see depends on the selected kit and enabled components.

## Change a Kit Deliberately

The default App selects its kit with `render.starter_kit` in `.goforj.yml`. When you change kits and run `forj render`, GoForj copies the new kit into the frontend directory and overwrites matching files. Review local files left from the previous kit as part of the migration.

::: warning Preserve Application Code
Treat a starter-kit change as a frontend migration. Commit or copy customized files from `cmd/app/frontend/` first, change `render.starter_kit`, run `forj render`, then port your product-specific pages and components into the new frontend. Do not use a kit change as an in-place dependency upgrade.
:::

Valid values are:

```yaml
render:
  starter_kit: vue # vue, react, templ_htmx, or none
  starter_kit_options:
    component_library: false
```

`starter_kit_options.component_library` applies to the selected first-party kit. Omit it, or set it to `true`, to include the component showcase. Set it to `false` to keep the kit's working shell while omitting the showcase navigation and pages.

Setting the value to `none` stops starter-kit scaffolding on later renders. It does not delete an existing frontend.

The `templ_htmx` kit also includes framework-managed UI files under `internal/starterui/` that a full `forj render` refreshes. Include that package in your migration review when switching to or from the server-rendered kit.

After the render, verify the replacement before restoring application changes:

```bash
forj dev
```

Confirm that the app starts and that `/` serves the new frontend. Then run the frontend-specific build and test commands documented by the selected kit.

## Understand Ownership

Edit starter-kit source like normal application code. Keep your changes in version control so you can restore files that a later render refreshes. Keep credentials out of browser-visible environment variables and test frontend changes in the selected framework.

## Next Steps

- Learn how to upgrade an existing Project safely in [Upgrading](/getting-started/upgrading).
- Read [Build Frontend Assets](/frontend/) to inspect and verify the embedded deployment artifact.
- Open the guide for your selected kit: [Vue](/frontend/vue-starter-kit), [React](/frontend/react-starter-kit), or [templ + htmx](/frontend/templ-htmx-starter-kit).
