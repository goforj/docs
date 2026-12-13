---
title: httpclient Library for Go
description: "HTTP client helpers for typed requests, authentication, retries, and diagnostics."
repoSlug: httpclient
repoUrl: https://github.com/goforj/httpclient
noAutoTitle: true
---

# httpclient Library for Go {#httpclient-library-for-go}

<p align="center">
  <img src="https://raw.githubusercontent.com/goforj/httpclient/main/docs/images/logo-httpclient.png" width="250" alt="httpclient">
</p>

Send HTTP requests and decode responses into Go types. Build a shared client with authentication, timeouts, and retries, then add settings for each request. The client uses Go's standard library and has no external dependencies.

<p align="center">
    <a href="https://pkg.go.dev/goforj.dev/httpclient"><img src="https://pkg.go.dev/badge/goforj.dev/httpclient.svg" alt="Go Reference"></a>
    <a href="https://github.com/goforj/httpclient/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
    <a href="https://github.com/goforj/httpclient/actions"><img src="https://github.com/goforj/httpclient/actions/workflows/test.yml/badge.svg" alt="Go Test"></a>
    <a href="https://github.com/goforj/httpclient/actions/workflows/security.yml"><img src="https://github.com/goforj/httpclient/actions/workflows/security.yml/badge.svg" alt="Security"></a>
    <a href="https://go.dev"><img src="https://img.shields.io/badge/go-1.27+-blue?logo=go" alt="Go version"></a>
    <!-- goforj:release-badges:start -->
  <a href="https://github.com/goforj/httpclient/releases/latest"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fgoforj%2Fhttpclient%2Frelease-badges%2Frelease.json&amp;query=%24.display&amp;label=version&amp;color=blue" alt="Latest version"></a>
  <a href="https://github.com/goforj/httpclient/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fgoforj%2Fhttpclient%2Frelease-badges%2Frelease.json&amp;query=%24.count&amp;label=releases&amp;color=blue" alt="Published GitHub release count"></a>
<!-- goforj:release-badges:end -->
    <a href="https://codecov.io/gh/goforj/httpclient"><img src="https://codecov.io/gh/goforj/httpclient/graph/badge.svg" alt="Coverage"></a>
<!-- test-count:embed:start -->
    <img src="https://img.shields.io/badge/tests-68-brightgreen" alt="Tests">
<!-- test-count:embed:end -->

</p>

<!-- goforj:navigation:start -->
<p align="center">
  <a href="#installation">Installation</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#debugging-and-tracing">Debugging</a> ·
  <a href="#api-index">API</a>
</p>
<!-- goforj:navigation:end -->

## Installation {#installation}

From a Go module with Go 1.27 or newer, run the install command.

```bash
go get goforj.dev/httpclient
```

