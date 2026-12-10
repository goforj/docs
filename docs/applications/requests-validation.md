---
title: Validation
description: Add a POST endpoint that binds JSON, validates input, and calls an application service.
---

# Validation {#requests-and-validation}

For model-backed JSON creation, declare the writable fields once with `input.Define` and pass the definition to `web.BindValid`. [Save and List Posts](/data/save-posts#save-the-title-and-body) shows a complete handler that saves the returned model. Declared fields are required unless marked `Optional()`. The binder checks presence before decoding, so an explicitly supplied `false` or `0` still goes through the field's rules.

## Validate and normalize a service request

Add `POST /api/v1/users` to the app from [Share the User Lookup](/applications/services#share-the-user-lookup). The endpoint accepts a name, email, and password and returns a sample user. It does not store an account.

## Which Status to Return {#map-binding-and-validation-separately}

| Input | Response |
| --- | --- |
| Body exceeds 16 KiB | `413` |
| Body cannot be decoded | `400` with `invalid_payload` |
| Decoded fields fail validation | `422` with a code for each invalid field |
| Valid fields | `201` with the user as JSON |

## Define the Service Input

Create `internal/users/create_user.go`. The handler will pass normalized values into `Create`. The response uses the existing `User` type and excludes the password.

<!-- go-example: illustrative-fragment -->
```go
package users

import "context"

// CreateUserInput carries the normalized request into the service.
type CreateUserInput struct {
	DisplayName string
	Email       string
	Password    string
}

// Create returns a sample user without storing credentials or writing to a database.
func (*Service) Create(_ context.Context, input CreateUserInput) (User, error) {
	return User{ID: "user_123", Name: input.DisplayName, Email: input.Email}, nil
}
```

## Bind, Normalize, and Validate

Create `internal/users/store.go`. Start with the request types and the handler. The handler returns a short public error code when binding fails.

<!-- go-example: illustrative-fragment -->
```go
package users

import (
	"errors"
	"net/http"
	"net/mail"
	"strings"
	"unicode/utf8"

	"github.com/goforj/web"
)

type createUserRequest struct {
	DisplayName string `json:"display_name"`
	Email       string `json:"email"`
	Password    string `json:"password"`
}

type errorResponse struct {
	Error  string            `json:"error"`
	Fields map[string]string `json:"fields,omitempty"`
}

// Store creates a user only after the request has passed validation.
func (c *Controller) Store(ctx web.Context) error {
	var request createUserRequest
	if err := ctx.Bind(&request); err != nil {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			return ctx.Text(http.StatusRequestEntityTooLarge, http.StatusText(http.StatusRequestEntityTooLarge))
		}
		return ctx.JSON(http.StatusBadRequest, errorResponse{Error: "invalid_payload"})
	}

	input, fields := request.input()
	if len(fields) != 0 {
		return ctx.JSON(http.StatusUnprocessableEntity, errorResponse{
			Error:  "validation_failed",
			Fields: fields,
		})
	}

	user, err := c.service.Create(ctx.Context(), input)
	if err != nil {
		return err
	}
	return ctx.JSON(http.StatusCreated, user)
}
```

In the same file, add the `input` method. Trim the name and email. Preserve the password exactly as supplied, including spaces.

<!-- go-example: illustrative-fragment -->
```go
// input normalizes identifiers and leaves credential bytes intact.
func (r createUserRequest) input() (CreateUserInput, map[string]string) {
	input := CreateUserInput{
		DisplayName: strings.TrimSpace(r.DisplayName),
		Email:       strings.ToLower(strings.TrimSpace(r.Email)),
		Password:    r.Password,
	}
	fields := make(map[string]string)
	if input.DisplayName == "" {
		fields["display_name"] = "required"
	}
	if input.Email == "" {
		fields["email"] = "required"
	} else if address, err := mail.ParseAddress(input.Email); err != nil || address.Address != input.Email {
		fields["email"] = "invalid_format"
	}
	if input.Password == "" {
		fields["password"] = "required"
	} else if utf8.RuneCountInString(input.Password) < 12 {
		fields["password"] = "too_short"
	}
	return input, fields
}
```

## Register the POST Route

In `internal/users/controller.go`, import `github.com/goforj/web/middleware` and update `Routes`.

<!-- go-example: illustrative-fragment -->
```go
// Routes exposes the users lookup and creation handlers.
func (c *Controller) Routes() []web.Route {
	return []web.Route{
		web.NewRoute(http.MethodGet, "/users/:id", c.Show),
		web.NewRoute(http.MethodPost, "/users", c.Store, middleware.BodyLimit("16KB")).
			WithMiddlewareNames("middleware.BodyLimit"),
	}
}
```

The middleware rejects a declared body larger than 16 KiB. If the length is unknown, `Store` can receive the size error while reading the body and return `413`.

## Test Invalid and Valid Requests

After `forj dev` rebuilds, use a second terminal. This request should return `422`.

```bash
curl -i http://localhost:3000/api/v1/users \
  -H 'Content-Type: application/json' \
  --data '{"display_name":" ","email":"x","password":"short"}'
```

```json
{"error":"validation_failed","fields":{"display_name":"required","email":"invalid_format","password":"too_short"}}
```

A valid request returns `201`. The response uses the trimmed name and normalized email.

```bash
curl -i http://localhost:3000/api/v1/users \
  -H 'Content-Type: application/json' \
  --data '{"display_name":"  Ada Lovelace  ","email":" ADA@EXAMPLE.TEST ","password":"  example passphrase  "}'
```

```json
{"id":"user_123","name":"Ada Lovelace","email":"ada@example.test"}
```

<span id="validation-boundary"></span>

The handler checks the request format. Rules that need stored data, such as whether an email is already in use, belong in the service. Use [HTTP route tests](/testing/http-tests#route-tests) to check the status and body for each case.

<span id="next-steps"></span>

To start storing records, [enable SQLite](/data/database-strategy#enable-sqlite).
