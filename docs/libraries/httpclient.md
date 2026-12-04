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

Send HTTP requests, decode responses into Go types, and configure retries and authentication. httpclient uses [req](https://github.com/imroc/req) for transport and exposes the underlying request and client when you need them.

<p align="center">
    <a href="https://pkg.go.dev/github.com/goforj/httpclient"><img src="https://pkg.go.dev/badge/github.com/goforj/httpclient.svg" alt="Go Reference"></a>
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
    <img src="https://img.shields.io/badge/tests-269-brightgreen" alt="Tests">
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
go get github.com/goforj/httpclient
```

## Quick Start {#quick-start}

Use `Client.Get` to fetch a public GitHub repository and decode its JSON response into a Go struct. Save the example as `main.go` in your module and run `go run .`.

<!-- quick-start:embed:start -->

```go
package main

import (
	"context"
	"fmt"
	"log"

	"github.com/goforj/httpclient"
)

// Repository holds the repository name returned by GitHub.
type Repository struct {
	FullName string `json:"full_name"`
}

// main fetches the httpclient repository from the public GitHub API.
func main() {
	client := httpclient.New()
	repo, err := client.Get[Repository](context.Background(), "https://api.github.com/repos/goforj/httpclient")
	if err != nil {
		log.Fatal(err)
	}

	fmt.Println(repo.FullName)
	// goforj/httpclient
}
```
<!-- quick-start:embed:end -->

From the repository root, run `go run ./examples/quick-start`. The program prints `goforj/httpclient`.

## Status and Headers {#status-and-headers}

Typed requests such as `Client.Get[T]` return an [HTTPError](#httperror-error) by default for statuses outside 2xx. Use `errors.As` to inspect its status code, headers, and body.

Use [Client.Send](#client-send) when you need to handle the response directly, such as a conditional request that returns 304. It returns an `*http.Response` as soon as the headers arrive. Close the response body when you finish reading it.

## Context and Retries {#context-and-retries}

Pass the caller's context as the first argument to each request. Use `context.WithTimeout` to bound the whole operation, including retries and the time between them. The client `Timeout` applies to each HTTP attempt.

Set [RetryCount](#retrycount) to enable retries on transport errors. To retry an HTTP status, also set a [RetryCondition](#retrycondition). Pass the options to `New` for client defaults or to a request method for a single call. On 429 and 503, a valid `Retry-After` can extend the configured delay. When that delay would exceed the context deadline, the client returns the last response. Canceling the context interrupts the wait.

## Testing {#testing}

Pass an `httpclienttest.Transport` to `httpclient.Transport` to exercise your real client configuration without a server. Register replies by HTTP method and request URI or absolute URL. Each request consumes the next reply. The transport reports `ErrUnexpectedRequest` when a request has no reply and records the method, URL, headers, and body for assertions.

<!-- testing:embed:start -->

```go
package main

import (
	"context"
	"errors"
	"fmt"
	"log"
	"net/http"

	"github.com/goforj/httpclient"
	"github.com/goforj/httpclient/httpclienttest"
)

// main demonstrates recording and retrying a request without a running server.
func main() {
	var transport httpclienttest.Transport
	transport.Respond(http.MethodGet, "/orders/42",
		httpclienttest.Response{Err: errors.New("temporary connection failure")},
		httpclienttest.Response{
			Header: http.Header{"Content-Type": {"application/json"}},
			Body:   []byte(`{"state":"shipped"}`),
		},
	)

	client := httpclient.New(
		httpclient.BaseURL("https://api.example.test"),
		httpclient.Bearer("test-token"),
		httpclient.Transport(&transport),
		httpclient.RetryCount(1).RetryFixedInterval(0),
	)
	type Order struct {
		State string `json:"state"`
	}
	order, err := client.Get[Order](context.Background(), "/orders/42")
	if err != nil {
		log.Fatal(err)
	}

	requests := transport.Requests()
	fmt.Printf("%s after %d requests (%s)\n", order.State, len(requests), requests[0].Header.Get("Authorization"))
	// shipped after 2 requests (Bearer test-token)
}
```
<!-- testing:embed:end -->

From the repository root, run `go run ./examples/testing`.

## Debugging and Tracing {#debugging-and-tracing}

### Timings {#timings}

Use `Trace()` for one request or `TraceAll()` for a client. When a call is slow, compare DNS and TLS timings with the wait for the first response byte after the connection is ready. This example reads `TraceInfo()` from the underlying req response. [Go example](#traceall)

```sh
go run ./examples/traceall/main.go
# DNS 67ms, TLS 49ms, first byte 34ms, total 186ms
```

### Request and Response Dumps {#request-and-response-dumps}

For an unexpected status or body, use `DumpTo(os.Stdout)` on the request to see what went over HTTP. This example shows one run over HTTP/2.

```go
client := httpclient.New()
_, err := client.Get[string](context.Background(),
	"https://httpbin.org/base64/aGVsbG8=",
	httpclient.DumpTo(os.Stdout),
)
if err != nil {
	log.Fatal(err)
}
// :authority: httpbin.org
// :method: GET
// :path: /base64/aGVsbG8=
// :scheme: https
// user-agent: httpclient (https://github.com/goforj/httpclient)
// accept-encoding: gzip
//
// :status: 200
// access-control-allow-credentials: true
// access-control-allow-origin: *
// access-control-expose-headers: Retry-After, RateLimit, RateLimit-Policy, WWW-Authenticate
// content-length: 5
// content-type: text/plain; charset=utf-8
// x-content-type-options: nosniff
// date: Thu, 03 Dec 2026 09:18:35 GMT
//
// hello
```

Use `httpclient.New(httpclient.DumpAll())` to print every exchange on one client. Set `HTTP_TRACE` to dump exchanges from all newly created clients in a run. Compare the response with `curl` to see what the endpoint returns outside your app.

```sh
HTTP_TRACE=1 go run ./examples/traceall/main.go
curl -siS 'https://httpbin.org/base64/aGVsbG8='
```

Unset `HTTP_TRACE` to disable those dumps. Any set value enables them, and the headers and bodies may contain credentials.

<!-- api:embed:start -->

## API Index {#api-index}

| Group | Functions |
|------:|:-----------|
| **Auth** | [Auth](#auth) · [Basic](#basic) · [Bearer](#bearer) |
| **Browser Profiles** | [AsChrome](#aschrome) · [AsFirefox](#asfirefox) · [AsMobile](#asmobile) · [AsSafari](#assafari) |
| **Client** | [Client.Raw](#client-raw) · [Client.Req](#client-req) · [Default](#default) · [New](#new) |
| **Client Options** | [BaseURL](#baseurl) · [CookieJar](#cookiejar) · [ErrorMapper](#errormapper) · [Middleware](#middleware) · [Proxy](#proxy) · [ProxyFunc](#proxyfunc) · [Redirect](#redirect) · [Transport](#transport) |
| **Debugging** | [Dump](#dump) · [DumpAll](#dumpall) · [DumpEachRequest](#dumpeachrequest) · [DumpEachRequestTo](#dumpeachrequestto) · [DumpTo](#dumpto) · [DumpToFile](#dumptofile) · [EnableDump](#enabledump) · [OptionBuilder.DumpToFile](#optionbuilder-dumptofile) · [Trace](#trace) · [TraceAll](#traceall) |
| **Download Options** | [OutputFile](#outputfile) |
| **Errors** | [HTTPError.Error](#httperror-error) |
| **Request Composition** | [Body](#body) · [Form](#form) · [Header](#header) · [Headers](#headers) · [JSON](#json) · [Path](#path) · [Paths](#paths) · [Queries](#queries) · [Query](#query) · [UserAgent](#useragent) |
| **Request Control** | [Before](#before) · [Timeout](#timeout) |
| **Requests** | [Client.Delete](#client-delete) · [Client.Get](#client-get) · [Client.Head](#client-head) · [Client.Options](#client-options) · [Client.Patch](#client-patch) · [Client.Post](#client-post) · [Client.Put](#client-put) · [Client.Send](#client-send) · [Do](#do) |
| **Retry** | [RetryBackoff](#retrybackoff) · [RetryCondition](#retrycondition) · [RetryCount](#retrycount) · [RetryFixedInterval](#retryfixedinterval) · [RetryHook](#retryhook) · [RetryInterval](#retryinterval) |
| **Retry (Client)** | [Retry](#retry) |
| **Upload Options** | [File](#file) · [FileBytes](#filebytes) · [FileReader](#filereader) · [Files](#files) · [UploadCallback](#uploadcallback) · [UploadCallbackWithInterval](#uploadcallbackwithinterval) · [UploadProgress](#uploadprogress) |


## Auth {#auth-2}

### Auth {#auth}

Auth sets the Authorization header using a scheme and token.

```go
// Apply to all requests
c := httpclient.New(httpclient.Auth("Token", "abc123"))
res, _ := c.Get[map[string]any](context.Background(), "https://httpbin.org/headers")
httpclient.Dump(res)
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     Authorization => "Token abc123" #string
//   }
// }

// Apply to a single request
res, _ = c.Get[map[string]any](context.Background(), "https://httpbin.org/headers", httpclient.Auth("Token", "abc123"))
httpclient.Dump(res)
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     Authorization => "Token abc123" #string
//   }
// }
```

### Basic {#basic}

Basic sets HTTP basic authentication headers.

```go
// Apply to all requests
c := httpclient.New(httpclient.Basic("user", "pass"))
res, _ := c.Get[map[string]any](context.Background(), "https://httpbin.org/headers")
httpclient.Dump(res)
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     Authorization => "Basic dXNlcjpwYXNz" #string
//   }
// }

// Apply to a single request
res, _ = c.Get[map[string]any](context.Background(), "https://httpbin.org/headers", httpclient.Basic("user", "pass"))
httpclient.Dump(res)
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     Authorization => "Basic dXNlcjpwYXNz" #string
//   }
// }
```

### Bearer {#bearer}

Bearer sets the Authorization header with a bearer token.

```go
// Apply to all requests
c := httpclient.New(httpclient.Bearer("token"))
res, _ := c.Get[map[string]any](context.Background(), "https://httpbin.org/headers")
httpclient.Dump(res)
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     Authorization => "Bearer token" #string
//   }
// }

// Apply to a single request
res, _ = c.Get[map[string]any](context.Background(), "https://httpbin.org/headers", httpclient.Bearer("token"))
httpclient.Dump(res)
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     Authorization => "Bearer token" #string
//   }
// }
```

## Browser Profiles {#browser-profiles}

<a id="advanced"></a>
<a id="tlsfingerprint"></a>
<a id="tlsfingerprintandroid"></a>
<a id="tlsfingerprintchrome"></a>
<a id="tlsfingerprintedge"></a>
<a id="tlsfingerprintfirefox"></a>
<a id="tlsfingerprintios"></a>
<a id="tlsfingerprintrandomized"></a>
<a id="tlsfingerprintsafari"></a>

Use `TLSFingerprint` to select a browser, mobile, or randomized TLS preset. [Go reference](https://pkg.go.dev/github.com/goforj/httpclient#TLSFingerprint)

### AsChrome {#aschrome}

AsChrome applies the Chrome browser profile (headers including User-Agent, TLS, and HTTP/2 behavior).

```go
_ = httpclient.New(httpclient.AsChrome())
```

### AsFirefox {#asfirefox}

AsFirefox applies the Firefox browser profile (headers including User-Agent, TLS, and HTTP/2 behavior).

```go
c := httpclient.New(httpclient.AsFirefox())
res, _ := c.Get[map[string]any](context.Background(), "https://httpbin.org/headers")
httpclient.Dump(res)
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     User-Agent => "<user-agent>" #string
//   }
// }
```

### AsMobile {#asmobile}

AsMobile applies a mobile Chrome-like profile (headers including User-Agent, TLS, and HTTP/2 behavior).

```go
_ = httpclient.New(httpclient.AsMobile())
```

### AsSafari {#assafari}

AsSafari applies the Safari browser profile (headers including User-Agent, TLS, and HTTP/2 behavior).

```go
_ = httpclient.New(httpclient.AsSafari())
```

## Client {#client}

### Client.Raw {#client-raw}

Raw returns the underlying req client for chaining raw requests.

### Client.Req {#client-req}

Req returns the underlying req client for advanced usage.

### Default {#default}

Default returns the shared default client.

### New {#new}

New creates a reusable client with optional defaults for each request.

```go
_ = httpclient.New(
	httpclient.BaseURL("https://api.github.com"),
	httpclient.Timeout(5*time.Second),
)
```

## Client Options {#client-options-2}

### BaseURL {#baseurl}

BaseURL sets a base URL on the client.

```go
c := httpclient.New(httpclient.BaseURL("https://httpbin.org"))
res, _ := c.Get[map[string]any](context.Background(), "/uuid")
httpclient.Dump(res)
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }
```

### CookieJar {#cookiejar}

CookieJar sets the cookie jar for the client.

```go
jar, _ := cookiejar.New(nil)
u, _ := url.Parse("https://httpbin.org")
jar.SetCookies(u, []*http.Cookie{
	{Name: "session", Value: "abc123"},
})
c := httpclient.New(httpclient.CookieJar(jar))
res, _ := c.Get[map[string]any](context.Background(), "https://httpbin.org/cookies")
httpclient.Dump(res)
// #map[string]interface {} {
//   cookies => #map[string]interface {} {
//     session => "abc123" #string
//   }
// }
```

### ErrorMapper {#errormapper}

ErrorMapper sets a custom error mapper for non-2xx responses.

```go
var transport httpclienttest.Transport
transport.Respond(http.MethodGet, "/orders/42",
	httpclienttest.Response{StatusCode: http.StatusInternalServerError},
)
client := httpclient.New(
	httpclient.BaseURL("https://api.example.test"),
	httpclient.Transport(&transport),
	httpclient.ErrorMapper(func(resp *req.Response) error {
		return fmt.Errorf("orders API returned status %d", resp.StatusCode)
	}),
)
_, err := client.Get[string](context.Background(), "/orders/42")
fmt.Println(err)
// orders API returned status 500
```

### Middleware {#middleware}

Middleware adds request middleware to the client.

```go
c := httpclient.New(httpclient.Middleware(func(_ *req.Client, r *req.Request) error {
	r.SetHeader("X-Trace", "1")
	return nil
}))
res, _ := c.Get[map[string]any](context.Background(), "https://httpbin.org/headers")
httpclient.Dump(res)
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     X-Trace => "1" #string
//   }
// }
```

### Proxy {#proxy}

Proxy sets a proxy URL for the client.
Use a URL for a proxy you can reach.

```go
_ = httpclient.New(httpclient.Proxy("http://localhost:8080"))
```

### ProxyFunc {#proxyfunc}

ProxyFunc selects a proxy for each request.
Pass http.ProxyFromEnvironment to use the HTTP proxy settings in the environment.

```go
_ = httpclient.New(httpclient.ProxyFunc(http.ProxyFromEnvironment))
```

### Redirect {#redirect}

Redirect sets the redirect policy for the client.

```go
c := httpclient.New(httpclient.Redirect(req.NoRedirectPolicy()))
res, _ := c.Get[map[string]any](context.Background(), "https://httpbin.org/redirect/1")
httpclient.Dump(res)
// map[string]interface {}(nil)
```

### Transport {#transport}

Transport wraps the underlying transport with a custom RoundTripper.

```go
c := httpclient.New(httpclient.Transport(http.RoundTripper(http.DefaultTransport)))
res, _ := c.Get[map[string]any](context.Background(), "https://httpbin.org/uuid")
httpclient.Dump(res)
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }
```

## Debugging {#debugging}

### Dump {#dump}

Dump prints values using the bundled godump formatter.

```go
res, _ := httpclient.Default().Get[map[string]any](context.Background(), "https://httpbin.org/uuid")
httpclient.Dump(res)
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }
```

### DumpAll {#dumpall}

DumpAll prints the request and response for every call made by a client.

```go
client := httpclient.New(httpclient.DumpAll())
_, err := client.Get[string](context.Background(), "https://httpbin.org/base64/aGVsbG8=")
if err != nil {
	log.Fatal(err)
}
```

### DumpEachRequest {#dumpeachrequest}

DumpEachRequest buffers a dump for each request on the client.
Read each buffered dump with the underlying req response's Dump method.

```go
client := httpclient.New(httpclient.DumpEachRequest())
resp, err := client.Req().R().Get("https://httpbin.org/base64/aGVsbG8=")
if err != nil {
	log.Fatal(err)
}
fmt.Print(resp.Dump())
```

### DumpEachRequestTo {#dumpeachrequestto}

DumpEachRequestTo enables request-level dumps for each request and writes them to the provided output.

```go
var buf bytes.Buffer
c := httpclient.New(httpclient.DumpEachRequestTo(&buf))
res, _ := c.Get[map[string]any](context.Background(), "https://httpbin.org/uuid")
httpclient.Dump(res)
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }
_ = buf.String()
```

### DumpTo {#dumpto}

DumpTo writes a single request and response to the given writer.

```go
client := httpclient.New()
_, err := client.Get[string](context.Background(),
	"https://httpbin.org/base64/aGVsbG8=",
	httpclient.DumpTo(os.Stdout),
)
if err != nil {
	log.Fatal(err)
}
// :authority: httpbin.org
// :method: GET
// :path: /base64/aGVsbG8=
// :scheme: https
// user-agent: httpclient (https://github.com/goforj/httpclient)
// accept-encoding: gzip
//
// :status: 200
// access-control-allow-credentials: true
// access-control-allow-origin: *
// access-control-expose-headers: Retry-After, RateLimit, RateLimit-Policy, WWW-Authenticate
// content-length: 5
// content-type: text/plain; charset=utf-8
// x-content-type-options: nosniff
// date: Thu, 03 Dec 2026 09:18:35 GMT
//
// hello
```

### DumpToFile {#dumptofile}

DumpToFile enables req's request-level dump output to a file path.

```go
c := httpclient.New()
res, _ := c.Get[map[string]any](context.Background(), "https://httpbin.org/uuid", httpclient.DumpToFile("httpclient.dump"))
httpclient.Dump(res)
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }
```

### EnableDump {#enabledump}

EnableDump buffers a single request and response in memory.
Read the buffered output with the underlying req response's Dump method.

```go
client := httpclient.New()
_, err := client.Get[string](context.Background(), "https://httpbin.org/base64/aGVsbG8=",
	httpclient.EnableDump(),
	httpclient.Before(func(r *req.Request) {
		r.OnAfterResponse(func(_ *req.Client, resp *req.Response) error {
			fmt.Print(resp.Dump())
			return nil
		})
	}),
)
if err != nil {
	log.Fatal(err)
}
```

### OptionBuilder.DumpToFile {#optionbuilder-dumptofile}

DumpToFile configures file output for one request and releases the file after each write.

### Trace {#trace}

Trace collects network timings for a single request.

```go
client := httpclient.New()
var request *req.Request
_, err := client.Get[string](context.Background(), "https://httpbin.org/base64/aGVsbG8=",
	httpclient.Trace(),
	httpclient.Before(func(r *req.Request) {
		request = r
	}),
)
if err != nil {
	log.Fatal(err)
}
fmt.Println("Total:", request.TraceInfo().TotalTime.Round(time.Millisecond))
// Total: 124ms
```

### TraceAll {#traceall}

TraceAll collects network timings for each request on the client.

```go
client := httpclient.New(httpclient.TraceAll())
resp, err := client.Req().R().Get("https://httpbin.org/base64/aGVsbG8=")
if err != nil {
	log.Fatal(err)
}
timing := resp.TraceInfo()
fmt.Printf("DNS %s, TLS %s, first byte %s, total %s\n",
	timing.DNSLookupTime.Round(time.Millisecond), timing.TLSHandshakeTime.Round(time.Millisecond),
	timing.FirstResponseTime.Round(time.Millisecond), timing.TotalTime.Round(time.Millisecond))
