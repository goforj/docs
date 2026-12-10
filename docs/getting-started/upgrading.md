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
