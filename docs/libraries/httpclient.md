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
    <img src="https://img.shields.io/badge/tests-272-brightgreen" alt="Tests">
<!-- test-count:embed:end -->

</p>

<!-- goforj:navigation:start -->
<p align="center">
  <a href="#quick-start">Quick Start</a> ·
  <a href="#installation">Installation</a> ·
  <a href="#debugging-and-tracing">Debugging</a> ·
  <a href="#api-index">API</a>
</p>
<!-- goforj:navigation:end -->

## Quick Start {#quick-start}

Use `Client.Get` to fetch a product and decode its JSON response. The example starts a local HTTP server so you can run it without an external service.

<!-- quick-start:embed:start -->

```go
package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"net/http/httptest"

	"github.com/goforj/httpclient"
)

// Product holds the catalog fields displayed by the client.
type Product struct {
	Name       string `json:"name"`
	PriceCents int    `json:"price_cents"`
}

// main fetches a product from a local catalog fixture.
func main() {
	routes := http.NewServeMux()
	routes.HandleFunc("GET /products/42", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		if err := json.NewEncoder(w).Encode(Product{Name: "Travel mug", PriceCents: 1850}); err != nil {
			log.Print(err)
		}
	})
	server := httptest.NewServer(routes)
	defer server.Close()

	client := httpclient.New()
	product, err := client.Get[Product](server.URL + "/products/42")
	if err != nil {
		log.Fatal(err)
	}

	fmt.Printf("%s ($%d.%02d)\n", product.Name, product.PriceCents/100, product.PriceCents%100)
	// Output: Travel mug ($18.50)
}
```
<!-- quick-start:embed:end -->

From the repository root, run `go run ./examples/quick-start`. The program prints `Travel mug ($18.50)`.

## Installation {#installation}

httpclient requires Go 1.27 or newer.

```bash
go get github.com/goforj/httpclient
```

## Debugging and Tracing {#debugging-and-tracing}

- `HTTP_TRACE=1` enables request/response dumps for all requests.
- `httpclient.EnableDump()` enables dump for a single request.
- `httpclient.DumpEachRequest()` enables per-request dumps on a client.

## Development {#development}

Run `make test` and `make vet` from the repository root. After changing GoDoc examples or the quick start, run `make generate` to refresh the README and example programs.

