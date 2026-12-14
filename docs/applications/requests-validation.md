---
title: Validation
description: Choose which JSON fields a client can set, compare passwords, and return field errors with input.Define and web.BindValid.
---

# Validation {#requests-and-validation}

Use `input.Define` to choose the fields a client can set and the rules each field must pass. In your handler, `web.BindValid` returns a pointer to the validated value or an error you can return directly.

<span id="validate-and-normalize-a-service-request"></span>
<span id="define-the-service-input"></span>

## Choose the Writable Fields

For a signup form, define the request and its rules in `internal/users/create_user.go`.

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

Every field you select requires a JSON key by default. `NotBlank()` also rejects a value made entirely of spaces. `SameAs` compares the passwords regardless of their order in the JSON.

Web ignores unselected fields. If you [bind directly to a model](/data/save-posts#save-the-title-and-body), leave `ID` out of the definition so the server controls it.

## Common Field Rules

Chain rules after `r.Field(...)`. For example, `NotBlank().MaxLen(80)` requires some text and limits it to 80 Unicode code points.

| Rule | Example |
| --- | --- |
| Optional key | `Optional()` |
| Nonblank text | `NotBlank()` |
| Text length | `MinLen(2).MaxLen(80)` |
| Email address | `IsEmail()` |
| HTTP or HTTPS URL | `IsURL()` |
| UUID | `IsUUID()` |
| Allowed values | `OneOf("personal", "business")` |
| Signed integer range | `Range(1, 10)` |
| Must be true | `Accepted()` |
| Matching fields | `SameAs(&u.Password)` |
| Conditional field | [`RequiredWhen`](#require-a-field-conditionally) |

See the [Validation library](/validation#api-index) for more examples and the [input.Field reference](https://pkg.go.dev/goforj.dev/validation/input#Field) for every field method.

<span id="bind-normalize-and-validate"></span>

## Bind and Validate

In `internal/users/store.go`, call `web.BindValid` before saving a user. It returns a fresh `*Registration` with the original values. If binding or validation fails, `return err` sends the error response and skips `Create`.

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

This example assumes a [users service](/applications/services) with a `Create` method. The [registration test](/testing/http-tests#route-tests) includes a sample implementation. Check email availability in the service because it needs stored data.

<span id="validation-boundary"></span>
<span id="register-the-post-route"></span>
<span id="test-invalid-and-valid-requests"></span>

## Read Field Errors {#map-binding-and-validation-separately}

This signup request fails one rule per field.

```json
{
  "display_name": " ",
  "email": "ada",
  "password": "short",
  "password_confirmation": "different"
}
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
| `413` | Body exceeds the [configured limit](/applications/middleware#route-middleware) |
| `422` · `validation_failed` | A required key is missing or a value fails a rule |

<span id="submit-a-valid-registration"></span>

A valid request reaches `Create`. The handler returns `201` with the created user.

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

Personal accounts can omit `company`. If a request includes `"account_type": "business"` but no company, Web returns `422`.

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
