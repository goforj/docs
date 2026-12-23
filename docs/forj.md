---
title: Install the GoForj CLI
description: Install the forj command with Go and check its version.
head:
  - - meta
    - name: go-import
      content: goforj.dev/forj git https://github.com/goforj/goforj cmd/forj
---

# Install the GoForj CLI

Install the latest CLI with [Go 1.27 or newer](https://go.dev/doc/install).

```bash
go install goforj.dev/forj@latest
forj --version
```

::: details Go cannot find the CLI package
With `GONOPROXY=none` and the framework already cached, Go may report `does not contain package goforj.dev/forj`. Install the CLI from the framework at the same version. This example uses the latest release.

```bash
go install goforj.dev/cmd/forj@%%LATEST_RELEASE%%
forj --version
```
:::

## Find the installed command

If your shell cannot find `forj`, run `go env GOBIN` to find its install directory. If that value is empty, Go uses the `bin` directory under `go env GOPATH` by default. Add the install directory to your `PATH` and run `forj --version` again.

Follow the [quickstart](/getting-started/quickstart#generate-the-project) to create your first App.