The [example programs](https://github.com/goforj/httpclient/tree/main/examples) are compiled by the test suite. The quick start also runs against its local fixture and checks the displayed output.

See [Migrate from Httpx](https://github.com/goforj/httpclient/blob/main/docs/migration/from-httpx.md) for the import change and supported legacy versions.

<!-- api:embed:start -->

## API Index {#api-index}

| Group | Functions |
|------:|:-----------|
| **Auth** | [Auth](#auth) · [Basic](#basic) · [Bearer](#bearer) |
| **Browser Profiles** | [AsChrome](#aschrome) · [AsFirefox](#asfirefox) · [AsMobile](#asmobile) · [AsSafari](#assafari) |
| **Client** | [Client.Raw](#client-raw) · [Client.Req](#client-req) · [Default](#default) · [New](#new) |
| **Client Options** | [BaseURL](#baseurl) · [CookieJar](#cookiejar) · [ErrorMapper](#errormapper) · [Middleware](#middleware) · [Proxy](#proxy) · [ProxyFunc](#proxyfunc) · [Redirect](#redirect) · [Transport](#transport) |
| **Debugging** | [Dump](#dump) · [DumpAll](#dumpall) · [DumpEachRequest](#dumpeachrequest) · [DumpEachRequestTo](#dumpeachrequestto) · [DumpTo](#dumpto) · [DumpToFile](#dumptofile) · [EnableDump](#enabledump) · [Trace](#trace) · [TraceAll](#traceall) |
| **Download Options** | [OutputFile](#outputfile) |
| **Errors** | [HTTPError.Error](#httperror-error) |
| **Other** | [OptionBuilder.DumpToFile](#optionbuilder-dumptofile) · [dumpFileWriter.Write](#dumpfilewriter-write) |
| **Request Composition** | [Body](#body) · [Form](#form) · [Header](#header) · [Headers](#headers) · [JSON](#json) · [Path](#path) · [Paths](#paths) · [Queries](#queries) · [Query](#query) · [UserAgent](#useragent) |
| **Request Control** | [Before](#before) · [Timeout](#timeout) |
| **Requests** | [Client.Delete](#client-delete) · [Client.Get](#client-get) · [Client.Head](#client-head) · [Client.Options](#client-options) · [Client.Patch](#client-patch) · [Client.Post](#client-post) · [Client.Put](#client-put) · [Delete](#delete) · [Do](#do) · [Get](#get) · [Head](#head) · [Options](#options) · [Patch](#patch) · [Post](#post) · [Put](#put) |
| **Requests (Context)** | [Client.DeleteCtx](#client-deletectx) · [Client.GetCtx](#client-getctx) · [Client.HeadCtx](#client-headctx) · [Client.OptionsCtx](#client-optionsctx) · [Client.PatchCtx](#client-patchctx) · [Client.PostCtx](#client-postctx) · [Client.PutCtx](#client-putctx) · [DeleteCtx](#deletectx) · [GetCtx](#getctx) · [HeadCtx](#headctx) · [OptionsCtx](#optionsctx) · [PatchCtx](#patchctx) · [PostCtx](#postctx) · [PutCtx](#putctx) |
| **Retry** | [RetryBackoff](#retrybackoff) · [RetryCondition](#retrycondition) · [RetryCount](#retrycount) · [RetryFixedInterval](#retryfixedinterval) · [RetryHook](#retryhook) · [RetryInterval](#retryinterval) |
| **Retry (Client)** | [Retry](#retry) |
| **Upload Options** | [File](#file) · [FileBytes](#filebytes) · [FileReader](#filereader) · [Files](#files) · [UploadCallback](#uploadcallback) · [UploadCallbackWithInterval](#uploadcallbackwithinterval) · [UploadProgress](#uploadprogress) |
| **Advanced** | [TLSFingerprint](#tlsfingerprint) · [TLSFingerprintAndroid](#tlsfingerprintandroid) · [TLSFingerprintChrome](#tlsfingerprintchrome) · [TLSFingerprintEdge](#tlsfingerprintedge) · [TLSFingerprintFirefox](#tlsfingerprintfirefox) · [TLSFingerprintIOS](#tlsfingerprintios) · [TLSFingerprintRandomized](#tlsfingerprintrandomized) · [TLSFingerprintSafari](#tlsfingerprintsafari) |


## Auth {#auth-2}

### Auth {#auth}

Auth sets the Authorization header using a scheme and token.

```go
// Apply to all requests
c := httpclient.New(httpclient.Auth("Token", "abc123"))
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/headers")
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     Authorization => "Token abc123" #string
//   }
// }

// Apply to a single request
res, _ = httpclient.Get[map[string]any](c, "https://httpbin.org/headers", httpclient.Auth("Token", "abc123"))
httpclient.Dump(res) // dumps map[string]any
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
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/headers")
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     Authorization => "Basic dXNlcjpwYXNz" #string
//   }
// }

// Apply to a single request
res, _ = httpclient.Get[map[string]any](c, "https://httpbin.org/headers", httpclient.Basic("user", "pass"))
httpclient.Dump(res) // dumps map[string]any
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
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/headers")
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     Authorization => "Bearer token" #string
//   }
// }

// Apply to a single request
res, _ = httpclient.Get[map[string]any](c, "https://httpbin.org/headers", httpclient.Bearer("token"))
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     Authorization => "Bearer token" #string
//   }
// }
```

## Browser Profiles {#browser-profiles}

### AsChrome {#aschrome}

AsChrome applies the Chrome browser profile (headers including User-Agent, TLS, and HTTP/2 behavior).

```go
_ = httpclient.New(httpclient.AsChrome())
```

### AsFirefox {#asfirefox}

AsFirefox applies the Firefox browser profile (headers including User-Agent, TLS, and HTTP/2 behavior).

```go
c := httpclient.New(httpclient.AsFirefox())
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/headers")
httpclient.Dump(res) // dumps map[string]any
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

New creates a client with opinionated defaults and optional overrides.

```go
var buf bytes.Buffer
_ = httpclient.New(httpclient.
	BaseURL("https://httpbin.org").
	Timeout(5*time.Second).
	Header("X-Trace", "1").
	Header("Accept", "application/json").
	Transport(http.RoundTripper(http.DefaultTransport)).
	Middleware(func(_ *req.Client, r *req.Request) error {
		r.SetHeader("X-Middleware", "1")
		return nil
	}).
	ErrorMapper(func(resp *req.Response) error {
		return fmt.Errorf("status %d", resp.StatusCode)
	}).
	DumpAll().
	DumpEachRequest().
	DumpEachRequestTo(&buf).
	Retry(func(rc *req.Client) {
		rc.SetCommonRetryCount(2)
	}).
	RetryCount(2).
	RetryFixedInterval(200*time.Millisecond).
	RetryBackoff(100*time.Millisecond, 2*time.Second).
	RetryInterval(func(_ *req.Response, attempt int) time.Duration {
		return time.Duration(attempt) * 100 * time.Millisecond
	}).
	RetryCondition(func(resp *req.Response, _ error) bool {
		return resp != nil && resp.StatusCode == 503
	}).
	RetryHook(func(_ *req.Response, _ error) {}),
)
```

## Client Options {#client-options-2}

### BaseURL {#baseurl}

BaseURL sets a base URL on the client.

```go
c := httpclient.New(httpclient.BaseURL("https://httpbin.org"))
res, _ := httpclient.Get[map[string]any](c, "/uuid")
httpclient.Dump(res) // dumps map[string]any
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
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/cookies")
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   cookies => #map[string]interface {} {
//     session => "abc123" #string
//   }
// }
```

### ErrorMapper {#errormapper}

ErrorMapper sets a custom error mapper for non-2xx responses.

```go
c := httpclient.New(httpclient.ErrorMapper(func(resp *req.Response) error {
	return fmt.Errorf("status %d", resp.StatusCode)
}))
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/status/500")
httpclient.Dump(res) // dumps map[string]any
// map[string]interface {}(nil)
```

### Middleware {#middleware}

Middleware adds request middleware to the client.

```go
c := httpclient.New(httpclient.Middleware(func(_ *req.Client, r *req.Request) error {
	r.SetHeader("X-Trace", "1")
	return nil
}))
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/headers")
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     X-Trace => "1" #string
//   }
// }
```

### Proxy {#proxy}

Proxy sets a proxy URL for the client.

```go
c := httpclient.New(httpclient.Proxy("http://localhost:8080"))
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/get")
httpclient.Dump(res) // dumps map[string]any
// map[string]interface {}(nil)
```

### ProxyFunc {#proxyfunc}

ProxyFunc sets a proxy function for the client.

```go
c := httpclient.New(httpclient.ProxyFunc(http.ProxyFromEnvironment))
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/uuid")
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }
```

### Redirect {#redirect}

Redirect sets the redirect policy for the client.

```go
c := httpclient.New(httpclient.Redirect(req.NoRedirectPolicy()))
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/redirect/1")
httpclient.Dump(res) // dumps map[string]any
// map[string]interface {}(nil)
```

### Transport {#transport}

Transport wraps the underlying transport with a custom RoundTripper.

```go
c := httpclient.New(httpclient.Transport(http.RoundTripper(http.DefaultTransport)))
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/uuid")
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }
```

## Debugging {#debugging}

### Dump {#dump}

Dump prints values using the bundled godump formatter.

```go
res, _ := httpclient.Get[map[string]any](httpclient.Default(), "https://httpbin.org/uuid")
httpclient.Dump(res)
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }
```

### DumpAll {#dumpall}

DumpAll enables req's client-level dump output for all requests.

```go
c := httpclient.New(httpclient.DumpAll())
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/uuid")
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }
```

### DumpEachRequest {#dumpeachrequest}

DumpEachRequest enables request-level dumps for each request on the client.

```go
c := httpclient.New(httpclient.DumpEachRequest())
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/uuid")
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }
```

### DumpEachRequestTo {#dumpeachrequestto}

DumpEachRequestTo enables request-level dumps for each request and writes them to the provided output.

```go
var buf bytes.Buffer
c := httpclient.New(httpclient.DumpEachRequestTo(&buf))
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/uuid")
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }
_ = buf.String()
```

### DumpTo {#dumpto}

DumpTo enables req's request-level dump output to a writer.

```go
var buf bytes.Buffer
c := httpclient.New()
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/uuid", httpclient.DumpTo(&buf))
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }
```

### DumpToFile {#dumptofile}

DumpToFile enables req's request-level dump output to a file path.

```go
c := httpclient.New()
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/uuid", httpclient.DumpToFile("httpclient.dump"))
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }
```

### EnableDump {#enabledump}

EnableDump enables req's request-level dump output.

```go
c := httpclient.New()
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/uuid", httpclient.EnableDump())
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }
```

### Trace {#trace}

Trace enables req's request-level trace output.

```go
c := httpclient.New()
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/uuid", httpclient.Trace())
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }
```

### TraceAll {#traceall}

TraceAll enables req's client-level trace output for all requests.

```go
c := httpclient.New(httpclient.TraceAll())
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/uuid")
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }
```

## Download Options {#download-options}

### OutputFile {#outputfile}

OutputFile streams the response body to a file path.

```go
c := httpclient.New()
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/bytes/1024", httpclient.OutputFile("/tmp/file.bin"))
httpclient.Dump(res) // dumps map[string]any
// map[string]interface {}(nil)
```

## Errors {#errors}

### HTTPError.Error {#httperror-error}

Error returns a short, human-friendly summary of the HTTP error.

```go
type User struct {
	Name string `json:"name"`
}

c := httpclient.New()
res, err := httpclient.Get[map[string]any](c, "https://httpbin.org/status/404")
httpclient.Dump(res) // dumps map[string]any
// map[string]interface {}(nil)
var httpErr *httpclient.HTTPError
if errors.As(err, &httpErr) {
	_ = httpErr.StatusCode
}
```

## Other {#other}

### OptionBuilder.DumpToFile {#optionbuilder-dumptofile}

DumpToFile configures file output for one request and releases the file after each write.

### dumpFileWriter.Write {#dumpfilewriter-write}

Write closes the file after each chunk because a caller may read a streamed response later.

## Request Composition {#request-composition}

### Body {#body}

Body sets the request body and infers JSON for structs and maps.

```go
type Payload struct {
	Name string `json:"name"`
}

c := httpclient.New()
res, _ := httpclient.Post[any, map[string]any](c, "https://httpbin.org/post", nil, httpclient.Body(Payload{Name: "Ana"}))
httpclient.Dump(res) // dumps map[string]any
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
res, _ := httpclient.Post[any, map[string]any](c, "https://httpbin.org/post", nil, httpclient.Form(map[string]string{
	"name": "alice",
}))
httpclient.Dump(res) // dumps map[string]any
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
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/headers")
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     X-Trace => "1" #string
//   }
// }

// Apply to a single request
res, _ = httpclient.Get[map[string]any](c, "https://httpbin.org/headers", httpclient.Header("X-Trace", "1"))
httpclient.Dump(res) // dumps map[string]any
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
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/headers")
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     Accept => "application/json" #string
//     X-Trace => "1" #string
//   }
// }

// Apply to a single request
res, _ = httpclient.Get[map[string]any](c, "https://httpbin.org/headers", httpclient.Headers(map[string]string{
	"X-Trace": "1",
	"Accept":  "application/json",
}))
httpclient.Dump(res) // dumps map[string]any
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
res, _ := httpclient.Post[any, map[string]any](c, "https://httpbin.org/post", nil, httpclient.JSON(Payload{Name: "Ana"}))
httpclient.Dump(res) // dumps map[string]any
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
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/anything/{id}", httpclient.Path("id", 42))
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   url => "https://httpbin.org/anything/42" #string
// }
```

### Paths {#paths}

Paths sets multiple path parameters from a map.

```go
c := httpclient.New()
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/anything/{org}/users/{id}", httpclient.Paths(map[string]any{
	"org": "goforj",
	"id":  7,
}))
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   url => "https://httpbin.org/anything/goforj/users/7" #string
// }
```

### Queries {#queries}

Queries sets query parameters from a map.

```go
c := httpclient.New()
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/get", httpclient.Queries(map[string]string{
	"q":  "search",
	"ok": "1",
}))
httpclient.Dump(res) // dumps map[string]any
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
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/get", httpclient.Query("q", "search"))
httpclient.Dump(res) // dumps map[string]any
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
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/headers")
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     User-Agent => "my-app/1.0" #string
//   }
// }

// Apply to a single request
res, _ = httpclient.Get[map[string]any](c, "https://httpbin.org/headers", httpclient.UserAgent("my-app/1.0"))
httpclient.Dump(res) // dumps map[string]any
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
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/get", httpclient.Before(func(r *req.Request) {
	r.EnableDump()
}))
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   url => "https://httpbin.org/get" #string
// }
```

### Timeout {#timeout}

Timeout sets a per-request timeout using context cancellation.

```go
// Apply to all requests
c := httpclient.New(httpclient.Timeout(2 * time.Second))
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/delay/2")
httpclient.Dump(res) // dumps map[string]any
// map[string]interface {}(nil)

