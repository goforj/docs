---
title: Search
description: Declare a photo search index, provision a local Bleve schema, and verify a typed query.
---

# Search

Search photo titles with a local Bleve index. GoForj keeps the schema in `app/search.go` and generates a named accessor from your search configuration. This example indexes one photo and verifies that a query returns it.

## Enable Search

Start with a Project created in [Quickstart](/getting-started/quickstart). Stop `forj dev` before continuing. Bleve allows one process to own each index path.

Add `search` to the existing `render.components` list in `.goforj.yml`, then install its providers from the Project root.

```bash
forj render
```

Set these values in `.env`. The named path selects the physical directory for the `photos` index.

```dotenv
SEARCH_DRIVER=bleve
SEARCH_SUPPORTED_DRIVERS=bleve
SEARCH_PATH=storage/search
SEARCH_PHOTOS_PATH=storage/search/photos
```

Replace `app/search.go` with the schema below. Keep the map key and `Definition.Name` identical.

<!-- go-example: illustrative-fragment -->
```go
package app

import "goforj.dev/search"

// SearchDefinitions declares the photo projection owned by this app.
func SearchDefinitions() map[string]search.Definition {
	return map[string]search.Definition{
		"photos": {
			Name: "photos",
			Fields: []search.Field{
				{Name: "title", Type: search.TextField, Searchable: true},
			},
		},
	}
}
```

Generate `manager.Photos()` and rebuild the app after the configuration change.

```bash
forj generate --search
forj build
```

## Provision and Query the Index

The app validates the schema when it opens the index. Provision the schema first, while `forj dev` is stopped. The following check provisions the index, adds one photo, and waits for the write to become searchable.

Create `tools/search-check/main.go`. Replace `your/module` with the module path from `go.mod`.

<!-- go-example: illustrative-fragment -->
```go
package main

import (
	"context"
	"fmt"
	"log"
	"time"

	"goforj.dev/search"

	"your/module/app"
	"your/module/internal/cmd"
	"your/module/internal/resources/searches"
)

// Photo contains the searchable photo metadata.
type Photo struct {
	Title string `json:"title"`
}

// main reports whether the photo is searchable.
func main() {
	if err := cmd.LoadEnv(); err != nil {
		log.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	if err := check(ctx); err != nil {
		log.Fatal(err)
	}
}

// check releases the index before returning an error to the command.
func check(ctx context.Context) error {
	definitions := app.SearchDefinitions()
	if err := searches.Provision(ctx, definitions); err != nil {
		return err
	}
	manager, err := searches.NewManager(ctx, definitions)
	if err != nil {
		return err
	}
	defer manager.Close()
	photos := search.Typed[Photo](manager.Photos())
	if err := photos.UpsertAndWait(ctx, "photo-1", Photo{Title: "Sunrise at the lake"}); err != nil {
		return err
	}
	page, err := photos.Search(ctx, "sunrise")
	if err != nil {
		return err
	}
	for _, hit := range page.Hits {
		fmt.Println(hit.ID, hit.Value.Title)
	}
	return nil
}
```

## Verify Search

Run the check from the Project root. Run it again to verify that the index can reopen and update the same document ID.

```bash
go run ./tools/search-check
# photo-1 Sunrise at the lake
```

In an application service, inject `*searches.Manager` and bind `search.Typed[Photo](manager.Photos())` in the constructor. The manager closes the index during app shutdown. This example requires Search v0.3.0 or later.

Use `UpsertAndWait` when the next read must see the write. For asynchronous indexing, keep the receipt from `search.Upsert` and check the outcome from `index.Wait` separately. If the outcome is uncertain, check the receipt before retrying.

## Deploy Search

Keep original photo records and image files outside the index so you can rebuild it. Run `searches.Provision` as a deployment step before starting the app. If an existing index has an incompatible schema, provision a new path, backfill it, then switch the app's configuration.

For multiple replicas, use an externally managed Meilisearch service. Add `meilisearch` to `SEARCH_SUPPORTED_DRIVERS`, run `forj generate --search`, and build a new artifact before selecting that driver. Set the service URL, API key, and an app-specific prefix through deployment configuration.

See the [Search environment reference](/reference/env-vars#search) for named overrides and driver settings, the [Search library](https://github.com/goforj/search) for queries and filters, and [deployment basics](/operations/) for running the built app.
