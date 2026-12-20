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

The App owns `app/rbac.go`. Inject `*rbac.Store` and call `roles.Grants(ctx, workspaceID, accountID)`. The renderer creates this file once. If you enable Cache later, update `NewRoles` to call `roles.WithCache` with the store, a namespace and a positive expiry.

Give each deployment, database and table prefix an independent cache namespace. Rotate it after restoring a backup. A cached lookup checks the current revision on the primary database. An edit can still commit after that read. For changes that depend on the permission, check the revision again when committing the change. A failed database or cache lookup must stop the operation.

An assignment can change while a job waits. Queue the verified identity and record identifiers, then resolve grants again at execution. For atomic account creation and initial membership, pass the same ORM transaction to `ormauth.New(tx, dialect)` and `ormrbac.New(tx)`. Shared grant caching is disabled for borrowed sessions.

## Edit a Role

Read the workspace with `roles.Read(ctx, workspaceID)` before displaying an editor. Check the operator's grant and the target's membership. Restrict the roles the operator can delegate. The actor passed to `Apply` records who made the change. Your service decides whether the change is allowed.

Submit the displayed revision with the edit. Reload the workspace, recheck access and pass the checked revision to `roles.Apply`. If the version changed, return a conflict and reload the form. Test that a rejected request changes neither the member's grants nor the audit history.

For a large workspace, use `roles.Grants` for individual checks. A full `Read` includes the entire membership. When listing records, apply the workspace and visibility filters before counting, searching, paginating or exporting. Validate every target in a bulk operation before committing any change.
