---
title: Upgrading
description: Inspect a GoForj upgrade, preserve Project changes, and verify each affected App.
---

# Upgrading

Upgrade your Project to the latest GoForj release. Preview the changes before applying them.

::: info
GoForj is in 0.x [public beta](/versions/#public-beta). While it runs production workloads today, updates before v1.0 may include breaking changes.
:::

## Upgrade with a Coding Agent

<span id="add-the-skill-to-an-existing-project"></span>

Open your Project and give your agent this prompt.

```text:no-line-numbers
Upgrade this Project to the latest GoForj release using https://goforj.dev/getting-started/upgrading.
Preview the changes first, then apply them and test each affected App.
```

## Review the Upgrade Notes {#choose-a-target-release}

Find the last CLI version that rendered your Project in its CLI pin or Git history. Read the [changelog](/versions/changelog) for changes since then. Check the required Go version and any migration steps in the [latest upgrade notes](https://github.com/goforj/goforj/blob/%%LATEST_RELEASE%%/UPGRADING.md).

## Inspect the Upgrade

<span id="before-you-start"></span>

From the Project root, install the latest CLI and preview the changes.

```bash
go install github.com/goforj/goforj/cmd/forj@latest
forj render --plan
```

The plan lists each file, who owns it, and what to review. It leaves the Project untouched. For JSON output or a comparison with an earlier release, see [Render Plans](/reference/cli#render-plans).

## Apply the Changes

Follow the migration instructions for the components you use. Use a targeted command when your release's upgrade notes provide one.

If your target predates `forj render --plan` or requires a full `forj render`, render a disposable copy of the Project. Review the diff before bringing changes back. Check your starter-kit edits, App registrations, private settings, and existing migrations. See [File Ownership](/reference/generated-files).

## Migrate Resource Packages

GoForj v0.45.0 moves configured resource packages under `internal/resources/`. If your Project still uses the flat layout and its generated makers predate v0.44.1, render with v0.44.1 first.

With the target CLI installed, stop the App and dev watcher. Preview the migration from the Project root.

```bash
forj resources:migrate --diff
```

Review the source changes and resolve any conflicts. Apply the migration before running `forj build`, `forj dev`, `forj render`, or `forj generate` with the target CLI.

```bash
forj resources:migrate --apply
```

If publication is interrupted, wait for the applying process to stop and run `forj resources:migrate --recover` from the Project root. See the [resource package upgrade notes](https://github.com/goforj/goforj/blob/%%LATEST_RELEASE%%/UPGRADING.md#internal-resource-packages) for workspace checks and rollback details.

## Port SQL Migrations

When moving a database-backed Project from SQL files to the Go migration editor, port the files before the first full render. Keep each recorded migration name, App, and connection. Compare the old and new pending lists on a restored database before applying changes. See [Upgrade Existing SQL Migrations](/data/migrations#upgrade-existing-sql-migrations) for the conversion guide.

## Migrate Lighthouse

When upgrading a Project with `internal/lighthouse` to scaffold version `0.21.0` or later, archive that directory and the old Lighthouse files under `internal/http`, `internal/jobs`, and `internal/schedules` outside the Project before rendering. The renderer stops if it finds any of them. The [framework migration guide](https://github.com/goforj/goforj/blob/a12aa5180d1e550f6d9cb18fd2e5d0071f399362/docs/upgrades/lighthouse-ui.md#migrate-the-local-lighthouse-package) lists the exact files and shows how to preserve custom commands.

The framework supplies the standard dashboard. If you maintain a custom dashboard, put its compiled `index.html` and `assets/` in `internal/http/lighthouse-ui/` before running `forj render`. Build and test the App, then open `/lighthouse` and confirm that your agents appear. For agents on other hosts or access through a proxy, enable [remote access](/operations/lighthouse#connect-remote-agents-or-operators) on the serving App before restarting it.

## Update Model Repositories

If `internal/makecmd/model.tmpl` still defines `WithContext`, refresh it before generating new models with a release that supports context-first repositories. Use the target CLI to run `forj render` in a disposable copy of your Project, and review the template diff before applying it. For a template-only update, follow the [model repository upgrade notes](https://github.com/goforj/goforj/blob/%%LATEST_RELEASE%%/UPGRADING.md#model-repository-methods-take-context) at your target tag.

`forj make:model` preserves existing repository methods during regeneration. To adopt the new signatures in an existing repository, update its custom queries, interfaces, and callers together. For example, change `repo.WithContext(ctx).ByID(id)` to `repo.ByID(ctx, id)`.

## Verify the Upgrade

From the Project root, rebuild the default App and run the tests.

```bash
forj build
go test ./...
```

Build affected additional Apps with `forj <app> build`. For HTTP Apps, confirm your routes appear in `forj route:list` or `forj <app> route:list`. Run integration tests for behavior the upgrade changes, then review the Git diff.

## Next Steps

- Continue to [Apps](/apps/) to learn how GoForj builds and organizes single-app and multi-app Projects.
- Review [File Ownership](/reference/generated-files) to see which files `forj render` refreshes versus preserves.