// Apply to a single request
res, _ = httpclient.Get[map[string]any](c, "https://httpbin.org/delay/2", httpclient.Timeout(2*time.Second))
httpclient.Dump(res) // dumps map[string]any
// map[string]interface {}(nil)
```

## Requests {#requests}

### Client.Delete {#client-delete}

Delete issues a DELETE request and decodes its response.

```go
type DeleteResponse struct { URL string `json:"url"` }

c := httpclient.New()
res, err := c.Delete[DeleteResponse]("https://httpbin.org/delete")
if err != nil {
	return
}
fmt.Println(res.URL)
// https://httpbin.org/delete
```

### Client.Get {#client-get}

Get issues a GET request and decodes its response.

```go
type GetResponse struct {
	URL string `json:"url"`
}

c := httpclient.New()
res, err := c.Get[GetResponse]("https://httpbin.org/get")
fmt.Println(err == nil, res.URL)
// true https://httpbin.org/get
```

### Client.Head {#client-head}

Head issues a HEAD request and decodes its response using the established response contract.

```go
c := httpclient.New()
_, err := c.Head[[]byte]("https://httpbin.org/get")
fmt.Println(err == nil)
// true
```

### Client.Options {#client-options}

Options issues an OPTIONS request and decodes its response.

```go
c := httpclient.New()
_, err := c.Options[[]byte]("https://httpbin.org/get")
fmt.Println(err == nil)
// true
```

### Client.Patch {#client-patch}

Patch issues a PATCH request and decodes its response.

```go
type UpdateUser struct { Name string `json:"name"` }
type UpdateUserResponse struct { JSON UpdateUser `json:"json"` }

