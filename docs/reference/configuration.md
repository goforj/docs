---
title: Configuration Reference
description: Lookup reference for GoForj project configuration and runtime configuration layers.
---

# Configuration Reference

Project render and development settings live in `.goforj.yml`. Runtime settings use the [environment variables](/reference/env-vars). For a first change, see [Configuration](/getting-started/configuration).

## `.goforj.yml`

| Key | Purpose |
| --- | --- |
| `project_name` | Project display name. |
| `module_name` | Go module path. |
| `updated_at` | Timestamp written by rendering workflows. |
| `render.components` | Selected framework components. |
| `render.starter_kit` | Selected starter kit. |
| `render.starter_kit_options` | Options for the selected default-app starter kit. |
| `render.help_format` | Default app CLI help presentation. |
| `render.goforj_version` | GoForj version recorded for the rendered App. |
| `render.module_replaces` | Local module replacements for sibling repos. |
| `apps` | Optional per-app render metadata for additional apps. |
| `dev.pre` | Development pre-tasks. |
| `dev.down` | Development teardown tasks. |
| `dev.apps` | App-aware build, run, and SPA lifecycle configuration used by `forj dev`; its SPA entries also participate in `forj build`. |
| `dev.watches` | Independent custom watcher commands. |
| `dev.auto_migrate` | Development auto-migrate behavior. |
| `dev.down_on_exit` | Development cleanup behavior on exit. |
| `dev.sound_on_watch_error` | Optional local feedback when a watcher command fails. |
| `dev.wire_paths` | Wire paths used by development tooling. |

