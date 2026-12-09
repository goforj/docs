---
title: Session
description: Understand how browser sessions expire, refresh, and end in a GoForj app.
---

# Session {#sessions-and-cookies}

A user signs in once and the browser sends credentials on later requests. GoForj Auth keeps the session in the database and checks its expiry and revocation when a protected request arrives. To require a session, apply `authService.RequireAuth` to the route group. See [Auth setup](/security/auth#enable-and-verify-auth).

<span id="common-mistakes"></span>

## Session Flow

```mermaid
flowchart LR
  login["login"] --> row["auth_sessions row"]
  row --> access["short-lived access cookie"]
  row --> refresh["opaque refresh cookie"]
  access --> request["protected request"]
  refresh --> recovery["access recovery"]
  recovery --> request
```

The `auth_access` cookie carries a short-lived access token. The `auth_refresh` cookie carries the session ID and a secret. The server stores a hash of that secret.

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

## Revocation

A user can log out of the current session, revoke another owned session, or log out everywhere. A password change revokes other sessions, and a password reset revokes existing sessions. Logout clears the current cookies. An ordinary `401` leaves them alone because another request may already have refreshed them.

<span id="client-rules"></span>

## Cookie Policy

Keep authentication cookies host-scoped and `HttpOnly`. GoForj sets `SameSite=Lax`. Use `AUTH_COOKIE_SECURE=true` for production HTTPS. Let the browser handle these cookies and keep access and refresh credentials out of local storage.

## CSRF Boundary

Add [CSRF protection](/applications/csrf-protection) to cookie-authenticated mutations, including login and logout. The starter UI requires you to install the middleware and send the matching token. Keep GET requests free of side effects.

## Verify Session Policy

In an Auth-enabled app with its test database available, run the generated integration test for refresh-token replay.

```bash
go test -tags integration ./internal/auth -run '^TestRefreshRejectsReplayedRefreshTokenIntegration$'
```

To check a deployed app, sign in with a test account, call a protected route, and log out. Reusing the revoked session on that same route should return `401`.

<span id="next-steps"></span>

See [Cookies](/applications/cookies) for browser preferences your app manages itself.
