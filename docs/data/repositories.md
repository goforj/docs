---
title: Repositories
description: Generate a repository for blog posts, add a newest-first query, and test it against SQLite.
---

# Repositories

A repository gives your App Go methods for reading and writing a table. Generate one from the blog's `posts` table, then add a query that lists the newest posts first.

## Generate a Repository

Apply the [posts migration](/data/migrations#create-a-migration), then run the model generator from the Project root.

```bash
forj make:model posts --package posts
```

GoForj writes `Post` and `PostRepo` to `internal/posts/post.go` and registers the repository with the App. A controller or service can now take `*PostRepo` in its constructor. Use the generated `Create` method to save a post and `ByID` to look one up.

## List the Newest Posts

Put custom queries in `internal/posts/queries.go`. Pass the caller's context to `Builder` so cancellation reaches the database.

<!-- go-example: illustrative-fragment -->
```go
package posts

import "context"

// ListNewest returns posts in reverse creation order.
func (r *PostRepo) ListNewest(ctx context.Context) ([]Post, error) {
	db, err := r.Builder(ctx)
	if err != nil {
		return nil, err
	}
	var posts []Post
	if err := db.Order("created_at DESC, id DESC").Find(&posts).Error; err != nil {
		return nil, err
	}
	return posts, nil
}
```

The ID breaks ties when two posts have the same creation time. Use this method in [Save and List Posts](/data/save-posts).

## Test the Query {#testing}

Save two posts in a temporary SQLite database and verify that `ListNewest` returns the newer one first.

::: details Test file: internal/posts/queries_test.go
Use your module path from `go.mod` in the database import.

<!-- go-example: illustrative-fragment -->
```go
package posts

import (
	"context"
	"testing"
	"time"

	"your/module/internal/resources/database"
)

// TestListNewest verifies the query orders persisted posts newest first.
func TestListNewest(t *testing.T) {
	connections := database.NewIsolatedSQLiteConnections(t.TempDir(), "app")
	t.Cleanup(func() {
		if err := connections.Close(context.Background()); err != nil {
			t.Error(err)
		}
	})
	db, err := connections.Default()
	if err != nil {
		t.Fatal(err)
	}
	if err := db.AutoMigrate(&Post{}); err != nil {
		t.Fatal(err)
	}

	ctx := t.Context()
	repo := NewPostRepo(connections)
	for index, title := range []string{"First post", "Second post"} {
		post := Post{Title: title, CreatedAt: time.Unix(int64(index), 0).UTC()}
		if err := repo.Create(ctx, &post); err != nil {
			t.Fatal(err)
		}
	}
	got, err := repo.ListNewest(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 2 || got[0].Title != "Second post" || got[1].Title != "First post" {
		t.Fatalf("posts = %+v, want Second post then First post", got)
	}
}
```
:::

Run the test from the Project root.

```bash
go test ./internal/posts -run '^TestListNewest$'
```

For queries that depend on database-specific SQL or locking, run an [integration test](/testing/integration-tests) against the engine you deploy.