`forj new` derives [driver defaults](/reference/env-vars#driver-options) from the selected components. With Background Jobs, it selects `workerpool` and compiles workerpool and Redis support. Change drivers in the environment after creation. The renderer accepts the old `render.queue_driver` key as migration input and drops it on rewrite.

## Environment File Resolution

The App loads environment files before constructing its Wire graph. It searches for and applies these layers in order:

1. `.env`
2. `.env.<APP_ENV>`, such as `.env.local` or `.env.production`
3. `.env.host` when running on the host or in Docker-in-Docker
4. `.env.testing` when an environment load sees `APP_ENV=testing` or Go test markers

Later files override earlier file values. Values already present in the process environment, including explicitly empty values, take precedence over every file. If neither the process nor a file selects `APP_ENV`, it defaults to `local`.

Each filename is discovered independently by searching the current directory and its ancestors. This lets a nested command find the Project's `.env` while still using a nearer layer when one is intentionally present.

After file loading, a named App uses its `<APP>_<KEY>` overrides, such as `ADMIN_API_HTTP_PORT`. See [environment naming](/reference/env-vars#resolution-and-naming).

| File | Purpose |
| --- | --- |
| `.env`, `.env.local`, `.env.host` | Private local files. Generated Projects ignore them in Git. |
| `.env.example` | Committed key inventory and safe defaults. |
| `.env.testing` | Committed deterministic test profile. GoForj manages profiles with its ownership marker and leaves unmarked files alone. |

`forj build`, `forj generate`, `forj dev`, and `forj run` create a missing `.env` from `.env.example` with fresh values for the listed framework signing and diagnostic keys. `forj env:set KEY` updates the private file through a hidden prompt. On the next generation, a newly discovered key appears blank in the committed contract. Set a safe default in `.env.example` if tests should inherit it.

`forj env:check` compares the expected committed files without writing. It reads `.env` when available and derives expectations from `.env.example` in clean CI. It can check only keys visible in those inputs. Generation synchronizes the shared root contract for every App, including during render, build, and development.

The test profile supplies deterministic framework keys and disables maintenance through `APP_MAINTENANCE_ENABLED=false`, `APP_MAINTENANCE_DRIVER=memory`, and `APP_MAINTENANCE_STORE=default` for the default and named Apps. Named Apps otherwise inherit base signing values unless there is a prefixed override.

## Compiled Environment Values

| Build option | Precedence |
| --- | --- |
| `--env-defaults KEY=value` | Fill a value missing from the process and environment files. An `APP_ENV` default selects its matching file when the process has no value. |
| `--env-overrides KEY=value` | Apply a fixed value after file loading. An `APP_ENV` override selects its matching file and takes precedence over other layers. Rebuild to change the override. |

Use the deployment environment for credentials. Both build options embed their values in the artifact. See [build options](/reference/cli#build-and-generate) and [production configuration](/operations/#configure-production).

## Development Tasks

Development tasks use this shape:

```yaml
dev:
  pre:
    - name: frontend dependencies
      cmd: cd cmd/app/frontend && npm install --no-audit --no-fund --loglevel=error
  down:
    - name: stop containers
      cmd: docker-compose down
```

## App Development Lifecycles

`dev.apps` selects the Apps managed by [`forj dev`](/developer-tools/forj-dev). Each App can have a build, a runtime, and one or more SPAs. Successful SPA builds request an App build, and successful App builds replace the runtime. The default runtime uses executable snapshots so a failed build leaves the current process running.

### App Participation

| Shape | Behavior |
| --- | --- |
| App omitted | Do not manage that App in the modern dev graph. |
| `app: true` | Use the conventional build and runtime when the App has a runtime. |
| `app: false` | Invalid. Omit the App instead. |
| `dev.apps: {}` | Use native dev mode with no managed Apps. |
| Entire `dev.apps` key omitted | Retain legacy discovery and watcher compatibility. |

Runtime-capable means the App has Web API, Web UI, Scheduler, or Jobs support. CLI-only Apps are omitted from `dev.apps` by default because they do not need a long-running runtime. Listing a CLI-only App with `true` enrolls its conventional build without starting a runtime; set `run` to a command string or mapping when the dev loop should invoke a specific command.

App names must be safe lowercase slugs. `wire` is reserved by the generated layout.

### Build and Run Commands

`build` and `run` accept `true`, `false`, a command string, or an expanded mapping.

| Shape | Build behavior | Run behavior |
| --- | --- | --- |
| Omitted or `true` | Use the conventional App build. | Run the bare App binary when runtime-capable. |
| `false` | Disable the App build. | Keep the build graph but disable the runtime. |
| String | Use the string as the complete build command. | Append the string as arguments to `./bin/<app>`. |
| Mapping | Override build fields; `exec` may be omitted to retain the conventional command. | Use `exec` as the complete process command; `exec` is required. |

Expanded command fields are:

| Key | Purpose |
| --- | --- |
| `exec` | Shell command. |
| `watch` | Native file matcher list. A non-empty build list replaces conventional include matchers. |
| `ignore` | Exclusion matcher list. App build values extend conventional safety exclusions. |
| `root` | Directory against which watch paths are resolved. |
| `workdir` | Working directory for the command. A nested directory requires explicit `exec`. |
| `env` | Command-specific environment values. |
| `debounce` | Change coalescing duration, such as `300ms`. |
| `poll` | A positive duration forces polling. Omission or `0s` uses filesystem notifications with polling fallback. |
| `postpone` | Do not run this watcher node immediately when the watcher session starts. Build defaults to `true`; run defaults to `false`. The supervisor's startup build and reconciliation still run. |

`restart`, `exit`, and `stdin` are custom-watch controls. They are not App build or run fields.

Structured App build and run commands always receive the correct `FORJ_APP` and `FORJ_COMMAND_PREFIX`, overriding configured values for those reserved keys.

A mapping with only `exec: ./bin/<app>` retains managed binary snapshots. Add other controls to replace that process policy. For an App command, use the scalar form `run: worker --queue reports`, which runs `./bin/app worker --queue reports` for the default App.

A non-empty `run.watch` enables a direct filesystem subscription and its root, ignore, and timing controls. `workdir`, `env`, and `postpone` affect the process independently. Managed builds already restart the runtime when publishing `./bin/<app>`, so that exact matcher is removed from a managed runtime watch.

### SPA Fields

Use a path string such as `frontend: ./cmd/app/frontend`, or a mapping with `path`, `build`, `watch`, `ignore`, and `vite`. The required `path` supplies both the watch root and working directory. Empty or omitted build commands and matcher lists use conventional defaults. Non-empty lists replace their corresponding defaults.

Set `vite: true` to run the SPA's npm `dev` script with Vite during `forj dev`. The session builds the initial assets, then Vite handles frontend edits. With `vite: false` or the field omitted, matching edits trigger the SPA build and the owning App rebuild. Both modes use `build` to prepare assets for deployment.

Use safe lowercase slugs for SPA keys. Remove the key to exclude a SPA. Boolean values are invalid.

`forj build` checks every configured SPA for changes to source metadata, `dist` output, or the build command. It skips `node_modules` and installs dependencies automatically for commands beginning with `npm`. Successful dev builds record the same freshness information.

Each SPA stores a metadata receipt under `bin/.forj-build-cache/spas/`. A missing or invalid receipt triggers a fresh build.

## Custom Watches

Use sibling `dev.watches` entries for arbitrary commands that do not own an App lifecycle:

```yaml
dev:
  watches:
    - name: Generate API Client
      exec: go generate ./internal/client
      watch: [.graphql, .json]
      ignore: [generated, node_modules]
      root: .
      postpone: true
```

Custom watches coexist with `dev.apps` but have no implicit edge into an App build or runtime restart.

Watch roots default to `.`. Every outermost physical root must exist, must be a directory, and must not be a symbolic link when the watcher starts. Native custom watches have no implicit exclusions for hidden paths, version-control metadata, editor metadata, or `node_modules`; list every exclusion the command needs.

| Key | Purpose |
| --- | --- |
| `name` | Display name. Omission uses `Watch N`. |
| `exec` | Required shell command. |
| `watch` | Native matcher list. Omission accepts every non-excluded file. |
| `include` | Compatibility alias for a native matcher list. Do not combine it with `watch`. |
| `ignore` | File exclusions that also prune matching directories. |
| `root` / `roots` | One watch root or a list of roots. Do not set both. |
| `workdir` | Command working directory, independent of watch roots. |
| `files.include` | Additional file inclusion matchers. |
| `files.exclude` | Additional exclusions that also participate in directory pruning. |
| `dirs.include` / `dirs.exclude` | Directory restrictions and exclusions. |
| `env` | Command-specific environment values. |
| `debounce` | Change coalescing duration. The default is `300ms`. |
| `poll` | A positive duration forces polling. Omission or `0s` uses filesystem notifications with polling fallback. |
| `postpone` | Do not run the custom command immediately; wait for the first matching change. This does not suppress supervisor startup build or reconciliation. |
| `restart` | Interrupt an active custom command when another change arrives. |
| `exit` | End the dev session when this command completes. |
| `stdin` | Attach standard input to the command. |

`debounce` and `poll` use Go duration syntax and reject invalid or negative values. An explicit `debounce: 0s` disables change coalescing. An omitted or empty native `watch` list watches every non-excluded file; it does not disable the watcher.

### Native Matcher Syntax

Matchers are relative to each configured root:

| Value | Behavior |
| --- | --- |
| `.go` | Match a filename suffix. |
| `.env` | Match the exact basename. |
| `.env.*` | Match a basename prefix such as `.env.local`. |
| `package.json` | Match the exact basename. |
| `./schemas/api.json` | Match an exact root-relative path. |
| `re:^schemas/.+\.json$` | Match an explicit Go regular expression. |

Exclusions take precedence over inclusions. Empty string matcher elements and invalid regular expressions fail configuration compilation.

Both compact flow sequences such as `watch: [.go, .env]` and block sequences are standard YAML and decode to the same string lists.

### Legacy Watch Compatibility

A scalar `watch` value selects GoForj's supported legacy wgo-style flag subset:

```yaml
dev:
  watches:
    - name: Legacy Build
      watch: -file .go -xdir node_modules -postpone
      exec: forj build
```

GoForj parses this syntax internally and does not invoke an external `wgo` process. Supported flags are `-root`, `-cd`, `-file`, `-dir`, `-xfile`, `-xdir`, `-debounce`, `-poll`, `-postpone`, `-exit`, `-stdin`, `-verbose`, `-exec-log`, `-exec-msg`, and `-log-prefix`. Unsupported flags fail configuration compilation.

With a scalar `watch`, the scalar grammar owns matcher, root, working-directory, timing, and process controls. Do not mix it with native `include`, `ignore`, `root`, `roots`, `workdir`, `files`, `dirs`, `debounce`, `poll`, `postpone`, `restart`, `exit`, or `stdin` fields. The entry's `name`, `exec`, and `env` fields still apply. Use list-shaped `watch` values for new configuration.

Legacy custom watcher commands always use restart-on-change behavior: a new event interrupts an active command. There is no supported scalar `-restart` flag.

Historical `dev.run` maps remain accepted as legacy App-command allowlists. New configuration should express participation and commands under `dev.apps`.

During render, GoForj conservatively migrates a complete, recognized, unmodified historical `Build App` and `Run App` pair when its legacy `dev.run` map is valid. Otherwise, it leaves the legacy lifecycle untouched. Modified and custom entries are preserved.

## Render Metadata for Apps

The renderer discovers additional Apps from `cmd/<name>/main.go` and `app/<name>/`. Use top-level `apps.<name>` for the App's render choices, and `dev.apps.<name>` for its development lifecycle and SPA builds.

```yaml
apps:
  admin:
    components: [web_api, jobs]
    starter_kit: none
    help_format: guided
```

Set [starter kit options](/getting-started/starter-kits) under `render` or the owning `apps.<name>` entry.

- `starter_kit_options.auth` follows Go Auth by default. Set it to `true` to include login and the required Go components. Set it to `false` for a public dashboard while keeping the API's Auth settings.
- `starter_kit_options.component_library` defaults to `true`. Set it to `false` to omit the showcase.

`render.components` lists the default App and Project tooling. App-specific selections stay under `apps.<name>.components`. List each supported key once. An empty list records no selections. Additional Apps still receive mandatory `cli` at render time. The renderer computes shared dependencies without rewriting the saved lists.

If you customized `routes.go` or `wire/inject_http_controllers_app.go` in an App, check both files after changing Auth. GoForj preserves the pair when either file has edits.

`forj new` selects Cache, Events, File Storage, Background Jobs, and MySQL by default. Legacy boolean maps and the retired `component_contract` marker migrate to the component list. A versionless boolean map keeps the previously implicit Cache, Events, and File Storage.

Changing components requires a render. On removal, the renderer verifies ownership before deleting generated files. App resource data stays in place. If a transition fails, check the path named in the error. Configure active drivers through [environment variables](/reference/env-vars#driver-options).

## Component Names

Render component keys include:

| Key | Purpose |
| --- | --- |
| `cli` | App command surface. |
| `demo_app` | Demo application surface. |
| `mail` | Generated mail manager and delivery integration. |
| `auth` | Generated auth, session, and account support. |
| `oauth` | OAuth support for generated auth. |
| `web_api` | HTTP API runtime. |
| `web_ui` | Embedded frontend asset support. |
| `metrics` | Metrics manager and export behavior. |
| `observability` | Local observability support files. |
| `grafana` | Grafana provisioning for local observability. |
| `docker` | Local container support. |
| `database_mysql` | MySQL database support. |
| `database_postgres` | PostgreSQL database support. |
| `database_sqlite` | SQLite database support. |
| `scheduler` | Scheduler runtime and registration surface. |
| `cache` | Generated cache manager, accessors, and drivers. |
| `events` | Generated event bus manager, accessors, and drivers. |
| `storage` | Generated file and object storage manager, accessors, and drivers. |
| `jobs` | Queue manager, job support, and worker runtime. |
Catalog dependencies are resolved in memory by the renderer. For example, metrics enables `web_api`, while auth enables mail, web API, and cache. Those effective dependencies are not added to the saved list. Render-contract validation still requires an auth selection to include one database component explicitly.

## Module Replaces

`render.module_replaces` manages local Go module replacements during Project rendering. On render, GoForj applies each entry to `go.mod` with `go mod edit -replace` and records which module paths it owns in `.goforj.module_replaces.json`. When an owned entry is later removed from `.goforj.yml`, the next render drops that replacement without touching unrelated replacements that a maintainer added directly to `go.mod`.

Use paths that are stable from the Project root. For local sibling repositories, prefer a relative path:

```yaml
render:
  module_replaces:
    github.com/goforj/web: ../web
```

This is a development and rendering aid, not runtime dependency configuration. Do not use container-specific or machine-specific absolute paths in shared Project configuration; they only work in one local environment. Before a release build, confirm that `go.mod` does not resolve production dependencies through unintended local replacements.

## Related Pages

- [Configuration](/getting-started/configuration)
- [Starter Kit Guide](/getting-started/starter-kits)
- [forj dev](/developer-tools/forj-dev)