c := httpclient.New()
res, err := c.Patch[UpdateUserResponse]("https://httpbin.org/patch", UpdateUser{Name: "Ana"})
if err != nil {
	return
}
fmt.Println(res.JSON.Name)
// Ana
```

### Client.Post {#client-post}

Post issues a POST request and decodes its response.

```go
type CreateUser struct { Name string `json:"name"` }
type CreateUserResponse struct { JSON CreateUser `json:"json"` }

c := httpclient.New()
res, err := c.Post[CreateUserResponse]("https://httpbin.org/post", CreateUser{Name: "Ana"})
if err != nil {
	return
}
fmt.Println(res.JSON.Name)
// Ana
```

### Client.Put {#client-put}

Put issues a PUT request and decodes its response.

```go
type UpdateUser struct { Name string `json:"name"` }
type UpdateUserResponse struct { JSON UpdateUser `json:"json"` }

c := httpclient.New()
res, err := c.Put[UpdateUserResponse]("https://httpbin.org/put", UpdateUser{Name: "Ana"})
if err != nil {
	return
}
fmt.Println(res.JSON.Name)
// Ana
```

### Delete {#delete}

Delete issues a DELETE request using the provided client.
It remains available for compatibility; new code can use Client.Delete.

```go
type DeleteResponse struct {
	URL string `json:"url"`
}

