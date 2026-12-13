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

## Upgrade to Env v3

Check which Env version your Project imports before changing application code. A Project using `goforj.dev/env/v2` can stay on v2 until you choose a framework release that generates v3 imports. Follow that release's upgrade notes and run `forj render` with the matching CLI.

In code you own, change the import to `goforj.dev/env/v3`. Keep your existing environment files and variable names. Pass the default as the type you want back.

| Env v2 | Env v3 |
| --- | --- |
| `env.GetInt("PORT", "8080")` | `env.Get("PORT", 8080)` |
| `env.GetBool("DEBUG", "false")` | `env.Get("DEBUG", false)` |
| `env.GetDuration("REPORT_TIMEOUT", "5s")` | `env.Get("REPORT_TIMEOUT", 5*time.Second)` |
| `env.MustGet("REPORT_TOKEN")` | `env.MustGet[string]("REPORT_TOKEN")` |

Import `time` for the duration example. A quoted default such as `"8080"` still compiles and returns a string. See the [Env migration guide](https://github.com/goforj/env/blob/v3.0.0/UPGRADING.md) for scoped keys and other types.

Run `go mod tidy` and `go test ./...` in each module you changed. Run `forj build` from the Project root. An indirect v2 dependency can remain in `go.mod` while another library still imports it.

## Upgrade to Crypt v2

Crypt v2 requires Go 1.27. Keep `APP_KEY` and `APP_PREVIOUS_KEYS` unchanged. When you adopt a framework release that uses Crypt v2, run `forj render` with its matching CLI. In code you own, change the import to `goforj.dev/crypt/v2` and choose a result type at each read.

| Crypt v1 | Crypt v2 |
| --- | --- |
| `crypt.Decrypt(token)` | `crypt.Decrypt[string](token)` |
| `crypt.EncryptJSON(prefs)` for a struct | `crypt.Encrypt(prefs)` |
| `crypt.DecryptJSON(token, &prefs)` | `prefs, err := crypt.Decrypt[Preferences](token)` |
| `crypt.NewFromEnv()` | `crypt.FromEnv()` |
| `crypt.GenerateAppKey()` | `crypt.GenerateKey()` |

If you passed a top-level string or byte slice to v1 `EncryptJSON`, preserve its JSON encoding with a [defined type](/crypt#upgrade-from-v1). Ordinary strings encrypted with `Encrypt` need no conversion.

Review [encrypted model hooks](/security/encryption#encrypt-a-model-field) separately. Update them by hand or rerun the original `forj make:model` command with all field flags. Alias any v1 import still used by custom methods before regenerating. Both versions can coexist during migration.

Run `go mod tidy` and `go test ./...` in each changed module, then `forj build` at the Project root. Test reads of representative stored values and a write followed by a fresh read before deploying.
