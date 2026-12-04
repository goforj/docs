---
title: Process Library for Go
description: "Command execution helpers with streaming, decoding, and TTY support."
repoSlug: process
repoUrl: https://github.com/goforj/process
noAutoTitle: true
---

# Process Library for Go {#process-library-for-go}

<p align="center">
  <img src="https://raw.githubusercontent.com/goforj/process/main/docs/images/logo-process.png" width="300" alt="process logo">
</p>

<p align="center">
    Run commands, stream output, and manage subprocesses in Go.
</p>

<p align="center">
    <a href="https://pkg.go.dev/github.com/goforj/process"><img src="https://pkg.go.dev/badge/github.com/goforj/process.svg" alt="Go Reference"></a>
    <a href="https://github.com/goforj/process/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
    <a href="https://github.com/goforj/process/actions"><img src="https://github.com/goforj/process/actions/workflows/test.yml/badge.svg" alt="Go Test"></a>
    <a href="https://go.dev"><img src="https://img.shields.io/badge/go-1.27+-blue?logo=go" alt="Go version"></a>
    <!-- goforj:release-badges:start -->
<img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fgoforj%2Fprocess%2Frelease-badges%2Frelease.json&amp;query=%24.display&amp;label=version&amp;color=blue" alt="Version">
  <a href="https://github.com/goforj/process/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fgoforj%2Fprocess%2Frelease-badges%2Frelease.json&amp;query=%24.count&amp;label=releases&amp;color=blue" alt="Published GitHub release count"></a>
<!-- goforj:release-badges:end -->
    <a href="https://codecov.io/gh/goforj/process"><img src="https://codecov.io/github/goforj/process/graph/badge.svg" alt="Unit coverage"></a>
<!-- test-count:embed:start -->
    <img src="https://img.shields.io/badge/tests-377-brightgreen" alt="Tests (Linux CI)">
<!-- test-count:embed:end -->

</p>

<!-- goforj:navigation:start -->
<p align="center">
  <a href="#quick-start">Quick Start</a> ·
  <a href="#runnable-examples">Examples</a> ·
  <a href="https://github.com/goforj/process/blob/main/docs/behavior.md">Behavior</a> ·
  <a href="#api-index">API</a>
</p>
<!-- goforj:navigation:end -->

## Installation {#installation}

Requires Go 1.27 or newer. Install Process in your Go module:

```sh
go get github.com/goforj/process
```

## Quick Start {#quick-start}

<a id="basic-usage"></a>

Save this program as `main.go` in the same module, then run `go run .`:

```go
package main

import (
	"context"
	"fmt"
	"log"

	"github.com/goforj/process"
)

// main prints the installed Go version.
func main() {
	result, err := process.Run(context.Background(), "go", "version")
	if err != nil {
		log.Fatal(err)
	}

	// A command's exit status is separate from an execution error.
	if !result.OK() {
		log.Fatalf("go exited with status %d: %s", result.ExitCode, result.Stderr)
	}
	fmt.Print(result.Stdout)
}
```

<a id="how-it-works"></a>
<a id="what-process-is"></a>
<a id="error-handling-model"></a>
<a id="compatibility-notes"></a>
<a id="non-goals-and-design-principles"></a>

