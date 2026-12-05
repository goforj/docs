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

Check your target release notes for the resource layout migration. GoForj v0.44.1 is the last release that renders the flat layout and can refresh older generated files before you upgrade.

When upgrading to a release with the new layout, use the target CLI to run `forj resources:migrate --diff` and review the source changes. Then run `forj resources:migrate --apply` before running the new CLI's `forj build`, `forj dev`, `forj render`, or `forj generate`. [Resource package migration](/versions/changelog#internal-resource-packages)

## Verify the Upgrade

From the Project root, rebuild the default App and run the tests.

```bash
forj build
go test ./...
```

Build affected additional Apps with `forj <app> build`. For HTTP Apps, confirm your routes appear in `forj route:list` or `forj <app> route:list`. Run integration tests for behavior the upgrade changes, then review the Git diff.

## Add the Skill to an Existing Project

When a CLI release includes the skill, `forj new` adds it automatically. To add it to an existing Project, save the [upgrade skill source](https://github.com/goforj/goforj/blob/main/templates/.ai/skills/upgrading-goforj/SKILL.md.tmpl) as `.ai/skills/upgrading-goforj/SKILL.md`.

Point your agent to the skill file. If you use Atlas, run `forj atlas:update --skills` from the Project root to copy it to your selected agents.
