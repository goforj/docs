---
title: Authorization
description: Check draft ownership in a GoForj App, declare HTTP permissions and test revocation with a signed-in client.
---

# Authorization

A member can edit a draft in one workspace and have no access to the same record through another. Put the check in the service that changes the draft. HTTP handlers, jobs and commands can then call the same method.

::: info Development version
This guide covers the development CLI. Check `forj new --schema` for `authorization` and `rbac`. The renderer selects compatible Go module versions, including the ORM adapter when you enable persistent roles.
:::

## Check Ownership

Select **Authorization** in a new Project or add `authorization` to the owning App's components in `.goforj.yml` and run `forj render`. An ownership check works without a database or [Auth](/security/auth).

From the Project root, create the policy in the articles package.

```bash
forj make:policy articles:edit
```

The command creates `internal/articles/edit_policy.go`. Its default implementation denies every edit. Replace the file with this implementation. Supply the member from verified workspace membership and load the draft from storage before calling `Rename`.

```go
// Package articles applies workspace ownership rules to stored drafts.
package articles

import (
	"context"

	"github.com/goforj/authz"
)

// Member represents an account verified in the active workspace.
type Member struct { Workspace, Account string }

// Draft carries the stored owner and workspace alongside the editable title.
type Draft struct { Workspace, Owner, Title string }

// EditPolicy grants access only within the owner's workspace.
func EditPolicy(ctx context.Context, actor Member, draft Draft) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	if actor.Account == "" || actor.Workspace == "" {
		return authz.ErrUnauthenticated
	}
	if draft.Workspace != actor.Workspace || draft.Owner != actor.Account {
		return authz.ErrDenied
	}
	return nil
}

// Rename checks the stored draft before accepting a new title.
func (d *Draft) Rename(ctx context.Context, actor Member, title string) error {
	if err := EditPolicy(ctx, actor, *d); err != nil {
		return err
	}
	d.Title = title
	return nil
}
```

Save this test in `internal/articles/edit_policy_test.go`.

```go
// Package articles applies workspace ownership rules to stored drafts.
package articles

import (
	"testing"

	"github.com/goforj/authz"
)

// TestRename checks both identity boundaries and the resulting title.
func TestRename(t *testing.T) {
	d := Draft{Workspace: "north", Owner: "alice", Title: "Draft"}
	for _, actor := range []Member{{"north", "bob"}, {"south", "alice"}} {
		if err := d.Rename(t.Context(), actor, "Wrong"); err != authz.ErrDenied || d.Title != "Draft" {
			t.Fatal(actor, err, d.Title)
		}
	}
	if err := d.Rename(t.Context(), Member{"north", "alice"}, "Ready"); err != nil || d.Title != "Ready" {
		t.Fatal(err, d.Title)
	}
}
```

Run `go test ./internal/articles`. The test checks that a different member and the same account in another workspace both leave the title unchanged. Only Alice in the north workspace can rename the draft.

## Declare Route Access

For a new Web API App with Authorization, keep the controller mounts in `app/routes.go`. Wire passes the declared groups to `AuthorizeRoutes` in `app/authorization_http.go`. That file belongs to the App. In an existing App, rendering preserves the current routes and controller providers. To opt in to this step, change the return type of `ProvideRoutes` to `DeclaredRoutes` and add `app.AuthorizeRoutes` to `appHttpControllerSet` in `app/wire/inject_http_controllers_app.go`. Import the App package using your module path.

Mark each protected mount with `RequireDeclaration` in `app/routes.go`. To protect the sample controller after Auth verifies the session, use the following mount.

```go
protected := api.With(authService.RequireAuth)
declared := protected.With(RequireDeclaration)
declared.Mount(helloController.Routes())
```

In `app/authorization_http.go`, declare one rule per method and full mounted path in each marked group. For example, the sample route uses `"GET /api/v1/hello": {Authenticated: true}` with Auth. Without Auth, the sample is explicitly public. Two groups can mount the same controller under different prefixes and use different rules. A missing or ambiguous declaration stops assembly. Unmarked groups keep their existing middleware.

| Rule | Behavior |
| --- | --- |
| `RouteAccess{Public: true}` | Skip the grant resolver. Existing group middleware still runs. |
| `RouteAccess{Authenticated: true}` | Require the resolver to verify the caller. |
| `RouteAccess{Permission: "articles:edit"}` | Require the verified caller's grants to include the permission. |

With Auth, mount protected routes behind `authService.RequireAuth`. Read the verified account with `auth.CurrentUser(r)`. For a custom identity provider, return `authz.ErrUnauthenticated` when the identity is missing. Return lookup failures unchanged. An empty grant set with a nil error represents an authenticated caller with no permissions.

Run `forj build` and `forj route:list --json`. Check the middleware names on the actual path. Test the request without credentials, with a signed-in member who lacks access, and with a permitted member. The expected responses are 401, 403 and the handler's success status.

## Resolve Roles

Declare fixed roles in `app/authorization.go` and inject `*authz.Access` into the service. Resolve current membership before calling `access.Grants`. Filter visible records in the query before counting, paginating or exporting them.

For editable roles, add `rbac` and a database to the owning App's existing components. This example uses SQLite and enables the optional Cache component.

```yaml
render:
  components: [cli, web_api, authorization, rbac, database_sqlite, cache]
```

