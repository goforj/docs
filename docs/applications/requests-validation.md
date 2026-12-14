---
title: Validation
description: Choose which JSON fields a client can set, compare passwords, and return field errors with input.Define and web.BindValid.
---

# Validation {#requests-and-validation}

Use `input.Define` to choose the fields a client can set and the rules each field must pass. In your handler, `web.BindValid` returns a validated struct or an error you can return directly.

<span id="validate-and-normalize-a-service-request"></span>
<span id="define-the-service-input"></span>

## Choose the Writable Fields

Add `POST /api/v1/users` to the [users service](/applications/services#share-the-user-lookup). Create `internal/users/create_user.go`.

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

Each selected field requires a JSON key by default. The JSON tag gives the key its name. `SameAs` compares the two passwords in this request, in either field order.

Web ignores unselected fields. If you [bind directly to a model](/data/save-posts#save-the-title-and-body), leave fields such as `ID` out of the definition so the server controls them.

<span id="bind-normalize-and-validate"></span>

## Bind and Validate

Create `internal/users/store.go`. Only valid registrations reach the service.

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

On success, you get a fresh `*Registration`. On failure, `return err` lets Web send the [field errors](#map-binding-and-validation-separately).

<span id="validation-boundary"></span>

## Return the Public User

In `internal/users/service.go`, import `context` and `strings`. Add this method to `Service`.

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

Validation leaves the submitted values unchanged. The service trims the name and lowercases the email. Returning `User` keeps both passwords out of the response.

This example doesn't save an account. When you add storage, check email availability in the service.

## Register the POST Route

In `internal/users/controller.go`, import `goforj.dev/web/middleware`. Add this line below the GET route in `Routes`.

<!-- go-example: illustrative-fragment -->
```go
web.NewRoute(http.MethodPost, "/users", c.Store, middleware.BodyLimit("16KB")),
```

<span id="test-invalid-and-valid-requests"></span>

## Read Field Errors {#map-binding-and-validation-separately}

With `forj dev` running, send an invalid registration from another terminal.

```bash
curl -i http://localhost:3000/api/v1/users --json '{
  "display_name": " ",
  "email": "ada",
  "password": "short",
  "password_confirmation": "different"
}'
```

Web returns `422` with the first error code for each invalid field. Use the JSON keys to place each error beside its input.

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

| Status | Cause |
| --- | --- |
| `400` · `invalid_payload` | Malformed JSON, a wrong field type, or `null` for a selected field |
| `413` | Body larger than 16 KiB |
| `422` · `validation_failed` | A required key is missing or a value fails a rule |

## Submit a Valid Registration

Try matching passwords and a valid email. Include an `id` to check who controls it.

```bash
curl -i http://localhost:3000/api/v1/users --json '{
  "id": "client_choice",
  "display_name": "  Ada Lovelace  ",
  "email": "ADA@EXAMPLE.TEST",
  "password": "correct horse battery staple",
  "password_confirmation": "correct horse battery staple"
}'
```

Web returns `201 Created` with the ID from the service.

```json
{"id":"user_123","name":"Ada Lovelace","email":"ada@example.test"}
```

## Require a Field Conditionally

To require a company name only for business accounts, add two fields to `Registration`.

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

Omit `account_type` and the original request still works. Set it to `"business"` and omit `company` to get a `422` response.

```json
{"error":"validation_failed","fields":{"company":"required"}}
```

`Optional()` skips a missing key. A supplied value still has to pass its rules, even when it's `false` or `0`. Use a pointer when you need to tell the difference between an omitted field and its zero value.

## Reuse the Rules Outside HTTP

For a CLI command or import job, pass an existing `Registration` to the same validator in the users package.

<!-- go-example: illustrative-fragment -->
```go
if err := registerUser.Validate(ctx, &registration); err != nil {
	return err
}
```

`Validate` treats plain scalar fields as present. If you're reading JSON from a file and need to detect missing keys, use `registerUser.Decode(ctx, reader)`.

## More Validation Examples {#next-steps}

| If you need to | See |
| --- | --- |
| Show a custom message for a field | [Error messages and codes](/validation#errors) |
| Distinguish an omitted field from an explicit `null` | [PATCH requests](/validation#validate-a-patch-request) |
| Validate each item in a list | [Collections](/validation#collections) |
| Compare start and end dates | [Booking windows](/validation#check-a-booking-window) |
| Write a rule for your App | [Custom rules](/validation#custom-rules) |

[Test the registration route](/testing/http-tests#route-tests) without starting a server, or [enable SQLite](/data/database-strategy#enable-sqlite) to start saving records.
