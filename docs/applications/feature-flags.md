---
title: Feature Flags
description: Load a flag from a JSON file and read it through the generated GoForj feature manager.
---

# Feature Flags

Use a feature flag to choose when the blog shows posts in a grid. Keep the rollout decision in a flag definition so you can change it without rebuilding the app.

## Enable Feature Flags

In the CLI Project from [Quickstart](/getting-started/quickstart), stop `forj dev` and add `feature` to the existing `render.components` list in `.goforj.yml`. From the Project root, render the feature manager and generate a command to check the decision.

```bash
forj render &&
  forj make:command posts:layout
```

## Define the Flag

Create `storage/flags/posts.json` with an initially disabled grid layout.

```json
{
  "schema": 1,
  "flags": {
    "post-grid": { "default": false }
  }
}
```

Select the file source in `.env`. The path is relative to the process working directory.

```dotenv
FEATURE_DRIVER=file
FEATURE_PATH=storage/flags/posts.json
```

## Read the Flag

Replace `internal/posts/layout_cmd.go` with this file. Use your module path from `go.mod` in place of `your/module`.

<!-- go-example: illustrative-fragment -->
```go
package posts

import (
	"context"
	"fmt"

	"goforj.dev/command"

	"your/module/internal/resources/features"
)

// LayoutCmd prints the layout selected for posts.
type LayoutCmd struct {
	features *features.Manager
}

// NewLayoutCmd receives the feature manager from the App.
func NewLayoutCmd(manager *features.Manager) *LayoutCmd {
	return &LayoutCmd{features: manager}
}

// Define exposes posts:layout in the App command list.
func (c *LayoutCmd) Define(cmd *command.Command) {
	cmd.Name("posts:layout").Summary("Show the active post layout")
}

// Run prints the layout controlled by the post-grid flag.
func (c *LayoutCmd) Run(ctx context.Context) error {
	layout := "list"
	if c.features.Default().Enabled(ctx, "post-grid") {
		layout = "grid"
	}
	fmt.Println(layout)
	return nil
}
```

Inject the same manager into the service that chooses the layout. Use `Default()` to select the default evaluator. An undefined boolean flag returns `false`.

## Verify the Decision

Build and run the command.

```bash
forj build &&
  forj posts:layout
# list
```

Change `post-grid`'s `default` to `true` in `storage/flags/posts.json` and run the command again.

```bash
forj posts:layout
# grid
```

## Test a targeted rollout

Give editors a preview of the grid in a unit test. This fragment uses `ctx := t.Context()` and the `goforj.dev/feature` package. The first matching `When` rule wins. Other readers get the list by default.

<!-- go-example: illustrative-fragment -->
```go
flags, err := feature.NewMemory(ctx, map[string]feature.Flag{
	"post-grid": feature.Default(false).When("role", "editor", true),
})
if err != nil {
	t.Fatal(err)
}
editor := feature.Target{Key: "user-42", Attributes: map[string]any{"role": "editor"}}
if !flags.For(editor).Enabled(ctx, "post-grid") {
	t.Fatal("expected the grid for editors")
}
```

Keep the generated manager in the app so changes to the file reach the running process.

## Roll Out a Feature

Running Apps refresh file sources during their lifecycle. Startup requires a valid file. If a later update is invalid, the evaluator keeps the last valid definitions. Apply rollout rules to a stable user or tenant key. Capture a snapshot when several decisions in one request must use the same definition revision.

Use the [Feature library](/feature#quick-start) for targeting, typed values, and snapshots. The [Environment Reference](/reference/env-vars#feature-flags) covers memory sources, named evaluators, and refresh settings. Keep access checks in your authorization policy.
