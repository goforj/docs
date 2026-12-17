---
title: Atlas
description: Agent support for GoForj projects, including local guidance, skills, and MCP context.
---

# Atlas

Atlas gives AI coding agents enough local project context to work inside a GoForj App without guessing at framework conventions.

It is optional, but first-class. During `forj new`, the `Atlas - Agent Support` step can install agent guidance for the tools you use. Atlas can also be added later from an existing project.

See the [Atlas Evaluation Program](/developer-tools/atlas-evaluations) for the evaluation method, complete scenario portfolio, latest four-profile scorecard, and current trust limitations.

Atlas ships in the `forj` binary. Upgrade the Project’s framework dependency and the CLI, then run `forj atlas:update` to refresh the files installed in your Project. The source lives in the [GoForj repository](https://github.com/goforj/goforj/tree/main/internal/atlas).

## Install and Verify

During project creation, run the wizard:

```bash
forj new
```

At `Atlas - Agent Support`, choose `Recommended` to install guidance for one preferred locally installed agent and enable local docs context. Choose `Custom` when the Project deliberately supports more than one agent.

For an existing GoForj Project, install Atlas and verify the result:

```bash
forj atlas:install
forj atlas:doctor
```

Expected result: Doctor reports `Atlas installed: true`, shows which agents are configured, and lists the installed guidance, skills, and MCP surfaces. Once installed, agents can read the local project guidance without another daily setup command.

Preview an install or update without changing the Project:

```bash
forj atlas:install --dry-run
forj atlas:update --dry-run
```

## Write and review Go

Project instructions and the Go package design skill ask agents to document packages, types, constants, package-level variables, functions and methods, including unexported declarations. Explain the behavior or constraint a reader needs to understand.

When you enable Project instructions or skills, Atlas installs the [Google Go Style Guide](https://google.github.io/styleguide/go/guide), [Style Decisions](https://google.github.io/styleguide/go/decisions) and [Best Practices](https://google.github.io/styleguide/go/best-practices) in `.goforj/go-style/`. All agents share these files. They can read individual sections offline without MCP. Commit the directory with your agent instructions so new clones have the same reference.

Run `forj atlas:update` to refresh the copy in an Atlas installation. Keep Project-specific rules outside these files. Atlas preserves edits and reports a conflict if a local copy has changed.

## Find the right library

Find the **GoForj library conventions** section in your agent's Project instructions. Each entry links to the library documentation and shows a task, an import path or CLI command, a short example and a related skill. Atlas lists modules declared in `go.mod` separately from other libraries you could use.

For example, the [Validation](/validation) entry points to `goforj.dev/validation/input` for writable fields and [Web](/web) for request binding. Check both APIs from the Project root.

```sh
go doc goforj.dev/validation/input.Define
go doc goforj.dev/web.BindValid
```

For older module paths and local replacements, the guide points to local API checks. Run `forj atlas:update` after changing dependencies to refresh the examples. The index works without MCP and stays in the Project's instructions.

## Use Codex Without MCP

Start Codex in the Project root, or set the working directory when launching it from another folder.

```sh
codex -C /path/to/project
```

Codex discovers [instructions](https://developers.openai.com/codex/guides/agents-md/) and [skills](https://developers.openai.com/codex/skills/) along the path between its working directory and the repository root. If you start in a parent folder, Codex can miss a nested Project. In an existing session, ask it to read the Project's `AGENTS.md` and the relevant `.agents/skills/*/SKILL.md` files directly.

With guidance alone, an agent can follow the generator, migration and Wire conventions in `AGENTS.md`. Skills add task-specific examples. Commit the selected instructions and skills with the Project so a clone has them before the first session.

For a new Codex-only installation with guidance and skills, run this command from the Project root. Explicit agent selections replace any existing selection.

```sh
forj atlas:install --agent codex --guidelines=true --skills=true --mcp=false
```

Run `forj atlas:doctor`. The Codex line should show `guidelines=true`, `mcp_config=false` and `skills=true`. For guidance alone, use `--skills=false` during installation.

## Find a Project from another directory

If you start an agent in `~/code/b` and ask it to edit `~/code/a`, it can miss the instructions in `a`. Atlas adds a rule that asks the agent to find the target's `.goforj.yml`, read its instructions and relevant skills before editing, and run framework commands from that Project root. The rule asks the agent to use Atlas MCP only when it serves the target Project.

`forj new`, `forj atlas:install` and `forj atlas:update` maintain this rule for each selected agent. With MCP enabled, these commands also register `goforj-router` in the selected agent's user profile. Use `--no-global` to leave user files unchanged. Existing registrations stay active until you remove them.

| Agent | Default user file | Custom location |
| --- | --- | --- |
| Codex | `~/.codex/AGENTS.md` | `$CODEX_HOME/AGENTS.md` |
| OpenCode | `~/.config/opencode/AGENTS.md` | `$XDG_CONFIG_HOME/opencode/AGENTS.md` |
| Claude Code | `~/.claude/CLAUDE.md` | `$CLAUDE_CONFIG_DIR/CLAUDE.md` |
| Gemini CLI | `~/.gemini/GEMINI.md` | `$GEMINI_CLI_HOME/.gemini/GEMINI.md` |
| GitHub Copilot | `~/.copilot/instructions/goforj-atlas.instructions.md` | `$COPILOT_HOME/instructions/goforj-atlas.instructions.md` for Copilot CLI |

If OpenCode has no global `AGENTS.md`, it can [fall back to Claude instructions](https://opencode.ai/docs/rules/) in `~/.claude/CLAUDE.md`. Atlas leaves that fallback active. If the Claude file already contains the current discovery rule, `forj atlas:doctor --global` reports it as inherited. Otherwise setup warns and skips the global OpenCode file. To share the rule through Claude's default profile, run `forj atlas:install --global --agent claude`.

Keep personal instructions outside the `<!-- goforj-atlas-discovery:start -->` and `<!-- goforj-atlas-discovery:end -->` lines. Atlas replaces the text between them and consolidates duplicate sections. If a marker is missing or nested, Atlas leaves that file alone and reports the problem. A nonempty Codex `AGENTS.override.md` also blocks installation for Codex.

To manage only the user profile from any directory, preview the files for all agents or install for specific agents.

```sh
forj atlas:install --global --all-agents --dry-run
forj atlas:install --global --agent codex --agent claude
forj atlas:doctor --global
```

Look for `current` beside each selected agent, then start a new session. Without an explicit selection, `forj atlas:install --global` uses detected agents and defaults to Codex if none are detected. `forj atlas:update --global` refreshes existing sections. `forj atlas:install --global --remove` removes managed discovery sections and router entries. Use `--no-global` on subsequent Project setup and update commands to keep them absent.

### Use the global router

Start a new agent session. In a trusted Project, use its `goforj-atlas` server. From another directory, the agent can call `project-tools` with the absolute `project_root` of the target Project. The result identifies the selected version and available read-only tools. For example, to inspect a Project at `/work/blog`, call `project-call` with this input.

```json
{"project_root":"/work/blog","tool":"application-info","arguments":{}}
```

The router checks the Project on every call and starts a separate `forj atlas:mcp` process for each Project. It replaces that process when the framework version changes. The agent can switch Projects in the same session. A Project that disables MCP in `.goforj/atlas.json` also disables routed calls.

Run `forj atlas:doctor --global` to check the user files. The router starts as `forj atlas:mcp --router` and requires `forj` on the agent's PATH. Atlas preserves customized entries named `goforj-router`. If you already have a global `opencode.jsonc`, add the local server there manually.

| Client | Default router configuration |
| --- | --- |
| Codex | `~/.codex/config.toml` |
| Claude Code | `~/.claude.json` |
| OpenCode | `~/.config/opencode/opencode.json` |
| Gemini CLI | `~/.gemini/settings.json` |
| Copilot CLI | `~/.copilot/mcp-config.json` |

### How GoForj chooses a version

Run commands from the Project root. App commands, generators and Atlas MCP use the `goforj.dev` requirement in `go.mod`, including a versioned replacement of that same module. The launcher reuses a matching executable or runs `go install` into a private directory under the user cache. The first call for a version needs Go and access to any missing modules. Later calls can use the cached executable offline.

`forj --version` reports the installed launcher. Use that launcher for `forj new`, `forj render` and global setup. Run `forj atlas:update` after changing the framework version. If the target predates routing or cannot be installed, setup reports the fallback and uses the installed guidance with the Project's dependency information. App commands report unavailable versions. Local instructions and skills remain available.

For a local checkout or a fork, use a trusted build explicitly, for example `GOFORJ_TOOLCHAIN=local forj build`. GoForj never selects a binary from a Project's replacement directory.

## Restore Atlas Tools After Cloning

Run `forj atlas:doctor` from the Project root. Check the line for your agent even if the report says `Atlas installed: true`. Generated Projects ignore `.codex/`, so a clone can include `AGENTS.md` and every skill while Codex reports `mcp_config=false`.

If the Project enables MCP for Codex, run `forj atlas:update` to restore the launcher. Run `forj atlas:doctor` again and look for `mcp_config=true` and `ready=true`. Start a new Codex session to load the tools. The local instructions and skills work without MCP.

Atlas reports the CLI build and the framework module version separately. Check `forj --version` for the installed CLI and `go.mod` for the APIs the Project uses. The `render.goforj_version` value in `.goforj.yml` tracks scaffold compatibility. Refresh the guidance with `forj atlas:update` after upgrading the CLI or the framework module.

## What Atlas adds

Atlas installs lightweight project files that teach agents the GoForj way to build:

- prefer `forj make:*` commands over hand-created framework files
- keep business code package-scoped under `internal/`
- register routes, commands, jobs, schedules, subscribers, and providers through the App composition points GoForj creates
- use the selected app in a multi-app Project
- read local docs and project metadata before changing code

The goal is not to make agents louder. The goal is to make them less surprising.

### Native files and project state

Atlas records the selected agents, enabled features, and generated-file ownership in `.goforj/atlas.json`. Commit that file with the Project. Agent files remain in their native discovery locations—such as `AGENTS.md`, `.agents/skills`, and `.codex/config.toml` for Codex—but Atlas writes them only for selected agents.

A normal update follows the committed selection. It does not add every agent installed on the machine or infer new agents from directories Atlas generated previously:

```bash
forj atlas:update
```

Re-run local agent discovery only when you intend to change the selection:

```bash
forj atlas:update --discover
```

Explicit `--agent` selections replace the committed agent set. `--all-agents` remains available for teams that intentionally commit every supported projection. When an agent or installation feature is deselected, Atlas removes its own guideline block, MCP entry, and recorded generated skills while preserving unrelated configuration and user-authored content.

## Project-owned skills

Atlas ships with built-in GoForj skills, but your project can add its own.

Put repo-owned skills under `.ai/skills`:

```text
.ai/
  skills/
    checkout-rules/
      SKILL.md
    support-runbook.md
```

You can scaffold the directory and starter file:

```bash
forj atlas:make-skill checkout-rules
```

Then sync Atlas skills:

```bash
forj atlas:update --skills
```

Atlas copies those skills into each selected agent's native location:

```text
.agents/skills/checkout-rules/SKILL.md             # Codex and OpenCode
.claude/skills/checkout-rules/SKILL.md             # Claude Code
.github/instructions/checkout-rules.instructions.md # GitHub Copilot
.gemini/skills/checkout-rules/SKILL.md             # Gemini CLI
```

Use project-owned skills for conventions that only exist in your repo: package boundaries, domain naming, deployment rules, generated file ownership, review expectations, or local testing habits. For a framework upgrade, give your agent the [upgrade prompt](/getting-started/upgrading#upgrade-with-a-coding-agent).

Keep them short and specific. A good project skill tells the agent what to do differently in this codebase.

Example:

```md
# Refund Review Rules

Use this skill when changing staff refund review, payment adjustment, or order-dispute workflows.

Rules:

- Keep payment provider calls behind `internal/refunds.PaymentGateway`.
- Use `forj admin make:*` for generated staff operations entry points.
- Run `forj admin test:refund-review` before marking refund-review work done.
- Do not add direct provider SDK calls inside HTTP controllers.
```

Atlas guidance also tells agents to notice durable repo knowledge. When you teach an agent a convention, workflow, command, or review expectation that is likely to matter again, the agent should briefly ask whether it belongs in `.ai/skills/<name>/SKILL.md`.

That suggestion should be rare and practical. It is for repeated project knowledge, not one-off preferences or temporary debugging steps.

## Customize the Installation

Choose individual agents and surfaces when you want a smaller or more explicit install:

```bash
forj atlas:install --agent codex --agent copilot --agent gemini --guidelines --skills --mcp
```

## Supported agents

Atlas is designed around local project files and editor-readable instructions, so the same project can support multiple agents:

- Codex
- Claude Code
- GitHub Copilot
- Gemini CLI
- OpenCode

If an agent is not detected, you can still choose it during custom installation.

Atlas writes each agent's native project files:

| Agent | Guidance | Skills | MCP config |
| --- | --- | --- | --- |
| Codex | `AGENTS.md` | `.agents/skills/*/SKILL.md` | `.codex/config.toml` |
| Claude Code | `CLAUDE.md` | `.claude/skills/*/SKILL.md` | `.mcp.json` |
| GitHub Copilot | `.github/copilot-instructions.md` | `.github/instructions/*.instructions.md` | `.vscode/mcp.json` |
| Gemini CLI | `GEMINI.md` | `.gemini/skills/*/SKILL.md` | `.gemini/settings.json` |
| OpenCode | `AGENTS.md` | `.agents/skills/*/SKILL.md` | `opencode.json` |

### Use OpenCode with Codex

To keep both agents configured, select both in the same installation.

```sh
forj atlas:install --agent opencode --agent codex
opencode mcp list
```

Look for `goforj-atlas` in the connected servers. Atlas registers `forj atlas:mcp` as a [local server](https://opencode.ai/docs/mcp-servers/) in `opencode.json`. It leaves `opencode.jsonc` alone. Both agents use the same `AGENTS.md` and [Project skills](https://opencode.ai/docs/skills/) under `.agents/skills/`. Switching to either agent alone keeps those shared files.

## MCP context

Atlas can expose GoForj context through an MCP server. The MCP server loads docs and project metadata locally, then serves focused slices of context to the agent.

The server is run by the GoForj CLI:

```bash
forj atlas:mcp
```

### Running an agent in a container

Open the Project root in the agent. Its Project configuration starts `forj atlas:mcp` over stdio, so `forj` must be on the agent process's `PATH` inside the container. A host installation covers agents running on the host. Codex can start with guidance and skills even when the Atlas MCP server is unavailable. Run `forj atlas:update` once to refresh an older Project that still marks Atlas as required.

For a Go development image using a tagged release, build the CLI into the image from the version pinned in the Project's `go.mod`. Update that pin when adopting a release with new Atlas behavior. Add these instructions to the Go build stage with the Project root as the Docker build context:

```dockerfile
WORKDIR /setup
COPY go.mod .
RUN version="$(go list -m -f '{{.Version}}' goforj.dev)" && \
    GOBIN=/usr/local/bin go install "goforj.dev/forj@${version}"
```

If the agent runs in a later image stage, copy `/usr/local/bin/forj` into that stage. Rebuild the image after updating the Project's GoForj dependency. From the mounted Project root, as the user running the agent, run:

```sh
forj atlas:doctor
```

Look for `executable=true`, `protocol=true`, and `ready=true` in the MCP server line. These confirm the CLI starts, negotiates MCP, and advertises the Project inspection tool. An offline container can use Project tools such as `project-layout`. To use docs tools offline, include a docs checkout in the container and set `GOFORJ_DOCS_PATH` in the agent's environment.

### Choosing a docs source

Atlas keeps the docs in a local cache and updates them from the GoForj docs repository. If you are working from a local docs checkout, point Atlas at it:

```bash
GOFORJ_DOCS_PATH=/path/to/goforj-docs/docs forj atlas:mcp
```

To use cached hosted docs from a branch, tag, or commit, select the repository and ref before starting MCP:

```bash
GOFORJ_ATLAS_DOCS_REPO=https://github.com/goforj/docs.git \
GOFORJ_ATLAS_DOCS_REF=main \
forj atlas:mcp
```

Use a tag or commit only when that ref exists in the docs repository. Framework release tags and docs repository refs are separate namespaces.

Use `version-alignment` to load and inspect the active docs revision. After a docs request succeeds, `application-info` includes that revision with the Project metadata.

## Workflow skills

Atlas installs workflow skills for high-leverage GoForj changes. They are short, task-focused guides that tell an agent which app owns the change, which `forj make:*` command to prefer, which generated files not to edit by hand, which docs sections to read, and which validation commands prove the work.

Built-in workflow skills cover:

- HTTP routes, controllers, and services
- app-owned CLI commands
- queued jobs and worker behavior
- scheduler registrations
- events and subscribers
- repositories, migrations, caches, storage, and named data resources
- Wire repair
- runtime debugging with logs, routes, URLs, browser logs, metrics, and Lighthouse context
- multi-app changes
- validation planning

Atlas also includes starter-kit overlays for Vue, React, and templ/htmx projects. When a frontend task touches pages, screens, dashboards, login, auth, or UI behavior, the workflow plan can point the agent at the matching starter-kit skill so edits stay in the owning app's frontend tree.

## Agent workflow examples

Agents should use Atlas tools together instead of reading the whole docs site or guessing from filenames.

For a route change:

```text
workflow-plan task="add users route"
docs-section-pack workflow_id="goforj-add-http-route"
generated-file-policy path="app/routes.go"
command-advice task="add users route" resource="users"
validation-plan task="add users route"
```

That sequence gives the agent the preferred command, app registration points, focused route/controller/Wire docs, file ownership guidance, and the checks that prove the route is registered.

For an operations job owned by the additional admin app:

```text
workflow-plan app="admin" task="add reconcile refunds job"
docs-section-pack workflow_id="goforj-add-job"
resource-inventory
command-advice app="admin" task="add reconcile refunds job" resource="reconcile-refunds"
validation-plan app="admin" task="add reconcile refunds job"
```

That should lead to `forj admin make:job reconcile-refunds`, app-scoped Wire registration, small typed queue payloads, and worker validation rather than an untracked goroutine or anonymous queue callback.

For a Wire failure:

```text
wire-diagnostics output="<forj build output>"
registration-points
docs-section-pack workflow_id="goforj-wire-repair"
generated-file-policy path="app/wire/wire_gen.go"
validation-plan task="fix wire missing provider"
```

That keeps the fix in the provider set that owns the dependency and reminds the agent not to edit `wire_gen.go` or hide required constructor dependencies behind nil guards.

For runtime debugging:

```text
workflow-plan task="debug dashboard 500"
resource-inventory
runtime-snapshot app="app" runtime="http" path="/dashboard"
debug-plan app="app" runtime="http" path="/dashboard"
get-absolute-url app="app" path="/dashboard"
read-log-entries app="app" limit=50
last-error
metrics-metadata app="app" runtime="http"
browser-logs app="app" limit=50
```

That gives the agent app/runtime identity, local URLs, recent logs, metrics labels, browser errors, and known operator resources before code changes begin.

For human-readable versions of common evidence loops, see [Atlas Debug Recipes](/developer-tools/atlas-debug-recipes).

`runtime-snapshot` and `debug-plan` are evidence tools. They report missing logs, URLs, routes, browser entries, metrics targets, or resource links instead of inventing values.

`generated-file-policy` reports classification, preferred action, and ownership for generated files, app-owned files, app-specific files, migrations, frontend files, config, docs, and unknown paths. Projects can override ownership rules in `.goforj/atlas.json`.

## Daily use

Most users do not need to run Atlas commands every day. Once installed, your agent reads the local guidance files and, when configured, asks the MCP server for focused docs context.

Reach for Atlas commands when:

- you add or remove an agent
- you want to refresh installed skills or instructions
- you want to point MCP at a local docs checkout
- you want agents to understand a newly rendered GoForj project
- you deliberately want to re-detect the preferred local agent

Useful commands:

```bash
forj atlas:install
forj atlas:update
forj atlas:doctor
forj atlas:list-skills
forj atlas:make-skill checkout-rules
forj atlas:mcp
```

`forj atlas:doctor` reports whether Atlas is installed, which agents are configured, whether generated skills look stale, and which MCP/guidance files are present.

## Related

- [Atlas Evaluation Program](/developer-tools/atlas-evaluations)
- [Quickstart](/getting-started/quickstart)
- [Make Command Reference](/reference/make-commands)
- [Apps](/apps/)
- [Organizing Generated Code](/reference/make-commands#organize-by-package-ownership)
