---
title: Upgrading
description: Give your coding agent a prompt to upgrade your Project to the latest GoForj release.
---

# Upgrading

::: info
GoForj is in 0.x [public beta](/versions/#public-beta). Releases before v1.0 may include breaking changes.
:::

## Upgrade with a Coding Agent

<span id="add-the-skill-to-an-existing-project"></span>

```text:no-line-numbers
Upgrade this Project to the latest release of github.com/goforj/goforj.
Follow that release's upgrading-goforj skill and UPGRADING.md.
```

<span id="inspect-the-upgrade"></span>
<span id="before-you-start"></span>

To apply and verify migrations yourself, follow the [framework upgrade notes](https://github.com/goforj/goforj/blob/%%LATEST_RELEASE%%/UPGRADING.md). If a package moved into the framework, follow its [component migration guide](https://github.com/goforj/goforj/tree/%%LATEST_RELEASE%%/docs/upgrades) before removing the local copy.

<span id="migrate-lighthouse"></span>
<span id="port-sql-migrations"></span>

For older Projects, see the guides to [porting SQL migrations](/data/migrations#upgrade-existing-sql-migrations) and [migrating a local Lighthouse dashboard](https://github.com/goforj/goforj/blob/a12aa5180d1e550f6d9cb18fd2e5d0071f399362/docs/upgrades/lighthouse-ui.md#migrate-the-local-lighthouse-package).

## Update Cache, Feature and Search

When your target framework includes Cache v0.8.0, Feature v0.3.0 and Search v0.3.0, run `forj render` with its CLI. Check `go.mod` for the components you use. Keep Cache drivers aligned with Cache and the Bleve module aligned with Search. Update any local module replacements to matching checkouts.

Existing calls still work. You can adopt the [isolated cache](/data/cache-patterns#check-a-cache-hit-in-a-test), [targeted flag fixture](/applications/feature-flags#test-a-targeted-rollout) and [typed search handle](/applications/search#provision-and-query-the-index) separately. These updates require no cache flush, flag file changes or index rebuild.

Run `go mod tidy` and `go test ./...` in each affected module. Build the default app with `forj build` and each named app with `forj <app> build`.

## Upgrade to Env v3

Check which Env version your Project imports before changing application code. A Project using `goforj.dev/env/v2` can stay on v2 until you choose a framework release that generates v3 imports. Follow that release's upgrade notes and run `forj render` with the matching CLI.

In code you own, change the import to `goforj.dev/env/v3`. Keep your existing environment files and variable names. Pass the default as the type you want back.

| Env v2 | Env v3 |
| --- | --- |
| `env.GetInt("PORT", "8080")` | `env.Get("PORT", 8080)` |
| `env.GetBool("DEBUG", "false")` | `env.Get("DEBUG", false)` |
| `env.GetDuration("REPORT_TIMEOUT", "5s")` | `env.Get("REPORT_TIMEOUT", 5*time.Second)` |
| `env.MustGet("REPORT_TOKEN")` | `env.MustGet[string]("REPORT_TOKEN")` |

Import `time` for the duration example. A quoted default such as `"8080"` still compiles and returns a string. See the [Env migration guide](https://github.com/goforj/env/blob/v3.0.0/UPGRADING.md) for scoped keys and other types.

Run `go mod tidy` and `go test ./...` in each module you changed. Run `forj build` from the Project root. An indirect v2 dependency can remain in `go.mod` while another library still imports it.

## Adopt Typed Jobs

Existing jobs can keep their `HandleTask` methods and `queueManager.Register` calls. When you upgrade to a framework release that generates [typed jobs](/async/jobs), update the CLI and framework together. Check that the Project uses Queue v0.7.0 or later. Install Wire v1.4.0 or later locally and in CI before using a sender as a provider.

```bash
go install github.com/goforj/wire/cmd/wire@v1.4.0
forj render
forj build
go test ./...
```

Migrate one job at a time. Keep its job name, JSON field tags, logical queue, and retry policy. Check that the new worker accepts a payload from the previous release. Leave raw message handlers in place when they need delivery metadata or non-JSON bytes.
