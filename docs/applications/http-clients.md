---
title: HTTP Client
description: Build outbound HTTP clients in GoForj Apps with explicit construction, diagnostics, and safe dump behavior.
---

# HTTP Client {#http-clients}

Outbound HTTP clients call services outside your App.

Use `httpclient` when application code needs typed responses, retries, or diagnostics around outbound HTTP calls. Configure one client in a provider, then inject an application-owned billing client into services.

GoForj v0.50.0 adopts [httpclient v0.5.0](https://github.com/goforj/httpclient/tree/v0.5.0), which uses `net/http` and requires Go 1.27 or newer. If your Project needs the dependency, run `go get goforj.dev/httpclient@v0.5.0` from its root. Existing v0.4.0 callers must move constructor and request options onto client methods. Follow the [v0.4 migration guide](https://github.com/goforj/httpclient/blob/v0.5.0/docs/migration/from-v0.4.md) before updating the pin.

## Where Clients Live

Keep outbound clients in application-owned packages:

```text
internal/billing
internal/notifications
internal/search
```

Construct clients through providers and inject them into services. Do not hide outbound clients behind package globals.

## Client Shape

Create `internal/billing/client.go` as a small typed boundary around `httpclient.Client`:

<!-- go-example: illustrative-fragment -->
```go
package billing

import (
	"context"
	"net/url"

	"goforj.dev/httpclient"
)

// Invoice is the billing response used by application services.
type Invoice struct {
	ID     string `json:"id"`
	Status string `json:"status"`
}

// Client owns outbound calls to the billing service.
type Client struct {
	http *httpclient.Client
}

// NewClient constructs a billing client for one configured endpoint.
func NewClient(baseURL string) *Client {
	return &Client{
		http: httpclient.New().
			BaseURL(baseURL).
			UserAgent("my-app/1.0"),
	}
}

// FindInvoice returns one invoice while preserving caller cancellation.
func (c *Client) FindInvoice(ctx context.Context, id string) (Invoice, error) {
	return c.http.Get[Invoice](ctx, "/api/v1/invoices/"+url.PathEscape(id))
}
```

## Configure and Provide the Client

Keep environment lookup at the App composition boundary. Add a focused provider to `app/wire/inject_services_app.go`:

<!-- go-example: illustrative-fragment -->
```go
// provideBillingClient resolves required endpoint configuration when a reachable service needs it.
func provideBillingClient() (*billing.Client, error) {
	baseURL := strings.TrimSpace(os.Getenv("BILLING_API_URL"))
	if baseURL == "" {
		return nil, errors.New("BILLING_API_URL is required")
	}
	return billing.NewClient(baseURL), nil
}

var appSet = wire.NewSet(
	// existing App providers...
	provideBillingClient,
	billing.NewService,
)
```

This is a composition fragment: add the `errors`, `os`, `strings`, and application package imports to the existing file. To make the provider reachable, inject `*billing.Service` into a controller constructor registered in `app/wire/inject_http_controllers_app.go`, or into a command registered in its matching Wire set. Wire evaluates providers only when something in the built graph depends on their result. Configure the endpoint through the runtime environment:

```dotenv
BILLING_API_URL=https://billing.internal
```

The application service receives the typed client rather than constructing HTTP dependencies inside a request or job:

<!-- go-example: illustrative-fragment -->
```go
type Service struct {
	billing *Client
}

// NewService constructs the billing application service.
func NewService(billing *Client) *Service {
	return &Service{billing: billing}
}

// FindInvoice delegates one outbound lookup through the typed billing boundary.
func (s *Service) FindInvoice(ctx context.Context, id string) (Invoice, error) {
	return s.billing.FindInvoice(ctx, id)
}
```

## Make the Service Reachable

An entry point must consume the service before Wire includes its providers. For an HTTP app, inject it into a controller:

<!-- go-example: illustrative-fragment -->
```go
// internal/invoices/controller.go
type Controller struct {
	billing *billing.Service
}

// NewController constructs the invoice HTTP controller.
func NewController(billing *billing.Service) *Controller {
	return &Controller{billing: billing}
}
```

Register that constructor in the HTTP controller set:

<CodeFile path="app/wire/inject_http_controllers_app.go">

<!-- go-example: illustrative-fragment -->
```go
var appHttpControllerSet = wire.NewSet(
	// existing controller providers...
	invoices.NewController,
)
```

</CodeFile>

Now the dependency path is complete:

```text
HTTP routes -> invoices.Controller -> billing.Service -> billing.Client
```

Wire retains every provider in that path. With `BILLING_API_URL` missing, constructing the HTTP runtime returns the provider error before the server starts.

## Test the Boundary

Use `httptest.Server` so the client contract is executable without an external service. Create `internal/billing/client_test.go`:

<!-- go-example: illustrative-fragment -->
```go
package billing

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
)

// TestClientFindInvoice verifies the outbound method, path, and typed response.
func TestClientFindInvoice(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet || r.URL.Path != "/api/v1/invoices/inv-42" {
			t.Errorf("request = %s %s", r.Method, r.URL.Path)
		}
		w.Header().Set("Content-Type", "application/json")
		if _, err := fmt.Fprint(w, `{"id":"inv-42","status":"paid"}`); err != nil {
			t.Errorf("write response: %v", err)
		}
	}))
	defer server.Close()

	invoice, err := NewClient(server.URL).FindInvoice(t.Context(), "inv-42")
	if err != nil {
		t.Fatalf("FindInvoice returned error: %v", err)
	}
	if invoice.ID != "inv-42" || invoice.Status != "paid" {
		t.Fatalf("invoice = %#v", invoice)
	}
}
```

Run:

```bash
go test ./internal/billing
forj build
```

Expected result: the client test passes and `forj build` succeeds. When a registered controller or command depends on `*billing.Service`, a missing `BILLING_API_URL` makes Wire construction fail before that runtime starts; it is not validated merely because the provider appears in `appSet`.

For tests that need to inspect requests or script a sequence of failures and replies, inject [httpclienttest.Transport](/httpclient#testing) when constructing the client.

## Timeouts and Response Metadata

Pass the caller's context to every request. Set a deadline with `context.WithTimeout` to limit the entire operation, including retry delays. The default timeout is ten seconds per attempt. Use `client.Timeout(duration)` to change that limit.

Typed calls return the decoded body and an error for statuses outside 2xx. Use [`client.CaptureResponse(&metadata)`](/httpclient#client-captureresponse) to retain status and headers alongside the decoded result. Give each concurrent request its own `httpclient.ResponseMetadata` destination.

Use [`Client.Send`](/httpclient#client-send) for streaming or to handle every HTTP status yourself. For example, call `client.Header("If-None-Match", etag).Send(ctx, http.MethodGet, path)` and check for `http.StatusNotModified`. Close the returned response body after use.

The default redirect policy follows only same-origin redirects. A change of host, port, or scheme returns the 3xx response from `Send`, or an HTTP error from a typed call. Use `client.Redirect` only when the integration needs a different policy.

## Retries

Use `client.RetryCount(count)` with `RetryBackoff` or `RetryFixedInterval` to retry transport failures for idempotent methods. A custom `RetryCondition` replaces the default policy. Check whether a write is safe to repeat before enabling retries for it.

For 429 and 503 responses, the client honors `Retry-After` within the backoff ceiling and remaining context deadline. If the wait is too long, the client returns the last response. One-shot request streams cannot be replayed. See [Context and Retries](/httpclient#context-and-retries).

## Environment-Enabled Dumps

Starting with httpclient v0.5.0, `HTTP_TRACE` has no effect. Enable diagnostics explicitly for the client or request you want to inspect, using `Trace(&timing)` and `DumpTo(writer)`.

## Request-Scoped Diagnostics

Each configuration method returns a derived client that shares the transport. Add diagnostics to a local client for one billing lookup:

<!-- go-example: illustrative-fragment -->
```go
client := httpclient.New().BaseURL("https://billing.internal")
var timing httpclient.Trace
var dump bytes.Buffer

invoice, err := client.Trace(&timing).DumpTo(&dump).
	Get[Invoice](ctx, "/api/v1/invoices/inv-42")
if err != nil {
	return err
}

fmt.Println(invoice.ID)
// inv-42
log.Print(dump.String())
```

The shared `client` keeps its original settings. `timing` records the last attempt through response headers, with connection timings for the final redirect hop. Give each concurrent call its own trace destination. See [`Client.Trace`](/httpclient#client-trace).

## Capture Dumps

`DumpTo` writes the method, host, escaped path, status, and content headers for each attempt. It omits query strings, credentials in headers, and bodies. The preceding example captures that metadata in `dump`. Use a separate buffer per concurrent call, or a writer that supports concurrent use.

## Output Shape

For a successful billing lookup, the metadata has this form:

```text
> GET billing.internal/api/v1/invoices/inv-42
< 200 OK
< Content-Type: application/json
```

Content headers depend on the response. Each retry can produce another request and response entry. A transport failure records `< request failed`.

## Safety

URL paths and content headers can contain sensitive values. Check them before enabling dumps, and control access to the destination. Use temporary diagnostics for one request when possible. The client does not enable dump output from the environment.

## Next Steps

- [Application Services](/applications/services) explains where outbound calls belong in workflows.
- [Configuration](/getting-started/configuration) explains runtime environment configuration.
- [httpclient](/httpclient) covers the current standalone client.
