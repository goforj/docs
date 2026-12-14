---
title: Cookies
description: Read, set, and clear a browser theme preference with Go cookie helpers.
---

# Cookies

Use a cookie to remember a preference between visits. Treat its value as user input. For sign-in, use the [Auth session cookies](/security/sessions-cookies#cookie-policy).

## Read and Write a Preference

Read the cookie in a handler. If the browser sends an unknown value or omits the cookie, use the light theme.

<!-- go-example: illustrative-fragment -->
```go
theme := "light"
cookie, err := ctx.Cookie("theme")
if err == nil && cookie.Value == "dark" {
	theme = "dark"
}
```

To remember a dark theme for 30 days, set the cookie before writing the response. For plain HTTP on localhost, use `Secure: false` when setting and clearing the cookie. Use a [CSRF-protected POST](/applications/csrf-protection) for preference changes.

<!-- go-example: illustrative-fragment -->
```go
ctx.SetCookie(&http.Cookie{
	Name:     "theme",
	Value:    "dark",
	Path:     "/",
	MaxAge:   30 * 24 * 60 * 60,
	Secure:   true,
	HttpOnly: true,
	SameSite: http.SameSiteLaxMode,
})
return ctx.NoContent(http.StatusNoContent)
```

## Clear a Cookie

Send the same name, path, and domain with a negative `MaxAge`.

<!-- go-example: illustrative-fragment -->
```go
ctx.SetCookie(&http.Cookie{
	Name:     "theme",
	Path:     "/",
	MaxAge:   -1,
	Secure:   true,
	HttpOnly: true,
	SameSite: http.SameSiteLaxMode,
})
return ctx.NoContent(http.StatusNoContent)
```

<span id="verify-the-cookie"></span>

In your browser's Network panel, confirm that the next request includes `theme=dark` after saving and omits it after clearing.

## Choose the Cookie Policy

| Setting | Effect |
| --- | --- |
| `Secure` | The browser sends the cookie over HTTPS. |
| `HttpOnly` | JavaScript cannot read the cookie. |
| `SameSite=Lax` | Limits when the browser sends the cookie across sites. State-changing routes still need CSRF protection. |
| `MaxAge` | A positive value sets a lifetime in seconds. A negative value expires the cookie. |

Omit `Domain` to keep the cookie on the current host. Anyone controlling the browser can change a preference cookie. Keep permissions and other trusted state on the server.
