---
title: Upgrading
description: Inspect a GoForj upgrade, preserve Project changes, and verify each affected App.
---

# Upgrading

Use the target release's CLI to preview changes to your Project before adopting a new GoForj release. The experimental render plan compares the framework files in your Project with the incoming scaffold. Release notes cover changes to APIs, dependencies, and configuration that need separate review.

## Upgrade with a Coding Agent

From the Project root, ask your coding agent to use the `upgrading-goforj` skill.

```text
Upgrade this GoForj Project to the latest stable release. Inspect the render plan first, preserve Project customizations, and verify each affected App.
```

You can give the agent an exact release tag instead. A CLI that ships the skill adds it to new Projects at `.ai/skills/upgrading-goforj/SKILL.md`. When Atlas skills are enabled, [Atlas](/developer-tools/atlas#project-owned-skills) copies it to the selected agents' skill locations. You can also give an agent this guide directly.

## Before You Start

Check the Project's Git history, tooling pins, and dependency versions to identify the last renderer that updated it. The `render.goforj_version` value in `.goforj.yml` is a scaffold version. The CLI on `PATH` can belong to a different release.

Read the [release notes](https://github.com/goforj/goforj/releases) for the versions you are crossing, in order. Follow the migration instructions that apply to your enabled components. Check `UPGRADING.md` at the corresponding release tags and check which Go version the target release requires.

## Inspect the Upgrade

Run these commands from the Project root. Replace `v0.42.0` with the release you intend to adopt. The temporary `GOBIN` gives the target CLI its own path so you can keep using your existing CLI.

```bash
git status --short
target_tag=v0.42.0
renderer_dir=$(mktemp -d)
GOBIN="$renderer_dir" go install "github.com/goforj/goforj/cmd/forj@$target_tag"
"$renderer_dir/forj" render --plan
```

The inspection prints each path, its ownership, and an action to review. It leaves the Project untouched. Add `--json` for a structured plan. When you have a compatible binary for the previous renderer, pass `--from-renderer /path/to/previous/forj` to compare local and upstream changes. Both renderers use today's Project selections, so the supplied baseline cannot establish historical settings or prove which files the Project adopted.

| Plan entry | What to review |
| --- | --- |
| `review-unversioned` | The Project file differs from the target. Use Git history and the release notes to identify customizations and incoming changes. |
| `reconcile` | Review changes on both sides before merging. Declaration overlaps can point you to the relevant Go code. |
| `review-semantic` | Check dependency pins and Project settings against the release notes. |
| `regenerate-after-reconciliation` | Regenerate this output after the Project's source and settings are ready. |

Use the target-only plan when the previous binary is unavailable or the snapshot contracts are incompatible. The inspection uses component defaults for driver-dependent output. Review that output against the drivers you actually use.

## Apply the Changes

Use a targeted command when the release notes provide one. If the upgrade needs a full `forj render`, run the target CLI in a disposable copy of the Project and review the diff before bringing changes back. [File Ownership](/reference/generated-files) explains which files are refreshed and which are yours to edit. Pay particular attention to customized starter-kit files, App registrations, private settings, and existing migrations.

Apply the dependency, configuration, and source changes required by the releases you are adopting. Review deployment defaults and data migrations separately from the generated file diff.

## Verify the Upgrade

From the upgraded Project root, build with the same target CLI and run the tests under the target Go toolchain.

```bash
"$renderer_dir/forj" build
go test ./...
git status --short
git diff
```

Check that the build succeeds, the tests pass, and the diff contains the intended upgrade. Build each affected additional App with `"$renderer_dir/forj" <app> build`. For HTTP Apps, use `route:list` with the same CLI and App prefix to check route registration. Run the Project's integration checks for any changed runtime behavior.

## Add the Skill to an Existing Project

Copy the [GoForj upgrade skill](https://github.com/goforj/goforj/blob/main/templates/.ai/skills/upgrading-goforj/SKILL.md.tmpl) into `.ai/skills/upgrading-goforj/SKILL.md` in your Project. Use your Project's copy if the file already exists.

If Atlas is already installed, sync the skill from the Project root.

```bash
forj atlas:update --skills
```

Commit the source skill and the Atlas files your team tracks. If you use a different agent setup, point it to the Project skill in your repository instructions.
