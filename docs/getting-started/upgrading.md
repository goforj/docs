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

To apply and verify migrations yourself, follow the [framework upgrade notes](https://github.com/goforj/goforj/blob/%%LATEST_RELEASE%%/UPGRADING.md).

<span id="migrate-lighthouse"></span>
<span id="port-sql-migrations"></span>

For older Projects, see the guides to [porting SQL migrations](/data/migrations#upgrade-existing-sql-migrations) and [migrating a local Lighthouse dashboard](https://github.com/goforj/goforj/blob/a12aa5180d1e550f6d9cb18fd2e5d0071f399362/docs/upgrades/lighthouse-ui.md#migrate-the-local-lighthouse-package).

## Upgrade the OpenAPI reference

If your App still serves the Scalar viewer, use the CLI and framework versions in the [OpenAPI upgrade notes](https://github.com/goforj/goforj/blob/main/UPGRADING.md#use-the-embedded-api-reference). Update the Project's framework dependency first. Then run these commands from the Project root.

```sh
forj render --only openapi
forj build
```

For a named App, run `forj <app> build`. Commit the generated changes, including `cmd/<app>/openapi_gen.go` and `cmd/<app>/openapi.json` for each API-enabled App. If the App already uses the embedded viewer, updating the framework dependency and rebuilding picks up viewer fixes.

Start the rebuilt App and open `/openapi`. The binary serves the reference and its document at `/openapi/doc.json`. Existing `/swagger` bookmarks still work. Remove `OPENAPI_SPEC_PATH` from deployments that should use the embedded document.