Run `forj render` and review the new migration in `migrations/app/default`. On a fresh database, apply it with `forj migrate`. If you already have role tables, reconcile the migration history before running any table creation statements.

The first App with `rbac` owns the migration. If only `backoffice` enables it, look in `migrations/backoffice/default` and run `forj backoffice migrate`. When several Apps share role tables, keep that single owner. Point their `NewRoles` providers at the same database.

For a separate role database, copy the migration into that App's [migration directory](/data/migrations#multi-app-projects), run `forj render` and migrate the App by name. For example, use `migrations/admin/default` and `forj admin migrate` for an independent admin database.

The App owns `app/rbac.go`. Wire injects the `*rbac.Store` returned by `NewRoles`. In a service that already has a verified workspace and account, resolve grants once for the operation.

```go
grants, err := roles.Grants(ctx, workspaceID, accountID)
if err != nil {
	return err
}
return grants.Require("articles:edit")
```

Reuse the grants within this request. Each `grants.Require` check runs in memory. Check ownership and the stored workspace separately when the action depends on the record. Resolve grants again on the next request.

For a job, queue the verified identity and record identifiers. Resolve grants again when the worker runs.

## Cache Membership

The generated `NewRoles` provider wraps the ORM store with `rbac.NewCached`. By default, the first request for a workspace loads its role definitions and the requesting account's assignments. The first request for another account loads just that account's assignments. Within one role store, concurrent requests for the same uncached account in that workspace share one assignment query.

A warm lookup checks the workspace revision on the primary database. Concurrent requests for the same workspace can share a query that starts after they arrive. If a worker revokes access, the next lookup sees the change without waiting for cache expiry. If the primary is unavailable, the lookup returns an error and no grants.

With the Cache component, the provider uses `stores.Default().Store()`. The default Driver keeps entries in memory. Without that component, the provider creates its own GoForj memory store. In both cases each role store manages its own entries. If you enabled Cache after the first render, edit `app/rbac.go` to use the configured manager. Rendering preserves your provider.

Change the `rbac.CacheConfig` in `NewRoles` to choose how much data to load.

| Mode | When to use it | What it keeps |
| --- | --- | --- |
| `rbac.PerUser` | Most Apps, including large workspaces | Up to 65,536 entries per role store across workspaces by default, including accounts with no roles. Each entry expires after 15 minutes. |
| `rbac.PerScope` | Small workspaces where most members are active | Every assignment in a workspace from its first lookup. |
| `rbac.OnStartup` | A known set of small workspaces that must be ready before serving | Every assignment in the workspaces listed in `Scopes`. Lookups outside that list fail. |

To cap one store at 10,000 active memberships, change the return statement in `NewRoles`. This example uses the Cache component and the ORM store that the provider opens as `source`.

```go
return rbac.NewCached(ctx, source, rbac.CacheConfig{
	Store:    stores.Default().Store(),
	Load:     rbac.PerUser,
	MaxUsers: 10_000,
})
```

Only `PerUser` uses `Store`, `MaxUsers` and `TTL`. Both bulk modes keep whole workspaces in memory. To preload two workspaces, replace the configuration with `rbac.CacheConfig{Load: rbac.OnStartup, Scopes: []string{"north", "south"}}`. Apply migrations before switching to startup loading. The provider reads those tables during construction.

### Run With One Writer

Set `SingleWriter: true` only if the same role store handles every edit. With a memory Driver, warm lookups then issue no SQL. An edit commits to the database before the role store updates the cache. A request that overlaps the update can reload the workspace from the primary. If the cache update fails, the store discards the old state. A delayed cache write cannot restore a revoked grant.

Leave `SingleWriter` off if another server, worker or CLI process can change roles. A revision check can race with a later edit. For a sensitive write, check the revision again when committing the change. Stop on a lookup error. Restart role stores after restoring a database backup.

For atomic account creation and initial membership, pass the same ORM transaction to `ormauth.New(tx, dialect)` and `ormrbac.New(tx)`. Borrowed transactions cannot populate the cache. In single-writer mode, wrap the entire transaction in `roles.Scope(workspaceID).ExternalWrite(func() error { ... })`. Open the transaction inside the callback and return after commit or rollback. This coordinates only that role store.

## Edit a Role

An editor needs the operator's authority, the target's membership and the version of the role being delegated. Use `roles.Lookup(ctx, workspaceID, accountID)` to get a member's direct roles, effective grants and revision in one call. Keep the workspace and revision with the form. A full `roles.Read` loads every member and is suited to an administrative report.

On submit, load the operator and target again. Require the operator's management grant and verify that the target belongs to the same workspace. Check `operator.Direct("reader")` for unexpected permissions or inherited roles before delegating that role. Reject a stale form if either member's revision differs from the submitted revision.

After those checks, commit the assignment against the same revision.

```go
return roles.Scope(workspaceID).As(operatorID).Apply(ctx, operator.Revision,
	rbac.Assign(targetID, "reader"),
)
```

The editor reads only the affected membership for this change. `As` supplies audit attribution. Your service authorizes the action. If another edit wins, return a conflict, reload the form and repeat the checks. Test that a denied request leaves both membership and audit history unchanged.

For lists, apply workspace and visibility filters before counting, searching, paginating or exporting. Validate every target in a bulk operation before committing changes.
