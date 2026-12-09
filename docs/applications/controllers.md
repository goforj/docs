---
title: Handlers
description: Generate a controller and follow a request through its handler to a JSON response.
---

# Handlers {#controllers}

A handler reads a request and writes its response. A controller groups related handlers, such as looking up a user or creating one.

## Generate a Controller

From the root of a Web API project, generate the users controller if you haven't already created it in [Your First Route](/getting-started/first-route).

```bash
forj make:controller users
```

GoForj creates `internal/users/controller.go` and registers its constructor and routes. To target a second app, put its name before the command, as in `forj admin make:controller users`.

<span id="responsibilities"></span>

## Read the Request and Return JSON

In `internal/users/controller.go`, the `Show` handler from [Your First Route](/getting-started/first-route#step-3-replace-the-starter-controller) receives a `web.Context`. It reads the user ID with `ctx.Param("id")` and finishes with one of two responses.

| Lookup result | Handler response |
| --- | --- |
| User `42` | `ctx.JSON(http.StatusOK, user)` |
| Unknown ID | `ctx.JSON(http.StatusNotFound, map[string]string{"error": "user not found"})` |

<span id="dependency-injection"></span>
<span id="request-context"></span>

If a command or job also needs the lookup, [move it into a service](/applications/services#share-the-user-lookup). The handler still chooses the HTTP status. Pass `ctx.Context()` to service calls that take a Go context so a cancelled request can stop their work.

## Verify the Result

With the lookup route running under `forj dev`, request an unknown user from a second terminal.

```bash
curl -i http://localhost:3000/api/v1/users/99
```

Expect `404 Not Found` and `{"error":"user not found"}`. If the handler never runs, check the path and method with `forj route:list`.

<span id="next-steps"></span>

See [Requests](/applications/requests) to read a query parameter or bind a JSON body.
