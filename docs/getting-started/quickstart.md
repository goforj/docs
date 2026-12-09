---
title: Quickstart
description: Create a GoForj HTTP app, run it locally, and check its health endpoint.
---

# Quickstart

Create a local HTTP app and send your first request.

::: info
GoForj is in 0.x [public beta](/versions/#public-beta). While it runs production workloads today, updates before v1.0 may include breaking changes.
:::

<span id="prerequisites"></span>

## Install GoForj

You need [Go 1.27 or newer](https://go.dev/doc/install). Install the CLI and check its version.

```bash
go install github.com/goforj/goforj/cmd/forj@latest
forj --version
```

<span id="generate-the-project"></span>

## Create the app

```bash:no-line-numbers
forj new
```

Use these settings and accept the other defaults.

| Wizard prompt | Your choice |
| --- | --- |
| Project Name | `my-app` |
| Components | Press `c` to clear the defaults, then select **Web API**. |
| Atlas - Agent Support | **Skip** |
| Project Path | `./my-app` |

The wizard saves your choices in `my-app/.goforj.yml`. The `forj` CLI uses this file during development and builds. The compiled app runs without it.

<span id="start-the-app"></span>

## Run the app

```bash
cd my-app
forj dev
```

When you see `Dev ready`, leave the app running.

::: details If port 3000 is in use
In the project's `.env` file, set `API_HTTP_PORT` to a free port and update `APP_URL` to match. Run `forj dev` again and use that port for the health check and in the next guide.
:::

<span id="make-the-first-request"></span>

In a second terminal, request the health endpoint.

```bash
curl http://localhost:3000/-/health
# {"status":"ok"}
```

<span id="run-the-first-test"></span>

To run the tests, use `go test ./...` from the `my-app` directory.

<span id="next-steps"></span>

Next, [add a route that returns a user as JSON](/getting-started/first-route).
