---
title: HTTP Tests
description: How to test controllers, route groups, health checks, readiness, and middleware behavior.
---

# HTTP Tests

HTTP tests verify request handling at the controller, route group, or generated server boundary.

Use the smallest boundary that proves the behavior.

## Controller Tests

Test a handler directly with [`webtest.NewContext`](/web#webtest-newcontext) when route registration and middleware are outside the behavior you need to prove. Pass its route pattern and path parameters explicitly.

Register the controller's routes as the App does to exercise route grouping and the body-limit middleware together.

## Route Tests

Send requests through the router to exercise `web.BindValid` and the 16 KiB body limit without starting a server.

::: details Set Up the Registration Route

Start with the [users service](/applications/services#share-the-user-lookup). Add the [registration rules](/applications/requests-validation#choose-the-writable-fields) and the [Store handler](/applications/requests-validation#bind-and-validate).

In `internal/users/service.go`, import `context` and `strings`. Add this method to `Service`.

<!-- go-example: illustrative-fragment -->
```go
// Create returns a sample user without storing an account.
func (*Service) Create(_ context.Context, reg *Registration) (User, error) {
	return User{
		ID:    "user_123",
		Name:  strings.TrimSpace(reg.DisplayName),
		Email: strings.ToLower(reg.Email),
	}, nil
}
```

Validation leaves the submitted values unchanged. The service trims the name and lowercases the email. Returning `User` keeps both passwords out of the response.

This example doesn't save an account. When you add storage, check email availability in the service.

In `internal/users/controller.go`, import `goforj.dev/web/middleware`. Add this line below the GET route in `Routes`.

<!-- go-example: illustrative-fragment -->
```go
web.NewRoute(http.MethodPost, "/users", c.Store, middleware.BodyLimit("16KB")),
```

:::

Create `internal/users/controller_test.go`.

<!-- go-example: illustrative-fragment -->
```go
package users

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"

	"goforj.dev/web"
	"goforj.dev/web/adapter/echoweb"
)

// TestUserRoutes verifies the registered routes and their public response contracts.
func TestUserRoutes(t *testing.T) {
	adapter := echoweb.New()
	controller := NewController(NewService())
	group := web.NewRouteGroup("/api/v1", controller.Routes())
	if err := web.RegisterRoutes(adapter.Router(), []web.RouteGroup{group}); err != nil {
		t.Fatal(err)
	}

	largeBody := `{"display_name":"` + strings.Repeat("x", 17*1024) + `"}`
	tests := []struct {
		name, method, path, body string
		status                   int
		want                     string
		chunked                  bool
	}{
		{"find user", http.MethodGet, "/api/v1/users/42", "", http.StatusOK,
			`{"id":"42","name":"Ada Lovelace","email":"ada@example.test"}`, false},
		{"malformed JSON", http.MethodPost, "/api/v1/users", `{"email":`, http.StatusBadRequest,
			`{"error":"invalid_payload"}`, false},
		{"wrong type", http.MethodPost, "/api/v1/users", `{"email":false}`, http.StatusBadRequest,
			`{"error":"invalid_payload"}`, false},
		{"missing confirmation", http.MethodPost, "/api/v1/users",
			`{"display_name":"Ada","email":"ada@example.test","password":"correct horse battery staple"}`,
			http.StatusUnprocessableEntity,
			`{"error":"validation_failed","fields":{"password_confirmation":"required"}}`, false},
		{"invalid fields", http.MethodPost, "/api/v1/users",
			`{"display_name":" ","email":"ada","password":"short","password_confirmation":"different"}`, http.StatusUnprocessableEntity,
			`{"error":"validation_failed","fields":{"display_name":"not_blank","email":"email","password":"min","password_confirmation":"equal"}}`, false},
		{"create user", http.MethodPost, "/api/v1/users",
			`{"display_name":"  Ada Lovelace  ","email":"ADA@EXAMPLE.TEST","password":"correct horse battery staple","password_confirmation":"correct horse battery staple"}`, http.StatusCreated,
			`{"id":"user_123","name":"Ada Lovelace","email":"ada@example.test"}`, false},
		{"body too large", http.MethodPost, "/api/v1/users", largeBody,
			http.StatusRequestEntityTooLarge, http.StatusText(http.StatusRequestEntityTooLarge), false},
		{"chunked body too large", http.MethodPost, "/api/v1/users", largeBody,
			http.StatusRequestEntityTooLarge, `{"error":"payload_too_large"}`, true},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			req := httptest.NewRequest(test.method, test.path, strings.NewReader(test.body))
			req.Header.Set("Content-Type", "application/json")
			if test.chunked {
				req.ContentLength = -1
				req.TransferEncoding = []string{"chunked"}
			}
			rec := httptest.NewRecorder()
			adapter.ServeHTTP(rec, req)
			if rec.Code != test.status {
				t.Fatalf("status = %d, want %d; body = %s", rec.Code, test.status, rec.Body.String())
			}
			if test.status == http.StatusRequestEntityTooLarge && !test.chunked {
				if strings.TrimSpace(rec.Body.String()) != test.want {
					t.Fatalf("body = %q, want %q", rec.Body.String(), test.want)
				}
				return
			}
			var got, want any
			if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
				t.Fatalf("decode response: %v", err)
			}
			if err := json.Unmarshal([]byte(test.want), &want); err != nil {
				t.Fatalf("decode expectation: %v", err)
			}
			if !reflect.DeepEqual(got, want) {
				t.Fatalf("response = %v, want %v", got, want)
			}
		})
	}
}

// TestRegistrationPreservesPassword checks that decoding keeps leading and trailing spaces.
func TestRegistrationPreservesPassword(t *testing.T) {
	body := strings.NewReader(`{
		"display_name": "Ada",
		"email": "ada@example.test",
		"password": "  correct horse battery staple  ",
		"password_confirmation": "  correct horse battery staple  "
	}`)
	registration, err := registerUser.Decode(t.Context(), body)
	if err != nil {
		t.Fatal(err)
	}
	if registration.Password != "  correct horse battery staple  " {
		t.Fatal("decoding changed the password")
	}
}
```

Run the tests from the Project root.

```bash
go test ./internal/users -run 'Test(UserRoutes|RegistrationPreservesPassword)$'
```

The package should report `ok`. Both oversized requests return `413`. The middleware rejects a declared size immediately with a text response. For a chunked body, `web.BindValid` encounters the limit during decoding and returns `payload_too_large` as JSON.

Use broader route or server tests for framework routes, middleware ordering, readiness failures, metrics, and Inspect integration. To verify the app's generated wiring and listener, follow [Verify the Route](/getting-started/first-route#verify-the-route) and [Try the Route](/getting-started/first-route#try-the-route).

## Generated Health Tests

GoForj Apps include generated HTTP tests for framework routes when HTTP is enabled.

The generated tests cover routes such as these.

- `GET /-/health`
- `GET /-/ready`
- `GET /openapi` and `GET /openapi/doc.json` when API documentation is enabled
- `GET /metrics` when metrics are enabled

## Readiness

Test readiness failures deliberately. Public readiness should be safe. Authorized readiness can expose structured details when called with `APP_DIAG_TOKEN`.

## Next Steps

- [Validation](/applications/requests-validation) explains the registration rules and field errors.
- [Controllers](/applications/controllers) explains controller boundaries.
- [Middleware](/applications/middleware) explains route policy.
- [Integration Tests](/testing/integration-tests) covers full boundary tests.
