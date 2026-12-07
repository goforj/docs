---
title: Local Development
searchTitle: Run Locally with forj dev
description: Start your app with forj dev, see what rebuilds when you save, and choose which apps run locally.
---

# Local Development {#local-development-with-forj-dev}

Run `forj dev` to build and start your app. Leave it running while you work. When you save a watched file, GoForj rebuilds what changed and restarts the affected app after the build succeeds.

## Start the App {#start-the-development-loop}

Run this command from the directory containing `.goforj.yml`.

```bash
forj dev
```

Wait for `Dev ready`. If your app serves HTTP, use the URL printed in the transcript. Check the [Quickstart app's](/getting-started/quickstart) health endpoint from a second terminal.

```bash
curl http://localhost:3000/-/health
# {"status":"ok"}
```

Keep the session running as you [add a route](/getting-started/first-route). After the rebuild, send a request to the new route to check your change. To invoke a single App command from another terminal, use `forj run <command>`.

## What Happens When You Save

<span id="default-app-lifecycle"></span>
<span id="environment-changes"></span>

| You change | GoForj does |
| --- | --- |
| Go code or a `.templ` file | Rebuilds the app. The templ starter kit watches `.templ` files and ignores the generated `*_templ.go` files. |
| A Vue or React file | Builds the app's frontend first. A successful frontend build triggers the Go rebuild. |
| A root `.env` or `.env.*` file | Reloads the environment and coordinates rebuilds for the apps in the session, including apps with custom build watch lists. |

With the standard runtime, a build failure leaves the last working process running. A failed frontend build also prevents the dependent Go rebuild. Read the first error in the transcript, fix it, and save again.

## Run One App or Several {#choose-which-apps-participate}

<span id="multi-app-projects"></span>
<span id="what-forj-dev-owns"></span>

Suppose your Project has a public API named `app` and a separate `admin` app. When both are listed under `dev.apps` in `.goforj.yml`, choose which ones to build, watch, and run for the current session.

| Command | Apps managed |
| --- | --- |
| `forj dev` | Both `app` and `admin`, along with any other listed apps. |
| `forj admin dev` | Only `admin`. Keep its entry under `dev.apps`. |

The Project's custom watches run in either session. To exclude `admin` from future dev sessions, remove its entry from `dev.apps`. Set `dev.apps` to `{}` to run only custom watches. See [app participation settings](/reference/configuration#app-participation) for CLI-only apps and older configurations.

## Customize an App Lifecycle

<span id="add-a-custom-watch"></span>

Change the commands under the app's entry in `.goforj.yml`. This excerpt shows the build and run commands GoForj writes for a new Web API Project.

```yaml
dev:
  apps:
    app:
      build:
        exec: forj build -o ./bin/app
      run:
        exec: ./bin/app
```

The default runtime launches the App binary without arguments, which selects `run`. To run a worker during development, set `run: worker --queue reports` under the App's entry. Set `run: false` to keep the build and skip the runtime. See [App lifecycle settings](/reference/configuration#app-development-lifecycles) for custom commands, frontend paths, file filters, and build reuse.

Use [`dev.watches`](/reference/configuration#custom-watches) for independent work such as regenerating a client when its schema changes. These commands share the transcript. If an App build depends on that work, run it in the App's build command.

## Startup and Shutdown

At startup, GoForj builds any App commands needed by `dev.pre`, runs the pre-tasks, and prepares the configured databases. Tasks that need the schema run after migration. GoForj then builds the frontends and Apps and starts their runtimes and watchers. See [Development Tasks](/reference/configuration#development-tasks) for setup and teardown commands.

Press Ctrl+C to stop the session. GoForj runs the configured `dev.down` tasks when `dev.down_on_exit` is enabled. If dependencies are still running after an interrupted session, run `forj down` from the Project root. It stops at the first failing task.

## Use the Dev Transcript {#transcript-and-controls}

<span id="common-mistakes"></span>
<span id="next-steps"></span>

Press `?` in the interactive session to find commands for restarting watchers, rendering the Project, and opening local URLs. If your build depends on a local Go module, check its path under [module replacements](/reference/configuration#module-replaces). You can also follow the transcript in [Lighthouse](/operations/lighthouse) when devwatch support is enabled.

For production, [run the built binary under a supervisor](/operations/runtime-processes).
