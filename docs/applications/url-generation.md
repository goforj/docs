---
title: URL Generation
description: Build relative links, encode path and query values, and use APP_URL for public URLs in GoForj apps.
---

# URL Generation

For a link inside your app, build a path such as `/api/v1/users/42`. For a link in an email, include the public origin from `APP_URL` so the recipient can open it outside the app.

## Build a Relative Link

For the users route, build the path with `"/api/v1/users/" + url.PathEscape(id)`. An ID of `"user 123"` gives `/api/v1/users/user%20123`. The helper assumes your app is served at the root of its domain.

::: details Complete helper for relative and absolute links
Save this file as `internal/links/users.go`. `NewPublic` checks that `APP_URL` is an HTTP or HTTPS origin.

<!-- go-example: compilable-file -->
```go
package links

import (
	"fmt"
	"net/url"
)

// UserPath keeps the users route prefix in one place for response links.
func UserPath(id string) string {
	return "/api/v1/users/" + url.PathEscape(id)
}

// Public builds links using the deployment's configured public origin.
type Public struct {
	origin string
}

// NewPublic rejects configuration that would change the destination route.
func NewPublic(raw string) (*Public, error) {
	u, err := url.Parse(raw)
	if err != nil {
		return nil, fmt.Errorf("parse APP_URL: %w", err)
	}
	if (u.Scheme != "http" && u.Scheme != "https") || u.Hostname() == "" ||
		u.User != nil || (u.Path != "" && u.Path != "/") ||
		u.RawQuery != "" || u.ForceQuery || u.Fragment != "" {
		return nil, fmt.Errorf("APP_URL must be an HTTP or HTTPS origin without credentials, a path, a query, or a fragment")
	}
	return &Public{origin: u.Scheme + "://" + u.Host}, nil
}

// UserURL provides an absolute link for clients outside the current site.
func (p *Public) UserURL(id string) string {
	return p.origin + UserPath(id)
}
```
:::

## Add Query Parameters

Use `url.Values` for query parameters. In this example, `Encode` escapes the ampersand inside the value.

<!-- go-example: illustrative-fragment -->
```go
query := url.Values{"source": {"email & app"}}
relative := links.UserPath("42") + "?" + query.Encode()
fmt.Println(relative)
// /api/v1/users/42?source=email+%26+app
```

## Generate an Absolute URL

Set the public origin in your deployment environment.

```dotenv
APP_URL=https://app.example.test
```

In the provider for your email or notification service, construct the helper once and return any configuration error.

<!-- go-example: illustrative-fragment -->
```go
publicLinks, err := links.NewPublic(os.Getenv("APP_URL"))
if err != nil {
	return nil, err
}
```

With this setting, `publicLinks.UserURL("42")` returns `https://app.example.test/api/v1/users/42`.

## Link to a Created Resource

After saving a user that your GET route can retrieve, set `Location` before writing the response. Import your module's `internal/links` package in the handler.

<!-- go-example: illustrative-fragment -->
```go
ctx.SetHeader("Location", links.UserPath(user.ID))
return ctx.JSON(http.StatusCreated, user)
```

## Verify the URLs

Save this example in `internal/links/users_test.go`. The space in the ID checks that the helper escapes a single path segment.

<!-- go-example: illustrative-fragment -->
```go
package links

import "fmt"

// ExampleUserPath checks how the helper escapes a path segment.
func ExampleUserPath() {
	fmt.Println(UserPath("user 123"))
	// Output:
	// /api/v1/users/user%20123
}
```

Run `go test ./internal/links` from the project root. The test compares the path with the expected output.
