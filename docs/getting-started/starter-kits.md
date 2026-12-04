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
| [templ + htmx](/frontend/templ-htmx-starter-kit) | Server-rendered templ pages with htmx and Tailwind | Your team wants routes, view models, and HTML rendering to remain in Go. |
| None | Plain Web UI placeholder | You already have a frontend or want to build one without starter scaffolding. |

All three first-party kits produce app-owned source. The choice changes the frontend implementation, not GoForj's route, service, configuration, or dependency-injection model.

## Select a Kit

Run the Project wizard:

```bash
forj new
```

Enable **Web UI**, then select one starter kit. The starter-kit step is skipped when Web UI is disabled. Selecting the Demo App also skips this step because the demo provides its own frontend.

For a first-party kit, the next step asks whether to include its component library. Leave it **On** for the complete dashboard and component showcase, or press Space to select **Off** for a smaller application shell with an empty dashboard and no showcase pages. The component library defaults to On for existing and new configuration that omits this choice.

The default app receives frontend source under:

```text
cmd/app/frontend/
```

An additional app such as `admin` receives its source under `cmd/admin/frontend/`.

## Run It

For the default app:

```bash
forj dev
```

The generated development configuration installs the kit's frontend dependencies and runs its App-owned SPA build. A successful build writes browser assets to `cmd/app/frontend/dist`, then the Go build embeds them in the app binary. Outside the development loop, `forj build` installs dependencies and rebuilds stale SPA assets before compiling the binary.

Open `http://localhost:3000` after `forj dev` reports that the app is ready. The page you see depends on the selected kit and enabled components.

## Change a Kit Deliberately

The default App selects its kit with `render.starter_kit` in `.goforj.yml`. When you change kits and run `forj render`, GoForj copies the new kit into the frontend directory and overwrites matching files. Review local files left from the previous kit as part of the migration.

::: warning Preserve application code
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

`templ_htmx` also generates Go-owned UI files under `internal/starterui/`, so include that package in the migration review when switching to or from the server-rendered kit.

After the render, verify the replacement before restoring application changes:

```bash
forj dev
```

Confirm that the app starts and that `/` serves the new frontend. Then run the frontend-specific build and test commands documented by the selected kit.

## Understand Ownership

Edit starter-kit source like normal application code. Keep your changes in version control so you can restore files that a later render refreshes. Keep credentials out of browser-visible environment variables and test frontend changes in the selected framework.

[Build Frontend Assets](/frontend/) covers building and verifying the embedded deployment artifact. The individual kit guides document their files, development commands, and backend integration.
