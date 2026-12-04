---
title: Reference
description: Look up GoForj commands, environment variables, Project configuration, file ownership, and error diagnostics.
---

# Reference

<span id="reference-pages"></span>

| Find | Reference |
| --- | --- |
| CLI commands, aliases, flags, and builds | [CLI](/reference/cli) |
| Scaffolding flags, generated paths, and naming | [Make Commands](/reference/make-commands) |
| Runtime variables, drivers, and defaults | [Environment Variables](/reference/env-vars) |
| `.goforj.yml`, dev watch settings, and environment precedence | [Project Configuration](/reference/configuration) |
| Files you can edit and files the framework rewrites | [File Ownership](/reference/generated-files) |
| Routes and OpenAPI artifacts | [API Index and OpenAPI](/applications/api-index) |

<span id="errors"></span>

## Diagnose an Error

| Where it fails | What to check |
| --- | --- |
| <span id="generation-errors"></span>Generation or render | Check [supported drivers](/reference/env-vars#driver-options), [Project configuration](/reference/configuration), and [module replacements](/reference/configuration#module-replaces). If a resource changed, [regenerate](/reference/cli#build-and-generate) the owning App. If the generator cannot write a file, check its parent directory and permissions. |
| <span id="wire-errors"></span>Wire | Find the missing or duplicate provider named in the error. If a constructor changed, check the owning provider set and rebuild. See [Reading Wire Errors](/developer-tools/reading-wire-errors). |
| <span id="runtime-readiness-errors"></span>Readiness | Check the failed dependency and active driver. [Authorized readiness](/operations/health-readiness#authorized-readiness) returns individual checks when you supply the diagnostic token. |
| <span id="api-index-and-openapi-errors"></span>API Index or OpenAPI | Read the [index diagnostics](/applications/api-index). Check strict-mode warnings, the App's route file, duplicate methods and paths, build flags, and access to the artifact path or lock. Dynamic routes and responses can require explicit metadata. |
| <span id="backup-and-restore-errors"></span>Backup or restore | Verify the manifest and checksums. Check native client tools, supported drivers, destination schema, and the required restore confirmation. S3 App storage backs up its inventory. Read [Backup and Restore](/operations/backups) before using a set to recover data. |
| <span id="dev-watcher-errors"></span>Dev watcher | Start with the failing command in the [dev transcript](/developer-tools/forj-dev). Check build errors, missing frontend dependencies, and [module replacement paths](/reference/configuration#module-replaces). An environment change can trigger a rebuild. |

<span id="related-sections"></span>

For a walkthrough, start with [Getting Started](/getting-started/quickstart) or [Core Concepts](/core/).
