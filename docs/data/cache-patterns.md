---
title: Cache
searchTitle: Use Redis and Other Cache Drivers
description: Cache the saved post list, choose named stores, and verify expiration and shared-cache behavior.
---

# Cache {#cache-patterns}

Cache the blog’s post list when repeated reads would otherwise run the same SQLite query. Keep the records in SQLite so the app can rebuild the list after a cache miss or restart.

## When to Use Cache

Use cache for data you can reload or recompute, such as derived summaries, short-lived lookups, session state, and rate limit counters. A cache value can disappear at any time. Coordination locks also need an explicit expiry and a plan for work that outlives the lock.

Start with memory cache for one-process development. API, worker, and scheduler processes each have their own memory cache, even on the same host.

## Access Cache from Application Code

Start with [Save and List Posts](/data/save-posts). Stop `forj dev` while you add the cache component to the existing `render.components` list in `.goforj.yml`. Preserve the other components, then run:

```bash
forj render
```

In `.env`, select the local cache:

```text
CACHE_SUPPORTED_DRIVERS=memory
CACHE_DRIVER=memory
```

`internal/resources/caches` owns the default and named stores. Inject its manager into the controller, then select the store in the constructor. The root app also exposes `app.Cache()` and `app.Caches()` for app-level composition.

## Cache the Post List

In `internal/posts/controller.go`, add imports for `goforj.dev/cache` and `your/module/internal/resources/caches`. Replace `your/module` with the module path in `go.mod`. Update the controller and its constructor to use the default cache.

<!-- go-example: illustrative-fragment -->
```go
// Controller serves the blog's posts.
type Controller struct {
	repo  *PostRepo
	cache *cache.Cache
}

// NewController selects the default cache configured for the blog.
func NewController(repo *PostRepo, manager *caches.Manager) *Controller {
	return &Controller{repo: repo, cache: manager.Default()}
}
```

Replace `Index` in the same file. On a cache miss, `Remember` calls `ListNewest` and stores the result for 30 seconds.

<!-- go-example: illustrative-fragment -->
```go
// Index lets readers share the latest post list for up to 30 seconds.
func (c *Controller) Index(ctx web.Context) error {
	posts, err := c.cache.Remember(ctx.Context(), "posts:list:v1", 30*time.Second,
		func() ([]Post, error) {
			return c.repo.ListNewest(ctx.Context())
		})
	if err != nil {
		return err
	}
	return ctx.JSON(http.StatusOK, posts)
}
```

Run `forj build` to regenerate the controller wiring, then start `forj dev`. Saving a post still writes directly to SQLite. Readers may see the previous list for up to 30 seconds.

### Expiration and Invalidation

If your workflow needs a fresher list, delete `posts:list:v1` in `Store` after `c.repo.Create` succeeds with `c.cache.Delete(ctx.Context(), "posts:list:v1")`. Handle deletion errors separately from the committed write so clients do not retry a successful save as though it failed.

Deletion and the database commit are separate operations. A concurrent reader can load old rows before the commit and refill the cache after deletion. Use a stronger coordination strategy when stale results are unacceptable. Keep the TTL as a limit on staleness, and change the key version when the cached representation changes.

The example returns cache read and write errors to the caller through `Remember`. If you choose to serve database results during cache outages, implement and test that fallback explicitly.

## Verify Cache Behavior

With `forj dev` running, use a second terminal to populate the cache:

```bash
curl http://localhost:3000/api/v1/posts
```

Expect the saved post list from SQLite. [Save another post](/data/save-posts#save-a-post) with a different title, then repeat the GET immediately. The list can still show the previous result. Repeat it after 30 seconds to see the new record.

### Check a cache hit in a test

Give each test its own cache. This fragment uses `ctx := t.Context()`, `time` and `goforj.dev/cache`. Calling the same loader twice through `Remember` should run it once.

<!-- go-example: illustrative-fragment -->
```go
c := cache.NewMemory()
loads := 0
for range 2 {
	_, err := c.Remember(ctx, "post:42", time.Minute, func() (string, error) {
		loads++
		return "First post", nil
	})
	if err != nil {
		t.Fatal(err)
	}
}
if loads != 1 {
	t.Fatalf("loaded %d times, want 1", loads)
}
```

To check invalidation, delete the key and repeat the lookup. The loader should run a second time. Test repository failures and cache failures separately.

<span id="good-uses"></span>

## Choosing Cache Drivers

| Need | Driver choice |
| --- | --- |
| One-process development and focused tests | memory |
| Local cache files that survive a process restart | file |
| Shared values across API, workers, or hosts | Redis, Memcached, NATS, DynamoDB, or SQL-backed cache |
| Shared locks or rate limits | A backend that supports the required operation, with explicit TTLs |

`CACHE_SUPPORTED_DRIVERS` selects the drivers compiled into the binary. `CACHE_DRIVER` selects the default store at runtime. Named settings add named accessors after `forj build`:

```text
CACHE_SUPPORTED_DRIVERS=memory,redis
CACHE_DRIVER=memory
CACHE_SESSIONS_DRIVER=redis
```

This creates `app.Caches().Sessions()`. Configure its connection using the [cache environment reference](/reference/env-vars#cache). During `forj dev`, an app listed in `dev.apps` rebuilds after environment changes. See [Build and Generate](/reference/cli#build-and-generate) for focused generation workflows.

## Cache Shell

Inspect Redis stores with `forj cache`, the alias for the app's `cache:shell` command. Select a named store with its app-facing name:

```bash
forj cache
forj cache sessions
forj cache --store sessions
```

GoForj tries `redis-cli` locally, then the generated Docker Compose `redis` service when available. Select a method or print the command to inspect it:

```bash
forj cache --method local
forj cache --method compose
forj cache --print
```

Run a command without an interactive shell, or pass native `redis-cli` arguments after `--`:

```bash
forj cache --exec "PING"
# PONG
forj cache sessions --exec "PING"
# PONG
forj cache -- PING
# PONG
forj cache sessions -- GET user:1
```

## Local and Production Drivers

Choose a shared backend when several processes need the same values. Persistence in a cache backend does not make cached data the source of truth. Check the [cache library reference](/cache) for supported operations and driver limits.

Before releasing a Redis deployment, run `./bin/app cache:shell --exec "PING"` against the deployed configuration. Expect `PONG`. For a named store, add `--store sessions`. This verifies connectivity, while TTL, invalidation, and fallback behavior still need service tests.

In a split deployment, exercise the cache workflow through every API, worker, or scheduler process that depends on it. Check readiness after startup. An API probe does not establish that a separate worker has the same credentials or network access.

## Next Steps

- [File Storage](/data/storage-patterns) shows how to export records to a disk.
- [Named Resources](/apps/named-resources) explains named accessors.
- [Driver Selection](/data/driver-selection) compares backend requirements.
- [Cache](/cache) documents standalone construction and the full package API.