// DNS 67ms, TLS 49ms, first byte 34ms, total 186ms
```

## Download Options {#download-options}

### OutputFile {#outputfile}

OutputFile streams the response body to a file path.

```go
c := httpclient.New()
res, _ := c.Get[map[string]any](context.Background(), "https://httpbin.org/bytes/1024", httpclient.OutputFile("/tmp/file.bin"))
httpclient.Dump(res)
// map[string]interface {}(nil)
```

## Errors {#errors}

### HTTPError.Error {#httperror-error}

Error returns a short, human-friendly summary of the HTTP error.

```go
var transport httpclienttest.Transport
transport.Respond(http.MethodGet, "/orders/42",
	httpclienttest.Response{StatusCode: http.StatusNotFound},
)
client := httpclient.New(
	httpclient.BaseURL("https://api.example.test"),
	httpclient.Transport(&transport),
)
_, err := client.Get[string](context.Background(), "/orders/42")
var httpErr *httpclient.HTTPError
if !errors.As(err, &httpErr) {
	log.Fatalf("expected an HTTP error, got %v", err)
}
fmt.Println(httpErr.StatusCode)
// 404
```

## Request Composition {#request-composition}

### Body {#body}

Body sets the request body and infers JSON for structs and maps.

```go
type Payload struct {
	Name string `json:"name"`
}

