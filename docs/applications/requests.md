---
title: Requests
description: Read path parameters, query values, headers, and JSON bodies in a GoForj handler.
---

# Requests

In `GET /api/v1/users/42?view=name`, the path identifies the user and the query selects which fields to return.

<!-- go-example: illustrative-fragment -->
```go
id := ctx.Param("id")      // "42"
view := ctx.Query("view")  // "name"
```

## Read a Path or Query Parameter

To return just the name, add this check in [`Show`](/getting-started/first-route#step-3-replace-the-starter-controller) after the lookup succeeds and before the final JSON response.

<!-- go-example: illustrative-fragment -->
```go
if ctx.Query("view") == "name" {
	return ctx.JSON(http.StatusOK, map[string]string{"name": user.Name})
}
```

With `forj dev` running, try it from another terminal.

```bash
curl 'http://localhost:3000/api/v1/users/42?view=name'
# {"name":"Ada Lovelace"}
```

Omit `?view=name` and the handler returns the full user. For a key with repeated values, use `ctx.Request().URL.Query()["view"]`.

## Read Headers and Pass Context

| When you need | Use |
| --- | --- |
| HTTP method | `ctx.Method()` |
| Matched route pattern | `ctx.Path()` |
| Request URI | `ctx.URI()` |
| Client IP | `ctx.RealIP()` |
| A cookie and its lookup error | `ctx.Cookie("theme")` |
| An htmx request check | `ctx.IsHTMX()` |
| A header value | `ctx.Header("Content-Type")` |
| The original HTTP request | `ctx.Request()` |
| Cancellation and deadlines for a service call | `ctx.Context()` |

## Read a JSON Body

For a JSON request with field rules, use `web.BindValid`. The [registration example](/applications/requests-validation) defines `registerUser` with `input.Define`.

<!-- go-example: illustrative-fragment -->
```go
registration, err := web.BindValid(ctx, registerUser)
if err != nil {
	return err
}
```

For decoding alone, pass a pointer to `ctx.Bind(&input)` and check its error. Use a request type that contains only fields the client can set.

<span id="next-steps"></span>

Keep `web.Context` inside the handler. Pass `ctx.Context()` to services that need cancellation or deadlines.
