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
    <img src="https://img.shields.io/badge/tests-160-brightgreen" alt="Tests (Linux CI)">
<!-- test-count:embed:end -->

</p>

<!-- goforj:navigation:start -->
<p align="center">
  <a href="#quick-start">Quick Start</a> ·
  <a href="#runnable-examples">Examples</a> ·
  <a href="#how-it-works">Behavior</a> ·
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
	"fmt"
	"log"

	"github.com/goforj/process"
)

// main prints the installed Go version.
func main() {
	result, err := process.Command("go", "version").Run()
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

The program prints your installed Go version. Process passes arguments directly to the executable, without a shell.

## How It Works {#how-it-works}

<a id="what-process-is"></a>
<a id="error-handling-model"></a>
<a id="compatibility-notes"></a>
<a id="non-goals-and-design-principles"></a>

- `err` reports startup, cancellation, and I/O failures. A nonzero child exit is reported in `Result.ExitCode`.
- Commands capture stdout and stderr by default. Writers and callbacks stream output. Use `DisableBuffering` to stop retaining a captured copy.
- Configure and run each `Cmd` on one goroutine. Output callbacks and writers are serialized within a pipeline.

See [execution and logging behavior](https://github.com/goforj/process/blob/main/docs/behavior.md) for pipeline policies, context handling, terminal support, and secret masking.

## Runnable Examples {#runnable-examples}

<a id="kitchen-sink-chaining-example"></a>

Browse the complete programs for [JSON decoding](https://github.com/goforj/process/blob/main/examples/decodejson/main.go), [streaming output](https://github.com/goforj/process/blob/main/examples/disablebuffering/main.go), [background execution](https://github.com/goforj/process/blob/main/examples/done/main.go), and [pipelines](https://github.com/goforj/process/blob/main/examples/kitchensink/main.go).

From a repository checkout, run the streaming example:

```sh
go -C examples run ./disablebuffering
# streamed: true captured bytes: 0
```

<!-- api:embed:start -->

## API Index {#api-index}

| Group | Functions |
|------:|:-----------|
| **Construction** | [Command](#command) |
| **Execution** | [Run](#run) · [OutputTrimmed](#outputtrimmed) · [Start](#start) |
| **Context** | [WithContext](#withcontext) · [WithTimeout](#withtimeout) |
| **Environment** | [Env](#env) · [EnvOnly](#envonly) |
| **Input** | [StdinString](#stdinstring) |
| **Streaming** | [OnStdout](#onstdout) · [StdoutWriter](#stdoutwriter) |
| **Output** | [DisableBuffering](#disablebuffering) |
| **Decoding** | [DecodeJSON](#decodejson) · [DecodeYAML](#decodeyaml) · [As](#as) · [Into](#into) |
| **Pipelining** | [Pipe](#pipe) · [PipelineResults](#pipelineresults) |
| **Process** | [Done](#done) · [Wait](#wait) · [PID](#pid) · [GracefulShutdown](#gracefulshutdown) |
| **Results** | [OK](#ok) · [IsExitCode](#isexitcode) |
| **Shadow Print** | [ShadowPrint](#shadowprint) · [WithMask](#withmask) |

See the [complete API documentation](https://pkg.go.dev/github.com/goforj/process) for every exported type and method.

## Arguments {#arguments}

### Arg {#arg}

Arg appends arguments to the command.

```go
cmd := process.Command("printf").Arg("hello")
out, _ := cmd.Output()
fmt.Print(out)
// hello
```

## Construction {#construction}

### Command {#command}

Command constructs a new command without executing it.

```go
cmd := process.Command("printf", "hello")
out, _ := cmd.Output()
fmt.Print(out)
// hello
```

## Context {#context}

<a id="context-&amp;-cancellation"></a>

### WithContext {#withcontext}

WithContext binds the command to a context. A nil context is normalized to
context.Background when execution begins.

```go
ctx, cancel := context.WithTimeout(context.Background(), time.Second)
defer cancel()
res, _ := process.Command("go", "env", "GOOS").WithContext(ctx).Run()
fmt.Println(res.ExitCode == 0)
// true
```

### WithDeadline {#withdeadline}

WithDeadline binds the command to a deadline. Replacing a deadline retains the
context previously supplied through WithContext as its parent.

```go
res, _ := process.Command("go", "env", "GOOS").WithDeadline(time.Now().Add(2 * time.Second)).Run()
fmt.Println(res.ExitCode == 0)
// true
```

### WithTimeout {#withtimeout}

WithTimeout binds the command to a timeout. Replacing a timeout retains the
context previously supplied through WithContext as its parent.

```go
res, _ := process.Command("go", "env", "GOOS").WithTimeout(2 * time.Second).Run()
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
type payload struct {
	Name string `json:"name"`
}
out, err := process.Command("printf", `{"name":"gopher"}`).
	DecodeJSON().
	As[payload]()
fmt.Println(err == nil, out.Name)
// true gopher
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
_ = process.Command("printf", "name=gopher").
	Decode(decoder).
	Into(&out)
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
_ = process.Command("printf", `{"name":"gopher"}`).
	DecodeJSON().
	Into(&out)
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
_ = process.Command("printf", `{"name":"gopher"}`).
	DecodeWith(&out, process.DecoderFunc(json.Unmarshal))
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
_ = process.Command("printf", "name: gopher").
	DecodeYAML().
	Into(&out)
fmt.Println(out.Name)
// gopher
```

### FromCombined {#fromcombined}

FromCombined decodes from combined stdout+stderr.

```go
type payload struct {
	Name string `json:"name"`
}
var out payload
_ = process.Command("sh", "-c", `printf '{"name":"gopher"}'`).
	DecodeJSON().
	FromCombined().
	Into(&out)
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
_ = process.Command("sh", "-c", `printf '{"name":"gopher"}' 1>&2`).
	DecodeJSON().
	FromStderr().
	Into(&out)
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
_ = process.Command("printf", `{"name":"gopher"}`).
	DecodeJSON().
	FromStdout().
	Into(&out)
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
_ = process.Command("printf", `{"name":"gopher"}`).
	DecodeJSON().
	Into(&out)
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
_ = process.Command("printf", "  {\"name\":\"gopher\"}  ").
	DecodeJSON().
	Trim().
	Into(&out)
fmt.Println(out.Name)
// gopher
```

## Environment {#environment}

<a id="environment-&amp;-i/o-control"></a>

<a id="environment-&amp;-io-control"></a>

### Env {#env}

Env adds environment variables to the command.

```go
cmd := process.Command("go", "env", "GOOS").Env("MODE=prod")
fmt.Println(strings.Contains(strings.Join(cmd.EnvList(), ","), "MODE=prod"))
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

## Errors {#errors}

### Error {#error}

Error returns the wrapped error message when available.

```go
err := process.ErrExec{Err: fmt.Errorf("boom")}
fmt.Println(err.Error())
// boom
```

### Unwrap {#unwrap}

Unwrap exposes the underlying error.

```go
err := process.ErrExec{Err: fmt.Errorf("boom")}
fmt.Println(err.Unwrap() != nil)
// true
```

## Execution {#execution}

### CombinedOutput {#combinedoutput}

CombinedOutput executes the command and returns stdout and stderr in observed
chunk order plus any execution error. Exact byte interleaving between the two
operating-system streams is inherently scheduler-dependent.

```go
out, err := process.Command("go", "env", "-badflag").CombinedOutput()
fmt.Print(out)
fmt.Println(err == nil)
// flag provided but not defined: -badflag
// usage: go env [-json] [-changed] [-u] [-w] [var ...]
// Run 'go help env' for details.
// false
```

### OnExecCmd {#onexeccmd}

OnExecCmd registers a callback to mutate the underlying exec.Cmd before process
attaches its stdin, output capture, and pipeline wiring. Use it for fields such
as SysProcAttr; process owns Stdin, Stdout, and Stderr during execution.

```go
_, _ = process.Command("printf", "hi").
	OnExecCmd(func(cmd *exec.Cmd) {
		cmd.SysProcAttr = &syscall.SysProcAttr{}
	}).
	Run()
```

### Output {#output}

Output executes the command and returns stdout and any error.

```go
out, _ := process.Command("printf", "hello").Output()
fmt.Print(out)
// hello
```

### OutputBytes {#outputbytes}

OutputBytes executes the command and returns stdout bytes and any error.

```go
out, _ := process.Command("printf", "hello").OutputBytes()
fmt.Println(string(out))
// hello
```

<a id="output-handling"></a>

### OutputTrimmed {#outputtrimmed}

OutputTrimmed executes the command and returns trimmed stdout and any error.

```go
out, err := process.Command("printf", "hello\n").OutputTrimmed()
if err != nil {
	panic(err)
}
fmt.Println(out)
// hello
```

### Run {#run}

Run executes the command and returns the result and any execution error. A
non-zero exit code is represented in Result and does not itself produce an error.

```go
res, _ := process.Command("go", "env", "GOOS").Run()
fmt.Println(res.ExitCode == 0)
// true
```

<a id="advanced-features"></a>

### Start {#start}

Start executes the command asynchronously. Startup still completes synchronously,
so a returned Process represents either a fully started pipeline or a completed error.

```go
proc := process.Command("go", "env", "GOOS").Start()
res, _ := proc.Wait()
fmt.Println(res.ExitCode == 0)
// true
```

## Input {#input}

### StdinBytes {#stdinbytes}

StdinBytes sets stdin from a copy of bytes so later caller mutation cannot
change the command input.

```go
out, _ := process.Command("cat").
	StdinBytes([]byte("hi")).
	Output()
fmt.Println(out)
// hi
```

### StdinFile {#stdinfile}

StdinFile sets stdin from a file.

```go
file, _ := os.CreateTemp("", "process-stdin")
_, _ = file.WriteString("hi")
_, _ = file.Seek(0, 0)
out, _ := process.Command("cat").
	StdinFile(file).
	Output()
fmt.Println(out)
// hi
```

### StdinReader {#stdinreader}

StdinReader sets stdin from an io.Reader.

```go
out, _ := process.Command("cat").
	StdinReader(strings.NewReader("hi")).
	Output()
fmt.Println(out)
// hi
```

### StdinString {#stdinstring}

StdinString sets stdin from a string.

```go
out, _ := process.Command("cat").
	StdinString("hi").
	Output()
fmt.Println(out)
// hi
```

## OS Controls {#os-controls}

### CreationFlags {#creationflags}

CreationFlags is a no-op on non-Windows platforms; on Windows it sets process creation flags.

```go
out, _ := process.Command("printf", "ok").CreationFlags(process.CreateNewProcessGroup).Output()
fmt.Print(out)
// ok
```

### HideWindow {#hidewindow}

HideWindow is a no-op on non-Windows platforms; on Windows it hides console windows.

```go
out, _ := process.Command("printf", "ok").HideWindow(true).Output()
fmt.Print(out)
// ok
```

### Pdeathsig {#pdeathsig}

Pdeathsig is a no-op on non-Linux platforms; on Linux it signals the child when the parent exits.

```go
out, _ := process.Command("printf", "ok").Pdeathsig(syscall.SIGTERM).Output()
fmt.Print(out)
// ok
```

### Setpgid {#setpgid}

Setpgid places the child in a new process group for group signals.

```go
out, _ := process.Command("printf", "ok").Setpgid(true).Output()
fmt.Print(out)
// ok
```

### Setsid {#setsid}

Setsid starts the child in a new session, detaching it from the terminal.

```go
out, _ := process.Command("printf", "ok").Setsid(true).Output()
fmt.Print(out)
// ok
```

## Output {#output-2}

### DisableBuffering {#disablebuffering}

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
	panic(err)
}
fmt.Println("streamed:", output.Len() > 0, "captured bytes:", len(result.Stdout))
// streamed: true captured bytes: 0
```

## Pipelining {#pipelining}

<a id="pipelining-1"></a>

<a id="pipelining-2"></a>

### Pipe {#pipe}

Pipe appends a new command to the pipeline. Pipelines run on all platforms.
Configuration called on the returned Cmd applies to the new stage; configure
the current stage before Pipe when it needs different environment, context, or I/O.

```go
out, _ := process.Command("printf", "go").
	Pipe("tr", "a-z", "A-Z").
	OutputTrimmed()
fmt.Println(out)
// GO
```

### PipeBestEffort {#pipebesteffort}

PipeBestEffort selects the last stage as the primary result while surfacing the
first execution error. Every stage is started concurrently.

```go
res, _ := process.Command("false").
	Pipe("printf", "ok").
	PipeBestEffort().
	Run()
fmt.Print(res.Stdout)
// ok
```

### PipeStrict {#pipestrict}

PipeStrict selects the first stage with an execution error or non-zero exit as
the primary result. Every stage is still started concurrently.

```go
res, _ := process.Command("false").
	Pipe("printf", "ok").
	PipeStrict().
	Run()
fmt.Println(res.ExitCode != 0)
// true
```

### PipelineResults {#pipelineresults}

PipelineResults executes the command and returns per-stage results and the first
execution error. Non-zero exit codes remain data in their corresponding Result.

```go
results, _ := process.Command("printf", "go").
	Pipe("tr", "a-z", "A-Z").
	PipelineResults()
fmt.Printf("%+v", results)
// [
//	{Stdout:go Stderr: ExitCode:0 Err:<nil> Duration:6.367208ms signal:<nil>}
//	{Stdout:GO Stderr: ExitCode:0 Err:<nil> Duration:4.976291ms signal:<nil>}
// ]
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
	panic(err)
}
fmt.Println(result.OK())
// true
```

### GracefulShutdown {#gracefulshutdown}

GracefulShutdown sends a signal and escalates to kill after the timeout.

```go
proc := process.Command("sleep", "2").Start()
_ = proc.GracefulShutdown(os.Interrupt, 100*time.Millisecond)
res, _ := proc.Wait()
fmt.Println(res.IsSignal(os.Interrupt))
// true
```

### Interrupt {#interrupt}

Interrupt sends an interrupt signal to the process.

```go
proc := process.Command("sleep", "2").Start()
_ = proc.Interrupt()
res, _ := proc.Wait()
fmt.Printf("%+v", res)
// {Stdout: Stderr: ExitCode:-1 Err:<nil> Duration:75.987ms signal:interrupt}
```

### KillAfter {#killafter}

KillAfter terminates the process after the given duration.

```go
proc := process.Command("sleep", "2").Start()
proc.KillAfter(100 * time.Millisecond)
res, _ := proc.Wait()
fmt.Printf("%+v", res)
// {Stdout: Stderr: ExitCode:-1 Err:<nil> Duration:100.456ms signal:killed}
```

### PID {#pid}

PID returns the first pipeline stage's assigned process ID, or zero if no
stage started. The ID remains available after completion and can be reused by the OS.

```go
proc := process.Command("go", "env", "GOOS").Start()
_, _ = proc.Wait()
fmt.Println(proc.PID() > 0)
// true
```

### PIDs {#pids}

PIDs returns an independent slice of assigned process IDs in pipeline order.
IDs describe started stages, including stages that have already exited.

```go
proc := process.Command("go", "env", "GOOS").Start()
_, _ = proc.Wait()
fmt.Println(len(proc.PIDs()))
// 1
```

### Running {#running}

Running reports whether a started pipeline is still collecting its result.
It returns false for an unstarted handle and after Done closes.

```go
proc := process.Command("go", "env", "GOOS").Start()
_, _ = proc.Wait()
fmt.Println(proc.Running())
// false
```

### Send {#send}

Send sends a signal to the process.

```go
proc := process.Command("sleep", "2").Start()
_ = proc.Send(os.Interrupt)
res, _ := proc.Wait()
fmt.Printf("%+v", res)
// {Stdout: Stderr: ExitCode:-1 Err:<nil> Duration:80.123ms signal:interrupt}
```

### Terminate {#terminate}

Terminate kills the process immediately.

```go
proc := process.Command("sleep", "2").Start()
_ = proc.Terminate()
res, _ := proc.Wait()
fmt.Printf("%+v", res)
// {Stdout: Stderr: ExitCode:-1 Err:<nil> Duration:70.654ms signal:killed}
```

### Wait {#wait}

Wait waits for the command to complete and returns the result and any error.

```go
proc := process.Command("go", "env", "GOOS").Start()
res, _ := proc.Wait()
fmt.Printf("%+v", res)
// {Stdout:darwin
// Stderr: ExitCode:0 Err:<nil> Duration:1.234ms signal:<nil>}
```

## Results {#results}

### IsExitCode {#isexitcode}

IsExitCode reports whether the exit code matches.

```go
res, _ := process.Command("go", "env", "GOOS").Run()
fmt.Println(res.IsExitCode(0))
// true
```

### IsSignal {#issignal}

IsSignal reports whether the command terminated due to a signal.

```go
res, _ := process.Command("go", "env", "GOOS").Run()
fmt.Println(res.IsSignal(os.Interrupt))
// false
```

### OK {#ok}

OK reports whether the command exited cleanly without errors.

```go
res, _ := process.Command("go", "env", "GOOS").Run()
fmt.Println(res.OK())
// true
```

## Shadow Print {#shadow-print}

### ShadowOff {#shadowoff}

ShadowOff disables shadow printing for this command chain, preserving configuration.

```go
_, _ = process.Command("printf", "hi").ShadowPrint().ShadowOff().Run()
```

### ShadowOn {#shadowon}

ShadowOn enables shadow printing using the previously configured options.

```go
cmd := process.Command("printf", "hi").
	ShadowPrint(process.WithPrefix("run"))
cmd.ShadowOff()
_, _ = cmd.ShadowOn().Run()
// run > printf hi
// run > printf hi (1ms)
```

<a id="security-and-logging"></a>

### ShadowPrint {#shadowprint}

ShadowPrint configures shadow printing for this command chain.

_Example: shadow print_

```go
_, _ = process.Command("bash", "-c", `echo "hello world"`).
	ShadowPrint().
	OnStdout(func(line string) { fmt.Println(line) }).
	Run()
// process > bash -c 'echo "hello world"'
//
// hello world
//
// process > bash -c 'echo "hello world"' (1ms)
```

_Example: shadow print options_

```go
mask := func(cmd string) string {
	return strings.ReplaceAll(cmd, "token", "***")
}
formatter := func(ev process.ShadowEvent) string {
	return fmt.Sprintf("shadow: %s %s", ev.Phase, ev.Command)
}
_, _ = process.Command("bash", "-c", `echo "hello world"`).
	ShadowPrint(
		process.WithPrefix("process"),
		process.WithMask(mask),
		process.WithFormatter(formatter),
	).
	OnStdout(func(line string) { fmt.Println(line) }).
	Run()
// shadow: before bash -c 'echo "hello world"'
// hello world
// shadow: after bash -c 'echo "hello world"'
```

### WithFormatter {#withformatter}

WithFormatter sets a formatter for ShadowPrint output.

```go
formatter := func(ev process.ShadowEvent) string {
	return fmt.Sprintf("shadow: %s %s", ev.Phase, ev.Command)
}
_, _ = process.Command("printf", "hi").ShadowPrint(process.WithFormatter(formatter)).Run()
// shadow: before printf hi
// shadow: after printf hi
```

### WithMask {#withmask}

WithMask applies a masker to the shadow-printed command string.

```go
mask := func(cmd string) string {
	return strings.ReplaceAll(cmd, "secret", "***")
}
_, _ = process.Command("printf", "secret").ShadowPrint(process.WithMask(mask)).Run()
// process > printf ***
// process > printf *** (1ms)
```

### WithPrefix {#withprefix}

WithPrefix sets the shadow print prefix.

```go
_, _ = process.Command("printf", "hi").ShadowPrint(process.WithPrefix("run")).Run()
// run > printf hi
// run > printf hi (1ms)
```

## Streaming {#streaming}

### OnStderr {#onstderr}

OnStderr registers a line callback for stderr. The final unterminated line is
delivered after the process exits. Output callbacks and writers are serialized
across one pipeline.

```go
_, err := process.Command("go", "env", "-badflag").
	OnStderr(func(line string) {
		fmt.Println(line)
	}).
	Run()
fmt.Println(err == nil)
// flag provided but not defined: -badflag
// usage: go env [-json] [-changed] [-u] [-w] [var ...]
// Run 'go help env' for details.
// false
```

### OnStdout {#onstdout}

OnStdout registers a line callback for stdout. The final unterminated line is
delivered after the process exits. Output callbacks and writers are serialized
across one pipeline.

```go
_, _ = process.Command("printf", "hi\n").
	OnStdout(func(line string) { fmt.Println(line) }).
	Run()
// hi
```

### StderrWriter {#stderrwriter}

StderrWriter sets a raw writer for stderr.

When the writer is a terminal and no line callbacks or combined output are enabled,
process passes stderr through directly and does not buffer it for results.
Writer failures are returned as ErrExec after already received bytes are captured.

```go
var out strings.Builder
_, err := process.Command("go", "env", "-badflag").
	StderrWriter(&out).
	Run()
fmt.Print(out.String())
fmt.Println(err == nil)
// flag provided but not defined: -badflag
// usage: go env [-json] [-changed] [-u] [-w] [var ...]
// Run 'go help env' for details.
// false
```

### StdoutWriter {#stdoutwriter}

StdoutWriter sets a raw writer for stdout.

When the writer is a terminal and no line callbacks or combined output are enabled,
process passes stdout through directly and does not buffer it for results.
Writer failures are returned as ErrExec after already received bytes are captured.

```go
var out strings.Builder
_, _ = process.Command("printf", "hello").
	StdoutWriter(&out).
	Run()
fmt.Print(out.String())
// hello
```

### WithPTY {#withpty}

WithPTY attaches stdout/stderr to a pseudo-terminal.

When enabled, stdout and stderr are merged into a single stream. OnStdout and
OnStderr both receive the same lines, and Result.Stderr remains empty.
Platforms without PTY support return an error when the command runs.

```go
_, _ = process.Command("printf", "hi").
	WithPTY().
	OnStdout(func(line string) { fmt.Println(line) }).
	Run()
// hi
```

## WorkingDir {#workingdir}

### Dir {#dir}

Dir sets the working directory.

```go
dir := os.TempDir()
out, _ := process.Command("pwd").
	Dir(dir).
	OutputTrimmed()
fmt.Println(out == dir)
// true
```
<!-- api:embed:end -->

## Development {#development}

```sh
make test       # Run library and generator tests; compile examples.
make vet        # Check all three Go modules.
make test-race  # Check library tests for data races.
make generate   # Regenerate examples and the API reference from GoDoc.
```

Edit GoDoc examples before regenerating. The `docs` and `examples` modules keep tooling out of the library's module download. Use `make help` for more commands.

For an existing application, see the [migration guide](https://github.com/goforj/process/blob/main/docs/migration/from-execx.md).

Licensed under the [MIT License](https://github.com/goforj/process/blob/main/LICENSE).