c := httpclient.New()
res, err := httpclient.Delete[DeleteResponse](c, "https://httpbin.org/delete")
if err != nil {
	return
}
httpclient.Dump(res) // dumps DeleteResponse
// #DeleteResponse {
//   URL => "https://httpbin.org/delete" #string
// }
```

### Do {#do}

Do executes a pre-configured req request and returns the decoded body and response.
This is the low-level escape hatch when you need full req control.

```go
r := req.C().R().SetHeader("X-Trace", "1")
r.SetURL("https://httpbin.org/headers")
r.Method = http.MethodGet

res, rawResp, err := httpclient.Do[map[string]any](r)
if err != nil {
	return
}
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   headers => #map[string]interface {} {
//     X-Trace => "1" #string
//   }
// }
println(rawResp.StatusCode)
```

### Get {#get}

Get issues a GET request using the provided client.
It remains available for compatibility; new code can use Client.Get.

_Example: bind to a struct_

```go
type GetResponse struct {
	URL string `json:"url"`
}

c := httpclient.New()
res, _ := httpclient.Get[GetResponse](c, "https://httpbin.org/get")
httpclient.Dump(res)
// #GetResponse {
//   URL => "https://httpbin.org/get" #string
// }
```

_Example: bind to a string body_

```go
resString, _ := httpclient.Get[string](c, "https://httpbin.org/uuid")
println(resString) // dumps string
// {
//   "uuid": "becbda6d-9950-4966-ae23-0369617ba065"
// }
```

### Head {#head}

Head issues a HEAD request using the provided client.
It remains available for compatibility; new code can use Client.Head.

```go
c := httpclient.New()
_, err := httpclient.Head[string](c, "https://httpbin.org/get")
if err != nil {
	return
}
```

### Options {#options}

Options issues an OPTIONS request using the provided client.
It remains available for compatibility; new code can use Client.Options.

```go
c := httpclient.New()
_, err := httpclient.Options[string](c, "https://httpbin.org/get")
if err != nil {
	return
}
```

### Patch {#patch}

Patch issues a PATCH request using the provided client.
It remains available for compatibility; new code can use Client.Patch.

```go
type UpdateUser struct {
	Name string `json:"name"`
}
type UpdateUserResponse struct {
	JSON UpdateUser `json:"json"`
}

c := httpclient.New()
res, err := httpclient.Patch[UpdateUser, UpdateUserResponse](c, "https://httpbin.org/patch", UpdateUser{Name: "Ana"})
if err != nil {
	return
}
httpclient.Dump(res) // dumps UpdateUserResponse
// #UpdateUserResponse {
//   JSON => #UpdateUser {
//     Name => "Ana" #string
//   }
// }
```

### Post {#post}

Post issues a POST request using the provided client.
It remains available for compatibility; new code can use Client.Post.

```go
type CreateUser struct {
	Name string `json:"name"`
}
type CreateUserResponse struct {
	JSON CreateUser `json:"json"`
}

c := httpclient.New()
res, err := httpclient.Post[CreateUser, CreateUserResponse](c, "https://httpbin.org/post", CreateUser{Name: "Ana"})
if err != nil {
	return
}
httpclient.Dump(res) // dumps CreateUserResponse
// #CreateUserResponse {
//   JSON => #CreateUser {
//     Name => "Ana" #string
//   }
// }
```

### Put {#put}

Put issues a PUT request using the provided client.
It remains available for compatibility; new code can use Client.Put.

```go
type UpdateUser struct {
	Name string `json:"name"`
}
type UpdateUserResponse struct {
	JSON UpdateUser `json:"json"`
}