c := httpclient.New()
res, _ := c.Post[map[string]any](context.Background(), "https://httpbin.org/post", nil, httpclient.Body(Payload{Name: "Ana"}))
httpclient.Dump(res)
// #map[string]interface {} {
//   json => #map[string]interface {} {
//     name => "Ana" #string
//   }
// }
```

### Form {#form}

Form sets form data for the request.

```go
c := httpclient.New()
res, _ := c.Post[map[string]any](context.Background(), "https://httpbin.org/post", nil, httpclient.Form(map[string]string{
	"name": "alice",
}))
httpclient.Dump(res)
// #map[string]interface {} {
//   form => #map[string]interface {} {
//     name => "alice" #string
//   }
// }
```

### Header {#header}

Header sets a header on a request or client.

```go
// Apply to all requests
c := httpclient.New(httpclient.Header("X-Trace", "1"))
res, _ := c.Get[map[string]any](context.Background(), "https://httpbin.org/headers")
httpclient.Dump(res)
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     X-Trace => "1" #string
//   }
// }

// Apply to a single request
res, _ = c.Get[map[string]any](context.Background(), "https://httpbin.org/headers", httpclient.Header("X-Trace", "1"))
httpclient.Dump(res)
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     X-Trace => "1" #string
//   }
// }
```

### Headers {#headers}

Headers sets multiple headers on a request or client.

```go
// Apply to all requests
c := httpclient.New(httpclient.Headers(map[string]string{
	"X-Trace": "1",
	"Accept":  "application/json",
}))
res, _ := c.Get[map[string]any](context.Background(), "https://httpbin.org/headers")
httpclient.Dump(res)
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     Accept => "application/json" #string
//     X-Trace => "1" #string
//   }
// }

