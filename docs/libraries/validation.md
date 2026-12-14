---
title: Validation Library for Go
description: "Typed fluent validation with reusable rules, presence-aware inputs, and structured field errors."
repoSlug: validation
repoUrl: https://github.com/goforj/validation
noAutoTitle: true
---

# Validation Library for Go {#validation-library-for-go}

<p align="center">
  <img src="https://raw.githubusercontent.com/goforj/validation/main/docs/assets/logo.png" width="300" alt="GoForj validation gopher with a checklist">
</p>

<p align="center">Validate JSON against the fields of your Go model and get a populated struct back.</p>

<p align="center">
  <a href="https://pkg.go.dev/goforj.dev/validation"><img src="https://pkg.go.dev/badge/goforj.dev/validation.svg" alt="Go Reference"></a>
  <a href="https://github.com/goforj/validation/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT License"></a>
  <a href="https://github.com/goforj/validation/actions/workflows/ci.yml"><img src="https://github.com/goforj/validation/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/goforj/validation/actions/workflows/security.yml"><img src="https://github.com/goforj/validation/actions/workflows/security.yml/badge.svg" alt="Security"></a>
  <img src="https://img.shields.io/badge/go-1.24%2B-blue.svg" alt="Go 1.24 or newer">
  <!-- goforj:release-badges:start -->
<a href="https://github.com/goforj/validation/releases/latest"><img src="https://img.shields.io/github/v/release/goforj/validation?label=version" alt="Latest release"></a>
  <a href="https://github.com/goforj/validation/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fgoforj%2Fvalidation%2Frelease-badges%2Frelease.json&amp;query=%24.count&amp;label=releases&amp;color=blue" alt="Published GitHub release count"></a>
<!-- goforj:release-badges:end -->
  <a href="https://app.codecov.io/gh/goforj/validation"><img src="https://raw.githubusercontent.com/goforj/validation/main/docs/assets/coverage.svg" alt="Measured unit coverage"></a>
  <a href="https://github.com/goforj/validation/blob/main/docs/quality.json"><img src="https://raw.githubusercontent.com/goforj/validation/main/docs/assets/tests.svg" alt="Executed Go tests"></a>

</p>

<!-- goforj:navigation:start -->
<p align="center">
  <a href="#quick-start">Quick Start</a> ·
  <a href="#how-it-works">How It Works</a> ·
  <a href="#runnable-examples">Examples</a> ·
  <a href="#api-index">API</a>
</p>
<!-- goforj:navigation:end -->

<a id="bind-json-to-selected-model-fields"></a>

## Quick start {#quick-start}

Let authors set a post's title and body while the database assigns its ID. Install the library with Go 1.24 or newer.

```sh
go get goforj.dev/validation
```

Import `goforj.dev/validation/input`. Select the direct, exported scalar fields an author can write. `input.Define` reads their JSON names from the struct tags.

```go
// Post keeps the database-assigned ID alongside the author's title and body.
type Post struct {
	ID    int    `json:"id"`
	Title string `json:"title"`
	Body  string `json:"body"`
}

var createPost = input.Define(func(p *Post, r *input.Rules) {
	r.Field(&p.Title).NotBlank().MaxLen(200)
	r.Field(&p.Body).NotBlank()
})
```

Pass a request body to `Decode`. For `{"id":99,"title":"Field notes","body":"The first frost arrived."}`, the result is a fresh `*Post` you can pass to your repository.

```go
post, err := createPost.Decode(ctx, body)
if err != nil {
	return err
}

fmt.Printf("%s (ID %d)\n", post.Title, post.ID)
// Field notes (ID 0)
```

