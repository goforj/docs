---
title: Save and List Posts
description: Save a blog post in SQLite and list posts newest first through the App's HTTP API.
---

# Save and List Posts

Give your blog two endpoints. `POST /api/v1/posts` saves a post's title and body. `GET /api/v1/posts` lists the posts, newest first.

## Add the Routes

Start with the [posts table](/data/migrations#create-a-migration) and the [post repository with its `ListNewest` query](/data/repositories#generate-a-repository). In your Web API App, generate the controller.

```bash
forj make:controller posts
```

GoForj registers the controller for you. Replace `internal/posts/controller.go` with the following code.

<!-- go-example: illustrative-fragment -->
```go
package posts

import (
	"net/http"
	"strings"
	"time"

	"github.com/goforj/web"
)

// Controller serves the blog's posts.
type Controller struct {
	repo *PostRepo
}

// NewController receives the repository registered by make:model.
func NewController(repo *PostRepo) *Controller {
	return &Controller{repo: repo}
}

// Routes exposes the collection under the App's API route group.
func (c *Controller) Routes() []web.Route {
	return []web.Route{
		web.NewRoute(http.MethodPost, "/posts", c.Store),
		web.NewRoute(http.MethodGet, "/posts", c.Index),
	}
}

// Store accepts the fields a blog author can set.
func (c *Controller) Store(ctx web.Context) error {
	var input struct {
		Title string `json:"title"`
		Body  string `json:"body"`
	}
	if err := ctx.Bind(&input); err != nil {
		return ctx.Text(http.StatusBadRequest, "invalid post")
	}
	if strings.TrimSpace(input.Title) == "" || strings.TrimSpace(input.Body) == "" {
		return ctx.Text(http.StatusUnprocessableEntity, "title and body are required")
	}

	post := Post{Title: input.Title, Body: input.Body, CreatedAt: time.Now().UTC()}
	if err := c.repo.Create(ctx.Context(), &post); err != nil {
		return err
	}
	return ctx.JSON(http.StatusCreated, post)
}

// Index lists posts in the order readers see them on the blog.
func (c *Controller) Index(ctx web.Context) error {
	posts, err := c.repo.ListNewest(ctx.Context())
	if err != nil {
		return err
	}
	return ctx.JSON(http.StatusOK, posts)
}
```

## Save a Post

Start `forj dev`. In a second terminal, send the title and body as JSON.

```bash
curl http://localhost:3000/api/v1/posts \
  -H 'Content-Type: application/json' \
  -d '{"title":"First post","body":"Welcome to the blog."}'
```

Expect `201 Created` and the saved post, including its database ID.

## Verify Persistence

Restart `forj dev`, then list the posts.

```bash
curl http://localhost:3000/api/v1/posts
```

Look for the same ID and title in the response. To let readers reply to that post, [add a comments table](/data/migrations#add-comments-to-posts).