// Apply to a single request
res, _ = c.Get[map[string]any](context.Background(), "https://httpbin.org/headers", httpclient.Headers(map[string]string{
	"X-Trace": "1",
	"Accept":  "application/json",
}))
httpclient.Dump(res)
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     Accept => "application/json" #string
//     X-Trace => "1" #string
//   }
// }
```

### JSON {#json}

JSON forces JSON encoding for the request body (even when inference might choose differently).

```go
type Payload struct {
	Name string `json:"name"`
}

c := httpclient.New()
res, _ := c.Post[map[string]any](context.Background(), "https://httpbin.org/post", nil, httpclient.JSON(Payload{Name: "Ana"}))
httpclient.Dump(res)
// #map[string]interface {} {
//   json => #map[string]interface {} {
//     name => "Ana" #string
//   }
// }
```

### Path {#path}

Path sets a path parameter by name.

```go
type User struct {
	Name string `json:"name"`
}

c := httpclient.New()
res, _ := c.Get[map[string]any](context.Background(), "https://httpbin.org/anything/{id}", httpclient.Path("id", 42))
httpclient.Dump(res)
// #map[string]interface {} {
//   url => "https://httpbin.org/anything/42" #string
// }
```

### Paths {#paths}

Paths sets multiple path parameters from a map.

```go
c := httpclient.New()
res, _ := c.Get[map[string]any](context.Background(), "https://httpbin.org/anything/{org}/users/{id}", httpclient.Paths(map[string]any{
	"org": "goforj",
	"id":  7,
}))
httpclient.Dump(res)
// #map[string]interface {} {
//   url => "https://httpbin.org/anything/goforj/users/7" #string
// }
```

### Queries {#queries}

Queries sets query parameters from a map.

```go
c := httpclient.New()
res, _ := c.Get[map[string]any](context.Background(), "https://httpbin.org/get", httpclient.Queries(map[string]string{
	"q":  "search",
	"ok": "1",
}))
httpclient.Dump(res)
// #map[string]interface {} {
//   args => #map[string]interface {} {
//     ok => "1" #string
//     q => "search" #string
//   }
// }
```

### Query {#query}

Query adds query parameters as key/value pairs.

```go
c := httpclient.New()
res, _ := c.Get[map[string]any](context.Background(), "https://httpbin.org/get", httpclient.Query("q", "search"))
httpclient.Dump(res)
// #map[string]interface {} {
//   args => #map[string]interface {} {
//     q => "search" #string
//   }
// }
```

### UserAgent {#useragent}

UserAgent sets the User-Agent header on a request or client.

```go
// Apply to all requests
c := httpclient.New(httpclient.UserAgent("my-app/1.0"))
res, _ := c.Get[map[string]any](context.Background(), "https://httpbin.org/headers")
httpclient.Dump(res)
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     User-Agent => "my-app/1.0" #string
//   }
// }

