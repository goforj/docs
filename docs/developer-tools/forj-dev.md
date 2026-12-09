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

Keep the session running as you [add a route](/getting-started/first-route). After the rebuild, send a request to the new route to check your change. To run a single App command from another terminal, use `forj <command>`, such as `forj route:list`.

## What Happens When You Save

<span id="default-app-lifecycle"></span>
<span id="environment-changes"></span>

| You change | GoForj does |
| --- | --- |
| Go code or a `.templ` file | Rebuilds the app. The templ starter kit watches `.templ` files and ignores the generated `*_templ.go` files. |
| A Vue or React file | With `vite: true`, Vite updates the browser and the Go process keeps running. Otherwise, a successful frontend build triggers the Go rebuild. |
| A root `.env` or `.env.*` file | Reloads the environment and coordinates rebuilds for the apps in the session, including apps with custom build watch lists. |

With the standard runtime, a build failure leaves the last working process running. A failed frontend build also prevents the dependent Go rebuild. Read the first error in the transcript, fix it, and save again.

## Choose Which Apps to Run {#choose-which-apps-participate}

<span id="multi-app-projects"></span>
<span id="what-forj-dev-owns"></span>

If your project lists `app` and `admin` under `dev.apps` in `.goforj.yml`, you can run them together or pick one for this session.

| Run | Command |
| --- | --- |
| All configured apps | `forj dev` |
| Only `admin` | `forj admin dev` |

Custom watches run with either command. To change which apps participate by default, edit [`dev.apps` in the project configuration](/reference/configuration#app-participation).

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

Press `u` to show the current frontend and Go URLs. Press `?` in the interactive session to find commands for restarting watchers, rendering the Project, and opening local URLs. If your build depends on a local Go module, check its path under [module replacements](/reference/configuration#module-replaces). You can also follow the transcript in [Lighthouse](/operations/lighthouse) when devwatch support is enabled.

## Next Steps

- See where routes, services, configuration, and generated files belong in [Project Structure](/getting-started/project-structure).
- For production deployments, [run the built binary under a supervisor](/operations/runtime-processes).