c := httpclient.New()
res, err := httpclient.Put[UpdateUser, UpdateUserResponse](c, "https://httpbin.org/put", UpdateUser{Name: "Ana"})
if err != nil {
	return
}
httpclient.Dump(res) // dumps UpdateUserResponse
// #UpdateUserResponse {
//   JSON => #UpdateUser {
//     Name => "Ana" #string
//   }
// }
```

## Requests (Context) {#requests-(context)}

### Client.DeleteCtx {#client-deletectx}

DeleteCtx issues a context-aware DELETE request and decodes its response.

```go
type DeleteResponse struct {
	URL string `json:"url"`
}
ctx := context.Background()
c := httpclient.New()
res, err := c.DeleteCtx[DeleteResponse](ctx, "https://httpbin.org/delete")
if err != nil {
	return
}
fmt.Println(res.URL)
// https://httpbin.org/delete
```

### Client.GetCtx {#client-getctx}

GetCtx issues a context-aware GET request and decodes its response.

```go
type GetResponse struct {
	URL string `json:"url"`
}
ctx := context.Background()
c := httpclient.New()
res, err := c.GetCtx[GetResponse](ctx, "https://httpbin.org/get")
fmt.Println(err == nil, res.URL)
// true https://httpbin.org/get
```

### Client.HeadCtx {#client-headctx}

HeadCtx issues a context-aware HEAD request and decodes its response using the established response contract.

```go
ctx := context.Background()
c := httpclient.New()
_, err := c.HeadCtx[[]byte](ctx, "https://httpbin.org/get")
fmt.Println(err == nil)
// true
```

### Client.OptionsCtx {#client-optionsctx}

OptionsCtx issues a context-aware OPTIONS request and decodes its response.

```go
ctx := context.Background()
c := httpclient.New()
_, err := c.OptionsCtx[[]byte](ctx, "https://httpbin.org/get")
fmt.Println(err == nil)
// true
```

### Client.PatchCtx {#client-patchctx}

PatchCtx issues a context-aware PATCH request and decodes its response.

```go
type UpdateUser struct { Name string `json:"name"` }
type UpdateUserResponse struct { JSON UpdateUser `json:"json"` }
ctx := context.Background()
c := httpclient.New()
res, err := c.PatchCtx[UpdateUserResponse](ctx, "https://httpbin.org/patch", UpdateUser{Name: "Ana"})
if err != nil {
	return
}
fmt.Println(res.JSON.Name)
// Ana
```

### Client.PostCtx {#client-postctx}

PostCtx issues a context-aware POST request and decodes its response.

```go
type CreateUser struct { Name string `json:"name"` }
type CreateUserResponse struct { JSON CreateUser `json:"json"` }
ctx := context.Background()
c := httpclient.New()
res, err := c.PostCtx[CreateUserResponse](ctx, "https://httpbin.org/post", CreateUser{Name: "Ana"})
if err != nil {
	return
}
fmt.Println(res.JSON.Name)
// Ana
```

### Client.PutCtx {#client-putctx}

PutCtx issues a context-aware PUT request and decodes its response.

```go
type UpdateUser struct { Name string `json:"name"` }
type UpdateUserResponse struct { JSON UpdateUser `json:"json"` }
ctx := context.Background()
c := httpclient.New()
res, err := c.PutCtx[UpdateUserResponse](ctx, "https://httpbin.org/put", UpdateUser{Name: "Ana"})
if err != nil {
	return
}
fmt.Println(res.JSON.Name)
// Ana
```

### DeleteCtx {#deletectx}

DeleteCtx issues a DELETE request using the provided client and context.
It remains available for compatibility; new code can use Client.DeleteCtx.

```go
type DeleteResponse struct {
	URL string `json:"url"`
}

ctx := context.Background()
c := httpclient.New()
res, err := httpclient.DeleteCtx[DeleteResponse](c, ctx, "https://httpbin.org/delete")
if err != nil {
	return
}
httpclient.Dump(res) // dumps DeleteResponse
// #DeleteResponse {
//   URL => "https://httpbin.org/delete" #string
// }
```

### GetCtx {#getctx}

GetCtx issues a GET request using the provided client and context.
It remains available for compatibility; new code can use Client.GetCtx.

```go
type GetResponse struct {
	URL string `json:"url"`
}

ctx := context.Background()
c := httpclient.New()
res, err := httpclient.GetCtx[GetResponse](c, ctx, "https://httpbin.org/get")
if err != nil {
	return
}
httpclient.Dump(res) // dumps GetResponse
// #GetResponse {
//   URL => "https://httpbin.org/get" #string
// }
```

### HeadCtx {#headctx}

HeadCtx issues a HEAD request using the provided client and context.
It remains available for compatibility; new code can use Client.HeadCtx.

```go
ctx := context.Background()
c := httpclient.New()
_, err := httpclient.HeadCtx[string](c, ctx, "https://httpbin.org/get")
if err != nil {
	return
}
```

### OptionsCtx {#optionsctx}

OptionsCtx issues an OPTIONS request using the provided client and context.
It remains available for compatibility; new code can use Client.OptionsCtx.

```go
ctx := context.Background()
c := httpclient.New()
_, err := httpclient.OptionsCtx[string](c, ctx, "https://httpbin.org/get")
if err != nil {
	return
}
```

### PatchCtx {#patchctx}

PatchCtx issues a PATCH request using the provided client and context.
It remains available for compatibility; new code can use Client.PatchCtx.

```go
type UpdateUser struct {
	Name string `json:"name"`
}
type UpdateUserResponse struct {
	JSON UpdateUser `json:"json"`
}

ctx := context.Background()
c := httpclient.New()
res, err := httpclient.PatchCtx[UpdateUser, UpdateUserResponse](c, ctx, "https://httpbin.org/patch", UpdateUser{Name: "Ana"})
if err != nil {
	return
}
httpclient.Dump(res) // dumps UpdateUserResponse
// #UpdateUserResponse {
//   JSON => #UpdateUser {
//     Name => "Ana" #string
//   }
// }
```

### PostCtx {#postctx}

PostCtx issues a POST request using the provided client and context.
It remains available for compatibility; new code can use Client.PostCtx.

```go
type CreateUser struct {
	Name string `json:"name"`
}
type CreateUserResponse struct {
	JSON CreateUser `json:"json"`
}