// Apply to a single request
res, _ = c.Get[map[string]any](context.Background(), "https://httpbin.org/headers", httpclient.UserAgent("my-app/1.0"))
httpclient.Dump(res)
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     User-Agent => "my-app/1.0" #string
//   }
// }
```

## Request Control {#request-control}

### Before {#before}

Before runs a hook before the request is sent.

```go
c := httpclient.New()
res, _ := c.Get[map[string]any](context.Background(), "https://httpbin.org/get", httpclient.Before(func(r *req.Request) {
	r.EnableDump()
}))
httpclient.Dump(res)
// #map[string]interface {} {
//   url => "https://httpbin.org/get" #string
// }
```

### Timeout {#timeout}

Timeout sets the timeout for each HTTP attempt, including reading the response body.

```go
// Apply to all requests
c := httpclient.New(httpclient.Timeout(2 * time.Second))
res, _ := c.Get[map[string]any](context.Background(), "https://httpbin.org/delay/2")
httpclient.Dump(res)
// map[string]interface {}(nil)

// Apply to a single request
res, _ = c.Get[map[string]any](context.Background(), "https://httpbin.org/delay/2", httpclient.Timeout(2*time.Second))
httpclient.Dump(res)
// map[string]interface {}(nil)
```

## Requests {#requests}

<a id="delete"></a>

### Client.Delete {#client-delete}

Delete issues a DELETE request and decodes its response.

```go
type DeleteResponse struct {
	URL string `json:"url"`
}

