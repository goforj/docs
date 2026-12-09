---
title: App Lifecycle
description: Learn when app commands start and stop, and where to open and close process-wide resources.
---

# App Lifecycle

<span id="the-runtime-path"></span>

When you run an app command, GoForj loads its settings, constructs its dependencies, and runs startup hooks. Then the command takes over. `forj route:list` prints the routes and exits. `forj api` starts the HTTP listener and keeps serving until you stop it. Both run shutdown hooks when the command finishes.

<span id="add-an-app-owned-hook"></span>

## Where to Put a Hook

Use `app/lifecycle.go` when your app owns a resource for the lifetime of a process. For example, open a subscription in `Startup` and close it in `Shutdown`. GoForj already registers these methods. Edit the ones you need.

| Phase | When to use it |
| --- | --- |
| `BeforeStartup` | Check a prerequisite before opening resources. |
| `Startup` and `AfterStartup` | Start a resource, then do work that needs it. |
| `BeforeShutdown` | Stop accepting new work. |
| `Shutdown` and `AfterShutdown` | Close resources, then finish any remaining cleanup. |

<span id="execute-and-verify"></span>

## See the Order

In an app with Web API enabled, import `log` in `app/lifecycle.go`. Add `log.Print("starting")` before the return in `Startup` and `log.Print("stopping")` before the return in `Shutdown`. Then run this from the project root.

```bash
forj route:list
```

Look for `starting` before the route table and `stopping` after it. Each process runs its own hooks, so a separate worker process runs them too.

<span id="boundaries"></span>

## Handling Failures {#common-mistakes}

If a startup hook fails, GoForj skips the command and the shutdown hooks. Clean up anything your startup code has already opened before returning an error.

After a successful start, shutdown hooks run in reverse registration order within each phase. If one returns an error, the others still run. Pass the hook's context to cleanup calls so they respect `APP_SHUTDOWN_TIMEOUT`. See [shutdown timeouts](/operations/runtime-processes#shutdown).

<span id="next-steps"></span>

[Resources](/apps/named-resources) explains how to give a queue or another app dependency its own settings.
