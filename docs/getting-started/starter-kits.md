---
title: Choose a Starter Kit
description: Choose Vue, React, templ + htmx, or a plain starting page for your GoForj app.
---

# Choose a Starter Kit

In `forj new`, enable **Web UI** to see the **Starter Kit** screen. If you're building an API or CLI without a frontend, leave **Web UI** off.

<span id="choose-the-rendering-model"></span>

| Starter kit | What you get |
| --- | --- |
| [Vue](/frontend/vue-starter-kit) | Vue components with client-side routing. |
| [React](/frontend/react-starter-kit) | React components with client-side routing. |
| [templ + htmx](/frontend/templ-htmx-starter-kit) | HTML rendered in Go, with htmx for partial page updates. |
| None | A placeholder page for your own frontend. |

<span id="select-a-kit"></span>

Press `A` to toggle **Auth**. It starts on if you selected Go Auth. Turning it on also enables Go Auth and its dependencies. Turn it off to keep the dashboard public without removing Auth from your API.

Leave **Component library** on for a dashboard with example components. Press `Space` to turn it off and start with an empty dashboard. On the next screen, leave **Demo App** off to keep your selection.

## Try Your Kit {#run-it}

With Node.js and npm installed, start the app from your new project directory.

```bash
forj dev
```

For Vue or React, open the **Frontend (hot reload)** URL. For templ + htmx, open the Go app URL.

<span id="change-a-kit-deliberately"></span>

## Switching Kits Later {#understand-ownership}

To switch between Vue and React in the default app, move `cmd/app/frontend/` outside the project so you can carry over your edits. Set `render.starter_kit` in `.goforj.yml` to `vue` or `react`.

If Web UI is your only optional component, render it from the project root.

```bash
forj render --components web_ui
```

This creates the new frontend and refreshes shared HTTP files and wiring. If your app uses other components, choose the new kit in a separate `forj new` project and copy its `cmd/app/frontend/` into yours. Run `forj dev` to try the new dashboard.

Switching to or from **templ + htmx** also changes Go routes and controller registration. Use a fresh project with the same components and the target kit to compare `internal/starterui/`, `app/routes.go`, and `app/wire/inject_http_controllers_app.go`.

Choosing `none` leaves your existing frontend in place.
