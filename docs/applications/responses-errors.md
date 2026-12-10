---
title: Responses
description: Send JSON, redirects, files, and headers from a GoForj handler.
---

# Responses {#responses-and-errors}

Choose the HTTP status and body in the handler. Set any headers first, then return the result of the `web.Context` response helper.

## Response Helpers

| To send | Return |
| --- | --- |
| JSON | `ctx.JSON(http.StatusOK, user)` |
| Plain text | `ctx.Text(http.StatusOK, "ok")` |
| HTML | `ctx.HTML(http.StatusOK, html)` |
| Bytes with a known content type | `ctx.Blob(http.StatusOK, "image/png", imageBytes)` |
| A status without a body | `ctx.NoContent(http.StatusNoContent)` |

Escape user-supplied text before including it in HTML. A typed JSON response lets you choose exactly which fields a client receives.

<span id="json-shape"></span>

## Headers and Cookies

If your app saves a resource, set `Location` to its lookup URL before writing the response. This example uses the helper from [URL Generation](/applications/url-generation#build-a-relative-link).

<!-- go-example: illustrative-fragment -->
```go
ctx.SetHeader("Location", links.UserPath(user.ID))
return ctx.JSON(http.StatusCreated, user)
```

`SetHeader` replaces the value. `AddHeader` appends another value. Use [Cookies](/applications/cookies) to set or clear a browser preference.

## Redirects

After a successful browser form submission, send `303 See Other` to have the browser follow the redirect with a GET. Use `307` or `308` when the method and body must be preserved.

<!-- go-example: illustrative-fragment -->
```go
return ctx.Redirect(http.StatusSeeOther, links.UserPath(user.ID))
```

Build the destination from a known route. Validate user-selected redirect targets against your allowed destinations.

## Files and Downloads

For a local file the caller is allowed to read, set a download name and return the file.

<!-- go-example: illustrative-fragment -->
```go
ctx.SetHeader("Content-Disposition", `attachment; filename="photos.csv"`)
return ctx.File("exports/photos.csv")
```

<span id="streamed-responses"></span>

For larger responses, stream through `ctx.ResponseWriter()`. Check permissions and set headers before the first write. After bytes reach the client, an error cannot replace them with a JSON body.

<span id="error-mapping"></span>
<span id="local-error-detail"></span>
<span id="readiness-errors"></span>
<span id="next-steps"></span>

[HTTP Tests](/testing/http-tests#route-tests) shows how to verify status, headers, and JSON. See [Error Handling](/applications/error-handling) for service failures and [Readiness](/operations/health-readiness#authorized-readiness) for dependency diagnostics.
