---
title: Dependency Injection
description: See how Wire supplies a service to a controller and where to look when a provider is missing.
---

# Dependency Injection

When a controller needs a service, ask for it in the controller's constructor. GoForj uses Wire to generate the calls that create the service and pass it to the controller.

<span id="one-dependency-end-to-end"></span>

## Follow a Constructor

In [Share the User Lookup](/applications/services#share-the-user-lookup), the controller in `internal/users/controller.go` receives its lookup service as an argument.

<!-- go-example: source-backed-excerpt -->
```go
func NewController(service *Service) *Controller {
	return &Controller{service: service}
}
```

The controller generator registers `users.NewController` for you. The example also registers `users.NewService` because it adds the service by hand. A function that supplies a dependency this way is called a *provider*.

<span id="where-the-graph-lives"></span>
<span id="construction-is-not-execution"></span>
<span id="share-a-service-between-apps"></span>
<span id="organize-your-own-injector-sets"></span>
<span id="provider-boundaries"></span>

## What Wire Builds {#providers}

During `forj build`, Wire matches the `*users.Service` returned by `users.NewService` to the argument of `users.NewController`. It writes those calls to `app/wire/wire_gen.go`.

When the app starts, it creates the service, then the controller. Each request uses the service the controller already holds. Each app constructs its own instance. If a provider returns an error, construction stops before the command runs.

<span id="reading-a-failure"></span>
<span id="common-mistakes"></span>
<span id="when-a-dedicated-provider-helps"></span>

## If Wire Can't Find the Service

If the build reports a missing provider for `*users.Service`, check that `users.NewService` is in `appSet` in `app/wire/inject_services_app.go`. Run `forj build` again after fixing the provider set. For other build failures, see [Reading Wire Errors](/developer-tools/reading-wire-errors).

<span id="next-steps"></span>

Once Wire has constructed the app, [App Lifecycle](/apps/app-lifecycle) explains when the command runs and how its resources are closed.