c := httpclient.New()
res, err := c.Delete[DeleteResponse](context.Background(), "https://httpbin.org/delete")
if err != nil {
	log.Fatal(err)
}
httpclient.Dump(res)
// #main.DeleteResponse {
//   +URL => "https://httpbin.org/delete" #string
// }
```

<a id="get"></a>

### Client.Get {#client-get}

Get issues a GET request and decodes its response.

_Example: bind to a struct_

```go
type GetResponse struct {
	URL string `json:"url"`
}

c := httpclient.New()
res, err := c.Get[GetResponse](context.Background(), "https://httpbin.org/get")
if err != nil {
	log.Fatal(err)
}
httpclient.Dump(res)
// #main.GetResponse {
//   +URL => "https://httpbin.org/get" #string
// }
```

_Example: read a string body using the same client_

```go
resString, err := c.Get[string](context.Background(), "https://httpbin.org/base64/aGVsbG8=")
if err != nil {
	log.Fatal(err)
}
fmt.Println(resString)
// hello
```

<a id="head"></a>

### Client.Head {#client-head}

Head issues a HEAD request. A successful HEAD response has an empty body.

```go
c := httpclient.New()
body, err := c.Head[string](context.Background(), "https://httpbin.org/get")
if err != nil {
	log.Fatal(err)
}
fmt.Println(len(body))
// 0
```

<a id="options"></a>

### Client.Options {#client-options}

Options issues an OPTIONS request and decodes its response.

```go
c := httpclient.New()
body, err := c.Options[string](context.Background(), "https://httpbin.org/get")
if err != nil {
	log.Fatal(err)
}
fmt.Println(len(body))
// 0
```

<a id="patch"></a>

### Client.Patch {#client-patch}

Patch issues a PATCH request and decodes its response.

```go
type UpdateUser struct {
	Name string `json:"name"`
}
type UpdateUserResponse struct {
	JSON UpdateUser `json:"json"`
}

c := httpclient.New()
res, err := c.Patch[UpdateUserResponse](context.Background(), "https://httpbin.org/patch", UpdateUser{Name: "Ana"})
if err != nil {
	log.Fatal(err)
}
httpclient.Dump(res)
// #main.UpdateUserResponse {
//   +JSON   => #main.UpdateUser {
//     +Name => "Ana" #string
//   }
// }
```

<a id="post"></a>

### Client.Post {#client-post}

Post issues a POST request and decodes its response.

```go
type CreateUser struct {
	Name string `json:"name"`
}
type CreateUserResponse struct {
	JSON CreateUser `json:"json"`
}

