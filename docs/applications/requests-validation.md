---
title: Validation
description: Choose which JSON fields a client can set, compare passwords, and return field errors with input.Define and web.BindValid.
---

# Validation {#requests-and-validation}

A signup form needs to check the email address, reject a blank name, and compare two passwords. Define those rules once with `input.Define`. In the handler, `web.BindValid` returns a populated Go value or an error you can return directly.

<span id="validate-and-normalize-a-service-request"></span>
<span id="define-the-service-input"></span>

## Choose the Writable Fields

Start with the [users service](/applications/services#share-the-user-lookup). Add `internal/users/create_user.go` for the new `POST /api/v1/users` route.

<!-- go-example: illustrative-fragment -->
```go
package users

import "goforj.dev/validation/input"

// Registration holds the values a visitor submits at signup.
type Registration struct {
	DisplayName          string `json:"display_name"`
	Email                string `json:"email"`
	Password             string `json:"password"`
	PasswordConfirmation string `json:"password_confirmation"`
}

var registerUser = input.Define(func(u *Registration, r *input.Rules) {
	r.Field(&u.DisplayName).NotBlank().MaxLen(80)
	r.Field(&u.Email).IsEmail()
	r.Field(&u.Password).MinLen(12)
	r.Field(&u.PasswordConfirmation).SameAs(&u.Password)
})
```

Each `Field` selects a Go field the client can set. The JSON tag supplies the name clients see in errors. `SameAs` compares the two values from the current request, even if the confirmation comes first in the JSON.

Only selected fields are decoded. You can also [bind directly to a model](/data/save-posts#save-the-title-and-body) and leave server-owned fields such as `ID` out of the definition.

<span id="bind-normalize-and-validate"></span>

## Bind and Validate

Create `internal/users/store.go`. Return the binding error directly so Web can send the status and field codes to the client.

<!-- go-example: illustrative-fragment -->
```go
package users

import (
	"net/http"

	"goforj.dev/web"
)

// Store passes a valid registration to the users service.
func (c *Controller) Store(ctx web.Context) error {
	registration, err := web.BindValid(ctx, registerUser)
	if err != nil {
		return err
	}

	user, err := c.service.Create(ctx.Context(), registration)
	if err != nil {
		return err
	}
	return ctx.JSON(http.StatusCreated, user)
}
```

Each successful call returns a fresh `*Registration`. The service only runs after every field passes.

<span id="validation-boundary"></span>

## Return the Public User

Add `context` and `strings` to the imports in `internal/users/service.go`. Append this method to the existing service.

<!-- go-example: illustrative-fragment -->
```go
// Create returns a sample user without storing an account.
func (*Service) Create(_ context.Context, reg *Registration) (User, error) {
	return User{
		ID:    "user_123",
		Name:  strings.TrimSpace(reg.DisplayName),
		Email: strings.ToLower(reg.Email),
	}, nil
}
```

The rules check values without changing them. `NotBlank` rejects a name made entirely of spaces. The service trims the accepted name and lowercases the email. Both password fields stay out of the response. In an App that stores accounts, check whether the email is already in use in the service.

## Register the POST Route

In `internal/users/controller.go`, import `goforj.dev/web/middleware` and replace `Routes`. The body limit applies only to the POST route.

<!-- go-example: illustrative-fragment -->
```go
// Routes exposes user lookup and registration under the API group.
func (c *Controller) Routes() []web.Route {
	return []web.Route{
		web.NewRoute(http.MethodGet, "/users/:id", c.Show),
		web.NewRoute(http.MethodPost, "/users", c.Store, middleware.BodyLimit("16KB")).
			WithMiddlewareNames("middleware.BodyLimit"),
	}
}
```

<span id="test-invalid-and-valid-requests"></span>

## Read Field Errors {#map-binding-and-validation-separately}

With `forj dev` running, send a request from another terminal. Use a different confirmation to see which field the form should highlight.

```bash
curl -i http://localhost:3000/api/v1/users --json '{
  "display_name": " ",
  "email": "ada",
  "password": "short",
  "password_confirmation": "different"
}'
```

Web returns `422 Unprocessable Entity` with the first error code for each invalid field. A form can show all four errors at once.

```json
{
  "error": "validation_failed",
  "fields": {
    "display_name": "not_blank",
    "email": "email",
    "password": "min",
    "password_confirmation": "equal"
  }
}
```

| What the client sends | HTTP status | What to fix |
| --- | --- | --- |
| Malformed JSON, a wrong field type, or `null` for a selected field | `400` | Check the JSON shape. Web returns `invalid_payload`. |
| A body larger than 16 KiB | `413` | Reduce the body size. |
| A missing field or a failed rule | `422` | Use the JSON names in `fields` to find the rejected inputs. |

## Submit a Valid Registration

Send matching passwords and a bare email address. The client also sends an `id`, which the definition ignores.

```bash
curl -i http://localhost:3000/api/v1/users --json '{
  "id": "client_choice",
  "display_name": "  Ada Lovelace  ",
  "email": "ADA@EXAMPLE.TEST",
  "password": "correct horse battery staple",
  "password_confirmation": "correct horse battery staple"
}'
```

The response is `201 Created`. The service supplies the ID.

```json
{"id":"user_123","name":"Ada Lovelace","email":"ada@example.test"}
```

## Require a Field Conditionally

For business signups, require a company name. Add these two fields to `Registration` in `internal/users/create_user.go`.

<!-- go-example: illustrative-fragment -->
```go
AccountType *string `json:"account_type"`
Company     *string `json:"company"`
```

Add both rules inside the existing `input.Define` callback.

<!-- go-example: illustrative-fragment -->
```go
r.Field(&u.AccountType).Optional().OneOf("personal", "business")
r.Field(&u.Company).RequiredWhen(&u.AccountType, "business").NotBlank()
```

The earlier request still works. Add `"account_type": "business"` without a company and Web returns `422` with `{"error":"validation_failed","fields":{"company":"required"}}`.

| Rule | When the key is missing | When the client supplies a value |
| --- | --- | --- |
| `Field(&u.DisplayName).NotBlank()` | `required` | Whitespace alone fails with `not_blank`. |
| `Field(&u.AccountType).Optional().OneOf(...)` | Skip the field. | The value must be `personal` or `business`. |
| `Field(&u.Company).RequiredWhen(...).NotBlank()` | Required for business accounts. | The name must contain a non-space character. |

By default, a selected field requires a JSON key. Explicit `false` and `0` count as supplied values. Use a pointer for an optional field when your service needs to distinguish omission from a zero value. For example, an omitted `*bool` stays `nil`.

## Reuse the Rules Outside HTTP

A CLI command or import job can check a `Registration` it already has. In the users package, call `Validate` with a Go context and a pointer to the value.

<!-- go-example: illustrative-fragment -->
```go
if err := registerUser.Validate(ctx, &registration); err != nil {
	return err
}
```

An existing struct has no record of which JSON keys the caller omitted. Plain scalar fields always count as present. If you need the same missing-key checks when reading JSON from a file, use `registerUser.Decode(ctx, reader)`.

<span id="next-steps"></span>

Use the [HTTP route tests](/testing/http-tests#route-tests) to check these responses without starting a server. The [Validation library](/validation#validate-a-registration) shows how to read individual errors and customize messages.

To save records in your App, [enable SQLite](/data/database-strategy#enable-sqlite).
