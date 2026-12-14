---
title: Notifications
description: Send alerts through configured notification senders, starting with redacted local capture.
---

# Notifications

Send an alert when a photo is ready or an operator needs to act. GoForj provides configured senders through `internal/resources/notifications`, with a `log` driver for local capture and a `webhook` driver for delivery to a configured endpoint.

Each send runs synchronously in the caller. Use [Mail](/applications/mail) for email composition. Use a [durable queue](/async/queues#driver-configuration) when an alert needs deferred execution or retries.

## Enable Notifications

Start with the App from [Quickstart](/getting-started/quickstart). Stop `forj dev` and add `notification` to the existing `render.components` list in `.goforj.yml`. Render the notification manager and its Wire providers.

```bash
forj render
```

Use these settings in `.env` to capture notifications locally.

```dotenv
NOTIFICATION_DRIVER=log
NOTIFICATION_SUPPORTED_DRIVERS=log
```

The manager owns sender configuration and transport cleanup. Your application code borrows a `notification.Sender` through constructor injection.

## Send a Local Alert

From the Project root, create a command.

```bash
forj make:command alerts:send
```

The generator creates `internal/alerts/send_cmd.go`, adds its provider to `app/wire/inject_cmd_app.go`, and exposes it in `app/commands.go`.

Replace `internal/alerts/send_cmd.go` with this file. Replace `example.com/photodrop` in the import with your module path from `go.mod`.

<!-- go-example: illustrative-fragment -->
```go
package alerts

import (
	"context"

	"goforj.dev/command"

	"example.com/photodrop/internal/resources/notifications"
	"github.com/goforj/notification"
)

// SendCmd captures a sample alert through the configured sender.
type SendCmd struct {
	sender notification.Sender
}

// NewSendCmd selects the app's default sender at the provider boundary.
func NewSendCmd(manager *notifications.Manager) *SendCmd {
	return &SendCmd{sender: manager.Default()}
}

// Define exposes alerts:send in the App command list.
func (c *SendCmd) Define(cmd *command.Command) {
	cmd.Name("alerts:send").Summary("Send a sample alert")
}

// Run preserves command cancellation during the send.
func (c *SendCmd) Run(ctx context.Context) error {
	return c.sender.Send(ctx, notification.Message{
		Title: "Photo ready",
		Body:  "Photo 42 is ready to view.",
	})
}
```

`NewSendCmd` receives the manager from the app's existing providers and selects its default sender. The command retains the sender contract, so its send call stays the same when configuration selects another driver. Use the same constructor pattern in an [application service](/applications/services) when several callers share the alert workflow.

## Verify Local Capture

Build to update the Wire call, then send the alert.

```bash
forj build &&
  forj alerts:send
# INFO notification captured status=captured
```

The log driver omits the message title and body. A successful call proves local capture. With a webhook, success means provider acceptance, which does not prove that a recipient saw the alert.

## Configure Webhook Delivery

Destinations and credentials belong in deployment configuration. Follow the [notification environment reference](/reference/env-vars#notifications) to add `webhook` to `NOTIFICATION_SUPPORTED_DRIVERS` and configure its URL, format, timeout, and optional bearer token. Run `forj generate --notification` and `forj build` after adding a supported driver or named sender.

For a Slack incoming webhook, set `NOTIFICATION_WEBHOOK_FORMAT=slack`.

Named senders provide separate destinations. For example, declaring `NOTIFICATION_ALERTS_DRIVER` creates `manager.Alerts()`. Select that accessor in the constructor instead of `manager.Default()`. Each named webhook needs its own URL.

Changing the active driver within the compiled manifest requires configuration and a restart. The manager makes no network requests during construction and closes its owned transports during app shutdown.

## Use a Native Provider

Choose a driver from the [Notification library catalog](/notification#drivers). For drivers in separate Go modules, follow the [installation instructions](/notification#installation). The example below uses the Discord driver from the root module.

Set `PHOTO_ALERTS_DISCORD_WEBHOOK_URL` in the App environment. Add this provider and its imports to `app/wire/inject_services_app.go`, then add `providePhotoAlerts` to the existing `appSet`. Wire calls the cleanup function when the App releases the provider.

<!-- go-example: illustrative-fragment -->
```go
import (
	"errors"
	"fmt"
	"os"
	"strings"

	"github.com/goforj/notification"
	"github.com/goforj/notification/driver/discord"
)

// providePhotoAlerts owns the Discord sender and its transport.
func providePhotoAlerts() (notification.Sender, func(), error) {
	endpoint := strings.TrimSpace(os.Getenv("PHOTO_ALERTS_DISCORD_WEBHOOK_URL"))
	if endpoint == "" {
		return nil, nil, errors.New("PHOTO_ALERTS_DISCORD_WEBHOOK_URL is required")
	}
	driver, err := discord.New(discord.Config{URL: endpoint})
	if err != nil {
		return nil, nil, fmt.Errorf("configure photo alerts: %w", err)
	}
	return notification.New(driver), func() { _ = driver.Close() }, nil
}
```

In `internal/alerts/send_cmd.go`, remove the `internal/resources/notifications` import and let the constructor receive the sender directly.

<!-- go-example: illustrative-fragment -->
```go
// NewSendCmd receives the application-owned sender from Wire.
func NewSendCmd(sender notification.Sender) *SendCmd {
	return &SendCmd{sender: sender}
}
```

Run `forj build` to regenerate the wiring. Run `forj alerts:send` to send the photo-ready alert to the configured Discord destination. A different provider can return the same `notification.Sender` interface. For actions such as acknowledging or resolving an alert, inject the [incident lifecycle interface](/notification#incident-lifecycle) into the command that needs it.

## Test and Retry Sends

For unit tests, construct the command or service with a recording implementation of `notification.Sender`, then assert the title, body, and returned error. Keep tests independent of real destinations. The [Notification library](https://github.com/goforj/notification) documents test helpers and error classifications.

The manager adds no workers, retries, fallback, or fanout. Return send errors to the caller as the command does above. For durable background delivery, call the sender from a [job handler](/async/jobs) and choose an appropriate queue driver. Account for duplicate alerts when [retrying jobs](/async/retries-idempotency), especially when a request times out after the provider may have accepted it.
