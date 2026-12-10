---
title: Dependency Injection
description: See how GoForj connects a blog controller to the service that looks up a post.
---

# Dependency Injection

In a blog app, the controller handles HTTP and a service finds posts. Passing the service to the controller's constructor is **dependency injection**. GoForj uses Wire to generate the calls that connect them.

<span id="one-dependency-end-to-end"></span>
<span id="follow-a-constructor"></span>

## What the Controller Needs

The controller in `internal/posts/controller.go` takes the blog's lookup service as an argument.

<!-- go-example: source-backed-excerpt -->
```go
func NewController(service *Service) *Controller {
	return &Controller{service: service}
}
```

For `GET /api/v1/posts/42`, the handler calls `c.service.Find("42")`. A command that publishes a post can take the same service in its constructor.

<span id="where-the-graph-lives"></span>
<span id="organize-your-own-injector-sets"></span>
<span id="provider-boundaries"></span>
<span id="when-a-dedicated-provider-helps"></span>

## How Wire Finds the Service {#providers}

A **provider** is a function that supplies a dependency. Here, `posts.NewService` returns the `*posts.Service` the controller needs.

`forj make:controller posts` registers the controller automatically. To register your service, import your module's `internal/posts` package in `app/wire/inject_services_app.go` and add its constructor to `appSet`.

<!-- go-example: illustrative-fragment -->
```go
var appSet = wire.NewSet(
	posts.NewService,
)
```

<span id="construction-is-not-execution"></span>
<span id="share-a-service-between-apps"></span>

## See the Generated Calls

Run `forj build` from the project root. Open `app/wire/wire_gen.go` and look for these two lines.

<!-- go-example: illustrative-fragment -->
```go
service := posts.NewService()
postsController := posts.NewController(service)
```

Wire writes those calls at build time. They run when the app starts, so requests to that controller share the service it received. A unit test can call the same constructors directly.

Each app has its own provider sets. If an `admin` app also uses the service, register the same constructor under `app/admin/wire/`. The admin process creates its own instance.

<span id="reading-a-failure"></span>
<span id="common-mistakes"></span>

## If Wire Can't Find the Service

A missing registration shows up during `forj build`. In a module named `example.com/blog`, these two phrases in the error identify the missing type and its caller.

```text
no provider found for *example.com/blog/internal/posts.Service
needed by *example.com/blog/internal/posts.Controller
```

Check the service constructor's return type and its entry in the app's `appSet`, then rebuild. Wire rewrites `wire_gen.go` for you. For duplicate providers or interface bindings, see [Reading Wire Errors](/developer-tools/reading-wire-errors).

<span id="next-steps"></span>

A provider can also return an error at startup, for example when a required setting is missing. That error stops the app before the command runs. See [App Lifecycle](/apps/app-lifecycle) for startup and shutdown.