c := httpclient.New()
res, err := c.Post[CreateUserResponse](context.Background(), "https://httpbin.org/post", CreateUser{Name: "Ana"})
if err != nil {
	log.Fatal(err)
}
httpclient.Dump(res)
// #main.CreateUserResponse {
//   +JSON   => #main.CreateUser {
//     +Name => "Ana" #string
//   }
// }
```

<a id="put"></a>

### Client.Put {#client-put}

Put issues a PUT request and decodes its response.

```go
type UpdateUser struct {
	Name string `json:"name"`
}
type UpdateUserResponse struct {
	JSON UpdateUser `json:"json"`
}

c := httpclient.New()
res, err := c.Put[UpdateUserResponse](context.Background(), "https://httpbin.org/put", UpdateUser{Name: "Ana"})
if err != nil {
	log.Fatal(err)
}
httpclient.Dump(res)
// #main.UpdateUserResponse {
//   +JSON   => #main.UpdateUser {
//     +Name => "Ana" #string
//   }
// }
```

### Client.Send {#client-send}

Send returns the HTTP response when its headers arrive.
Every HTTP status is returned as a response. The caller must close its body.
Use Body, JSON, or Form to attach request data.

```go
c := httpclient.New()
res, err := c.Send(context.Background(), http.MethodGet, "https://httpbin.org/get")
if err != nil {
	return
}
defer res.Body.Close()
fmt.Println(res.StatusCode)
// 200
```

### Do {#do}

Do executes a pre-configured req request and returns the decoded body and response.
The caller context controls cancellation and deadlines. Values added to the request during setup remain available.

```go
r := req.C().R().SetHeader("X-Trace", "1")
r.SetURL("https://httpbin.org/headers")
r.Method = http.MethodGet

res, rawResp, err := httpclient.Do[map[string]any](context.Background(), r)
if err != nil {
	return
}
httpclient.Dump(res)
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     X-Trace => "1" #string
//   }
// }
println(rawResp.StatusCode)
```

## Retry {#retry-2}

### RetryBackoff {#retrybackoff}

RetryBackoff sets a capped exponential backoff with jitter between retry attempts.

```go
_ = httpclient.New(httpclient.RetryCount(2).RetryBackoff(100*time.Millisecond, 2*time.Second))
```

### RetryCondition {#retrycondition}

RetryCondition replaces the default retry condition for a request.
Set RetryCount to enable retries. A transport failure can leave the HTTP response absent.

```go
var transport httpclienttest.Transport
transport.Respond(http.MethodGet, "/orders/42",
	httpclienttest.Response{StatusCode: http.StatusServiceUnavailable},
	httpclienttest.Response{Body: []byte("shipped")},
)
client := httpclient.New(
	httpclient.BaseURL("https://api.example.test"),
	httpclient.Transport(&transport),
	httpclient.RetryCount(1),
	httpclient.RetryFixedInterval(0),
	httpclient.RetryCondition(func(resp *req.Response, _ error) bool {
		return resp != nil && resp.Response != nil && resp.StatusCode == http.StatusServiceUnavailable
	}),
)
body, err := client.Get[string](context.Background(), "/orders/42")
if err != nil {
	log.Fatal(err)
}
fmt.Printf("%s after %d attempts\n", body, len(transport.Requests()))
// shipped after 2 attempts
```

### RetryCount {#retrycount}

RetryCount sets the maximum number of retries after the first attempt.
It defaults to zero. With retries enabled, the default policy retries transport errors with a fixed 100ms delay.

```go
_ = httpclient.New(httpclient.RetryCount(2))
```

### RetryFixedInterval {#retryfixedinterval}

RetryFixedInterval sets the delay between retry attempts.

```go
_ = httpclient.New(httpclient.RetryCount(2).RetryFixedInterval(200*time.Millisecond))
```

### RetryHook {#retryhook}

RetryHook registers a callback that runs before each retry attempt.

```go
_ = httpclient.New(httpclient.RetryCount(2).RetryHook(func(_ *req.Response, err error) {
	fmt.Printf("retrying after %v\n", err)
}))
```

### RetryInterval {#retryinterval}

RetryInterval sets a function that computes the delay before each retry.

```go
_ = httpclient.New(httpclient.RetryCount(2).RetryInterval(func(_ *req.Response, attempt int) time.Duration {
	return time.Duration(attempt) * 100 * time.Millisecond
}))
```

## Retry (Client) {#retry-(client)}

### Retry {#retry}

Retry applies a custom retry configuration to the client.
Defaults remain in effect unless the callback modifies them.

```go
_ = httpclient.New(httpclient.Retry(func(rc *req.Client) {
	rc.SetCommonRetryCount(2)
}))
```

## Upload Options {#upload-options}

### File {#file}

File attaches a file from disk as multipart form data.

```go
dir, err := os.MkdirTemp("", "httpclient-upload-")
if err != nil {
	log.Print(err)
	return
}
defer os.RemoveAll(dir)

path := filepath.Join(dir, "report.txt")
if err := os.WriteFile(path, []byte("hello"), 0o600); err != nil {
	log.Print(err)
	return
}