The submitted `id` is ignored because the definition selects only `Title` and `Body`. A blank body returns a `*validation.Errors` with the code `not_blank` under the JSON field name `body`. [Run the complete example](https://github.com/goforj/validation/blob/main/examples/createpost/main.go).

Selected fields are required by default. Use `.Optional()` to allow omission and a pointer field when you need to distinguish omission from a submitted zero value. Explicit JSON `null` returns a decoding error.

In a GoForj Web handler, `post, err := web.BindValid(ctx, createPost)` uses the same definition. [Save a post with GoForj Web](https://goforj.dev/data/save-posts#save-the-title-and-body).

<a id="validating-a-registration"></a>

## Validate a registration {#validate-a-registration}

Use the same definition when your caller already has a struct. Select both sides of a cross-field rule by their Go fields. Password confirmation uses the password on the current registration, and only business accounts need a company name.

```go
var registration = input.Define(func(u *Registration, r *input.Rules) {
	r.Field(&u.Name).Required().MinLen(2).MaxLen(100)
	r.Field(&u.Email).Required().IsEmail().Message("Enter a valid email address.")

	r.Field(&u.Password).Required().MinLen(12)
	r.Field(&u.PasswordConfirmation).Required().SameAs(&u.Password)

	r.Field(&u.AccountType).OneOf("personal", "business")
	r.Field(&u.Company).RequiredWhen(&u.AccountType, "business")

	r.Field(&u.Age).Min(18)
	r.Field(&u.Terms).Accepted()
})
```

Pass the existing registration to `Validate`. The method reads its fields without modifying them.

```go
err := registration.Validate(context.Background(), &req)
```

A failed rule returns a `*validation.Errors`. For example, the `IsEmail` failure keeps the code `email` and uses the message supplied by `Message`. [Run the registration example](https://github.com/goforj/validation/blob/main/examples/quickstart/main.go).

Inspect the failure message for a field or use the stable codes in an API response.

```go
var failures *validation.Errors
if errors.As(err, &failures) {
	fmt.Println(failures.First("email"))
	// Enter a valid email address.

	for _, issue := range failures.Issues() {
		fmt.Println(issue.Path, issue.Code)
	}
	// email email
	// password_confirmation equal
	// company required
	// terms accepted
}
```

## Validate a PATCH request {#validate-a-patch-request}

A profile update can omit an email address or explicitly clear it with JSON `null`. Use `validation.Input[string]` to preserve that distinction.

```go
// profilePatch lets clients omit the email or explicitly clear it with null.
type profilePatch struct {
	Email validation.Input[string] `json:"email"`
}
```

The [availability check](#check) runs only for a supplied, well-formed address. The [complete HTTP handler](https://github.com/goforj/validation/blob/main/examples/httppatch/main.go) returns 400 for malformed JSON, 422 for validation failures, and 500 if the availability service fails.

## How it works {#how-it-works}

A definition reads only the fields you select. JSON keys are required by default. On an existing struct, zero and false are present values. Rules return a `*validation.Errors` with field names, messages, and stable codes. [Validation contracts](https://github.com/goforj/validation/blob/main/docs/contracts.md).

## Runnable examples {#runnable-examples}

Run an example from the repository root, for example `go run ./examples/time`. Try [a booking window](#after) for a cross-field time comparison or [device enrollment](#isulid) for identifier and network formats.

[createpost](https://github.com/goforj/validation/blob/main/examples/createpost/main.go) · [quickstart](https://github.com/goforj/validation/blob/main/examples/quickstart/main.go) · [formats](https://github.com/goforj/validation/blob/main/examples/formats/main.go) · [patch](https://github.com/goforj/validation/blob/main/examples/patch/main.go) · [httppatch](https://github.com/goforj/validation/blob/main/examples/httppatch/main.go) · [nested](https://github.com/goforj/validation/blob/main/examples/nested/main.go) · [custom](https://github.com/goforj/validation/blob/main/examples/custom/main.go) · [context](https://github.com/goforj/validation/blob/main/examples/context/main.go) · [domain](https://github.com/goforj/validation/blob/main/examples/domain/main.go) · [errors](https://github.com/goforj/validation/blob/main/examples/errors/main.go) · [constraints](https://github.com/goforj/validation/blob/main/examples/constraints/main.go) · [advanced](https://github.com/goforj/validation/blob/main/examples/advanced/main.go) · [time](https://github.com/goforj/validation/blob/main/examples/time/main.go) · [presence](https://github.com/goforj/validation/blob/main/examples/presence/main.go) · [moreformats](https://github.com/goforj/validation/blob/main/examples/moreformats/main.go) · [policies](https://github.com/goforj/validation/blob/main/examples/policies/main.go) · [decimal](https://github.com/goforj/validation/blob/main/examples/decimal/main.go) · [currency](https://github.com/goforj/validation/blob/main/examples/currency/main.go)

## API index {#api-index}

Jump to an example by rule or browse the [standalone API reference](https://github.com/goforj/validation/blob/main/docs/api.md).

| Group | Functions |
| ---: | :--- |
| **Model input** | [input.Define · Rules.Field · Validator.Decode](#bind-json-to-selected-model-fields) · [Validator.Validate · SameAs · RequiredWhen](#validating-a-registration) |
| **Values** | [String](#string) · [Validate](#validate) · [In](#in) |
| **Formats** | [IsEmail](#isemail) · [IsURL](#isurl) |
| **Conditions** | [Field](#field) |
| **Availability checks** | [Check](#check) |
| **Collections** | [Group](#group) · [Slice](#slice) · [Each](#each) |
| **Custom rules** | [Using](#using) · [Invalid](#invalid) |
| **Context** | [ValidateContext](#validatecontext) · [ContextRuleFunc](#contextrulefunc) |
| **Domain values** | [Value](#value) · [RuleFunc](#rulefunc) |
| **Errors** | [Label](#label) · [Message](#message) · [First](#first) · [Messages](#messages) · [Issues](#issues) |
| **Catalog items** | [Match](#match) · [Min](#min) · [NotBlank](#notblank) |
| **Print jobs** | [StartsWith](#startswith) · [MultipleOf](#multipleof) |
| **Collection constraints** | [Map](#map) · [Unique](#unique) · [UniqueBy](#uniqueby) · [HasKey](#haskey) · [OnlyKeys](#onlykeys) |
| **Check a booking window** | [After](#after) · [Required](#required) |
| **Optional inputs** | [Presence](#presence) · [StringInput](#stringinput) · [Nullable](#nullable) · [Optional](#optional) · [Provided](#provided) · [Null](#null) · [IsPresent](#ispresent) · [IsNull](#isnull) · [Get](#get) |
| **Enroll a device** | [IsULID](#isulid) · [IsHostname](#ishostname) · [IsMAC](#ismac) |
| **Webhook events** | [IsUUIDv7](#isuuidv7) · [IsUUIDv4](#isuuidv4) · [IsUUID](#isuuid) · [IsJSON](#isjson) · [IsBase64](#isbase64) |
| **Network addresses** | [IsCIDR](#iscidr) · [IsIP](#isip) · [IsIPv4](#isipv4) · [IsIPv6](#isipv6) |
| **Device activation** | [IsE164](#ise164) · [IsBase64URL](#isbase64url) · [IsDigits](#isdigits) · [Len](#len) |
| **Product labels** | [IsAlphanumeric](#isalphanumeric) · [IsUppercase](#isuppercase) · [IsAlpha](#isalpha) · [IsLowercase](#islowercase) · [IsUTF8](#isutf8) · [NotContains](#notcontains) · [IsASCII](#isascii) · [EndsWith](#endswith) · [Contains](#contains) |
| **Local dates** | [IsDate](#isdate) · [IsDateIn](#isdatein) |
| **Numeric bounds** | [Number](#number) · [GreaterThan](#greaterthan) · [LessThan](#lessthan) · [Between](#between) |
| **Excluded values** | [NotEqual](#notequal) · [NotIn](#notin) · [Equal](#equal) |
| **Deployment approval** | [When](#when) · [Bool](#bool) · [Accepted](#accepted) · [RequiredIf](#requiredif) · [Max](#max) |
| **Renewal times** | [Time](#time) · [Before](#before) |
| **Composition** | [Any](#any) · [All](#all) · [Not](#not) |
| **Evaluation policy** | [New](#new) · [CollectAll](#collectall) · [StopOnFirstError](#stoponfirsterror) · [FormatMessages](#formatmessages) |
| **Exact decimals** | [Decimal](#decimal) · [MaxScale](#maxscale) |
| **Currencies** | [Currency](#currency) · [USD](#usd) · [EUR](#eur) · [GBP](#gbp) |

## Values {#values}

<a id="string"></a>

<a id="validate"></a>

<a id="in"></a>

### String · Validate · In {#string-validate-in}

String starts a deferred chain for a borrowed application value.

```go
regionErr := validation.Validate(validation.String("region", "eu-west").In("us-east", "eu-west"))

fmt.Println(regionErr)
// <nil>
```

## Formats {#formats}

<a id="isemail"></a>

<a id="isurl"></a>

### IsEmail · IsURL {#isemail-isurl}

IsEmail requires a bare ASCII mailbox with a dotted domain.

```go
var webhook = input.Define(func(w *Webhook, r *input.Rules) {
	r.Field(&w.URL).IsURL()
	r.Field(&w.OwnerEmail).IsEmail()
})
```

## Conditions {#conditions}

<a id="field"></a>

### Field {#field-2}

Optional skips nil pointers and builds validation lazily for non-nil values.

```go
var profile = input.Define(func(p *ProfilePatch, r *input.Rules) {
	r.Field(&p.Email).Optional().IsEmail()
})
```

## Availability checks {#availability-checks}

<a id="check"></a>

### Check {#check-2}

Check attaches a context-aware application check.

```go
// validate runs the application's availability check only for well-formed addresses.
func (p profilePatch) validate(ctx context.Context, available func(context.Context, string) error) error {
	email := validation.StringInput("email", p.Email).Nullable().IsEmail().Check(available)
	return validation.ValidateContext(ctx, email)
}
```

## Collections {#collections}

<a id="group"></a>

<a id="slice"></a>

<a id="each"></a>

### Group · Slice · Each {#group-slice-each}

Group prefixes child paths with a literal parent label.

```go
items := []Item{{SKU: "book", Quantity: 0}}

err := validation.Validate(
	validation.Group("address", validation.String("city", "").Required()),

	validation.Slice("items", items).
		Each(func(item Item) []validation.Field {
			return []validation.Field{
				validation.String("sku", item.SKU).Required(),
				validation.Number("quantity", item.Quantity).Min(1),
			}
		}),
)

var failures *validation.Errors
if errors.As(err, &failures) {
	for _, issue := range failures.Issues() {
		fmt.Println(issue.Path, issue.Code)
	}
}
// address.city required
// items.0.quantity min
```

## Custom rules {#custom-rules}

<a id="using"></a>

<a id="invalid"></a>

### Using · Invalid {#using-invalid}

Using attaches a reusable validator for the exact value type.

```go
// AllowedDomain requires the configured company domain.
type AllowedDomain string

// Validate rejects addresses outside the company.
func (r AllowedDomain) Validate(value string) error {
	_, domain, ok := strings.Cut(value, "@")
	if !ok || !strings.EqualFold(domain, string(r)) {
		return validation.Invalid("email_domain", "Use your company email address.")
	}
	return nil
}
```

```go
err := validation.Validate(
	validation.String("email", "ada@other.example").IsEmail().Using(AllowedDomain("goforj.dev")),
)

fmt.Println(err)
// Use your company email address.
```

## Context {#context}

<a id="validatecontext"></a>

<a id="contextrulefunc"></a>

### ValidateContext · ContextRuleFunc {#validatecontext-contextrulefunc}

ValidateContext evaluates with request cancellation and the configured collection policy.

```go
unavailable := errors.New("directory unavailable")

lookup := validation.ContextRuleFunc[string](func(context.Context, string) error { return unavailable })
email := validation.String("email", "ada@example.com").IsEmail().Using(lookup)
err := validation.ValidateContext(context.Background(), email)

fmt.Println(errors.Is(err, unavailable))
// true
```

## Domain values {#domain-values}

<a id="value"></a>

<a id="rulefunc"></a>

### Value · RuleFunc {#value-rulefunc}

Value starts a deferred chain for a borrowed application value.

```go
window := validation.RuleFunc[DeliveryDays](func(days DeliveryDays) error {
	if days < 0 || days > 30 {
		return validation.Invalid("delivery_window", "Choose delivery within 30 days.")
	}
	return nil
})

err := validation.Validate(validation.Value("delivery_days", DeliveryDays(7)).Using(window))
fmt.Println(err)
// <nil>
fmt.Println(window.Validate(40))
// Choose delivery within 30 days.
```

## Errors {#errors}

<a id="label"></a>

<a id="message"></a>

<a id="first"></a>

<a id="messages"></a>

<a id="issues"></a>

### Label · Message · First · Messages · Issues {#label-message-first-messages-issues}

Label sets the human-readable field name without changing its output path.

```go
email := validation.String("email", "bad").Label("email address")
err := validation.Validate(email.IsEmail().Message("Enter your work email address."))

var failures *validation.Errors
if errors.As(err, &failures) {
	fmt.Println(failures.First("email"))
	// Enter your work email address.

	fmt.Println(failures.Messages()["email"])
	// [Enter your work email address.]

	fmt.Println(failures.Issues()[0].Code)
	// email
}
```

## Catalog items {#catalog-items}

<a id="match"></a>

<a id="min"></a>

<a id="notblank"></a>

### Match · Min · NotBlank {#match-min-notblank}

Match requires a match against an already compiled, caller-owned expression.

```go
var skuPattern = regexp.MustCompile(`^[A-Z]+-[0-9]+$`)
var catalogItem = input.Define(func(i *Item, r *input.Rules) {
	r.Field(&i.SKU).NotBlank().Match(skuPattern)
	r.Field(&i.ReorderAt).Min(1)
})
```

## Print jobs {#print-jobs}

<a id="startswith"></a>

<a id="multipleof"></a>

### StartsWith · MultipleOf {#startswith-multipleof}

StartsWith requires a literal prefix.

```go
var printRun = input.Define(func(job *PrintRun, r *input.Rules) {
	r.Field(&job.Press).StartsWith("press-")
	r.Field(&job.Labels).Range(100, 10000).MultipleOf(100)
})
```

## Collection constraints {#collection-constraints}

<a id="map"></a>

<a id="unique"></a>

<a id="uniqueby"></a>

<a id="haskey"></a>

<a id="onlykeys"></a>

### Map · Unique · UniqueBy · HasKey · OnlyKeys {#map-unique-uniqueby-haskey-onlykeys}

Map starts a deferred chain for a borrowed string-keyed map.

```go
// label checks a map value independently of its key.
func label(_ string, value string) []validation.Field {
	return []validation.Field{validation.String("", value).NotBlank()}
}
```

```go
products := []Product{{ID: 1}, {ID: 2}}
labels := map[string]string{"category": "books"}
byID := validation.UniqueBy(func(p Product) int { return p.ID })

err := validation.Validate(
	validation.Slice("tags", []string{"go", "books"}).Unique(),
	validation.Slice("products", products).Using(byID),
	validation.Map("labels", labels).HasKey("category").OnlyKeys("category").Each(label),
)

fmt.Println(err)
// <nil>
```

<a id="dates-and-times"></a>

## Check a booking window {#check-a-booking-window}

<a id="after"></a>

<a id="required"></a>

### After · Required {#after-required}

After requires an instant strictly later than other.

```go
var booking = input.Define(func(b *Booking, r *input.Rules) {
	r.Field(&b.StartsAt).Required()
	r.Field(&b.EndsAt).Required().After(&b.StartsAt)
})
```

## Optional inputs {#optional-inputs}

<a id="presence"></a>

<a id="stringinput"></a>

<a id="nullable"></a>

<a id="optional"></a>

<a id="provided"></a>

<a id="null"></a>

<a id="ispresent"></a>

<a id="isnull"></a>

<a id="get"></a>

### Presence · StringInput · Nullable · Optional · Provided · Null · IsPresent · IsNull · Get {#presence-stringinput-nullable-optional-provided-null-ispresent-isnull-get}

Presence defers child validation until input contains a non-null value.
Use an empty child path to retain path, or a named child to append a segment.

```go
// nonBlank reuses a nonblank string rule.
func nonBlank(value string) validation.Field {
	return validation.String("nickname", value).NotBlank()
}
```

```go
seats := validation.Provided(0)
name := validation.Null[string]()

err := validation.Validate(
	validation.Presence("seats", seats, func(value int) validation.Field {
		return validation.Number("", value).Min(0)
	}).Required(),

	validation.StringInput("name", name).Nullable().NotBlank(),
)

fmt.Println(err)
// <nil>

fmt.Println(seats.IsPresent(), name.IsNull())
// true true
```

```go
value, present := validation.Provided(false).Get()
fmt.Println(value, present)
// false true
```

```go
var nickname *string
fmt.Println(validation.Validate(validation.Optional(nickname, nonBlank)))
// <nil>

blank := " "
fmt.Println(validation.Validate(validation.Optional(&blank, nonBlank)))
// The nickname field must not be blank.
```

<a id="device-enrollment"></a>

## Enroll a device {#enroll-a-device}

<a id="isulid"></a>

<a id="ishostname"></a>

<a id="ismac"></a>

### IsULID · IsHostname · IsMAC {#isulid-ishostname-ismac}

IsULID requires a case-insensitive 128-bit ULID.

```go
var enroll = input.Define(func(d *Device, r *input.Rules) {
	r.Field(&d.ID).IsULID()
	r.Field(&d.Host).IsHostname()
	r.Field(&d.MAC).IsMAC()
})
```

## Webhook events {#webhook-events}

<a id="isuuidv7"></a>

<a id="isuuidv4"></a>

<a id="isuuid"></a>

<a id="isjson"></a>

<a id="isbase64"></a>

### IsUUIDv7 · IsUUIDv4 · IsUUID · IsJSON · IsBase64 {#isuuidv7-isuuidv4-isuuid-isjson-isbase64}

IsUUIDv7 requires a canonical version 7 UUID.

```go
var event = input.Define(func(m *Event, r *input.Rules) {
	r.Field(&m.ID).IsUUIDv7()
	r.Field(&m.DeliveryID).IsUUIDv4()
	r.Field(&m.SourceID).IsUUID()
	r.Field(&m.Payload).IsJSON()
	r.Field(&m.Signature).IsBase64()
})
```

## Network addresses {#network-addresses}

<a id="iscidr"></a>

<a id="isip"></a>

<a id="isipv4"></a>

<a id="isipv6"></a>

### IsCIDR · IsIP · IsIPv4 · IsIPv6 {#iscidr-isip-isipv4-isipv6}

IsCIDR requires an IP prefix without normalizing host bits.

```go
var network = input.Define(func(m *Network, r *input.Rules) {
	r.Field(&m.Subnet).IsCIDR()
	r.Field(&m.Gateway).IsIP()
	r.Field(&m.IPv4).IsIPv4()
	r.Field(&m.IPv6).IsIPv6()
})
```

## Device activation {#device-activation}

<a id="ise164"></a>

<a id="isbase64url"></a>

<a id="isdigits"></a>

<a id="len"></a>

### IsE164 · IsBase64URL · IsDigits · Len {#ise164-isbase64url-isdigits-len}

IsE164 requires international phone-number syntax, without assignment checks.

```go
var activation = input.Define(func(m *Activation, r *input.Rules) {
	r.Field(&m.Phone).IsE164()
	r.Field(&m.Token).IsBase64URL()
	r.Field(&m.PIN).IsDigits().Len(6)
})
```

## Product labels {#product-labels}

<a id="isalphanumeric"></a>

<a id="isuppercase"></a>

<a id="isalpha"></a>

<a id="islowercase"></a>

<a id="isutf8"></a>

<a id="notcontains"></a>

<a id="isascii"></a>

<a id="endswith"></a>

<a id="contains"></a>

### IsAlphanumeric · IsUppercase · IsAlpha · IsLowercase · IsUTF8 · NotContains · IsASCII · EndsWith · Contains {#isalphanumeric-isuppercase-isalpha-islowercase-isutf8-notcontains-isascii-endswith-contains}

IsAlphanumeric requires nonempty ASCII letters and digits.

```go
var productLabel = input.Define(func(m *ProductLabel, r *input.Rules) {
	r.Field(&m.SKU).IsAlphanumeric().IsUppercase()
	r.Field(&m.Language).IsAlpha().IsLowercase()
	r.Field(&m.Title).IsUTF8().NotContains("\n")
	r.Field(&m.Template).IsASCII().StartsWith("labels/").EndsWith(".txt")
	r.Field(&m.Barcode).Contains("-")
})
```

## Local dates {#local-dates}

<a id="isdate"></a>

<a id="isdatein"></a>

### IsDate · IsDateIn {#isdate-isdatein}

IsDate requires a value parseable with a Go time layout, using UTC for unzoned input.

```go
var pickup = input.Define(func(m *Pickup, r *input.Rules) {
	r.Field(&m.Date).IsDate(time.DateOnly)
	r.Field(&m.DispatchCutoff).IsDateIn("2006-01-02 15:04", time.UTC)
})
```

## Numeric bounds {#numeric-bounds}

<a id="number"></a>

<a id="greaterthan"></a>

<a id="lessthan"></a>

<a id="between"></a>

### Number · GreaterThan · LessThan · Between {#number-greaterthan-lessthan-between}

Between requires a value in the inclusive range [min, max]. Bounds must be finite and ordered.

```go
err := validation.Validate(
	validation.Number("sample_rate", 0.25).GreaterThan(0).LessThan(1),
	validation.Number("batch_size", 32).Between(1, 256),
)
fmt.Println(err)
// <nil>
```

## Excluded values {#excluded-values}

<a id="notequal"></a>

<a id="notin"></a>

<a id="equal"></a>

### NotEqual · NotIn · Equal {#notequal-notin-equal}

NotIn rejects the listed values and owns a copy of their slice.

```go
channel := "canary"
channelErr := validation.Validate(
	validation.String("channel", channel).NotEqual("stable").NotIn("disabled", "retired"),
	validation.String("confirmation", "canary").Equal(channel),
)
fmt.Println(channelErr)
// <nil>
```

## Deployment approval {#deployment-approval}

<a id="when"></a>

<a id="bool"></a>

<a id="accepted"></a>

<a id="requiredif"></a>

<a id="max"></a>

### When · Bool · Accepted · RequiredIf · Max {#when-bool-accepted-requiredif-max}

RequiredIf applies an emptiness check only when condition is true.

```go
emergency := true
approvalErr := validation.Validate(
	validation.When(emergency, func() validation.Field {
		return validation.Bool("approved", true).Accepted()
	}),
	validation.String("reason", "Restore service").RequiredIf(emergency).Max(200),
)
fmt.Println(approvalErr)
// <nil>
```

## Renewal times {#renewal-times}

<a id="time"></a>

<a id="before"></a>

### Time · Before {#time-before}

Before requires an instant strictly earlier than other.

```go
expiresAt := time.Date(2026, 12, 31, 0, 0, 0, 0, time.UTC)
renewAt := expiresAt.AddDate(0, 0, -7)
err := validation.Validate(validation.Time("renew_at", renewAt).Before(expiresAt))
fmt.Println(err)
// <nil>
```

## Composition {#composition}

<a id="any"></a>

<a id="all"></a>

<a id="not"></a>

### Any · All · Not {#any-all-not}

Any accepts a value when a rule succeeds; operational errors abort evaluation.

```go
// prefix accepts codes from one order namespace.
func prefix(text string) validation.Rule[string] {
	return validation.RuleFunc[string](func(code string) error {
		if strings.HasPrefix(code, text) {
			return nil
		}
		return validation.Invalid("prefix", "Unexpected order prefix.")
	})
}
```

```go
orderCode := validation.All(
	validation.Any(prefix("PO-"), prefix("INV-")),
	validation.Not(prefix("PO-TEST-")),
)
fmt.Println(orderCode.Validate("INV-42"))
// <nil>
fmt.Println(orderCode.Validate("PO-TEST-42"))
// must not satisfy the excluded rule
```

## Evaluation policy {#evaluation-policy}

<a id="new"></a>

<a id="collectall"></a>

<a id="stoponfirsterror"></a>

<a id="formatmessages"></a>

### New · CollectAll · StopOnFirstError · FormatMessages {#new-collectall-stoponfirsterror-formatmessages}

New creates a validator with first-violation-per-field collection and default messages.

```go
validator := validation.New().CollectAll().FormatMessages(func(issue validation.Issue) string {
	return issue.Path + ": " + issue.Code
})

name := validation.String("name", "a").Min(3).Contains("z")
err := validator.Validate(name)

var failures *validation.Errors
if errors.As(err, &failures) {
	fmt.Println(failures.Messages()["name"])
	// [name: min name: contains]
}

err = validator.StopOnFirstError().Validate(name, validation.Number("age", 0).Min(18))

fmt.Println(err)
// name: min
```

## Exact decimals {#exact-decimals}

<a id="decimal"></a>

<a id="maxscale"></a>

### Decimal · MaxScale {#decimal-maxscale}

Decimal starts a deferred chain for signed decimal text without exponent notation.
Values require ASCII integer digits and may include a fractional part with digits after the point.

```go
amount := json.Number("1234.50")
err := validation.Validate(validation.Decimal("amount", amount).Min("0.01").MaxScale(2))
fmt.Println(err)
// <nil>
```

## Currencies {#currencies}

<a id="currency"></a>

<a id="usd"></a>

<a id="eur"></a>

<a id="gbp"></a>

### Currency · USD · EUR · GBP {#currency-usd-eur-gbp}

Currency starts a deferred currency allowlist, configured with selectors such as USD and EUR.
Select at least one currency before validation; string and defined-string inputs are supported.

```go
err := validation.Validate(validation.Currency("currency", validation.EUR).USD().EUR().GBP())
fmt.Println(err)
// <nil>
```

See the [complete currency selector list](#currency-selectors).


<a id="currency-selectors"></a>

## Currency selectors {#currency-selectors-2}

<details>
<summary>All 178 currency selectors</summary>

| Initial | Selectors |
| :--- | :--- |
| A | .AED() · .AFN() · .ALL() · .AMD() · .AOA() · .ARS() · .AUD() · .AWG() · .AZN() |
| B | .BAM() · .BBD() · .BDT() · .BHD() · .BIF() · .BMD() · .BND() · .BOB() · .BOV() · .BRL() · .BSD() · .BTN() · .BWP() · .BYN() · .BZD() |
| C | .CAD() · .CDF() · .CHE() · .CHF() · .CHW() · .CLF() · .CLP() · .CNY() · .COP() · .COU() · .CRC() · .CUP() · .CVE() · .CZK() |
| D | .DJF() · .DKK() · .DOP() · .DZD() |
| E | .EGP() · .ERN() · .ETB() · .EUR() |
| F | .FJD() · .FKP() |
| G | .GBP() · .GEL() · .GHS() · .GIP() · .GMD() · .GNF() · .GTQ() · .GYD() |
| H | .HKD() · .HNL() · .HTG() · .HUF() |
| I | .IDR() · .ILS() · .INR() · .IQD() · .IRR() · .ISK() |
| J | .JMD() · .JOD() · .JPY() |
| K | .KES() · .KGS() · .KHR() · .KMF() · .KPW() · .KRW() · .KWD() · .KYD() · .KZT() |
| L | .LAK() · .LBP() · .LKR() · .LRD() · .LSL() · .LYD() |
| M | .MAD() · .MDL() · .MGA() · .MKD() · .MMK() · .MNT() · .MOP() · .MRU() · .MUR() · .MVR() · .MWK() · .MXN() · .MXV() · .MYR() · .MZN() |
| N | .NAD() · .NGN() · .NIO() · .NOK() · .NPR() · .NZD() |
| O | .OMR() |
| P | .PAB() · .PEN() · .PGK() · .PHP() · .PKR() · .PLN() · .PYG() |
| Q | .QAR() |
| R | .RON() · .RSD() · .RUB() · .RWF() |
| S | .SAR() · .SBD() · .SCR() · .SDG() · .SEK() · .SGD() · .SHP() · .SLE() · .SOS() · .SRD() · .SSP() · .STN() · .SVC() · .SYP() · .SZL() |
| T | .THB() · .TJS() · .TMT() · .TND() · .TOP() · .TRY() · .TTD() · .TWD() · .TZS() |
| U | .UAH() · .UGX() · .USD() · .USN() · .UYI() · .UYU() · .UYW() · .UZS() |
| V | .VED() · .VES() · .VND() · .VUV() |
| W | .WST() |
| X | .XAD() · .XAF() · .XAG() · .XAU() · .XBA() · .XBB() · .XBC() · .XBD() · .XCD() · .XCG() · .XDR() · .XOF() · .XPD() · .XPF() · .XPT() · .XSU() · .XTS() · .XUA() · .XXX() |
| Y | .YER() |
| Z | .ZAR() · .ZMW() · .ZWG() |

</details>

## Development {#development}

```sh
make test
make test-race
make vet
make test-coverage
make generate
make check-generated
```

The root module contains the library and executable examples. The separate docs module contains documentation tooling. See [development](https://github.com/goforj/validation/blob/main/docs/development.md) for checks and [validation contracts](https://github.com/goforj/validation/blob/main/docs/contracts.md) for API behavior.

The [initial release review](https://github.com/goforj/validation/blob/main/docs/release-readiness.md) records the review passes, fixes, and verification evidence.
