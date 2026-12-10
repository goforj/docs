---
title: Migrations
description: Create a blog posts table with a Go migration, preview the SQL, and run or roll back the change.
---

# Migrations

When you add posts to a blog, every copy of the App needs a `posts` table. A migration describes that change in Go. Each database records the migrations it has applied, so you can run the same command locally and in production.

## Create a Migration

<span id="enable-sqlite"></span>

Start with an App that has a [database connection](/data/database-strategy#enable-sqlite). If you enabled `dev.auto_migrate`, stop `forj dev` before creating the migration so you can preview the SQL.

From the Project root, generate the migration for the default App.

```bash
forj make:migration create_posts
```

Open the file ending in `_create_posts.go` in `migrations/app/default/`. The timestamp puts it in order, and the generator registers it with the App.

Define the change in `Up` and its rollback in `Down`. For blog posts, those methods create and drop the same table.

<!-- go-example: illustrative-fragment -->
```go
// Up creates the table for blog posts.
func (CreatePosts) Up(s *schema.Editor) {
	s.CreateTable("posts",
		schema.ID("id"),
		schema.Text("title"),
		schema.Text("body"),
		schema.DateTime("created_at"),
	)
}

// Down drops the posts table and its contents.
func (CreatePosts) Down(s *schema.Editor) {
	s.DropTable("posts")
}
```

Commit the generated files with your App. For table operations and column types, see the [Schema editor reference](https://pkg.go.dev/github.com/goforj/goforj/schema#pkg-index).

## Run Migrations

<span id="commands"></span>

Preview the SQL that GoForj will run on your database.

```bash
forj migrate --dry-run
```

Look for `would apply` beside the timestamped migration name, followed by the SQL to create `posts`. Apply the pending migrations.

```bash
forj migrate
```

The `posts` table is ready for a [post repository](/data/repositories#generate-a-repository). Run the preview again to check for pending changes.

```bash
forj migrate --dry-run
# dry-run complete (0)
```

<span id="next-steps"></span>

## Add Comments to Posts

<span id="schema-changes-and-raw-sql"></span>
<span id="safe-migration-practice"></span>
<span id="common-mistakes"></span>

Once a teammate or a deployed App has run `create_posts`, editing its `Up` method won't change that database. Give the next change its own migration.

```bash
forj make:migration create_comments
```

In `Up`, create the `comments` table with `schema.ID("id")` and `schema.Text("body")`. Include this column in the same `CreateTable` call to link each comment to its post.

<!-- go-example: illustrative-fragment -->
```go
schema.ForeignID("post_id").References("posts", "id"),
```

In `Down`, call `s.DropTable("comments")`.

Run `forj migrate` to create `comments`. GoForj skips the posts migration because this database has already applied it. You can now [delete a post and its comments in one transaction](/data/transactions).

## Roll Back a Migration

On your local blog database, roll back the most recent migration to try its `Down` method. With both migrations applied, this drops `comments` and deletes its rows. The posts stay in place.

```bash
forj migrate:rollback
# rollback complete (1)
```

Run `forj migrate` again to recreate the empty comments table.

## Check Migration History {#migration-table}

To see which changes a database has applied, open a [database shell](/data/database-strategy#shell-options) and query its `migrations` table.

```sql
SELECT name, applied_at FROM migrations ORDER BY id;
```

After both blog migrations run, you'll see a row for each one.

## Choose an App or Connection {#multi-app-projects}

In a multi-App Project, an unqualified `forj migrate` runs migrations across all registered Apps and connections. To run only the migrations in `migrations/admin/archive/`, select the `admin` App and its `archive` connection.

```bash
forj admin migrate --connection archive --dry-run
forj admin migrate --connection archive
```

## Run Migrations in Production {#release-handoff}

Migrations compile into the App binary. After deploying your build, preview and apply its pending changes against the production database.

```bash
./bin/app migrate --connection default --dry-run
./bin/app migrate --connection default
```

## Upgrade Existing SQL Migrations

If your maker generates `.up.sql` and `.down.sql` files, follow the [SQL-file walkthrough](https://github.com/goforj/docs/blob/7aea780/docs/data/migrations.md#create-a-migration).

When you move those migrations to Go, preserve their recorded names so GoForj recognizes them. Follow the [SQL migration upgrade guide](https://github.com/goforj/goforj/blob/68ce2b22c407b559196292b8fa2f93ed5dfff0e1/docs/upgrades/migrations.md) before your first full render.
