---
title: Authorization
description: Check draft ownership in a GoForj App, declare HTTP permissions and test a role transfer between two signed-in accounts.
---

# Authorization

A member can edit a draft in one workspace and have no access to the same record through another. Put the check in the service that changes the draft. HTTP handlers, jobs and commands can then call the same method.

This guide uses [GoForj v0.61.1](https://github.com/goforj/goforj/releases/tag/v0.61.1) and Go 1.27 or later. Installing this version replaces the `forj` binary in your [Go install directory](/forj#find-the-installed-command).

```bash
go install goforj.dev/forj@v0.61.1
forj --version
```

`forj --version` should print `v0.61.1`. To try authorization in a new Project, [protect a route and test a permission](#declare-route-access).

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

In a new Web API App with Auth and RBAC, open `app/authorization_http.go`. Change the hello route from `grants.Authenticated()` to this one line in the `grants.Rules` map.

```go
"GET /api/v1/hello": grants.Require("hello:read"),
```

`grants` is the Project's `internal/http/grants` package. The route declares the permission at startup. On each request, the resolver in `AuthorizeRoutes` reads the verified account from Auth and looks up its grants. A signed-in account without the permission receives 403.

The sample uses one scope named `"app"` and the decimal account ID as the subject. For a multi-workspace App, replace `"app"` with the ID of a workspace the caller belongs to. Verify membership before choosing the scope. Check the stored record's workspace and ownership in the service.

| Rule | What the route checks |
| --- | --- |
| `grants.Public()` | Skip the grant resolver. Existing group middleware still runs. |
| `grants.Authenticated()` | Verify the caller. The generated resolver skips the role lookup. |
| `grants.Require("articles:edit")` | Verify the caller and require the named permission. |

Without Auth, the sample starts with `grants.Public()`. To use your own identity provider, import `github.com/goforj/authz` in `app/authorization_http.go`. Replace `nil` in `rules.Protect(groups, RequireDeclaration, nil)` with a `grants.Resolver`. It receives the request context and the required permission. An empty permission means the route only needs a verified identity. Return `authz.ErrUnauthenticated` for a missing identity and propagate lookup errors. With Auth and no RBAC, resolve your App's own grants in the marked location before declaring a permission.

### Test a Permission

Start in the parent directory. Auth enables Web API, Mail and Cache. Selecting `rbac` also enables `authorization`. The `--no-global` flag keeps agent setup local to the Project.

With `rbac`, the CLI adds [authz v0.3.1 and ormrbac v0.1.0](/versions/libraries#authz) to your Project.

```bash
forj new --no-interaction --no-global --name Portal --module example.com/portal \
  --path portal --components cli,auth,rbac,database_sqlite
cd portal
forj migrate
```

Change the hello rule to `grants.Require("hello:read")`, then run `forj build` and `forj route:list --json`. Look for `permission:hello:read` on `GET /api/v1/hello`.

Save this test as `internal/testing/app/permission_test.go`. Replace `example.com/portal` with your module path if it differs. The test uses its own database. A second store transfers the reader role from Alice to Bob while both stay signed in.

```go
package app_test

import (
	"strconv"
	"testing"

	"example.com/portal/internal/testing/app"
	"github.com/goforj/authz/rbac"
	"github.com/goforj/authz/rbac/ormrbac"
)

// TestHelloPermission checks both sessions before and after a role transfer.
func TestHelloPermission(t *testing.T) {
	a := app.New(t)
	a.Get("/api/v1/hello").RequireUnauthorized()
	alice := a.Users.Create()
	alice.Get("/api/v1/hello").RequireForbidden()

	ctx := t.Context()
	id := strconv.FormatInt(alice.ID, 10)
	editor := ormrbac.New(a.DB).Scope("app").As("provisioner")
	if err := editor.Apply(ctx, 0,
		rbac.Create("reader", "hello:read"),
		rbac.Assign(id, "reader"),
	); err != nil {
		t.Fatal(err)
	}
	alice.Get("/api/v1/hello").RequireOK()

	bob := a.Users.Create()
	bob.Get("/api/v1/hello").RequireForbidden()
	if err := editor.Apply(ctx, 1,
		rbac.Remove(id, "reader"),
		rbac.Assign(strconv.FormatInt(bob.ID, 10), "reader"),
	); err != nil {
		t.Fatal(err)
	}
	alice.Get("/api/v1/hello").RequireForbidden()
	bob.Get("/api/v1/hello").RequireOK()
}
```

Run `go test ./internal/testing/app -run TestHelloPermission -v`. A guest gets 401. Once Alice has the role, she gets 200 and Bob gets 403. After the transfer, Alice gets 403 and Bob gets 200.

The test starts with an empty scope at revision zero. Creating and assigning the role advances the revision to one. When [editing an existing role](#edit-a-role), pass the revision you checked to `Apply`.

### Protect Another Controller

`forj make:controller articles` adds a mount to the default API group. To require a permission, move `api.Mount(articlesController.Routes())` below the declaration of `declared` in `app/routes.go` and change its receiver.

```go
protected := api.With(authService.RequireAuth)
declared := protected.With(RequireDeclaration)
declared.Mount(helloController.Routes())
declared.Mount(articlesController.Routes())
```

Add the new method and full mounted path to `grants.Rules` in `app/authorization_http.go`.

```go
"GET /api/v1/articles": grants.Require("articles:read"),
```

Run `forj route:list --json` and check for `permission:articles:read`. Each route in a marked group needs exactly one rule. Startup stops if a rule is missing, ambiguous or has no matching declared route. Unmarked groups keep their existing middleware.

### Adopt Route Rules in an Existing App

`forj render` preserves App-owned providers and controller mounts. Change the return type of `ProvideRoutes` to `DeclaredRoutes`. In `app/wire/inject_http_controllers_app.go`, import your App package and add `app.AuthorizeRoutes` to `appHttpControllerSet`. Mark the mounts and declare their rules, then run `forj build`.

If your App has the earlier `ProtectRoutes` helper, update `app/authorization_http.go` when you adopt the new API. Keep your identity and workspace membership checks.

1. Replace `map[string]RouteAccess` with `grants.Rules`. Use `grants.Public()` for public routes and `grants.Authenticated()` for sign-in checks. Replace each `RouteAccess{Permission: "hello:read"}` with `grants.Require("hello:read")`, keeping the route's permission name.
2. Change `AuthorizeRoutes` to return `([]web.RouteGroup, error)`. Return `rules.Protect(groups, RequireDeclaration, resolve)` so Wire can report invalid rules at startup.
3. Give `resolve` the signature `func(web.Context, authz.Permission) (authz.Grants, error)`. An empty permission requires a verified identity. Skip the role lookup unless the handler also needs membership data.
4. Remove the `RouteAccess` alias and `ProtectRoutes` helper once all callers use `grants`. Run `forj build` and check `forj route:list --json`.

For editable roles, inject `roles *rbac.Store` into `AuthorizeRoutes`. Return `roles.Grants(r.Context(), workspaceID, accountID)` after verifying both IDs. Returning empty grants for a permission check denies access.

## Resolve Roles

Declare fixed roles in `app/authorization.go` and inject `*authz.Access` into the service. Resolve current membership before calling `access.Grants`. Filter visible records in the query before counting, paginating or exporting them.

For editable roles, add `rbac` and a database to the owning App's existing components. This example uses Auth and SQLite. An App with its own identity provider can enable RBAC without Auth or the Cache component.

```yaml
render:
  components: [cli, auth, rbac, database_sqlite]
```

Run `forj render` and review the new migration in `migrations/app/default`. On a fresh database, apply it with `forj migrate`. If you already have role tables, reconcile the migration history before running any table creation statements.

If you used `github.com/goforj/authz/authzadmin`, change the import to `github.com/goforj/authz/rbac` and replace `authzadmin.` with `rbac.`. Keep the same table prefix to reuse your role assignments and audit history. The [migration guide](https://github.com/goforj/authz/blob/v0.3.0/docs/administration.md#move-from-authzadmin) also covers the change to error messages.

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

In this service, `grants` is an `authz.Grants` value. Reuse it within this request. Each `grants.Require` check runs in memory. Check ownership and the stored workspace separately when the action depends on the record. Resolve grants again on the next request.

For a job, queue the verified identity and record identifiers. Resolve grants again when the worker runs.

## Cache Membership

The `rbac` component stores role definitions, permissions, assignments and audit history in the database. The generated `NewRoles` provider wraps the ORM store with `rbac.NewCached`. Use that same store for reads and edits. Every loading mode commits changes to the database before updating the cache. Rolled-back edits never reach the cache.

After a restart with an empty cache, the App reloads roles and assignments from the database. By default, the first request for a workspace loads its role definitions and the requesting account's assignments. The first request for another account loads just that account's assignments. Within one role store, concurrent requests for the same uncached account in that workspace share one assignment query.

By default, even a warm lookup checks the workspace revision on the primary database. Concurrent requests for the same workspace can share a query that starts after they arrive. If a worker revokes access, the next lookup sees the change without waiting for cache expiry. If the primary is unavailable, the lookup returns an error and no grants. A cache miss triggers a database read. A cache driver error stops the lookup.

After restoring a database, recreate the role store handles and rotate shared cache namespaces before serving requests. A restore can reuse earlier revision values. See the [store lifetime guidance](https://github.com/goforj/authz/blob/v0.3.1/docs/administration.md).

For per-user loading, the Cache component supplies `stores.Default().Store()`. The default Driver keeps entries in memory. Without that component, `NewRoles` creates a private GoForj memory cache alongside the same ORM store. If you enabled Cache after the first render, edit `app/rbac.go` to use the configured manager. Rendering preserves your provider.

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

If `NewCached` returns `rbac.ErrInvalid`, check the mode and its options. For `OnStartup`, supply 1 to 4,096 distinct, nonempty scope keys. Leave `Scopes` empty in the other modes.

### Run With One Writer

Set `SingleWriter: true` only if the same role store handles every edit. With a memory Driver, warm lookups then issue no SQL. Writes still require the database. A request that overlaps the update can reload the workspace from the primary. If the cache update fails, the store discards the old state. A delayed cache write cannot restore a revoked grant.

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

The scoped editor reads assignments for the members you name, up to 500 distinct accounts per query. Pass multiple changes to the same `Apply` to commit them at one revision. Deleting a role checks all assignments in the workspace for references. The separate `roles.Apply` method also loads every assignment to return a full view.

`As` supplies audit attribution. Your service authorizes the action. If another edit wins, return a conflict, reload the form and repeat the checks. Test that a denied request leaves both membership and audit history unchanged.

For lists, apply workspace and visibility filters before counting, searching, paginating or exporting. Validate every target in a bulk operation before committing changes.
