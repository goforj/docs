---
title: OAuth
description: Configure generated OAuth provider login and explicit account linking on top of GoForj Auth.
---

# OAuth

OAuth is an optional generated component layered on top of Auth.

It adds provider sign-in and explicit identity linking without replacing GoForj's canonical users and server-authoritative sessions.

## Component Contract

Enable **OAuth** when creating a Project with Auth and a database. For an existing Auth App, add `oauth` to the `render.components` list in `.goforj.yml`. For example, these are the components for an HTTP App with SQLite.

```yaml
render:
  components: [cli, web_api, database_sqlite, auth, oauth]
```

Auth brings in Mail and Cache. Keep the Project's existing components and database. Stop the development loop, then render the provider code and apply the identity and state migrations.

```bash
forj render &&
  forj migrate
```

With the [JSON Auth controller mounted](/security/auth#enable-and-verify-auth), `forj route:list` includes the OAuth routes below. Configure a provider's credentials to enable its login flow.

## Built-In Providers

Generated adapters are available for:

- GitHub
- Google
- Microsoft
- Apple

Each provider remains disabled until its required credentials are configured.

Add credentials only for providers the App enables:

| Provider | Required Variables |
| --- | --- |
| GitHub | `AUTH_OAUTH_GITHUB_CLIENT_ID`, `AUTH_OAUTH_GITHUB_CLIENT_SECRET` |
| Google | `AUTH_OAUTH_GOOGLE_CLIENT_ID`, `AUTH_OAUTH_GOOGLE_CLIENT_SECRET` |
| Microsoft | `AUTH_OAUTH_MICROSOFT_CLIENT_ID`, `AUTH_OAUTH_MICROSOFT_CLIENT_SECRET` |
| Apple | `AUTH_OAUTH_APPLE_CLIENT_ID`, `AUTH_OAUTH_APPLE_TEAM_ID`, `AUTH_OAUTH_APPLE_KEY_ID`, `AUTH_OAUTH_APPLE_PRIVATE_KEY` |

The generated `.env` intentionally omits empty credential stubs. See [Environment Reference](/reference/env-vars#oauth) for state lifetime, Microsoft tenant selection, and advanced provider endpoint overrides.

## HTTP Flow

Apps that mount the JSON Auth controller expose:

- `GET /api/v1/auth/oauth/:provider/start`
- `GET /api/v1/auth/oauth/:provider/callback`
- `POST /api/v1/auth/oauth/:provider/callback`
- `GET /api/v1/auth/oauth/:provider/link/start`

The start route creates a short-lived persisted state record with a state value, PKCE verifier, nonce, optional link user, safe redirect target, and expiry.

The callback consumes that state once, resolves provider identity, links or creates the canonical user according to policy, and issues the normal GoForj session cookies.

The templ + htmx starter kit currently replaces the JSON Auth controller with its browser controller and does not mount these generated OAuth routes. An App combining that kit with OAuth must add an explicit provider route and UI integration before provider sign-in is reachable.

## Identity Policy

`auth_identities` links a provider and provider subject to one canonical user.

Current policy:

- an exact provider-subject match reuses the linked user
- matching email alone does not silently link an existing account
- linking an identity requires an authenticated explicit flow
- unlinking the last remaining authentication method is rejected
- provider-created users do not receive a usable local password automatically

This prevents account takeover through provider email coincidence.

## Redirect Safety

The optional `next` destination is sanitized before persistence and redirect.

Register the callback route with each provider at the App's public HTTPS origin. The generated flow builds that URL from the current request's scheme and host. At a reverse proxy, allow the intended public host and set forwarding headers from the proxy's own request metadata. Verify that the redirect to the provider carries the public HTTPS callback.

## Testing

Run the [Auth integration suite](/security/auth#testing) to test state creation, single use, PKCE and nonce state, login, explicit linking, and callbacks. Generated tests use fake providers and local HTTP servers.

Use that same boundary for App tests. Live provider calls are deployment smoke checks, not normal CI dependencies.

## Operations

OAuth state rows are cleaned up by auth-owned scheduled cleanup. Provider failures and auth outcomes can appear in request logs and inspects, but provider tokens and authorization headers must never be captured.

Monitor callback failures by bounded provider and outcome values. Do not use email addresses, subjects, tokens, or raw callback values as metric labels.

## Common Mistakes

::: warning Common mistakes
- Do not auto-link users only because provider email matches.
- Do not log provider access or refresh tokens.
- Do not skip state, PKCE, nonce, expiry, or single-use validation.
- Do not let arbitrary external `next` URLs become callback redirects.
- Do not couple automated tests to live OAuth providers.
:::

## Next Steps

- [Auth](/security/auth) explains the account and session core.
- [Sessions and Cookies](/security/sessions-cookies) explains issued browser state.
- [Production Hardening](/security/production-hardening) covers secrets and HTTPS.
- [Environment Reference](/reference/env-vars#oauth) lists every OAuth setting.
