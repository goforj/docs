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

Leave **Component library** on for a dashboard with example components. Press `Space` to turn it off and start with an empty dashboard. On the next screen, leave **Demo App** off to keep your selection.

## Try Your Kit {#run-it}

With Node.js and npm installed, start the app from your new project directory.

```bash
forj dev
```

When you see `Dev ready`, open `http://localhost:3000` to see your dashboard.

<span id="change-a-kit-deliberately"></span>

## Switching Kits Later {#understand-ownership}

Commit your frontend edits before switching kits. When you change `render.starter_kit` in `.goforj.yml` and run `forj render`, GoForj overwrites matching files. Choosing `none` leaves your existing frontend in place.
