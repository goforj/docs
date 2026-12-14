---
title: URL Generation
description: Build relative links, encode path and query values, and use APP_URL for public URLs in GoForj apps.
---

# URL Generation

For a link inside your app, build a path such as `/api/v1/users/42`. For a link in an email, include the public origin from `APP_URL` so the recipient can open it outside the app.

## Build a Relative Link

Use Go's `net/url` package to escape one path segment at a time. Leave the slashes between segments intact.

<!-- go-example: illustrative-fragment -->
```go
id := "user 123"
path := "/api/v1/users/" + url.PathEscape(id)
fmt.Println(path)
// /api/v1/users/user%20123
```

Validate IDs against the route's expected format. Escaping alone still allows values such as `.` and `..`.

## Add Query Parameters

Use `url.Values` so that an ampersand inside a value stays part of that value. Use `Add` for repeated keys.

<!-- go-example: illustrative-fragment -->
```go
query := url.Values{}
query.Set("q", "Ada & Grace")
query.Add("role", "author")
query.Add("role", "editor")
fmt.Println("/api/v1/users?" + query.Encode())
// /api/v1/users?q=Ada+%26+Grace&role=author&role=editor
```

## Generate an Absolute URL

For links in emails and notifications, read the public origin from your deployment configuration. A request's `Host` header can come from the client.

```dotenv
APP_URL=https://app.example.test
```

Check at startup that `APP_URL` contains an HTTP or HTTPS scheme and host without credentials, a path, query, or fragment. For an app served at the domain root, prepend that origin to the `path` from the first example.

<!-- go-example: illustrative-fragment -->
```go
origin := strings.TrimRight(os.Getenv("APP_URL"), "/")
fmt.Println(origin + path)
// https://app.example.test/api/v1/users/user%20123
```

## Link to a Created Resource

Set `Location` before sending a [201 response](/applications/responses-errors#headers-and-cookies). A relative link works for a client on the same site.

<!-- go-example: illustrative-fragment -->
```go
ctx.SetHeader("Location", "/api/v1/users/" + url.PathEscape(user.ID))
return ctx.JSON(http.StatusCreated, user)
```

<span id="verify-the-urls"></span>

In an [HTTP test](/testing/http-tests#route-tests), follow `Location` with a GET and check that it returns the user you just created.
