---
title: CSRF Protection
description: Protect GoForj browser routes with explicit CSRF middleware and send a matching token on state-changing requests.
---

# CSRF Protection

Browsers can send session cookies with requests another site initiates. Require a CSRF token on requests that change data, including login and logout.

## Add Protected Browser Routes

Attach `middleware.CSRFWithConfig` from `goforj.dev/web/middleware` to the group that serves both the token and the form submission. The default lookup compares the `X-CSRF-Token` request header with the `_csrf` cookie.

<!-- go-example: illustrative-fragment -->
```go
csrf := middleware.CSRFWithConfig(middleware.CSRFConfig{
	CookiePath:     "/",
	CookieSecure:   true,
	CookieHTTPOnly: true,
	CookieSameSite: http.SameSiteLaxMode,
})
browser := routes.Group("/browser").With(csrf)
```

::: details Try it in a Web API App

Add `app/browser_routes.go`. The GET returns the token so JavaScript can send it without reading the cookie. The POST returns `204` when the check passes.

<!-- go-example: compilable-file -->
```go
package app

import (
	"net/http"

	"goforj.dev/web"
	"goforj.dev/web/middleware"
)

// mountBrowserRoutes keeps token issuance and validation under the same cookie policy.
func mountBrowserRoutes(routes *web.RouteMap, secureCookies bool) {
	csrf := middleware.CSRFWithConfig(middleware.CSRFConfig{
		CookiePath:     "/",
		CookieSecure:   secureCookies,
		CookieHTTPOnly: true,
		CookieSameSite: http.SameSiteLaxMode,
	})
	browser := routes.Group("/browser").With(csrf)
	browser.Mount([]web.Route{
		web.NewRoute(http.MethodGet, "/csrf", csrfToken),
		web.NewRoute(http.MethodPost, "/preferences", savePreference),
	})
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

In `app/routes.go`, call `mountBrowserRoutes(&routes, false)` just before `return routes.Groups()` for local HTTP. Use `true` for HTTPS. This cookie has its own setting independent of `AUTH_COOKIE_SECURE`.
:::

Only routes mounted on `browser` get this check. Keep [authentication](/security/sessions-cookies) on routes that also require sign-in.

## Send the Token from the Browser

Fetch the token from `GET /browser/csrf` and send it with `POST /browser/preferences`. For same-origin requests, the browser sends the `HttpOnly` cookie automatically.

```js
const tokenResponse = await fetch('/browser/csrf')
if (!tokenResponse.ok) throw new Error('Could not obtain a CSRF token')
const token = await tokenResponse.text()
const response = await fetch('/browser/preferences', {
  method: 'POST',
  headers: { 'X-CSRF-Token': token },
})
if (!response.ok) throw new Error('Preference request failed')
```

<span id="verify-the-token-check"></span>

In your browser's Network panel, confirm the POST returns `204 No Content`. If the `X-CSRF-Token` header is missing or doesn't match the cookie, the middleware returns `403 Forbidden` before the handler runs.

For a server-rendered form, configure `TokenLookup: "form:_csrf"` and render the token in an escaped hidden `_csrf` input. Both the form's GET and its POST must pass through the middleware.

## Protect Side Effects

Keep GET handlers read-only. Use HTTPS in production, keep the CSRF cookie host-scoped, and restrict credentialed cross-origin access to trusted origins. Avoid logging tokens or caching the token response. Webhooks outside this policy need their own authentication, such as the provider's signature check.
