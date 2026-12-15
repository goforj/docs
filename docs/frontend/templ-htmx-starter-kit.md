---
title: templ + htmx Starter Kit
description: Edit a server-rendered Go page and use htmx to update it in the browser.
---

# templ + htmx Starter Kit

Go handlers serve the pages in this kit. Each handler passes data to a templ component, which renders HTML. htmx handles navigation and can update part of a page when a user submits a form.

## Create and Run

In `forj new`, enable **Web UI** and [choose templ + htmx](/getting-started/starter-kits). With Node.js and npm installed for the browser assets, run this from the new project directory.

```bash
forj dev
```

Open `http://localhost:3000`. With [frontend Auth](/getting-started/starter-kits#select-a-kit) enabled, sign in to reach the dashboard.

<span id="how-a-page-is-rendered"></span>

## Try a Dashboard Edit

The `Dashboard` handler in `internal/starterui/controller.go` serves `/` using `DashboardPage`. Open `internal/starterui/dashboard.templ` and add this line just inside `@shell(data) {`.

```templ
<h1>Recent posts</h1>
```

Save the file and refresh the dashboard after the rebuild. You should see **Recent posts**. Edit the `.templ` source whenever you change the page. GoForj regenerates the corresponding `*_templ.go` file.

## Where to Make Changes

| To change | Edit |
| --- | --- |
| A route or the data it passes to a page | `internal/starterui/controller.go` and `viewmodels.go` in the same package |
| Shared layout and navigation | `internal/starterui/layout.templ` |
| Browser interactions and styles | `app.ts` and `style.css` under `cmd/app/frontend/src/` |

A full render can refresh both the frontend files and `internal/starterui/`. Commit your edits first.

<span id="add-a-partial-update"></span>
<span id="browser-side-behavior"></span>

## How htmx Fits

The sidebar uses `hx-boost`. Clicking a link still requests a page from Go. htmx replaces the body with the returned HTML. The starter's `app.ts` initializes menus and other controls after each swap.

For a smaller update, return just the templ component that changed. For example, a post search form can use `hx-get="/posts/search"` and `hx-target="#results"`. Its Go handler returns the matching posts as HTML, and htmx places them in the results element.

## Auth-Aware Requests

With [frontend Auth](/getting-started/starter-kits#select-a-kit) enabled, the kit provides server-side login and logout. If a session expires, a page request redirects to `/login`. An htmx request gets `204 No Content` and an `HX-Redirect` header so the browser opens the login page.

The login form uses browser routes. Registration, password reset, and email verification need app-specific handlers. For a public dashboard with the JSON Auth API, turn frontend Auth off and keep Go Auth on.

<span id="test-rendered-behavior"></span>
<span id="build-for-deployment"></span>
<span id="next-steps"></span>

Run `go test ./internal/starterui` to check the rendered responses. To ship the app, [build and verify the Go binary](/frontend/#build-and-deployment).

<span id="add-the-kit-to-another-app"></span>

::: details Share views with another app
Run `forj make:app admin --components web-api,web-ui --starter-kit templ_htmx`. The admin app gets its own assets in `cmd/admin/frontend/`. Both apps use the same controllers and views in `internal/starterui/`, so an edit there affects both. Give each app its own UI package if their pages need to change independently.
:::
