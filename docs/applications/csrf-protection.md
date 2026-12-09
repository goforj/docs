---
title: CSRF Protection
description: Protect GoForj browser routes with explicit CSRF middleware and send a matching token on state-changing requests.
---

# CSRF Protection

Protect state-changing browser requests when the browser sends credentials in cookies. A CSRF token lets your app reject a form submission from another site even when that submission carries a valid session cookie.

## Add Protected Browser Routes

In a [Web API app](/getting-started/quickstart), add `app/browser_routes.go`. The GET issues a token. The POST accepts a request only when the header matches the CSRF cookie.

<!-- go-example: compilable-file -->
```go
package app

import (
	"net/http"

	"github.com/goforj/web"
	"github.com/goforj/web/middleware"
)

// browserRoutes keeps token issuance and validation under the same cookie policy.
func browserRoutes(secureCookies bool) web.RouteGroup {
	csrf := middleware.CSRFWithConfig(middleware.CSRFConfig{
		TokenLookup:    "header:X-CSRF-Token",
		ContextKey:     "csrf",
		CookieName:     "_csrf",
		CookiePath:     "/",
		CookieSecure:   secureCookies,
		CookieHTTPOnly: true,
		CookieSameSite: http.SameSiteLaxMode,
	})
	return web.NewRouteGroup("/browser", []web.Route{
		web.NewRoute(http.MethodGet, "/csrf", csrfToken),
		web.NewRoute(http.MethodPost, "/preferences", savePreference),
	}, csrf)
}

// csrfToken exposes the request token without allowing shared caches to retain it.
func csrfToken(r web.Context) error {
	r.SetHeader("Cache-Control", "no-store")
	return r.Text(http.StatusOK, r.Get("csrf").(string))
}

// savePreference acknowledges a request after the route group validates its token.
func savePreference(r web.Context) error {
	return r.NoContent(http.StatusNoContent)
}
```

Add `browserRoutes(false)` to the groups returned by `ProvideRoutes` in `app/routes.go` for local HTTP. Use `browserRoutes(true)` on production HTTPS. This controls the CSRF cookie independently of `AUTH_COOKIE_SECURE`.

Only the routes in this group receive its middleware. Apply the policy to your cookie-authenticated mutations, including login and logout, and update their clients to send a token. Keep authentication on routes that require a signed-in user.

## Verify the Token Check

Start `forj dev`. In another terminal, fetch a token and save its cookie.

```bash
csrf_jar="$(mktemp)"
csrf_token="$(curl -fsS -c "$csrf_jar" http://localhost:3000/browser/csrf)"
```

Send the cookie alone. Expect `403 Forbidden`.

```bash
curl -i -b "$csrf_jar" -X POST http://localhost:3000/browser/preferences
```

Send the same request with the token header. Expect `204 No Content`.

```bash
curl -i -b "$csrf_jar" -H "X-CSRF-Token: $csrf_token" -X POST http://localhost:3000/browser/preferences
```

Remove the temporary cookie file with `rm -f "$csrf_jar"` when you finish.

## Send the Token from the Browser

For same-origin JavaScript, read the token from the GET response and include it in the POST. The browser sends the `HttpOnly` cookie itself.

```js
const tokenResponse = await fetch('/browser/csrf', { credentials: 'same-origin' })
if (!tokenResponse.ok) throw new Error('Could not obtain a CSRF token')
const token = await tokenResponse.text()
const response = await fetch('/browser/preferences', {
  method: 'POST',
  credentials: 'same-origin',
  headers: { 'X-CSRF-Token': token },
})
if (!response.ok) throw new Error('Preference request failed')
```

For a server-rendered form, configure `TokenLookup: "form:_csrf"` and render the token in an escaped hidden `_csrf` input. Both the form's GET and its POST must pass through the middleware.

## Protect Side Effects

Keep GET handlers read-only. Use HTTPS in production, keep the CSRF cookie host-scoped, and restrict credentialed cross-origin access to trusted origins. Avoid logging tokens or caching the token response. Webhooks outside this policy need their own authentication, such as the provider's signature check.
