---
title: Unit Tests
description: Test service behavior and input rules through ordinary Go calls before checking runtime or database boundaries.
---

# Unit Tests

Start with the smallest function or service that owns the behavior. Give it explicit inputs and assert its result or error. Services with constructor dependencies can use fakes when those dependencies expose a suitable contract.

## Service Tests

After [adding the user lookup](/getting-started/first-route#step-2-add-the-service), create `internal/users/service_test.go`. Call `Find` directly and use `errors.Is` to check the error for an empty ID.

<!-- go-example: runnable-scenario -->
```go
package users

import (
	"errors"
	"testing"
)

// TestServiceFindsUser checks the sample lookup without starting HTTP.
func TestServiceFindsUser(t *testing.T) {
	service := NewService()
	want := User{
		ID:    "42",
		Name:  "Ada Lovelace",
		Email: "ada@example.test",
	}

	user, err := service.Find("42")
	if err != nil {
		t.Fatalf("find user: %v", err)
	}
	if user != want {
		t.Fatalf("user = %+v, want %+v", user, want)
	}
}

// TestServiceRejectsEmptyID checks how the lookup handles an empty ID.
func TestServiceRejectsEmptyID(t *testing.T) {
	service := NewService()

	_, err := service.Find("")
	if !errors.Is(err, ErrUserNotFound) {
		t.Fatalf("find user error = %v, want %v", err, ErrUserNotFound)
	}
}
```

## Run the Tests {#command}

From the Project root, run the users tests.

```bash
go test ./internal/users
```

The users package reports `ok`. Run `go test ./...` after the focused check to catch effects on other packages.

The service from [Save and List Photos](/data/save-photos) uses a concrete `PhotoRepo`. Test their persistence boundary together with the [temporary SQLite service test](/testing/integration-tests#what-belongs-here). That test can construct the service directly while still exercising a real database.

For pure input rules, [HTTP Tests](/testing/http-tests#route-tests) also shows a direct test of password preservation. The registered-route table separately verifies HTTP translation and middleware.

## What to Unit Test

Use unit tests for service decisions, normalization, response mapping, and the business behavior called by a command, job, subscriber, or schedule. Include successful results, rejected inputs, and dependency failures relevant to the changed behavior.

For a fake dependency, assert the meaningful interaction, such as the ID passed to a repository or the absence of a write after validation fails. Keep transport status codes in HTTP tests and backend semantics in integration tests.

## Avoid Full Runtime Boot

<span id="keep-domain-behavior-direct"></span>

Construct the service or function directly. Starting HTTP, a worker, or the scheduler adds lifecycle and registration concerns to a test of business behavior. Add those checks when the boundary itself is what you need to prove.

## Choose a Test Layer

Use the guide for the boundary your change needs to prove:

| Boundary | Guide | What to check |
| --- | --- | --- |
| HTTP | [HTTP Tests](/testing/http-tests) | Request handling, responses, and middleware |
| Console commands | [Command Tests](/testing/command-tests) | Flags, output, and service delegation |
| Jobs and queues | [Job and Queue Tests](/testing/job-queue-tests) | Payloads, dispatch, and handler execution |
| Events | [Event Tests](/testing/event-tests) | Publication, delivery, and subscriber reactions |
| Cache and storage | [Cache and Storage Tests](/testing/cache-storage-tests) | Cache behavior and file operations |
| Databases and external backends | [Integration Tests](/testing/integration-tests) | Persistence, driver semantics, and runtime setup |

For local delivery tests, use [`inproc` for events](/testing/event-tests#local-driver) or a compiled [`sync` or `workerpool` queue driver](/async/queues#driver-configuration). The [`null` queue driver](/testing/job-queue-tests#dispatch-tests) skips execution. Use it only when no-op behavior is the contract under test. Test the selected production backend when you need to verify its delivery or durability guarantees.

## Maintainer Workflows

When you change GoForj templates or generators, use [Rendered Project Smoke Tests](/testing/rendered-app-smoke-tests) to validate a disposable Project's generated code and wiring.

## Next Steps

<span id="related-sections"></span>

- [Run the App](/operations/) explains runtime behavior that broader tests should verify.