client := httpclient.New()
res, err := client.Post[map[string]any](context.Background(), "https://httpbin.org/post", nil,
	httpclient.File("file", path),
)
if err != nil {
	log.Print(err)
	return
}
httpclient.Dump(res["files"])
// #map[string]interface {} {
//    file => "hello" #string
// }
```

### FileBytes {#filebytes}

FileBytes attaches a file from bytes as multipart form data.

```go
client := httpclient.New()
res, err := client.Post[map[string]any](context.Background(), "https://httpbin.org/post", nil,
	httpclient.FileBytes("file", "report.txt", []byte("hello")),
)
if err != nil {
	log.Fatal(err)
}
httpclient.Dump(res["files"])
// #map[string]interface {} {
//    file => "hello" #string
// }
```

### FileReader {#filereader}

FileReader attaches a file from a reader as multipart form data.

```go
client := httpclient.New()
res, err := client.Post[map[string]any](context.Background(), "https://httpbin.org/post", nil,
	httpclient.FileReader("file", "report.txt", strings.NewReader("hello")),
)
if err != nil {
	log.Fatal(err)
}
httpclient.Dump(res["files"])
// #map[string]interface {} {
//    file => "hello" #string
// }
```

### Files {#files}

Files attaches multiple files from disk as multipart form data.

```go
dir, err := os.MkdirTemp("", "httpclient-upload-")
if err != nil {
	log.Print(err)
	return
}
defer os.RemoveAll(dir)

first := filepath.Join(dir, "a.txt")
second := filepath.Join(dir, "b.txt")
if err := os.WriteFile(first, []byte("hello"), 0o600); err != nil {
	log.Print(err)
	return
}
if err := os.WriteFile(second, []byte("world"), 0o600); err != nil {
	log.Print(err)
	return
}

client := httpclient.New()
res, err := client.Post[map[string]any](context.Background(), "https://httpbin.org/post", nil,
	httpclient.Files(map[string]string{
		"fileA": first,
		"fileB": second,
	}),
)
if err != nil {
	log.Print(err)
	return
}
httpclient.Dump(res["files"])
// #map[string]interface {} {
//    fileA => "hello" #string
//    fileB => "world" #string
// }
```

### UploadCallback {#uploadcallback}

UploadCallback registers a callback for upload progress.

```go
client := httpclient.New()
res, err := client.Post[map[string]any](context.Background(), "https://httpbin.org/post", nil,
	httpclient.FileBytes("file", "report.txt", []byte("hello")),
	httpclient.UploadCallback(func(info req.UploadInfo) {
		percent := float64(info.UploadedSize) / float64(info.FileSize) * 100
		fmt.Printf("\rprogress: %.1f%%", percent)
		if info.FileSize > 0 && info.UploadedSize >= info.FileSize {
			fmt.Print("\n")
		}
	}),
)
if err != nil {
	log.Fatal(err)
}
httpclient.Dump(res["files"])
// #map[string]interface {} {
//    file => "hello" #string
// }
```

### UploadCallbackWithInterval {#uploadcallbackwithinterval}

UploadCallbackWithInterval registers a callback for upload progress with a minimum interval.

```go
client := httpclient.New()
res, err := client.Post[map[string]any](context.Background(), "https://httpbin.org/post", nil,
	httpclient.FileBytes("file", "report.txt", []byte("hello")),
	httpclient.UploadCallbackWithInterval(func(info req.UploadInfo) {
		percent := float64(info.UploadedSize) / float64(info.FileSize) * 100
		fmt.Printf("\rprogress: %.1f%% (%.0f bytes)", percent, float64(info.UploadedSize))
		if info.FileSize > 0 && info.UploadedSize >= info.FileSize {
			fmt.Print("\n")
		}
	}, 200*time.Millisecond),
)
if err != nil {
	log.Fatal(err)
}
httpclient.Dump(res["files"])
// #map[string]interface {} {
//    file => "hello" #string
// }
```

### UploadProgress {#uploadprogress}

UploadProgress enables a default progress spinner and bar for uploads.

```go
client := httpclient.New()
res, err := client.Post[map[string]any](context.Background(), "https://httpbin.org/post", nil,
	httpclient.FileBytes("file", "report.txt", []byte("hello")),
	httpclient.UploadProgress(),
)
if err != nil {
	log.Fatal(err)
}
httpclient.Dump(res["files"])
// #map[string]interface {} {
//    file => "hello" #string
// }
```
<!-- api:embed:end -->

## Development {#development}

Run these commands from the repository root.

```sh
make test     # Run tests and compile the examples.
make vet      # Run static checks.
make generate # Refresh the README and example programs.
```

Edit GoDoc for the API examples and the programs in `examples/quick-start` and `examples/testing` for their embedded snippets. The test suite checks the output of examples that use the recording transport. Run `make help` for the full list of targets.

See the migration guide for [switching to client methods](https://github.com/goforj/httpclient/blob/main/docs/migration/from-httpx.md#switch-to-client-methods) and [migrating from Httpx](https://github.com/goforj/httpclient/blob/main/docs/migration/from-httpx.md).
