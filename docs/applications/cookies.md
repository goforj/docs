---
title: Cookies
description: Read, set, and clear a browser theme preference with Go cookie helpers.
---

# Cookies

Use a cookie when a browser preference, such as a light or dark theme, should survive another request. Read the value with `web.Context.Cookie` and validate it before use. For sign-in, use the [Auth session cookies](/security/sessions-cookies#cookie-policy).

## Read and Write a Preference

The helpers in `internal/browser/theme.go` accept `light` and `dark`. A missing or unrecognized cookie falls back to `light`.

::: details Complete theme cookie helpers
<!-- go-example: compilable-file -->
```go
package browser

import (
	"net/http"
	"time"

	"github.com/goforj/web"
)

// ReadTheme accepts only the theme names supported by the UI.
func ReadTheme(r web.Context) string {
	cookie, err := r.Cookie("theme")
	if err == nil && cookie.Value == "dark" {
		return "dark"
	}
	return "light"
}

// SetTheme stores a validated preference without exposing it to scripts.
func SetTheme(r web.Context, theme string, secure bool) error {
	if theme != "light" && theme != "dark" {
		return r.Text(http.StatusBadRequest, "invalid theme")
	}
	r.SetCookie(&http.Cookie{
		Name:     "theme",
		Value:    theme,
		Path:     "/",
		MaxAge:   30 * 24 * 60 * 60,
		Secure:   secure,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	})
	return r.NoContent(http.StatusNoContent)
}

// ClearTheme expires the cookie at the same path used when setting it.
func ClearTheme(r web.Context, secure bool) error {
	r.SetCookie(&http.Cookie{
		Name:     "theme",
		Path:     "/",
		MaxAge:   -1,
		Expires:  time.Unix(1, 0),
		Secure:   secure,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	})
	return r.NoContent(http.StatusNoContent)
}
```
:::

Call `ReadTheme(r)` when rendering a page. From a [CSRF-protected POST handler](/applications/csrf-protection#add-protected-browser-routes), return `SetTheme(r, "dark", true)` to save the preference or `ClearTheme(r, true)` to remove it. Pass `false` for plain HTTP on localhost.

## Verify the Cookie

In the CSRF guide's `savePreference` handler, import your module's `internal/browser` package and return `browser.SetTheme(r, "dark", false)` for the local check. Send the [POST with its token](/applications/csrf-protection#verify-the-token-check). Inspect the response for `204 No Content` and a `Set-Cookie` header containing `theme=dark`.

## Choose the Cookie Policy

| Setting | Effect |
| --- | --- |
| `Secure` | The browser sends the cookie over HTTPS. |
| `HttpOnly` | JavaScript cannot read the cookie. |
| `SameSite=Lax` | Limits when the browser sends the cookie across sites. State-changing routes still need CSRF protection. |
| `MaxAge` | A positive value sets a lifetime in seconds. A negative value expires the cookie. |

Omit `Domain` to keep the cookie on the current host. When clearing it, match the name, path, and domain used to set it. Anyone controlling the browser can change a preference cookie. Keep permissions and other trusted state on the server.