ctx := context.Background()
c := httpclient.New()
res, err := httpclient.PostCtx[CreateUser, CreateUserResponse](c, ctx, "https://httpbin.org/post", CreateUser{Name: "Ana"})
if err != nil {
	return
}
httpclient.Dump(res) // dumps CreateUserResponse
// #CreateUserResponse {
//   JSON => #CreateUser {
//     Name => "Ana" #string
//   }
// }
```

### PutCtx {#putctx}

PutCtx issues a PUT request using the provided client and context.
It remains available for compatibility; new code can use Client.PutCtx.

```go
type UpdateUser struct {
	Name string `json:"name"`
}
type UpdateUserResponse struct {
	JSON UpdateUser `json:"json"`
}

ctx := context.Background()
c := httpclient.New()
res, err := httpclient.PutCtx[UpdateUser, UpdateUserResponse](c, ctx, "https://httpbin.org/put", UpdateUser{Name: "Ana"})
if err != nil {
	return
}
httpclient.Dump(res) // dumps UpdateUserResponse
// #UpdateUserResponse {
//   JSON => #UpdateUser {
//     Name => "Ana" #string
//   }
// }
```

## Retry {#retry-2}

### RetryBackoff {#retrybackoff}

RetryBackoff sets a capped exponential backoff retry interval for a request.
Overrides the req default interval (fixed 100ms) with jittered backoff.

```go
// Apply to all requests
c := httpclient.New(httpclient.RetryBackoff(100*time.Millisecond, 2*time.Second))
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/uuid")
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }

// Apply to a single request
res, _ = httpclient.Get[map[string]any](c, "https://httpbin.org/uuid", httpclient.RetryBackoff(100*time.Millisecond, 2*time.Second))
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }
```

### RetryCondition {#retrycondition}

RetryCondition sets the retry condition for a request.
Overrides the default behavior (retry only when a request error occurs).

```go
// Apply to all requests
c := httpclient.New(httpclient.RetryCondition(func(resp *req.Response, _ error) bool {
	return resp != nil && resp.StatusCode == 503
}))
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/status/503")
httpclient.Dump(res) // dumps map[string]any
// map[string]interface {}(nil)

// Apply to a single request
res, _ = httpclient.Get[map[string]any](c, "https://httpbin.org/status/503", httpclient.RetryCondition(func(resp *req.Response, _ error) bool {
	return resp != nil && resp.StatusCode == 503
}))
httpclient.Dump(res) // dumps map[string]any
// map[string]interface {}(nil)
```

### RetryCount {#retrycount}

RetryCount enables retry for a request and sets the maximum retry count.
Default behavior from req: retries are disabled (count = 0). When enabled,
retries happen only on request errors unless RetryCondition is set, and the
default interval is a fixed 100ms between attempts.

```go
// Apply to all requests
c := httpclient.New(httpclient.RetryCount(2))
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/uuid")
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }

// Apply to a single request
res, _ = httpclient.Get[map[string]any](c, "https://httpbin.org/uuid", httpclient.RetryCount(2))
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }
```

### RetryFixedInterval {#retryfixedinterval}

RetryFixedInterval sets a fixed retry interval for a request.
Overrides the req default interval (fixed 100ms).

```go
// Apply to all requests
c := httpclient.New(httpclient.RetryFixedInterval(200 * time.Millisecond))
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/uuid")
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }

// Apply to a single request
res, _ = httpclient.Get[map[string]any](c, "https://httpbin.org/uuid", httpclient.RetryFixedInterval(200*time.Millisecond))
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }
```

### RetryHook {#retryhook}

RetryHook registers a retry hook for a request.
Runs before each retry attempt; no hooks are configured by default.

```go
// Apply to all requests
c := httpclient.New(httpclient.RetryHook(func(_ *req.Response, _ error) {}))
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/uuid")
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }

// Apply to a single request
res, _ = httpclient.Get[map[string]any](c, "https://httpbin.org/uuid", httpclient.RetryHook(func(_ *req.Response, _ error) {}))
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }
```

### RetryInterval {#retryinterval}

RetryInterval sets a custom retry interval function for a request.
Overrides the req default interval (fixed 100ms).

```go
// Apply to all requests
c := httpclient.New(httpclient.RetryInterval(func(_ *req.Response, attempt int) time.Duration {
	return time.Duration(attempt) * 100 * time.Millisecond
}))
res, _ := httpclient.Get[map[string]any](c, "https://httpbin.org/uuid")
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }

// Apply to a single request
res, _ = httpclient.Get[map[string]any](c, "https://httpbin.org/uuid", httpclient.RetryInterval(func(_ *req.Response, attempt int) time.Duration {
	return time.Duration(attempt) * 100 * time.Millisecond
}))
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   uuid => "<uuid>" #string
// }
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
c := httpclient.New()
res, _ := httpclient.Post[any, map[string]any](c, "https://httpbin.org/post", nil, httpclient.File("file", "/tmp/report.txt"))
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   files => #map[string]interface {} {
//     file => "hello" #string
//   }
// }
```

### FileBytes {#filebytes}

FileBytes attaches a file from bytes as multipart form data.

```go
c := httpclient.New()
res, _ := httpclient.Post[any, map[string]any](c, "https://httpbin.org/post", nil, httpclient.FileBytes("file", "report.txt", []byte("hello")))
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   files => #map[string]interface {} {
//     file => "hello" #string
//   }
// }
```

### FileReader {#filereader}

FileReader attaches a file from a reader as multipart form data.

```go
c := httpclient.New()
res, _ := httpclient.Post[any, map[string]any](c, "https://httpbin.org/post", nil, httpclient.FileReader("file", "report.txt", strings.NewReader("hello")))
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   files => #map[string]interface {} {
//     file => "hello" #string
//   }
// }
```

### Files {#files}

Files attaches multiple files from disk as multipart form data.

```go
c := httpclient.New()
res, _ := httpclient.Post[any, map[string]any](c, "https://httpbin.org/post", nil, httpclient.Files(map[string]string{
	"fileA": "/tmp/a.txt",
	"fileB": "/tmp/b.txt",
}))
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   files => #map[string]interface {} {
//     fileA => "hello" #string
//     fileB => "world" #string
//   }
// }
```

### UploadCallback {#uploadcallback}

UploadCallback registers a callback for upload progress.

```go
c := httpclient.New()
res, _ := httpclient.Post[any, map[string]any](c, "https://httpbin.org/post", nil,
	httpclient.File("file", "/tmp/report.bin"),
	httpclient.UploadCallback(func(info req.UploadInfo) {
		percent := float64(info.UploadedSize) / float64(info.FileSize) * 100
		fmt.Printf("\rprogress: %.1f%%", percent)
		if info.FileSize > 0 && info.UploadedSize >= info.FileSize {
			fmt.Print("\n")
		}
	}),
)
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   files => #map[string]interface {} {
//     file => "<file>" #string
//   }
// }
```

### UploadCallbackWithInterval {#uploadcallbackwithinterval}

UploadCallbackWithInterval registers a callback for upload progress with a minimum interval.

```go
c := httpclient.New()
res, _ := httpclient.Post[any, map[string]any](c, "https://httpbin.org/post", nil,
	httpclient.File("file", "/tmp/report.bin"),
	httpclient.UploadCallbackWithInterval(func(info req.UploadInfo) {
		percent := float64(info.UploadedSize) / float64(info.FileSize) * 100
		fmt.Printf("\rprogress: %.1f%% (%.0f bytes)", percent, float64(info.UploadedSize))
		if info.FileSize > 0 && info.UploadedSize >= info.FileSize {
			fmt.Print("\n")
		}
	}, 200*time.Millisecond),
)
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   files => #map[string]interface {} {
//     file => "<file>" #string
//   }
// }
```

### UploadProgress {#uploadprogress}

UploadProgress enables a default progress spinner and bar for uploads.

```go
c := httpclient.New()
res, _ := httpclient.Post[any, map[string]any](c, "https://httpbin.org/post", nil,
	httpclient.File("file", "/tmp/report.bin"),
	httpclient.UploadProgress(),
)
httpclient.Dump(res) // dumps map[string]any
// #map[string]interface {} {
//   files => #map[string]interface {} {
//     file => "<file>" #string
//   }
// }
```

## Advanced {#advanced}

### TLSFingerprint {#tlsfingerprint}

TLSFingerprint applies a TLS fingerprint preset.

```go
_ = httpclient.New(httpclient.TLSFingerprint(httpclient.TLSFingerprintChromeKind))
```

### TLSFingerprintAndroid {#tlsfingerprintandroid}

TLSFingerprintAndroid applies the Android TLS fingerprint preset.

```go
_ = httpclient.New(httpclient.TLSFingerprintAndroid())
```

### TLSFingerprintChrome {#tlsfingerprintchrome}

TLSFingerprintChrome applies the Chrome TLS fingerprint preset.

```go
_ = httpclient.New(httpclient.TLSFingerprintChrome())
```

### TLSFingerprintEdge {#tlsfingerprintedge}

TLSFingerprintEdge applies the Edge TLS fingerprint preset.

```go
_ = httpclient.New(httpclient.TLSFingerprintEdge())
```

### TLSFingerprintFirefox {#tlsfingerprintfirefox}

TLSFingerprintFirefox applies the Firefox TLS fingerprint preset.

```go
_ = httpclient.New(httpclient.TLSFingerprintFirefox())
```

### TLSFingerprintIOS {#tlsfingerprintios}

TLSFingerprintIOS applies the iOS TLS fingerprint preset.

```go
_ = httpclient.New(httpclient.TLSFingerprintIOS())
```

### TLSFingerprintRandomized {#tlsfingerprintrandomized}

TLSFingerprintRandomized applies a randomized TLS fingerprint preset.

```go
_ = httpclient.New(httpclient.TLSFingerprintRandomized())
```

### TLSFingerprintSafari {#tlsfingerprintsafari}

TLSFingerprintSafari applies the Safari TLS fingerprint preset.

```go
_ = httpclient.New(httpclient.TLSFingerprintSafari())
```
<!-- api:embed:end -->
