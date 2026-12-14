---
title: Error Handling
description: Return useful HTTP errors to clients and keep unexpected failure details in the app logs.
---

# Error Handling

Return a public message for errors the caller can fix. For unexpected failures, let the HTTP adapter send a generic response.

| What happened | What the handler returns |
| --- | --- |
| Malformed JSON or invalid fields | The error from [`web.BindValid`](/applications/requests-validation#map-binding-and-validation-separately) for `400` or `422` |
| The requested user doesn't exist | A `404` with a public message |
| An unexpected lookup failure | The original error for the HTTP adapter to handle |

## Expected Errors

The [user service](/applications/services#share-the-user-lookup) returns `ErrUserNotFound` for a missing record. In `Show`, use `errors.Is` to recognize it even if another function wraps it.

<!-- go-example: illustrative-fragment -->
```go
user, err := c.service.Find(ctx.Param("id"))
if errors.Is(err, ErrUserNotFound) {
	return ctx.JSON(http.StatusNotFound, map[string]string{"error": "user not found"})
}
if err != nil {
	return err
}
return ctx.JSON(http.StatusOK, user)
```

<span id="verify-error-responses"></span>

```bash
curl http://localhost:3000/api/v1/users/missing
# {"error":"user not found"}
```

<span id="custom-error-responses"></span>

## Unexpected Errors

An ordinary error returned before writing a response produces `500 Internal Server Error` with this default body.

```json
{"message":"Internal Server Error"}
```

Keep database errors and other internal details out of public messages. For an app-specific error body, write it in the controller or in middleware shared by the affected routes. Once a response has been written, returning an error cannot replace it.

In an [HTTP test](/testing/http-tests#route-tests), return an unexpected error from the handler and confirm the response contains no internal error text.

## Reporting and Logs

The [access log](/operations/logging#http-access-logs) can record the returned error before the adapter writes the final status. Check the actual HTTP response when investigating a failure.

<span id="local-error-detail"></span>

In local development, GoForj can log explicitly written error bodies as `HTTP error response`. This capture runs before the adapter renders returned errors. Keep credentials and sensitive data out of responses and logs.

## Panics

To recover from panics in a [route group](/applications/middleware#route-group-middleware), use `api.With(middleware.Recover())` and mount the affected routes on the returned group. Recovery cannot undo writes that already succeeded.

<span id="readiness-errors"></span>
