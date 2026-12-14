---
title: Session
description: Understand how browser sessions expire, refresh, and end in a GoForj app.
---

# Session {#sessions-and-cookies}

In an [Auth-enabled App](/security/auth#enable-and-verify-auth), mount private routes on the group that uses `RequireAuth`. The generated `app/routes.go` already does this for the hello controller.

<!-- go-example: illustrative-fragment -->
```go
protected := api.With(authService.RequireAuth)
protected.Mount(helloController.Routes())
```

## Read the Signed-In User

In `internal/hello/controller.go`, import your module's `internal/auth` package. Replace the body of `Hello` with these two lines. `RequireAuth` makes the signed-in user available to the handler.

<!-- go-example: illustrative-fragment -->
```go
user := auth.CurrentUser(r)
return r.JSON(http.StatusOK, map[string]any{"id": user.ID})
```

<span id="verify-session-policy"></span>

While signed in, open `/api/v1/hello` in your browser to confirm it returns your user ID. Sign out and reload the same URL. You should get `401 Unauthorized`.

Use this ID when looking up the caller's own records. Check permissions separately before showing another user's data.

<span id="common-mistakes"></span>

## Session Flow

Sign-in creates an `auth_sessions` row and sets two cookies. The `auth_access` cookie carries a short-lived access token. The `auth_refresh` cookie carries the session ID and a secret. The server stores a hash of that secret.

::: details How the two cookies work together

```mermaid
flowchart TD
  login["Sign in"] --> row["Session in auth_sessions"]
  row --> access["Access cookie"]
  row --> refresh["Refresh cookie"]
  access --> request["Protected request"]
  refresh --> recovery["Issue a new access token"]
  recovery --> request
```

:::

## Expiry Policy

| Setting | Default | Meaning |
| --- | --- | --- |
| `AUTH_ACCESS_TOKEN_TTL` | `15m` | Access JWT lifetime. |
| `AUTH_SESSION_IDLE_TTL` | `2h` | Maximum session inactivity. |
| `AUTH_SESSION_TTL` | `24h` | Normal absolute session lifetime. |
| `AUTH_REMEMBER_SESSION_TTL` | `720h` | Remembered absolute session lifetime. |

The earliest session deadline wins. Even an unexpired access token is rejected once the session expires or is revoked.

## Refresh Behavior

If the access cookie is missing or expires, middleware can use a valid refresh cookie to issue a new access token. The refresh secret stays the same, so concurrent browser requests can recover together.

An explicit `POST /api/v1/auth/refresh` rotates the secret. This is a JSON Auth route. The templ + htmx starter uses browser routes such as `/login` and `/logout` instead.

<span id="revocation"></span>

## Manage Sessions

In an App with JSON Auth routes, use these endpoints under `/api/v1/auth`.

| Action | Request |
| --- | --- |
| Read the current user | `GET /me` |
| List your sessions | `GET /sessions` |
| Revoke one of your sessions | `POST /sessions/:id/revoke` |
| End this session | `POST /logout` |
| End all your sessions | `POST /logout-all` |

A password change revokes other sessions, and a password reset revokes existing sessions. Logout clears the current cookies. An ordinary `401` leaves them alone because another request may already have refreshed them.

<span id="client-rules"></span>

## Cookie Policy

Keep authentication cookies host-scoped and `HttpOnly`. GoForj sets `SameSite=Lax`. Use `AUTH_COOKIE_SECURE=true` for production HTTPS. Let the browser handle these cookies and keep access and refresh credentials out of local storage.

<span id="csrf-boundary"></span>

For requests that change data, including login and logout, add [CSRF protection](/applications/csrf-protection) and send the token from the browser.

<span id="next-steps"></span>

See [Cookies](/applications/cookies) for browser preferences your app manages itself.
