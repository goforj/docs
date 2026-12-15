---
title: CLI Reference
description: Look up forj commands, App command aliases, build and generation options, and backup commands.
---

# CLI Reference

Run `forj <command> --help` for the options in your installed version. Run `./bin/app --help` for the commands included in a built App.

## Project Commands

| Command | What it does |
| --- | --- |
| `forj new` | Create a Project in the interactive wizard. Use `--allow-non-empty` for an existing non-empty destination. |
| `forj dev` | Run the App development and watcher tasks from [`.goforj.yml`](/reference/configuration#app-development-lifecycles). |
| `forj down` | Run the configured `dev.down` tasks. Like `dev`, it takes its behavior from the configuration file. |
| `forj resources:migrate` | Preview a flat-layout upgrade. Use `--diff` for the source changes and `--apply` to publish them. See [the resource migration notes](https://github.com/goforj/goforj/blob/%%LATEST_RELEASE%%/UPGRADING.md#internal-resource-packages) for recovery. |
| `forj env:init` | Create a missing `.env` from `.env.example` with fresh local framework keys. |
| `forj env:set <key>` | Set a private local value through a hidden prompt. |
| `forj env:check` | Check the committed environment files for drift without rewriting them. |
| `forj project:describe --json` | Print the versioned static Project topology for tools. The `--json` flag is required. |

See [Environment Files](/reference/configuration#environment-file-resolution) for automatic initialization and contract synchronization. Use the [Make Commands](/reference/make-commands#command-reference) for scaffolding, output paths, and removal.

## Run App Commands

| Task | Default App | Additional App |
| --- | --- | --- |
| Run against current source | `forj route:list` | `forj admin route:list` |
| Run against a built artifact | `./bin/app route:list` | `./bin/admin route:list` |
| Start all enabled roles from source | `forj app` | `forj admin app` |
| Start all enabled roles from a built artifact | `./bin/app` | `./bin/admin` |

Inside a Project, a native `forj` command takes precedence over a same-named App command. Use `forj run <command>` to select the App command explicitly. For a conventional Project, `forj --help` reads command registrations from source. If a command builds its definition dynamically, run `go run ./cmd/app --help` to see the runtime list. A CLI-only binary displays help when run without arguments.

## Shell Completion

`forj completion` prints a script for Bash or Zsh. To load it in the current Bash session, run the following command.

```bash
source /dev/stdin <<< "$(forj completion bash)"
```

In Zsh, run this after `compinit` has initialized completion.

```zsh
source <(forj completion zsh)
```

Inside a Project, press Tab after a command prefix or flag. For example, type `forj health --probe r` and press Tab to complete `ready`. For an additional App, start with its name, such as `forj admin health --probe r`.

GoForj reads literal [command definitions](/applications/commands#bind-arguments-and-flags) from the selected App without running its code. Values supplied by callbacks require the App at runtime.

## Common App Commands

| Short command | Canonical command | Action |
| --- | --- | --- |
| `app` | `run` | Start the enabled runtime roles together. |
| `api` | `http:serve` | Start HTTP. |
| `worker` | `queue:work` | Start workers. |
| `scheduler` | `schedule:run` | Start the scheduler. |
| `db` | `db:shell` | Open a configured database connection. |
| `cache` | `cache:shell` | Open a configured Redis cache store. |
| `route:list` | | List registered routes. |
| `migrate` | | Apply database migrations. |
| `migrate:rollback` | | Roll back recent database migrations. |

Available commands depend on the App's components. The [database shell](/data/database-strategy#shell-options) and [cache shell](/data/cache-patterns#cache-shell) guides cover named resources, `--method compose`, `--print`, `--exec`, and native client arguments after `--`.

<span id="full-build-pipeline"></span>
<span id="framework-command-options"></span>
<span id="focused-generation"></span>

## Build and Generate

| Command | Output and options |
| --- | --- |
| `forj build` | Refresh stale configured SPAs, generate component code, run Wire, build the API index, and compile the App. Options include `--timings`, `--api-index-strict`, `--env-defaults`, `--env-overrides`, `--profile`, `--top`, and `--root`. Remaining arguments pass to `go build`. |
| `forj run [<app-command>]` | Run a temporary binary from current source. Publish the prepared API artifacts after the process starts. Options include `--timings`, `--api-index-strict`, and `--root`. Remaining arguments pass to the App. |
| `forj build:api-index` | Publish the API index, diagnostics, and OpenAPI together. `--strict` fails on warnings and errors. `--tags` accepts comma-separated Go build tags. |
| `forj generate` | Run the selected App's available generators. Use `--cache`, `--storage`, `--queue`, `--events`, `--db`, `--mail`, or `--observability` for a focused refresh. An explicit flag for a disabled component returns an error. |

Prefix app-aware commands for an additional App, such as `forj admin build:api-index --strict`. See [API Index and OpenAPI](/applications/api-index) for artifact paths and inference rules.

<span id="render"></span>

Use `forj render` to apply render settings or component selections from `.goforj.yml` to framework-owned Project files.

<span id="render-plans"></span>

Use the target CLI's `forj render --plan` for an experimental, read-only comparison. Add `--json` for structured output. With one renderer, `review-unversioned` means the Project file differs from the target. Use the release notes and Git history to review that difference.

Pass `--from-renderer /path/to/previous/forj` if you have a compatible binary for the previous release. Use the CLI version recorded in Project history if available. The `render.goforj_version` setting records the scaffold version.

Both renderers use current Project selections. Confirm local changes against Git history. Driver-dependent output uses component defaults, so check it against the drivers your Project uses. For release-specific migrations, see the [framework upgrade notes](https://github.com/goforj/goforj/blob/%%LATEST_RELEASE%%/UPGRADING.md).

<span id="when-to-regenerate"></span>

Run `forj build` after changing supported drivers, named resources, providers, or runtime configuration that affects generated code. Under `forj dev`, Apps listed in `dev.apps` rebuild automatically. Check [File Ownership](/reference/generated-files) before editing a derived file.

<span id="creation-and-removal-workflows"></span>

`forj make:app` accepts `--components`, `--without`, `--starter-kit`, `--frontend-auth`, `--component-library`, `--help-format`, `--dev-run`, `--skip-wire`, and `--remove`. See [App creation and removal](/reference/make-commands#make-app) for the files and registrations it changes.

## Backup Commands

| Command | What it does |
| --- | --- |
| `forj backup:plan` | Show the database and storage backup plan. |
| `forj backup:create` | Create a backup set with a manifest and checksums. |
| `forj backup:list` | List local sets or configured remote backup names. |
| `forj backup:verify --from <source>` | Verify the manifest and each artifact checksum. |
| `forj backup:restore --from <source> --dry-run` | Show the restore plan without changing data. |
| `forj backup:restore --from <source> --confirm restore-production` | Restore data to the selected resources. |
| `forj backup:prune` | Remove sets outside the retention policy. |
| `forj backup:status` | Report the newest local backup and its age. |

Use `forj admin backup:plan` to select another App. Use `--resource` to select a connection or disk. See [Backup and Restore](/operations/backups) for destination checks and [portable database transfers](/operations/backups#native-and-portable-database-backups).

## Atlas Commands

| Command | What it does |
| --- | --- |
| `forj atlas:install` | Install selected agent guidance, skills, and MCP configuration. |
| `forj atlas:update` | Refresh Atlas-managed files and Project-owned skills. |
| `forj atlas:doctor` | Check installation health and report stale files. |
| `forj atlas:list-skills` | List built-in and Project-owned skills. |
| `forj atlas:make-skill <name>` | Create a Project-owned skill with a lowercase kebab-case name. |

Install and update accept repeatable `--agent`, plus `--all-agents`, `--guidelines`, `--skills`, `--mcp`, `--no-interaction`, and `--dry-run`. `atlas:update --discover` replaces the selection in `.goforj/atlas.json` with the preferred locally installed agent. See [Atlas](/developer-tools/atlas) for setup.

## Maintainer Commands

| Command | What it checks |
| --- | --- |
| `forj test:render -s` | Render, build, and test a disposable App. |
| `forj test:integration` | Run the framework and rendered integration suites. |
| `forj test:openapi` | Validate generated OpenAPI behavior. |

<span id="related-pages"></span>

See [Rendered App Smoke Tests](/testing/rendered-app-smoke-tests) for the test workflow.
