---
title: Requests
description: Read path parameters, query values, headers, and JSON bodies in a GoForj handler.
---

# Requests

Use `web.Context` to read the part of the HTTP request your handler needs.

## Read a Path or Query Parameter

In [Your First Route](/getting-started/first-route), `ctx.Param("id")` reads `42` from `/users/42`. A query parameter can change how you present that user. In `internal/users/controller.go`, add this check in `Show` after the lookup succeeds, just before the final JSON response.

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
| A header value | `ctx.Header("Content-Type")` |
| The original HTTP request | `ctx.Request()` |
| Cancellation and deadlines for a service call | `ctx.Context()` |

## Read a JSON Body

The client sends `Content-Type: application/json`. In the handler, `ctx.Bind(&input)` decodes the body into a struct with `json` tags. A successful decode tells you the body is readable. You still need to check the field values.

<span id="next-steps"></span>

[Validation](/applications/requests-validation) shows how to limit the body, check its fields, and return useful errors.
