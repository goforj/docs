---
title: Error Handling
description: Return useful HTTP errors to clients and keep unexpected failure details in the app logs.
---

# Error Handling

A missing user and a database outage should produce different responses. In the controller, translate errors you expect into a status and public message. Return an unexpected error so the HTTP adapter can handle it.

## Expected Errors

The [shared lookup](/applications/services#share-the-user-lookup) has one failure case. When you add more, give the missing-user error a name. In `internal/users/service.go`, declare `var ErrUserNotFound = errors.New("user not found")` and return it when a user is missing.

In `internal/users/controller.go`, import `errors` and use `errors.Is` so `Show` recognizes the error even when another function wraps it.

<!-- go-example: illustrative-fragment -->
```go
// Show translates the service result into the public HTTP contract.
func (c *Controller) Show(ctx web.Context) error {
	user, err := c.service.Find(ctx.Param("id"))
	if errors.Is(err, ErrUserNotFound) {
		return ctx.JSON(http.StatusNotFound, map[string]string{
			"error": "user not found",
		})
	}
	if err != nil {
		return err
	}

	return ctx.JSON(http.StatusOK, user)
}
```

For malformed JSON and invalid fields, see the [create-user response codes](/applications/requests-validation#map-binding-and-validation-separately).

<span id="custom-error-responses"></span>

## Unexpected Errors

An ordinary error returned before writing a response produces `500 Internal Server Error` with this default body.

```json
{"message":"Internal Server Error"}
```

Keep database errors and other internal details out of public messages. For an app-specific error body, write it in the controller or in middleware shared by the affected routes. Once a response has been written, returning an error cannot replace it.

## Reporting and Logs

The [access log](/operations/logging#http-access-logs) can record the returned error before the adapter writes the final status. Check the actual HTTP response when investigating a failure.

<span id="local-error-detail"></span>

In local development, GoForj can log explicitly written error bodies as `HTTP error response`. This capture runs before the adapter renders returned errors. Keep credentials and sensitive data out of responses and logs.

## Panics

The generated server leaves route-level panic recovery to the app. If a group needs it, attach `middleware.Recover()` to the group and test the response. A recovered panic can still have side effects.

<span id="readiness-errors"></span>

For dependency checks, use [authorized readiness](/operations/health-readiness#authorized-readiness). Its diagnostic response has a separate contract.

## Verify Error Responses

With the users route running, request a missing ID from a second terminal.

```bash
curl -i http://localhost:3000/api/v1/users/missing
```

Expect `404 Not Found` and `{"error":"user not found"}`. In an [HTTP test](/testing/http-tests#route-tests), also make the service return an unexpected error. Verify the response is `500` and its body contains no internal error text.
