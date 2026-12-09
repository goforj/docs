---
title: Configuration
description: Learn which GoForj configuration layer to change and when an App needs a restart or rebuild.
---

# Configuration

`forj new` creates `.goforj.yml` in your project root. The `forj` CLI uses it to generate the components you selected, build the app, and decide what to watch and run during development.

The compiled app runs without `.goforj.yml`. Set runtime values such as `API_HTTP_PORT` in the deployment environment or in a local `.env` file.

## Change a Runtime Setting

In the Project from [Quickstart](/getting-started/quickstart), press `Ctrl+C` to stop `forj dev` and set the default App's HTTP port in `.env`. Update `APP_URL` to match if you want printed links in `forj dev` to use port `3001` as well.

```dotenv
API_HTTP_PORT=3001
```

Start only the HTTP runtime.

```bash
forj api
```

In another terminal, verify the listener returns `200` on the new port.

```bash
curl -fsS -o /dev/null -w '%{http_code}\n' http://localhost:3001/-/health
# 200
```

The HTTP runtime reads the port at startup. Restart it after changing that value, and switch `API_HTTP_PORT` back to `3000` when you are done testing if you want to keep the Quickstart default. For a running deployment, use [maintenance mode](/operations/#use-maintenance-mode) to pause HTTP traffic through the live control commands.

## Choose the Right Layer

| Change | Owner | What to do next |
| --- | --- | --- |
| Port, URL, secret, active driver, or connection value | `.env` or process environment | Restart the affected process. |
| Supported driver set or named generated resource | Environment configuration plus generated code | Run `forj build`, then restart. |
| Selected component, starter kit, additional App, or render option | `.goforj.yml` | Render or build as directed by the feature guide. |
| Local build, runtime, or watch command | `.goforj.yml` under `dev.apps` or `dev.watches` | Restart `forj dev`. |

## Edit Local Environment

Keep local values and secrets in `.env` or `.env.host`. A full render regenerates `.env.local`. Commit `.env.example` as the key inventory and `.env.testing` as the test profile. Process environment variables take precedence. See [Environment File Resolution](/reference/configuration#environment-file-resolution) for the exact load order and behavior.

`forj dev` and `forj build` initialize a missing `.env` from `.env.example` and generate fresh local values for framework signing and diagnostic keys. Use the hidden prompt to enter a local secret.

```bash
forj env:set DISCORD_TOKEN
```

The next build adds the new key to the committed files with a blank value. Add safe shared defaults directly to `.env.example`. Run `forj env:check` in CI and review changes to committed environment files for secrets. The [Configuration Reference](/reference/configuration#environment-file-resolution) also covers upgrades from an unmanaged `.env.testing`.

## Select a Driver

With the cache component enabled, set its supported drivers and choose one at startup.

```dotenv
CACHE_SUPPORTED_DRIVERS=memory,redis
CACHE_DRIVER=memory
```

`CACHE_SUPPORTED_DRIVERS` determines which cache drivers are compiled into the app. `CACHE_DRIVER` chooses one of those drivers at startup.

Restart after changing `CACHE_DRIVER` to a driver already compiled into the App. Run the build when you change `CACHE_SUPPORTED_DRIVERS` so GoForj can update the generated imports.

```bash
forj build
```

The same pattern applies to databases, storage, queues, events, mail, search, feature flags, and notifications. See [Environment Reference](/reference/env-vars#resolution-and-naming) for the complete contract.

## Change the Project

Keep the Project's existing components when you enable another one. For example, this configuration adds `scheduler` to the Quickstart app:

```yaml
render:
  components: [cli, web_api, scheduler]
```

Follow [Task Scheduling](/async/scheduler#generate-a-schedule) to apply the change and register a task. See [Local Development](/developer-tools/forj-dev) to configure which commands run under `forj dev`.

## When to Rebuild or Restart

`forj dev` rebuilds and restarts configured Apps when it sees relevant source or environment changes. Restart the development loop after changing its own command configuration. Use `forj build` to rebuild explicitly outside that loop. [Build the App](/core/#build-the-app) explains which changes affect compiled code.

## Next Steps

- [Choose a Starter Kit](/getting-started/starter-kits) explains the optional frontend kits for apps with Web UI enabled.
- [Configuration Reference](/reference/configuration) lists `.goforj.yml`, environment resolution, and build-time configuration behavior.
- [Environment Reference](/reference/env-vars) lists every public environment variable.
- [Local Development](/developer-tools/forj-dev) explains local build, frontend, runtime, and custom-watch lifecycles.
- [Build the App](/core/#build-the-app) explains generated ownership and rebuild boundaries.
