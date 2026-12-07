---
title: Upgrading
description: Inspect a GoForj upgrade, preserve Project changes, and verify each affected App.
---

# Upgrading

Choose the GoForj release you want to install, review its migration notes, and preview generated file changes before upgrading your Project.

## Choose a Target Release

Use your Project's CLI pin or Git history to find the last release that rendered your Project. Read the changes in each release after that version through your target release. Check which Go version the target requires. [Framework changelog](/versions/changelog)

Read `UPGRADING.md` at your target tag. The latest published release is `%%LATEST_RELEASE%%`. [Upgrade notes for %%LATEST_RELEASE%%](https://github.com/goforj/goforj/blob/%%LATEST_RELEASE%%/UPGRADING.md)

## Upgrade with a Coding Agent

Ask your coding agent to use the `upgrading-goforj` skill.

```text
Upgrade this GoForj Project to %%LATEST_RELEASE%%. Review the render plan first and test each affected App.
```

Replace the tag in the prompt if you want a different release. If the skill is missing, [add it to your Project](#add-the-skill-to-an-existing-project).

## Inspect the Upgrade

<span id="before-you-start"></span>

Install the target CLI and run the plan from the Project root. Replace the tag in the example if you are installing a different release.

```bash
go install github.com/goforj/goforj/cmd/forj@%%LATEST_RELEASE%%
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

If publication is interrupted, wait for the applying process to stop and run `forj resources:migrate --recover` from the Project root. [Resource package upgrade notes](https://github.com/goforj/goforj/blob/v0.45.0/UPGRADING.md#internal-resource-packages)

## Update Model Repositories

If `internal/makecmd/model.tmpl` still defines `WithContext`, refresh it before generating new models with a release that supports context-first repositories. Use the target CLI to run `forj render` in a disposable copy of your Project. Review the template diff before applying it. For a template-only update, follow the upgrade notes at your target tag. [Latest model repository upgrade notes](https://github.com/goforj/goforj/blob/%%LATEST_RELEASE%%/UPGRADING.md#model-repository-methods-take-context)

`forj make:model` preserves existing repository methods during regeneration. To adopt the new signatures in an existing repository, update its custom queries, interfaces, and callers together. For example, change `repo.WithContext(ctx).ByID(id)` to `repo.ByID(ctx, id)`.

## Verify the Upgrade

From the Project root, rebuild the default App and run the tests.

```bash
forj build
go test ./...
```

Build affected additional Apps with `forj <app> build`. For HTTP Apps, confirm your routes appear in `forj route:list` or `forj <app> route:list`. Run integration tests for behavior the upgrade changes, then review the Git diff.

## Add or Refresh the Upgrade Skill {#add-the-skill-to-an-existing-project}

When a CLI release includes the skill, `forj new` adds it automatically. To add or refresh it in an existing Project, save the [upgrade skill source](https://github.com/goforj/goforj/blob/%%LATEST_RELEASE%%/templates/.ai/skills/upgrading-goforj/SKILL.md.tmpl) as `.ai/skills/upgrading-goforj/SKILL.md`. If you customized the skill, review the source and bring over the updates you need.

Point your agent to the skill file. If you use Atlas, run `forj atlas:update --skills` from the Project root to copy it to your selected agents.
