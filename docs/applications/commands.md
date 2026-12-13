---
title: Console Commands
description: How application commands run, receive dependencies, and delegate to services in GoForj Apps.
---

# Console Commands {#commands}

Use a command to run an App task from the terminal. For example, `reports:reconcile` can process a file with a configurable number of workers. Declare the inputs in `Define` and read the populated fields in `Run`.

::: info Framework version
Typed commands are on `main`. GoForj v0.51.0 still generates tag-based commands. If your command has a `Signature() string` method, follow the [command upgrade guide](https://github.com/goforj/goforj/blob/main/docs/upgrades/commands.md) when you upgrade.
:::

## Running Commands

Use the command name directly for the default app:

```bash
forj route:list
forj reports:reconcile
forj worker
forj scheduler
```

Use the app name first to select an additional app:

```bash
forj admin route:list
forj admin reports:reconcile
forj admin worker
forj admin scheduler
```

Inside a GoForj Project, native GoForj commands take precedence. If no native command matches, GoForj delegates to the active App. Use `forj run <command>` when you want to force default App command execution explicitly, and use `./bin/<app> <command>` when running a built binary.

## Create a Command

<MakeCommandTabs name="application-command">
<template #usage>

Create a command for the default App:

```bash
forj make:command reports:reconcile
```

Prefix the generator when an additional app owns the command:

```bash
forj admin make:command reports:reconcile
```

</template>
<template #files>

```text
internal/reports/reconcile_cmd.go    created
app/wire/inject_cmd_app.go           provider added
app/commands.go                      command exposed
```

For an additional app, the generated command stays under `internal/...`; the registration files live under the owning app's `app/<name>/...`.

</template>
<template #generated>

The generated command imports `goforj.dev/command` and receives the shared App logger.

<CodeFile path="internal/reports/reconcile_cmd.go">

<!-- go-example: illustrative-fragment -->
```go
// ReconcileCmd handles the reports:reconcile app command.
type ReconcileCmd struct {
	logger *logger.AppLogger
}

// Define declares the command for runtime parsing and source help.
func (c *ReconcileCmd) Define(cmd *command.Command) {
	cmd.Name("reports:reconcile").Summary("Reconcile command")
}

// NewReconcileCmd receives shared app services through Wire for this command.
func NewReconcileCmd(logger *logger.AppLogger) *ReconcileCmd {
	return &ReconcileCmd{logger: logger}
}

// Run is the entrypoint after parsing reports:reconcile.
func (c *ReconcileCmd) Run(ctx context.Context) error {
	_ = ctx
	c.logger.Info().Msg("ReconcileCmd executed!")
	return nil
}
```
</CodeFile>

The generator adds the constructor to the App command provider set:

<CodeFile path="app/wire/inject_cmd_app.go">

<!-- go-example: illustrative-fragment -->
```go
// appCommandSet provides app-owned command providers.
var appCommandSet = wire.NewSet(
	reports.NewReconcileCmd, // [!code highlight]
)
```
</CodeFile>

The maker adds the wired instance to `Commands` and includes its address in `CommandList`. This excerpt shows the entries for `reports:reconcile`. Keep the other commands in your App.

<CodeFile path="app/commands.go">

<!-- go-example: illustrative-fragment -->
```go
// Commands wires application-specific commands into the CLI.
type Commands struct {
	ReportsReconcileCmd reports.ReconcileCmd // [!code highlight]
}

// NewCommands constructs the application command collection.
func NewCommands(
	reportsReconcileCmd *reports.ReconcileCmd, // [!code highlight]
) *Commands {
	return &Commands{
		ReportsReconcileCmd: *reportsReconcileCmd, // [!code highlight]
	}
}

// CommandList exposes wired instances in declaration order.
func (r *Commands) CommandList() []command.Definition {
	return []command.Definition{
		&r.ReportsReconcileCmd, // [!code highlight]
	}
}
```
</CodeFile>

</template>
</MakeCommandTabs>

Run the new command. GoForj builds the app for you.

```bash
forj reports:reconcile
# ReconcileCmd executed!
```

If you created the command in the `admin` app, run `forj admin reports:reconcile`.

## Bind Arguments and Flags

In `internal/reports/reconcile_cmd.go`, keep the generated constructor and imports. Add `"fmt"` to the imports. Replace the command struct, `Define`, and `Run` with this preview.

<!-- go-example: illustrative-fragment -->
```go
// ReconcileCmd holds the file and worker count for one reconciliation.
type ReconcileCmd struct {
	logger  *logger.AppLogger
	File    string
	Workers int
	Format  string
}

// Define keeps the public options beside the fields they populate.
func (c *ReconcileCmd) Define(cmd *command.Command) {
	cmd.Name("reports:reconcile").Summary("Preview a report import")
	cmd.Arg(&c.File).Help("Report file")
	cmd.Flag(&c.Workers).Short('w').Default(4).Help("Parallel workers")
	cmd.Flag(&c.Format).Default("csv").In("csv", "json")
}

// Run previews the inputs before you connect the reconciliation service.
func (c *ReconcileCmd) Run(ctx context.Context) error {
	_, err := fmt.Printf("%s (%s) with %d workers\n", c.File, c.Format, c.Workers)
	return err
}
```

`Arg` and `Flag` take field addresses so the parser can write the values directly into the command. Positional arguments are required by default. The field `Workers` gives you `--workers`, and `Short('w')` adds `-w`. Use `.Name("queue")` on a field named `Queues` to keep a singular flag.

```bash
forj build
bin/app reports:reconcile orders.csv
# orders.csv (csv) with 4 workers

bin/app reports:reconcile orders.json --format json -w 2
# orders.json (json) with 2 workers
```

Try `forj reports:reconcile --help` to see the available flags. GoForj can read literal definitions from the App source before you rebuild. Keep `Define` free of service calls so help works before App startup. An unsupported value such as `--format xml` fails before `Run` starts.

If you need to distinguish an explicit `--workers 4` from the default, use `Run(cmd *command.Command) error` and call `cmd.Provided(&c.Workers)`. That form also gives you `cmd.Context()` and `cmd.Stdout()`. See the [command library](https://github.com/goforj/command) for input sources and custom validation.

The [`make:command` reference](/reference/make-commands#make-command) covers output overrides, removal, and registration.

## Command Responsibilities

Commands are a good fit for:

- explicit operator tasks
- one-off maintenance actions
- local development utilities
- data reconciliation
- bootstrap tasks
- running runtime boundaries such as workers or schedulers

Commands should not become unstructured backdoors around application services.

## Context and Cancellation

When you connect the service, add a `service *Service` field and inject it through `NewReconcileCmd`. Pass the CLI context to the service so an interrupt can stop the work.

<CodeFile path="internal/reports/reconcile_cmd.go">

<!-- go-example: illustrative-fragment -->
```go
// Run delegates reconciliation to the service while preserving CLI cancellation.
func (c *ReconcileCmd) Run(ctx context.Context) error {
	return c.service.Reconcile(ctx)
}
```
</CodeFile>

Long-running services should check cancellation between units of work and pass the same context into repositories and clients:

<CodeFile path="internal/reports/service.go">

<!-- go-example: illustrative-fragment -->
```go
// Reconcile processes pending reports until the work completes or the caller cancels.
func (s *Service) Reconcile(ctx context.Context) error {
	reportIDs, err := s.reports.PendingIDs(ctx)
	if err != nil {
		return err
	}

	for _, reportID := range reportIDs {
		if err := ctx.Err(); err != nil {
			return err
		}
		if err := s.reconcileOne(ctx, reportID); err != nil {
			return err
		}
	}
	return nil
}
```
</CodeFile>

The CLI context is cancelled when the command lifecycle stops, including interrupt-driven shutdown. Runtime commands such as HTTP, queue workers, and the scheduler receive the same lifecycle-managed cancellation behavior.

Use `context.Background()` only at a boundary that genuinely has no caller context. A generated command's `Run(ctx context.Context)` method already has one.

## Next Steps

- [`make:command` Reference](/reference/make-commands#make-command) shows generation, placement, and wiring.
- [Naming Conventions](/reference/make-commands#naming-conventions) defines stable command names.
- [Application Services](/applications/services) explains where command behavior should delegate.
- [Wiring Recipes](/developer-tools/wiring-recipes) shows the command wiring flow.
- [App Lifecycle](/apps/app-lifecycle) explains command startup and shutdown.
- [Testing](/testing/unit-tests#choose-a-test-layer) explains how command tests fit the broader test strategy.
- [Console](/console) provides standalone messages, ANSI-aware layout, tables, prompts, loaders, and progress for command output.