If you use v0.4.0, read the [migration guide](https://github.com/goforj/httpclient/blob/main/docs/migration/from-v0.4.md) before upgrading. It covers the new method signatures and changes to redirects, retries, and diagnostics.

## Quick Start {#quick-start}

Use `Client.Get` to fetch a public GitHub repository and decode its JSON response into a Go struct. Save the example as `main.go` in your module and run `go run .`.

<!-- quick-start:embed:start -->

```go
package main

import (
	"context"
	"fmt"
	"os"

	"goforj.dev/httpclient"
)

// Repository holds the repository name returned by GitHub.
type Repository struct {
	FullName string `json:"full_name"`
}

// main reports command failures to the shell.
func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

// run fetches the httpclient repository from the public GitHub API.
func run() error {
	client := httpclient.New()
	repo, err := client.Get[Repository](context.Background(), "https://api.github.com/repos/goforj/httpclient")
	if err != nil {
		return err
	}

	fmt.Println(repo.FullName)
	// goforj/httpclient
	return nil
}
```
<!-- quick-start:embed:end -->

From the repository root, run `go run ./examples/quick-start`. The program prints `goforj/httpclient`.

## Configure a shared client {#configure-a-shared-client}

Each configuration method returns a new client that shares the transport. In a service with an existing context, token, and order type, build the base client once and add query parameters where you make the request.

```go
client := httpclient.New().
	BaseURL("https://api.example.test").
	Bearer(token).
	Timeout(5 * time.Second)

orders, err := client.Query("state", "paid").Get[[]Order](ctx, "/orders")
```

The query applies only to this call. Keep the returned client when adding settings conditionally. Use a separate reader, trace, and metadata destination for each in-flight request.

## Status and headers {#status-and-headers}

Typed methods decode JSON, return raw strings or bytes, and report an [HTTPError](#httperror-error) for statuses outside 2xx. Use [CaptureResponse](#client-captureresponse) to read response headers alongside the decoded result. Typed calls buffer successful responses. For large downloads, use [Send](#client-send) and close the response body when you finish reading it.

The client follows same-origin redirects by default. A redirect to a different host, port, or scheme returns the 3xx response to the caller.

## Context and retries {#context-and-retries}

Use a context deadline to bound the entire operation. The default timeout is ten seconds per attempt. [RetryCount](#client-retrycount) enables retries on transport failures for idempotent methods. A [RetryCondition](#client-retrycondition) replaces the default rule. Only retry requests that are safe to repeat.

On 429 and 503 responses, the client honors `Retry-After` within the backoff ceiling and the remaining context deadline. If the wait is too long, you receive the last response. A one-shot stream cannot be replayed.

## Testing {#testing}

Pass an `httpclienttest.Transport` to `client.Transport` to exercise your real client configuration without a server. Register replies by HTTP method and request URI or absolute URL. Each request consumes the next reply. The transport reports `ErrUnexpectedRequest` when a request has no reply and records the method, URL, headers, and body for assertions.

<!-- testing:embed:start -->

```go
package main

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"os"

	"goforj.dev/httpclient"
	"goforj.dev/httpclient/httpclienttest"
)

// main reports command failures to the shell.
func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

// run demonstrates recording and retrying a request without a running server.
func run() error {
	var transport httpclienttest.Transport
	transport.Respond(http.MethodGet, "/orders/42",
		httpclienttest.Response{Err: errors.New("temporary connection failure")},
		httpclienttest.Response{
			Header: http.Header{"Content-Type": {"application/json"}},
			Body:   []byte(`{"state":"shipped"}`),
		},
	)

	client := httpclient.New().
		BaseURL("https://api.example.test").
		Bearer("test-token").
		Transport(&transport).
		RetryCount(1).
		RetryFixedInterval(0)
	type Order struct {
		State string `json:"state"`
	}
	order, err := client.Get[Order](context.Background(), "/orders/42")
	if err != nil {
		return err
	}

	requests := transport.Requests()
	fmt.Printf("%s after %d requests (%s)\n", order.State, len(requests), requests[0].Header.Get("Authorization"))
	// shipped after 2 requests (Bearer test-token)
	return nil
}
```
<!-- testing:embed:end -->

From the repository root, run `go run ./examples/testing`.

## Debugging and Tracing {#debugging-and-tracing}

Use [Trace](#client-trace) to measure the last attempt through response headers. The connection timings describe the final redirect hop. [DumpTo](#client-dumpto) writes request and response metadata to an `io.Writer`. It omits query strings, credentials in headers, and bodies. Check whether your URL paths contain sensitive values before enabling dumps.

<!-- api:embed:start -->

## API Index {#api-index}

| Group | Functions |
|------:|:-----------|
| **Authentication** | [Client.Auth](#client-auth) · [Client.Basic](#client-basic) · [Client.Bearer](#client-bearer) |
| **Client** | [Client.BaseURL](#client-baseurl) · [Client.CookieJar](#client-cookiejar) · [Client.Redirect](#client-redirect) · [Client.Timeout](#client-timeout) · [Client.Transport](#client-transport) · [Client.UserAgent](#client-useragent) · [Default](#default) · [New](#new) |
| **Diagnostics** | [Client.Before](#client-before) · [Client.DumpTo](#client-dumpto) · [Client.Trace](#client-trace) |
| **Request data** | [Client.Body](#client-body) · [Client.File](#client-file) · [Client.Form](#client-form) · [Client.Gzip](#client-gzip) · [Client.Header](#client-header) · [Client.Headers](#client-headers) · [Client.JSON](#client-json) · [Client.Path](#client-path) · [Client.Query](#client-query) |
| **Requests** | [Client.Delete](#client-delete) · [Client.Get](#client-get) · [Client.Head](#client-head) · [Client.Options](#client-options) · [Client.Patch](#client-patch) · [Client.Post](#client-post) · [Client.Put](#client-put) · [Client.Send](#client-send) |
| **Responses** | [Client.CaptureResponse](#client-captureresponse) · [HTTPError.Error](#httperror-error) |
| **Retries** | [Client.RetryBackoff](#client-retrybackoff) · [Client.RetryCondition](#client-retrycondition) · [Client.RetryCount](#client-retrycount) · [Client.RetryFixedInterval](#client-retryfixedinterval) |


## Authentication {#authentication}

### Client.Auth {#client-auth}

```go
func (c Client) Auth(scheme, token string) *Client
```

Auth sets the authorization scheme and credentials.

### Client.Basic {#client-basic}

```go
func (c Client) Basic(user, password string) *Client
```

Basic sets HTTP basic credentials.

### Client.Bearer {#client-bearer}

```go
func (c Client) Bearer(token string) *Client
```

Bearer sets bearer credentials.

## Client {#client}

### Client.BaseURL {#client-baseurl}

```go
func (c Client) BaseURL(base string) *Client
```

BaseURL prefixes relative request paths with a server URL.

### Client.CookieJar {#client-cookiejar}

```go
func (c Client) CookieJar(jar http.CookieJar) *Client
```

CookieJar shares cookie state across requests.

### Client.Redirect {#client-redirect}

```go
func (c Client) Redirect(check func(*http.Request, []*http.Request) error) *Client
```

Redirect replaces the same-origin policy and redirect limit. Pass nil to restore both.

### Client.Timeout {#client-timeout}

```go
func (c Client) Timeout(d time.Duration) *Client
```

Timeout limits each attempt through the last body read. Use the context for a total deadline.

### Client.Transport {#client-transport}

```go
func (c Client) Transport(rt http.RoundTripper) *Client
```

Transport supplies a shared RoundTripper for custom protocols, instrumentation or tests.

### Client.UserAgent {#client-useragent}

```go
func (c Client) UserAgent(value string) *Client
```

UserAgent identifies the calling application.

### Default {#default}

```go
func Default() *Client
```

Default returns the shared client.

### New {#new}

```go
func New() *Client
```

New sets a ten-second timeout per attempt and follows only same-origin redirects.

```go
var transport httpclienttest.Transport
transport.Respond("GET", "/orders", httpclienttest.Response{Body: []byte("[]")})
client := httpclient.New().
	BaseURL("https://api.example.test").
	Timeout(5 * time.Second).
	Transport(&transport)
orders, err := client.Get[[]int](context.Background(), "/orders")
if err != nil {
	return err
}
fmt.Println(len(orders))
// 0
```

## Diagnostics {#diagnostics}

### Client.Before {#client-before}

```go
func (c Client) Before(fn func(*http.Request)) *Client
```

Before appends a hook to run before the first attempt. The hook receives a
cleared GetBody. Replacing Body disables replay unless the hook supplies GetBody.
A hook that replaces a stream owns the previous stream and must close it.

### Client.DumpTo {#client-dumpto}

```go
func (c Client) DumpTo(w io.Writer) *Client
```

DumpTo logs each attempt's method, host, escaped path, status and content headers.
Paths may contain sensitive data. Queries, credentials and bodies are omitted.
Writes are best effort. Shared writers must support concurrent use.

### Client.Trace {#client-trace}

```go
func (c Client) Trace(dst *Trace) *Client
```

Trace saves a snapshot when the request returns. Each concurrent call needs its own destination.

```go
server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
    fmt.Fprint(w, "ready")
}))
defer server.Close()
var trace httpclient.Trace
body, err := httpclient.New().Trace(&trace).Get[string](context.Background(), server.URL)
if err != nil { return err }
fmt.Println(body, trace.Total >= trace.FirstByte)
// ready true
```

## Request data {#request-data}

### Client.Body {#client-body}

```go
func (c Client) Body(value any) *Client
```

Body sets a payload for Send or a typed call without an explicit payload.
Pass one-shot readers to a single request only. For blocking streams, use an
io.ReadCloser whose Close interrupts a concurrent Read so cancellation can finish.

### Client.File {#client-file}

```go
func (c Client) File(field, path string) *Client
```

File streams a local file as a multipart field. Repeat for multiple files.
Use Form for additional fields. File uploads are one-shot.

### Client.Form {#client-form}

```go
func (c Client) Form(values map[string]string) *Client
```

Form encodes fields as application/x-www-form-urlencoded.

### Client.Gzip {#client-gzip}

```go
func (c Client) Gzip() *Client
```

Gzip compresses outgoing bodies. In-memory payloads remain replayable.

```go
var transport httpclienttest.Transport
transport.Respond("POST", "/events", httpclienttest.Response{StatusCode: http.StatusAccepted})
client := httpclient.New().BaseURL("https://api.example.test").Transport(&transport)
_, err := client.Gzip().Post[string](context.Background(), "/events", map[string]string{"state": "paid"})
if err != nil { return err }
fmt.Println(transport.Requests()[0].Header.Get("Content-Encoding"))
// gzip
```

### Client.Header {#client-header}

```go
func (c Client) Header(k, v string) *Client
```

Header sets a header, replacing any earlier value.

### Client.Headers {#client-headers}

```go
func (c Client) Headers(values map[string]string) *Client
```

Headers snapshots a set of headers.

### Client.JSON {#client-json}

```go
func (c Client) JSON(value any) *Client
```

JSON explicitly encodes a string, byte slice or nil as JSON.

### Client.Path {#client-path}

```go
func (c Client) Path(name string, value any) *Client
```

Path substitutes an escaped value for a {name} path segment.
Substitutions producing a . or .. segment fail before dispatch.

### Client.Query {#client-query}

```go
func (c Client) Query(key, value string) *Client
```

Query appends a query parameter. Repeated keys retain all their values.

```go
var transport httpclienttest.Transport
transport.Respond("GET", "/orders?state=paid&page=2", httpclienttest.Response{})
client := httpclient.New().BaseURL("https://api.example.test").Transport(&transport)
_, err := client.Query("state", "paid").Query("page", "2").Get[string](context.Background(), "/orders")
if err != nil { return err }
fmt.Println(transport.Requests()[0].URL)
// https://api.example.test/orders?state=paid&page=2
```

## Requests {#requests}

<a id="delete"></a>

### Client.Delete {#client-delete}

```go
func (c *Client) Delete[T any](ctx context.Context, target string) (T, error)
```

Delete issues a DELETE request and returns the decoded response.

<a id="get"></a>

### Client.Get {#client-get}

```go
func (c *Client) Get[T any](ctx context.Context, target string) (T, error)
```

Get issues a GET request and returns the decoded response.

```go
var transport httpclienttest.Transport
transport.Respond("GET", "/orders/42", httpclienttest.Response{Body: []byte(`{"state":"shipped"}`)})
type Order struct { State string `json:"state"` }
client := httpclient.New().BaseURL("https://api.example.test").Transport(&transport)
order, err := client.Path("id", 42).Get[Order](context.Background(), "/orders/{id}")
if err != nil { return err }
fmt.Println(order.State)
// shipped
```

<a id="head"></a>

### Client.Head {#client-head}

```go
func (c *Client) Head[T any](ctx context.Context, target string) (T, error)
```

Head issues a HEAD request and returns the decoded response.

<a id="options"></a>

### Client.Options {#client-options}

```go
func (c *Client) Options[T any](ctx context.Context, target string) (T, error)
```

Options issues an OPTIONS request and returns the decoded response.

<a id="patch"></a>

### Client.Patch {#client-patch}

```go
func (c *Client) Patch[T any](ctx context.Context, target string, body any) (T, error)
```

Patch issues a PATCH request and returns the decoded response.

<a id="post"></a>

### Client.Post {#client-post}

```go
func (c *Client) Post[T any](ctx context.Context, target string, body any) (T, error)
```

Post issues a POST request and returns the decoded response.

```go
var transport httpclienttest.Transport
transport.Respond("POST", "/orders", httpclienttest.Response{StatusCode: 201, Body: []byte(`{"id":42}`)})
client := httpclient.New().BaseURL("https://api.example.test").Transport(&transport)
order, err := client.Post[map[string]int](context.Background(), "/orders", map[string]int{"quantity": 2})
if err != nil { return err }
fmt.Println(order["id"])
// 42
```

<a id="put"></a>

### Client.Put {#client-put}

```go
func (c *Client) Put[T any](ctx context.Context, target string, body any) (T, error)
```

Put issues a PUT request and returns the decoded response.

### Client.Send {#client-send}

```go
func (c *Client) Send(ctx context.Context, method, target string) (*http.Response, error)
```

Send returns every HTTP status without buffering. The caller closes the response body.

```go
var transport httpclienttest.Transport
transport.Respond("GET", "/orders/42", httpclienttest.Response{StatusCode: http.StatusNotModified})
client := httpclient.New().BaseURL("https://api.example.test").Transport(&transport)
resp, err := client.Header("If-None-Match", `"v1"`).Send(context.Background(), http.MethodGet, "/orders/42")
if err != nil { return err }
defer resp.Body.Close()
fmt.Println(resp.StatusCode)
// 304
```

## Responses {#responses}

### Client.CaptureResponse {#client-captureresponse}

```go
func (c Client) CaptureResponse(dst *ResponseMetadata) *Client
```

CaptureResponse records the final status and headers, even on decoding or HTTP errors.
Each in-flight request needs its own destination.

```go
var transport httpclienttest.Transport
transport.Respond("GET", "/orders", httpclienttest.Response{Header: http.Header{"X-Total": {"24"}}, Body: []byte("[]")})
client := httpclient.New().BaseURL("https://api.example.test").Transport(&transport)
var meta httpclient.ResponseMetadata
_, err := client.CaptureResponse(&meta).Get[[]int](context.Background(), "/orders")
if err != nil { return err }
fmt.Println(meta.StatusCode, meta.Header.Get("X-Total"))
// 200 24
```

### HTTPError.Error {#httperror-error}

```go
func (e *HTTPError) Error() string
```

Error identifies the failed request without disclosing its body.

```go
var transport httpclienttest.Transport
transport.Respond("GET", "/orders/42", httpclienttest.Response{StatusCode: http.StatusNotFound})
client := httpclient.New().BaseURL("https://api.example.test").Transport(&transport)
_, err := client.Get[string](context.Background(), "/orders/42")
var status *httpclient.HTTPError
if !errors.As(err, &status) { return fmt.Errorf("expected HTTP error, got %v", err) }
fmt.Println(status.StatusCode)
// 404
```

## Retries {#retries}

### Client.RetryBackoff {#client-retrybackoff}

```go
func (c Client) RetryBackoff(initial, ceiling time.Duration) *Client
```

RetryBackoff doubles the delay after each retry up to the supplied maximum.

### Client.RetryCondition {#client-retrycondition}

```go
func (c Client) RetryCondition(fn func(*http.Response, error) bool) *Client
```

RetryCondition replaces the transport-error policy, including for non-idempotent methods.
A response can be nil on transport failures. One-shot bodies are never replayed.

```go
var transport httpclienttest.Transport
transport.Respond("GET", "/orders/42",
    httpclienttest.Response{StatusCode: http.StatusServiceUnavailable},
    httpclienttest.Response{Body: []byte("shipped")},
)
client := httpclient.New().BaseURL("https://api.example.test").Transport(&transport)
order, err := client.RetryCount(1).RetryCondition(func(resp *http.Response, err error) bool {
    return err == nil && resp.StatusCode == http.StatusServiceUnavailable
}).Get[string](context.Background(), "/orders/42")
if err != nil { return err }
fmt.Printf("%s after %d attempts\n", order, len(transport.Requests()))
// shipped after 2 attempts
```

### Client.RetryCount {#client-retrycount}

```go
func (c Client) RetryCount(n int) *Client
```

RetryCount permits additional attempts for transport failures on idempotent requests.
For retryable responses, a Retry-After above ten seconds stops retries unless
RetryBackoff sets another ceiling or RetryFixedInterval specifies a longer wait.

### Client.RetryFixedInterval {#client-retryfixedinterval}

```go
func (c Client) RetryFixedInterval(d time.Duration) *Client
```

RetryFixedInterval sets the minimum delay between attempts.
<!-- api:embed:end -->

## Development {#development}

Run these commands from the repository root.

```sh
make test     # Run tests and compile the examples.
make vet      # Run static checks.
make generate # Refresh the README and example programs.
```

Edit GoDoc for the API examples and the programs in `examples/quick-start` and `examples/testing` for their embedded snippets. The test suite checks the output of examples that use the recording transport. Run `make help` for the full list of targets.

For older projects, see [Migrate from Httpx](https://github.com/goforj/httpclient/blob/main/docs/migration/from-httpx.md).