Chain settings with `process.Timeout(...).Run(ctx, ...)`, or keep a [Runner](#newrunner) for repeated commands. See [execution and logging behavior](https://github.com/goforj/process/blob/main/docs/behavior.md) for timeouts, exit handling, and application tests.

## Runnable Examples {#runnable-examples}

<a id="kitchen-sink-chaining-example"></a>

The [testing example](#processtest-fake) shows dependency injection and recorded commands. Browse the complete programs for [JSON decoding](https://github.com/goforj/process/blob/main/examples/decodejson/main.go), [streaming output](https://github.com/goforj/process/blob/main/examples/disablebuffering/main.go), [background execution](https://github.com/goforj/process/blob/main/examples/done/main.go), and [pipelines](https://github.com/goforj/process/blob/main/examples/kitchensink/main.go).

<!-- api:embed:start -->

## API Index {#api-index}

| Group | Functions |
|------:|:-----------|
| **Construction** | [Command](#command) |
| **Groups** | [NewGroup](#newgroup) · [Group.Using](#group-using) · [Group.FailFast](#group-failfast) · [Group.Run](#group-run) |
| **Runner** | [NewRunner](#newrunner) · [Runner.Run](#runner-run) · [Runner.Starter](#runner-starter) |
| **Testing** | [processtest.Fake](#processtest-fake) · [processtest.Fake.Start](#processtest-fake-start) |
| **Execution** | [Run](#run) · [OutputTrimmed](#outputtrimmed) · [Start](#start) |
| **Context** | [Timeout](#timeout) · [IdleTimeout](#idletimeout) · [WithContext](#withcontext) |
| **OS Controls** | [WithProcessTree](#withprocesstree) |
| **Environment** | [Env](#env) · [UnsetEnv](#unsetenv) · [WithoutInheritingEnv](#withoutinheritingenv) |
| **Input** | [Input](#input) · [StdinString](#stdinstring) |
| **Streaming** | [Stdout](#stdout) · [Stderr](#stderr) · [OnStdout](#onstdout) |
| **Output** | [DisableBuffering](#disablebuffering) · [OutputLimit](#outputlimit) · [LineLimit](#linelimit) |
| **Decoding** | [DecodeJSON](#decodejson) · [DecodeYAML](#decodeyaml) · [As](#as) · [Into](#into) |
| **Pipelining** | [Pipe](#pipe) · [PipelineResults](#pipelineresults) |
| **Process** | [Done](#done) · [Wait](#wait) · [PID](#pid) · [GracefulShutdown](#gracefulshutdown) |
| **Results** | [OK](#ok) · [IsExitCode](#isexitcode) · [EnsureSuccessful](#ensuresuccessful) |
| **Shadow Print** | [ShadowPrint](#shadowprint) · [WithMask](#withmask) |

See the [complete API documentation](https://pkg.go.dev/github.com/goforj/process) for every exported type and method.

## Arguments {#arguments}

### Arg {#arg}

Arg appends arguments to the command.

```go
cmd := process.Command("printf").Arg("hello")
out, err := cmd.Output()
if err != nil {
	return err
}
fmt.Print(out)
// hello
```

## Construction {#construction}

### Command {#command}

Command constructs a new command without executing it.

```go
cmd := process.Command("printf", "hello")
out, err := cmd.Output()
if err != nil {
	return err
}
fmt.Print(out)
// hello
```

## Context {#context}

### IdleTimeout {#idletimeout}

IdleTimeout returns a runner that stops after d without output.
Settings are local to the returned value; no global configuration is changed.

```go
result, err := process.IdleTimeout(5*time.Second).Run(context.Background(), "go", "version")
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

### Timeout {#timeout}

Timeout returns a runner with a total deadline starting at each invocation.
Settings are local to the returned value; no global configuration is changed.

```go
result, err := process.Timeout(5*time.Second).Run(context.Background(), "go", "version")
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

### WaitDelay {#waitdelay}

WaitDelay returns a runner with bounded output-pipe draining.
Settings are local to the returned value; no global configuration is changed.

```go
result, err := process.WaitDelay(time.Second).Run(context.Background(), "go", "version")
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

<a id="context-&amp;-cancellation"></a>

### WithContext {#withcontext}

WithContext binds the command to a context. A nil context is normalized to
context.Background when execution begins.

```go
ctx, cancel := context.WithTimeout(context.Background(), time.Second)
defer cancel()
res, err := process.Command("go", "env", "GOOS").WithContext(ctx).Run()
if err != nil {
	return err
}
fmt.Println(res.ExitCode == 0)
// true
```

### WithDeadline {#withdeadline}

WithDeadline binds the command to a deadline. Replacing a deadline retains the
context previously supplied through WithContext as its parent.

```go
res, err := process.Command("go", "env", "GOOS").WithDeadline(time.Now().Add(2 * time.Second)).Run()
if err != nil {
	return err
}
fmt.Println(res.ExitCode == 0)
// true
```

### WithTimeout {#withtimeout}

WithTimeout binds the command to a timeout. Replacing a timeout retains the
context previously supplied through WithContext as its parent.

```go
res, err := process.Command("go", "env", "GOOS").WithTimeout(2 * time.Second).Run()
if err != nil {
	return err
}
fmt.Println(res.ExitCode == 0)
// true
```

## Debugging {#debugging}

### Args {#args}

Args returns the argv slice used for execution.

```go
cmd := process.Command("go", "env", "GOOS")
fmt.Println(strings.Join(cmd.Args(), " "))
// go env GOOS
```

### ShellEscaped {#shellescaped}

ShellEscaped returns a shell-escaped string for logging only.

```go
cmd := process.Command("echo", "hello world", "it's")
fmt.Println(cmd.ShellEscaped())
// echo 'hello world' "it's"
```

### String {#string}

String returns a human-readable representation of the command.

```go
cmd := process.Command("echo", "hello world", "it's")
fmt.Println(cmd.String())
// echo "hello world" it's
```

## Decoding {#decoding}

### As {#as}

As executes the command and decodes its selected output into T.

```go
type Product struct {
	Name string `json:"name"`
}
product, err := process.Command("printf", `{"name":"Coffee"}`).DecodeJSON().As[Product]()
if err != nil {
	return err
}
fmt.Println(product.Name)
// Coffee
```

### Decode {#decode}

Decode configures a custom decoder for this command.
Decoding reads from stdout by default; use FromStdout, FromStderr, or FromCombined to select a source.

```go
type payload struct {
	Name string
}
decoder := process.DecoderFunc(func(data []byte, dst any) error {
	out, ok := dst.(*payload)
	if !ok {
		return fmt.Errorf("expected *payload")
	}
	_, val, ok := strings.Cut(string(data), "=")
	if !ok {
		return fmt.Errorf("invalid payload")
	}
	out.Name = val
	return nil
})
var out payload
if err := process.Command("printf", "name=gopher").
	Decode(decoder).
	Into(&out); err != nil {
	return err
}
fmt.Println(out.Name)
// gopher
```

### DecodeJSON {#decodejson}

DecodeJSON configures JSON decoding for this command.
Decoding reads from stdout by default; use FromStdout, FromStderr, or FromCombined to select a source.

```go
type payload struct {
	Name string `json:"name"`
}
var out payload
if err := process.Command("printf", `{"name":"gopher"}`).
	DecodeJSON().
	Into(&out); err != nil {
	return err
}
fmt.Println(out.Name)
// gopher
```

### DecodeWith {#decodewith}

DecodeWith executes the command and decodes stdout into dst.

```go
type payload struct {
	Name string `json:"name"`
}
var out payload
if err := process.Command("printf", `{"name":"gopher"}`).
	DecodeWith(&out, process.DecoderFunc(json.Unmarshal)); err != nil {
	return err
}
fmt.Println(out.Name)
// gopher
```

### DecodeYAML {#decodeyaml}

DecodeYAML configures YAML decoding for this command.
Decoding reads from stdout by default; use FromStdout, FromStderr, or FromCombined to select a source.

```go
type payload struct {
	Name string `yaml:"name"`
}
var out payload
if err := process.Command("printf", "name: gopher").
	DecodeYAML().
	Into(&out); err != nil {
	return err
}
fmt.Println(out.Name)
// gopher
```

### DecoderFunc.Decode {#decoderfunc-decode}

Decode implements Decoder.

```go
decoder := process.DecoderFunc(json.Unmarshal)
var product struct {
	Name string `json:"name"`
}
if err := decoder.Decode([]byte(`{"name":"Coffee"}`), &product); err != nil {
	return err
}
fmt.Println(product.Name)
// Coffee
```

### FromCombined {#fromcombined}

FromCombined decodes from combined stdout+stderr.

```go
type payload struct {
	Name string `json:"name"`
}
var out payload
if err := process.Command("sh", "-c", `printf '{"name":"gopher"}'`).
	DecodeJSON().
	FromCombined().
	Into(&out); err != nil {
	return err
}
fmt.Println(out.Name)
// gopher
```

### FromStderr {#fromstderr}

FromStderr decodes from stderr.

```go
type payload struct {
	Name string `json:"name"`
}
var out payload
if err := process.Command("sh", "-c", `printf '{"name":"gopher"}' 1>&2`).
	DecodeJSON().
	FromStderr().
	Into(&out); err != nil {
	return err
}
fmt.Println(out.Name)
// gopher
```

### FromStdout {#fromstdout}

FromStdout decodes from stdout (default).

```go
type payload struct {
	Name string `json:"name"`
}
var out payload
if err := process.Command("printf", `{"name":"gopher"}`).
	DecodeJSON().
	FromStdout().
	Into(&out); err != nil {
	return err
}
fmt.Println(out.Name)
// gopher
```

### Into {#into}

Into executes the command and decodes into dst.

```go
type payload struct {
	Name string `json:"name"`
}
var out payload
if err := process.Command("printf", `{"name":"gopher"}`).
	DecodeJSON().
	Into(&out); err != nil {
	return err
}
fmt.Println(out.Name)
// gopher
```

### Trim {#trim}

Trim trims whitespace before decoding.

```go
type payload struct {
	Name string `json:"name"`
}
var out payload
if err := process.Command("printf", "  {\"name\":\"gopher\"}  ").
	DecodeJSON().
	Trim().
	Into(&out); err != nil {
	return err
}
fmt.Println(out.Name)
// gopher
```

## Environment {#environment}

### Cmd.Env {#cmd-env}

Env adds environment variables to the command.

```go
cmd := process.Command("go", "env", "GOOS").Env("MODE=prod")
fmt.Println(strings.Contains(strings.Join(cmd.EnvList(), ","), "MODE=prod"))
// true
```

<a id="environment-&amp;-i/o-control"></a>

<a id="environment-&amp;-io-control"></a>

### Env {#env}

Env returns a runner with one environment override.
Settings are local to the returned value; no global configuration is changed.

```go
result, err := process.Env("GOTOOLCHAIN", "local").Run(context.Background(), "go", "env", "GOTOOLCHAIN")
if err != nil {
	return err
}
fmt.Println(strings.TrimSpace(result.Stdout) == "local")
// true
```

### EnvAppend {#envappend}

EnvAppend merges variables into the inherited environment.

```go
cmd := process.Command("go", "env", "GOOS").EnvAppend(map[string]string{"A": "1"})
fmt.Println(strings.Contains(strings.Join(cmd.EnvList(), ","), "A=1"))
// true
```

### EnvInherit {#envinherit}

EnvInherit restores default environment inheritance.

```go
cmd := process.Command("go", "env", "GOOS").EnvInherit()
fmt.Println(len(cmd.EnvList()) > 0)
// true
```

### EnvList {#envlist}

EnvList returns the environment list for execution.

```go
cmd := process.Command("go", "env", "GOOS").EnvOnly(map[string]string{"A": "1"})
fmt.Println(strings.Join(cmd.EnvList(), ","))
// A=1
```

### EnvOnly {#envonly}

EnvOnly ignores the parent environment.

```go
cmd := process.Command("go", "env", "GOOS").EnvOnly(map[string]string{"A": "1"})
fmt.Println(strings.Join(cmd.EnvList(), ","))
// A=1
```

### UnsetEnv {#unsetenv}

UnsetEnv returns a runner that removes key from the inherited environment.
Settings are local to the returned value; no global configuration is changed.

```go
result, err := process.UnsetEnv("PROCESS_EXAMPLE_UNUSED").Run(context.Background(), "go", "version")
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

### WithoutInheritingEnv {#withoutinheritingenv}

WithoutInheritingEnv returns a runner that inherits no environment variables.
Settings are local to the returned value; no global configuration is changed.

```go
result, err := process.WithoutInheritingEnv().Env("PATH", os.Getenv("PATH")).Run(context.Background(), "go", "version")
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

## Errors {#errors}

### Error {#error}

Error returns the wrapped error message when available.

```go
err := process.ErrExec{Err: fmt.Errorf("boom")}
fmt.Println(err.Error())
// boom
```

### ExitError.Error {#exiterror-error}

Error reports the exit status without including potentially sensitive output.

```go
err := process.ExitError{Result: process.Result{ExitCode: 7}}
fmt.Println(err.Error())
// process: command exited with status 7
```

### TimeoutError.Error {#timeouterror-error}

Error distinguishes inactivity from an elapsed total deadline.

```go
err := process.TimeoutError{Idle: true}
fmt.Println(err.Error())
// process: idle timeout exceeded
```

### TimeoutError.Unwrap {#timeouterror-unwrap}

Unwrap makes timeouts recognizable through errors.Is with context.DeadlineExceeded.

```go
err := process.TimeoutError{}
fmt.Println(errors.Is(err.Unwrap(), context.DeadlineExceeded))
// true
```

### Unwrap {#unwrap}

Unwrap exposes the underlying error.

```go
err := process.ErrExec{Err: fmt.Errorf("boom")}
fmt.Println(err.Unwrap() != nil)
// true
```

## Execution {#execution}

### Cmd.Run {#cmd-run}

Run executes the command and returns the result and any execution error. A
non-zero exit code is represented in Result and does not itself produce an error.

```go
res, err := process.Command("go", "env", "GOOS").Run()
if err != nil {
	return err
}
fmt.Println(res.ExitCode == 0)
// true
```

### Cmd.Start {#cmd-start}

Start executes the command asynchronously. Startup still completes synchronously,
so a returned Process represents either a fully started pipeline or a completed error.

```go
proc := process.Command("go", "env", "GOOS").Start()
res, err := proc.Wait()
if err != nil {
	return err
}
fmt.Println(res.ExitCode == 0)
// true
```

### CombinedOutput {#combinedoutput}

CombinedOutput executes the command and returns stdout and stderr in observed
chunk order plus any execution error. Exact byte interleaving between the two
operating-system streams is inherently scheduler-dependent.

```go
output, err := process.Command("sh", "-c", "printf warning >&2").CombinedOutput()
if err != nil {
	return err
}
fmt.Println(output)
// warning
```

### OnExecCmd {#onexeccmd}

OnExecCmd registers a callback to mutate the underlying exec.Cmd before process
attaches its stdin, output capture, and pipeline wiring. Use it for fields such
as SysProcAttr; process owns Stdin, Stdout, and Stderr during execution.

```go
result, err := process.Command("go", "version").OnExecCmd(func(cmd *exec.Cmd) {
	cmd.WaitDelay = time.Second
}).Run()
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

### Output {#output}

Output executes the command and returns stdout and any error.

```go
out, err := process.Command("printf", "hello").Output()
if err != nil {
	return err
}
fmt.Print(out)
// hello
```

### OutputBytes {#outputbytes}

OutputBytes executes the command and returns stdout bytes and any error.

```go
out, err := process.Command("printf", "hello").OutputBytes()
if err != nil {
	return err
}
fmt.Println(string(out))
// hello
```

<a id="output-handling"></a>

### OutputTrimmed {#outputtrimmed}

OutputTrimmed executes the command and returns trimmed stdout and any error.

```go
out, err := process.Command("printf", "hello\n").OutputTrimmed()
if err != nil {
	return err
}
fmt.Println(out)
// hello
```

### Run {#run}

Run executes a command with default settings and the caller's context.
Arguments go directly to the executable. A nonzero exit remains result data.

```go
result, err := process.Run(context.Background(), "go", "version")
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

<a id="advanced-features"></a>

### Start {#start}

Start starts a command with default settings and reports startup failures immediately.

```go
child, err := process.Start(context.Background(), "go", "version")
if err != nil {
	return err
}
result, err := child.Wait()
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

## Groups {#groups}

### Group.FailFast {#group-failfast}

FailFast returns a group that cancels running commands and skips pending
commands after the first execution error. Use CheckExit on the injected runner
when a nonzero exit should trigger cancellation. The default collects all results.

```go
results, err := process.NewGroup(2).Using(process.CheckExit()).FailFast().
	Run(context.Background(), process.Invocation{Name: "go", Args: []string{"version"}})

if err != nil {
	return err
}
fmt.Println(results[0].OK())
// true
```

### Group.Run {#group-run}

Run executes at most the configured number of commands concurrently and waits
for every started command. Results follow input order; their Err fields retain
individual failures. The returned error joins failures in that same order.
Pending commands receive a cancellation result without invoking the executor.
Nonzero exits remain data unless the executor reports them as errors.

```go
results, err := process.NewGroup(1).Run(context.Background(), process.Invocation{Name: "go", Args: []string{"version"}})
if err != nil {
	return err
}
fmt.Println(results[0].OK())
// true
```

### Group.Using {#group-using}

Using returns a group using executor for every command. Use a Runner to share
settings or a scoped processtest.Fake in application tests.

```go
results, err := process.NewGroup(2).Using(process.Timeout(5*time.Second).CheckExit()).
	Run(context.Background(), process.Invocation{Name: "go", Args: []string{"version"}})

if err != nil {
	return err
}
fmt.Println(results[0].OK())
// true
```

### NewGroup {#newgroup}

NewGroup returns a group using default process settings. Concurrency must be
positive; Run reports an invalid value before starting any commands.

```go
results, err := process.NewGroup(2).Run(context.Background(),
	process.Invocation{Name: "go", Args: []string{"version"}},
	process.Invocation{Name: "go", Args: []string{"env", "GOOS"}},
)
if err != nil {
	return err
}
fmt.Println(len(results), results[0].OK(), results[1].OK())
// 2 true true
```

## Input {#input-2}

### Input {#input}

Input returns a runner that supplies a fresh copy of input to each command.
Settings are local to the returned value; no global configuration is changed.

```go
result, err := process.Input("request").Run(context.Background(), "cat")
if err != nil {
	return err
}
fmt.Println(result.Stdout)
// request
```

### StdinBytes {#stdinbytes}

StdinBytes sets stdin from a copy of bytes so later caller mutation cannot
change the command input.

```go
out, err := process.Command("cat").
	StdinBytes([]byte("hi")).
	Output()
if err != nil {
	return err
}
fmt.Println(out)
// hi
```

### StdinFile {#stdinfile}

StdinFile sets stdin from a file.

```go
file, err := os.CreateTemp("", "process-input-*")
if err != nil {
	return err
}
defer os.Remove(file.Name())
defer file.Close()
if _, err := file.WriteString("hello"); err != nil {
	return err
}
if _, err := file.Seek(0, 0); err != nil {
	return err
}
output, err := process.Command("cat").StdinFile(file).Output()
if err != nil {
	return err
}
fmt.Println(output)
// hello
```

### StdinReader {#stdinreader}

StdinReader sets stdin from an io.Reader.

```go
out, err := process.Command("cat").
	StdinReader(strings.NewReader("hi")).
	Output()
if err != nil {
	return err
}
fmt.Println(out)
// hi
```

### StdinString {#stdinstring}

StdinString sets stdin from a string.

```go
out, err := process.Command("cat").
	StdinString("hi").
	Output()
if err != nil {
	return err
}
fmt.Println(out)
// hi
```

## OS Controls {#os-controls}

### Cmd.WithProcessTree {#cmd-withprocesstree}

WithProcessTree includes descendants when canceling or terminating a command.
It owns a process group on Linux and macOS and a job object on Windows.
Surviving members are terminated when the direct child exits. Unix children
that create another group or session leave this scope. Unsupported platforms
return an error before starting the command. The option applies to every
stage in a pipeline and preserves the default behavior of other commands.

```go
result, err := process.Command("go", "version").WithProcessTree().Run()
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

### CreationFlags {#creationflags}

CreationFlags is a no-op on non-Windows platforms; on Windows it sets process creation flags.

```go
result, err := process.Command("go", "version").CreationFlags(process.CreateNewProcessGroup).Run()
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

### HideWindow {#hidewindow}

HideWindow is a no-op on non-Windows platforms; on Windows it hides console windows.

```go
result, err := process.Command("go", "version").HideWindow(true).Run()
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

### Pdeathsig {#pdeathsig}

Pdeathsig signals the child when its creating OS thread exits on Linux.
It is a no-op on other platforms.

```go
out, err := process.Command("printf", "ok").Pdeathsig(syscall.SIGTERM).Output()
if err != nil {
	return err
}
fmt.Print(out)
// ok
```

### Setpgid {#setpgid}

Setpgid places the child in a new process group for group signals.

```go
out, err := process.Command("printf", "ok").Setpgid(true).Output()
if err != nil {
	return err
}
fmt.Print(out)
// ok
```

### Setsid {#setsid}

Setsid starts the child in a new session, detaching it from the terminal.

```go
out, err := process.Command("printf", "ok").Setsid(true).Output()
if err != nil {
	return err
}
fmt.Print(out)
// ok
```

### WithProcessTree {#withprocesstree}

WithProcessTree returns a runner that includes descendants in cancellation and termination.
Settings are local to the returned value; no global configuration is changed.

```go
result, err := process.WithProcessTree().Run(context.Background(), "go", "version")
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

## Output {#output-2}

### Cmd.DisableBuffering {#cmd-disablebuffering}

DisableBuffering stops retaining this stage's stdout and stderr in results.
Custom writers, callbacks, and pipeline connections still receive output.
CombinedOutput also returns no captured bytes for this stage. Line callbacks
retain an unfinished line until its newline or the end of the stream.

```go
var output strings.Builder
result, err := process.Command("go", "env", "GOOS").
	StdoutWriter(&output).
	DisableBuffering().
	Run()
if err != nil {
	return err
}
fmt.Println("streamed:", output.Len() > 0, "captured bytes:", len(result.Stdout))
// streamed: true captured bytes: 0
```

### Cmd.OutputLimit {#cmd-outputlimit}

OutputLimit stops the pipeline when this stage emits more than bytes across stdout and stderr.
It retains and forwards the accepted prefix and returns an OutputLimitError.
The limit also applies with DisableBuffering. A nonpositive limit is unlimited.

```go
_, err := process.Command("go", "version").OutputLimit(4).Run()
var limit *process.OutputLimitError
fmt.Println(errors.As(err, &limit))
// true
```

### DisableBuffering {#disablebuffering}

DisableBuffering returns a runner that streams output without retaining it.
Settings are local to the returned value; no global configuration is changed.

```go
result, err := process.DisableBuffering().Stdout(io.Discard).Run(context.Background(), "go", "version")
if err != nil {
	return err
}
fmt.Println(len(result.Stdout))
// 0
```

### LineLimit {#linelimit}

LineLimit stops the pipeline if a callback line exceeds bytes before its newline.
It bounds OnStdout and OnStderr buffers, including PTY callbacks. The oversized
line is not delivered as a truncated callback. A nonpositive limit is unlimited.
Capture remains independently controlled by OutputLimit and DisableBuffering.

```go
_, err := process.Command("go", "version").DisableBuffering().LineLimit(4).
	OnStdout(func(line string) { fmt.Println(line) }).Run()

var limit *process.OutputLimitError
fmt.Println(errors.As(err, &limit) && limit.Line)
// true
```

### OutputLimit {#outputlimit}

OutputLimit returns a runner that stops after more than bytes of stdout and stderr.
Settings are local to the returned value; no global configuration is changed.

```go
_, err := process.OutputLimit(4).Run(context.Background(), "go", "version")
var limit *process.OutputLimitError
fmt.Println(errors.As(err, &limit))
// true
```

### OutputLimitError.Error {#outputlimiterror-error}

Error describes the exceeded budget without including command output.

```go
err := &process.OutputLimitError{Limit: 4}
fmt.Println(err.Error())
// process: output exceeds 4 bytes
```

## Pipelining {#pipelining}

<a id="pipelining-1"></a>

<a id="pipelining-2"></a>

### Pipe {#pipe}

Pipe appends a new command to the pipeline. Pipelines run on all platforms.
Configuration called on the returned Cmd applies to the new stage; configure
the current stage before Pipe when it needs different environment, context, or I/O.

```go
out, err := process.Command("printf", "go").
	Pipe("tr", "a-z", "A-Z").
	OutputTrimmed()
if err != nil {
	return err
}
fmt.Println(out)
// GO
```

### PipeBestEffort {#pipebesteffort}

PipeBestEffort selects the last stage as the primary result while surfacing the
first execution error. Every stage is started concurrently.

```go
res, err := process.Command("false").
	Pipe("printf", "ok").
	PipeBestEffort().
	Run()
if err != nil {
	return err
}
fmt.Print(res.Stdout)
// ok
```

### PipeStrict {#pipestrict}

PipeStrict selects the first stage with an execution error or non-zero exit as
the primary result. Every stage is still started concurrently.

```go
res, err := process.Command("false").
	Pipe("printf", "ok").
	PipeStrict().
	Run()
if err != nil {
	return err
}
fmt.Println(res.ExitCode != 0)
// true
```

### PipelineResults {#pipelineresults}

PipelineResults executes the command and returns per-stage results and the first
execution error. Non-zero exit codes remain data in their corresponding Result.

```go
results, err := process.Command("printf", "go").Pipe("tr", "a-z", "A-Z").PipelineResults()
if err != nil {
	return err
}
fmt.Println(results[0].Stdout, results[1].Stdout)
// go GO
```

## Process {#process}

### Done {#done}

Done returns a channel that closes after all pipeline stages exit and their
output is collected. Wait can then retrieve the immutable result without blocking.

```go
proc := process.Command("go", "env", "GOOS").Start()
<-proc.Done()
result, err := proc.Wait()
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

### GracefulShutdown {#gracefulshutdown}

GracefulShutdown sends a signal and escalates to kill after the timeout.

```go
proc := process.Command("sleep", "10").Start()
if err := proc.GracefulShutdown(os.Interrupt, time.Second); err != nil {
	return err
}
result, err := proc.Wait()
if err != nil {
	return err
}
fmt.Println(result.ExitCode != 0)
// true
```

### Interrupt {#interrupt}

Interrupt sends an interrupt signal to the process.

```go
proc := process.Command("sleep", "10").Start()
if err := proc.Interrupt(); err != nil {
	return err
}
result, err := proc.Wait()
if err != nil {
	return err
}
fmt.Println(result.ExitCode != 0)
// true
```

### KillAfter {#killafter}

KillAfter terminates the process after the given duration.

```go
proc := process.Command("sleep", "10").Start()
proc.KillAfter(100 * time.Millisecond)
result, err := proc.Wait()
if err != nil {
	return err
}
fmt.Println(result.ExitCode != 0)
// true
```

### PID {#pid}

PID returns the first pipeline stage's assigned process ID, or zero if no
stage started. The ID remains available after completion and can be reused by the OS.

```go
proc := process.Command("go", "env", "GOOS").Start()
if _, err := proc.Wait(); err != nil {
	return err
}
fmt.Println(proc.PID() > 0)
// true
```

### PIDs {#pids}

PIDs returns an independent slice of assigned process IDs in pipeline order.
IDs describe started stages, including stages that have already exited.

```go
proc := process.Command("go", "env", "GOOS").Start()
if _, err := proc.Wait(); err != nil {
	return err
}
fmt.Println(len(proc.PIDs()))
// 1
```

### Running {#running}

Running reports whether a started pipeline is still collecting its result.
It returns false for an unstarted handle and after Done closes.

```go
proc := process.Command("go", "env", "GOOS").Start()
if _, err := proc.Wait(); err != nil {
	return err
}
fmt.Println(proc.Running())
// false
```

### Send {#send}

Send sends a signal to the process.

```go
proc := process.Command("sleep", "10").Start()
if err := proc.Send(os.Interrupt); err != nil {
	return err
}
result, err := proc.Wait()
if err != nil {
	return err
}
fmt.Println(result.ExitCode != 0)
// true
```

### Terminate {#terminate}

Terminate kills the process immediately.

```go
proc := process.Command("sleep", "10").Start()
if err := proc.Terminate(); err != nil {
	return err
}
result, err := proc.Wait()
if err != nil {
	return err
}
fmt.Println(result.ExitCode != 0)
// true
```

### Wait {#wait}

Wait waits for the command to complete and returns the result and any error.

```go
proc := process.Command("go", "version").Start()
result, err := proc.Wait()
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

## Results {#results}

### CheckExit {#checkexit}

CheckExit returns a runner that reports nonzero exits as an ExitError.
Settings are local to the returned value; no global configuration is changed.

```go
result, err := process.CheckExit().Run(context.Background(), "go", "version")
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

### EnsureSuccessful {#ensuresuccessful}

EnsureSuccessful returns the execution error or an ExitError for a nonzero
status. It returns nil for success and does not change the Result.

```go
result, err := process.Command("go", "version").Run()
if err != nil {
	return err
}
fmt.Println(result.EnsureSuccessful() == nil)
// true
```

### IsExitCode {#isexitcode}

IsExitCode reports whether the exit code matches.

```go
res, err := process.Command("go", "env", "GOOS").Run()
if err != nil {
	return err
}
fmt.Println(res.IsExitCode(0))
// true
```

### IsSignal {#issignal}

IsSignal reports whether the command terminated due to a signal.

```go
res, err := process.Command("go", "env", "GOOS").Run()
if err != nil {
	return err
}
fmt.Println(res.IsSignal(os.Interrupt))
// false
```

### OK {#ok}

OK reports whether the command exited cleanly without errors.

```go
res, err := process.Command("go", "env", "GOOS").Run()
if err != nil {
	return err
}
fmt.Println(res.OK())
// true
```

## Runner {#runner}

### NewRunner {#newrunner}

NewRunner returns reusable settings without starting a process.

```go
runner := process.NewRunner().Timeout(5 * time.Second).CheckExit()
result, err := runner.Run(context.Background(), "go", "version")
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

### Runner.CheckExit {#runner-checkexit}

CheckExit returns a Runner that reports a nonzero child exit as an ExitError.
The default keeps nonzero exits in Result.ExitCode without returning an error.

```go
_, err := process.NewRunner().CheckExit().Run(context.Background(), "sh", "-c", "exit 7")
var exit *process.ExitError
if !errors.As(err, &exit) {
	return err
}
fmt.Println(exit.Result.ExitCode)
// 7
```

### Runner.Dir {#runner-dir}

Dir returns a Runner using path as each child's working directory.

```go
result, err := process.NewRunner().Dir(os.TempDir()).Run(context.Background(), "go", "version")
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

### Runner.DisableBuffering {#runner-disablebuffering}

DisableBuffering returns a Runner that streams output without retaining it.

```go
var output strings.Builder
result, err := process.NewRunner().Stdout(&output).DisableBuffering().
	Run(context.Background(), "printf", "ready")
if err != nil {
	return err
}
fmt.Println(output.String(), len(result.Stdout))
// ready 0
```

### Runner.Env {#runner-env}

Env returns a Runner with one environment override. An empty value sets an
empty variable; use UnsetEnv to remove a variable from the child environment.

```go
result, err := process.NewRunner().Env("MODE", "production").Run(context.Background(), "env")
if err != nil {
	return err
}
fmt.Println(strings.Contains(result.Stdout, "MODE=production"))
// true
```

### Runner.IdleTimeout {#runner-idletimeout}

IdleTimeout returns a Runner that cancels after d without stdout or stderr
activity. Any nonempty output chunk resets the limit, even without a newline.
A nonpositive duration disables this limit.

```go
_, err := process.NewRunner().IdleTimeout(time.Second).Run(context.Background(), "sleep", "10")
var timeout *process.TimeoutError
fmt.Println(errors.As(err, &timeout) && timeout.Idle)
// true
```

### Runner.Input {#runner-input}

Input returns a Runner that supplies a fresh reader of input to each child.

```go
result, err := process.NewRunner().Input("request").Run(context.Background(), "cat")
if err != nil {
	return err
}
fmt.Println(result.Stdout)
// request
```

### Runner.OutputLimit {#runner-outputlimit}

OutputLimit returns a runner with a combined stdout and stderr budget per invocation.
Overflow stops the command, retains accepted output, and returns an OutputLimitError.
A nonpositive limit is unlimited.

```go
_, err := process.OutputLimit(4).Run(context.Background(), "go", "version")
var limit *process.OutputLimitError
fmt.Println(errors.As(err, &limit))
// true
```

### Runner.Run {#runner-run}

Run executes a fresh command using these settings. Arguments are passed
directly to the executable. A nil context is treated as context.Background.

```go
runner := process.NewRunner().Env("GOTOOLCHAIN", "local")
result, err := runner.Run(context.Background(), "go", "version")
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

### Runner.Start {#runner-start}

Start starts a fresh command and reports startup failures immediately.
The returned handle supports the existing Process lifecycle methods. Its Wait
result follows this Runner's timeout and CheckExit policies.

```go
child, err := process.NewRunner().Start(context.Background(), "go", "version")
if err != nil {
	return err
}
result, err := child.Wait()
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

### Runner.Starter {#runner-starter}

Starter adapts these settings to the consumer-facing background contract.
Runner.Start keeps returning *Process for callers that need native controls.

```go
starter := process.Timeout(5 * time.Second).Starter()
child, err := starter.Start(context.Background(), "go", "version")
if err != nil {
	return err
}
result, err := child.Wait()
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

### Runner.Stderr {#runner-stderr}

Stderr returns a Runner that streams stderr to w as well as capturing it.
The caller owns w. A nil writer disables streaming.

```go
var output strings.Builder
result, err := process.NewRunner().Stderr(&output).Run(context.Background(), "sh", "-c", "printf warning >&2")
if err != nil {
	return err
}
fmt.Println(output.String(), result.Stderr)
// warning warning
```

### Runner.Stdout {#runner-stdout}

Stdout returns a Runner that streams stdout to w as well as capturing it.
The caller owns w. A nil writer disables streaming.

```go
var output strings.Builder
result, err := process.NewRunner().Stdout(&output).Run(context.Background(), "printf", "ready")
if err != nil {
	return err
}
fmt.Println(output.String(), result.Stdout)
// ready ready
```

### Runner.Timeout {#runner-timeout}

Timeout returns a Runner with a total limit starting at each Run or Start call.
A nonpositive duration disables this limit. The caller's context still applies.

```go
result, err := process.NewRunner().Timeout(5*time.Second).Run(context.Background(), "go", "version")
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

### Runner.UnsetEnv {#runner-unsetenv}

UnsetEnv returns a Runner that removes key from each child's environment.

```go
result, err := process.NewRunner().Env("EXAMPLE_TOKEN", "test").UnsetEnv("EXAMPLE_TOKEN").
	Run(context.Background(), "env")
if err != nil {
	return err
}
fmt.Println(strings.Contains(result.Stdout, "EXAMPLE_TOKEN="))
// false
```

### Runner.WaitDelay {#runner-waitdelay}

WaitDelay returns a Runner that bounds output-pipe draining after the child
exits or its context is canceled. A nonpositive duration leaves draining
unlimited. This does not interrupt a caller-owned writer blocked in Write.

```go
result, err := process.NewRunner().Timeout(5*time.Second).WaitDelay(time.Second).
	Run(context.Background(), "go", "version")
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

### Runner.WithProcessTree {#runner-withprocesstree}

WithProcessTree returns a Runner that includes descendants in cancellation
and termination. The native ownership and platform limits match Cmd.WithProcessTree.

```go
runner := process.NewRunner().WithProcessTree().Timeout(5 * time.Second)
result, err := runner.Run(context.Background(), "go", "version")
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

### Runner.WithoutInheritingEnv {#runner-withoutinheritingenv}

WithoutInheritingEnv returns a Runner that starts with an empty environment.
Explicit Env settings are retained. Executable lookup still uses the parent's
PATH, as with os/exec; use an absolute program path to control lookup.

```go
result, err := process.NewRunner().WithoutInheritingEnv().Env("MODE", "test").
	Run(context.Background(), "env")
if err != nil {
	return err
}
fmt.Println(strings.TrimSpace(result.Stdout))
// MODE=test
```

## Shadow Print {#shadow-print}

### ShadowOff {#shadowoff}

ShadowOff disables shadow printing for this command chain, preserving configuration.

```go
result, err := process.Command("printf", "hello").ShadowPrint().ShadowOff().Run()
if err != nil {
	return err
}
fmt.Println(result.Stdout)
// hello
```

### ShadowOn {#shadowon}

ShadowOn enables shadow printing using the previously configured options.

```go
cmd := process.Command("printf", "hello").ShadowPrint(process.WithPrefix("build"))
cmd.ShadowOff()
result, err := cmd.ShadowOn().Run()
if err != nil {
	return err
}
fmt.Println(result.Stdout)
// hello
```

<a id="security-and-logging"></a>

### ShadowPrint {#shadowprint}

ShadowPrint configures shadow printing for this command chain.

```go
result, err := process.Command("printf", "hello").ShadowPrint().Run()
if err != nil {
	return err
}
fmt.Println(result.Stdout)
// hello
```

### WithFormatter {#withformatter}

WithFormatter sets a formatter for ShadowPrint output.

```go
formatter := func(event process.ShadowEvent) string {
	return fmt.Sprintf("%s: %s", event.Phase, event.Command)
}
result, err := process.Command("printf", "hello").ShadowPrint(process.WithFormatter(formatter)).Run()
if err != nil {
	return err
}
fmt.Println(result.Stdout)
// hello
```

### WithMask {#withmask}

WithMask applies a masker to the shadow-printed command string.

```go
mask := func(command string) string { return strings.ReplaceAll(command, "secret", "***") }
result, err := process.Command("printf", "secret").ShadowPrint(process.WithMask(mask)).Run()
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

### WithPrefix {#withprefix}

WithPrefix sets the shadow print prefix.

```go
result, err := process.Command("printf", "hello").ShadowPrint(process.WithPrefix("build")).Run()
if err != nil {
	return err
}
fmt.Println(result.Stdout)
// hello
```

## Streaming {#streaming}

### OnStderr {#onstderr}

OnStderr registers a line callback for stderr. The final unterminated line is
delivered after the process exits. Output callbacks and writers are serialized
across one pipeline.

```go
if _, err := process.Command("sh", "-c", "printf 'warning\\n' >&2").
	OnStderr(func(line string) { fmt.Println(line) }).Run(); err != nil {
	return err
}
// warning
```

### OnStdout {#onstdout}

OnStdout registers a line callback for stdout. The final unterminated line is
delivered after the process exits. Output callbacks and writers are serialized
across one pipeline.

```go
if _, err := process.Command("printf", "hi\n").
	OnStdout(func(line string) { fmt.Println(line) }).
	Run(); err != nil {
	return err
}
// hi
```

### Stderr {#stderr}

Stderr returns a runner that streams standard error to w while capturing it.
Settings are local to the returned value; no global configuration is changed.

```go
var output strings.Builder
// An invalid flag makes the Go tool write to stderr.
result, err := process.Stderr(&output).Run(context.Background(), "go", "version", "-invalid-flag")
if err != nil {
	return err
}
fmt.Println(output.Len() > 0 && result.Stderr == output.String())
// true
```

### StderrWriter {#stderrwriter}

StderrWriter sets a raw writer for stderr.

When the writer is a terminal and no line callbacks or combined output are enabled,
process passes stderr through directly and does not buffer it for results.
Writer failures are returned as ErrExec after already received bytes are captured.

```go
var output strings.Builder
if _, err := process.Command("sh", "-c", "printf warning >&2").StderrWriter(&output).Run(); err != nil {
	return err
}
fmt.Println(output.String())
// warning
```

### Stdout {#stdout}

Stdout returns a runner that streams standard output to w while capturing it.
Settings are local to the returned value; no global configuration is changed.

```go
var output strings.Builder
result, err := process.Stdout(&output).Run(context.Background(), "go", "version")
if err != nil {
	return err
}
fmt.Println(output.Len() > 0 && result.Stdout == output.String())
// true
```

### StdoutWriter {#stdoutwriter}

StdoutWriter sets a raw writer for stdout.

When the writer is a terminal and no line callbacks or combined output are enabled,
process passes stdout through directly and does not buffer it for results.
Writer failures are returned as ErrExec after already received bytes are captured.

```go
var out strings.Builder
if _, err := process.Command("printf", "hello").
	StdoutWriter(&out).
	Run(); err != nil {
	return err
}
fmt.Print(out.String())
// hello
```

### WithPTY {#withpty}

WithPTY attaches stdout/stderr to a pseudo-terminal.

When enabled, stdout and stderr are merged into a single stream. OnStdout and
OnStderr both receive the same lines, and Result.Stderr remains empty.
Platforms without PTY support return an error when the command runs.

```go
if _, err := process.Command("printf", "hi").
	WithPTY().
	OnStdout(func(line string) { fmt.Println(line) }).
	Run(); err != nil {
	return err
}
// hi
```

## Testing {#testing}

### processtest.Fake {#processtest-fake}

Inject process.Executor into application code. Queue results on a separate fake for each test, then inspect its calls. Unexpected commands return an error and never start a real process.

```go
status := func(ctx context.Context, commands process.Executor) (string, error) {
	result, err := commands.Run(ctx, "git", "status", "--short")
	if err != nil {
		return "", err
	}
	if err := result.EnsureSuccessful(); err != nil {
		return "", err
	}
	return strings.TrimSpace(result.Stdout), nil
}
var fake processtest.Fake
fake.Queue(process.Result{Stdout: " M README.md\n"})
output, err := status(context.Background(), &fake)
if err != nil {
	fmt.Println(err)
	return
}
fmt.Println(output)

call := fake.Calls()[0]
fmt.Println(call.Name, strings.Join(call.Args, " "))

_, err = fake.Run(context.Background(), "unexpected-command")
fmt.Println(errors.Is(err, processtest.ErrUnexpectedCommand))
// M README.md
// git status --short
// true
```

### processtest.Fake.Start {#processtest-fake-start}

Inject process.Starter to test background work. Queue a child, complete it under test control, and inspect recorded commands without starting a program.

```go
launch := func(ctx context.Context, starter process.Starter) (process.Child, error) {
	return starter.Start(ctx, "importer", "--source", "products.csv")
}
var fake processtest.Fake
child := new(processtest.Child)
fake.QueueStart(child, nil)
running, err := launch(context.Background(), &fake)
if err != nil {
	fmt.Println(err)
	return
}
child.Complete(process.Result{Stdout: "imported 3 rows"})
<-running.Done()
result, err := running.Wait()
if err != nil {
	fmt.Println(err)
	return
}
fmt.Println(result.Stdout, fake.Calls()[0].Name)
// imported 3 rows importer
```

## Working Directory {#working-directory}

### Dir {#dir}

Dir returns a runner using path as its working directory.
Settings are local to the returned value; no global configuration is changed.

```go
result, err := process.Dir(os.TempDir()).Run(context.Background(), "go", "version")
if err != nil {
	return err
}
fmt.Println(result.OK())
// true
```

## WorkingDir {#workingdir}

### Cmd.Dir {#cmd-dir}

Dir sets the working directory.

```go
dir, err := filepath.EvalSymlinks(os.TempDir())
if err != nil {
	return err
}
out, err := process.Command("pwd").Dir(dir).OutputTrimmed()
if err != nil {
	return err
}
fmt.Println(out == dir)
// true
```
<!-- api:embed:end -->

## Development {#development}

```sh
make test          # Run library, generator, and example tests.
make vet           # Check all three Go modules.
make test-examples # Execute examples and check their output.
make test-race     # Check library tests for data races.
make generate   # Regenerate examples and the API reference from GoDoc.
```

The example suite executes every program and checks its output on Unix. Windows runs the portable Go-command examples and compiles the Unix-specific programs.

Edit the GoDoc examples or the tested fake example before regenerating. The `docs` and `examples` modules keep tooling out of the library's module download. Use `make help` for more commands.

For an existing application, see the [migration guide](https://github.com/goforj/process/blob/main/docs/migration/from-execx.md).

Licensed under the [MIT License](https://github.com/goforj/process/blob/main/LICENSE).
