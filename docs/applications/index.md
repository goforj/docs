---
title: The Basics
description: Handle an HTTP request, manage browser state, and trace what your app does.
---

# The Basics {#applications}

Build an endpoint in [Your First Route](/getting-started/first-route). Then follow the path of a request to see where each piece belongs.

## Handle a Request {#choose-a-task}

1. [Routing](/applications/routes) matches a request to a [handler](/applications/controllers). [Middleware](/applications/middleware) applies policy around that handler.
2. The handler reads the [request](/applications/requests), [validates its input](/applications/requests-validation), and passes it to an [application service](/applications/services).
3. The handler turns the result into a [response](/applications/responses-errors). Use [URL Generation](/applications/url-generation) when it needs a location to return.

## Manage Browser State

[Session](/security/sessions-cookies) explains how GoForj keeps a user signed in. [Cookies](/applications/cookies) covers state the browser sends on later requests. Use [CSRF Protection](/applications/csrf-protection) for actions that use cookies to authenticate.

## Diagnose Requests

[Error Handling](/applications/error-handling) covers what the app returns when work fails. Use [Logging](/operations/logging) to record what happened and [Tracing](/applications/tracing) to follow a request across services.

## Digging Deeper

Use the Digging Deeper sidebar to add capabilities such as [Cache](/data/cache-patterns), [Feature Flags](/applications/feature-flags), or [Queues](/async/queues). If you're choosing between queued work, events, and schedules, start with [Background Work](/async/).

## Next Steps {#related-sections}

[Read request inputs](/applications/requests) in the App from your first route. Then [add a POST endpoint](/applications/requests-validation) and [test the registered routes](/testing/http-tests#route-tests).
