---
title: Migrations
description: Create a blog posts table with a Go migration, preview the SQL, and run or roll back the change.
---

# Migrations

When your App needs a new table or column, write a migration and commit it alongside the code that uses it. Each database keeps track of the migrations it has applied, so your teammates and your deployed App can run the same changes in order.

## Create a Migration

<span id="enable-sqlite"></span>

From the Project root, generate a migration to store your blog posts. This example uses a [database-enabled App](/data/database-strategy#enable-sqlite). If `dev.auto_migrate` is enabled, stop `forj dev` first so you can preview the change.

```bash
forj make:migration create_posts
```

GoForj creates a timestamped Go file under `migrations/app/default/` and registers it for you. If the command generates a pair of SQL files, follow the [SQL-file walkthrough](https://github.com/goforj/docs/blob/7aea780/docs/data/migrations.md#create-a-migration).

In the generated file, edit `Up` to create the table and `Down` to drop it.

<!-- go-example: illustrative-fragment -->
```go
func (CreatePosts) Up(s *schema.Editor) {
	s.CreateTable("posts",
		schema.ID("id"),
		schema.Text("title"),
		schema.Text("body"),
		schema.DateTime("created_at"),
	)
}

func (CreatePosts) Down(s *schema.Editor) {
	s.DropTable("posts")
}
```

<span id="schema-changes-and-raw-sql"></span>
<span id="safe-migration-practice"></span>
<span id="common-mistakes"></span>

Commit the files the maker added. Once a migration has run on a shared database, keep its name and contents. To add a column or index later, create another migration. See the [schema editor](https://github.com/goforj/goforj/tree/68ce2b22c407b559196292b8fa2f93ed5dfff0e1/schema) for available operations.

## Run Migrations

<span id="commands"></span>
<span id="migration-table"></span>

Preview the pending changes for this single-App Project.

```bash
forj migrate --dry-run
```

Look for `would apply`, the name ending in `create_posts`, and the SQL to create the table. Apply the pending migrations when the SQL looks right.

```bash
forj migrate
```

Verify that the database is up to date.

```bash
forj migrate --dry-run
# dry-run complete (0)
```

<span id="next-steps"></span>

With the table in place, you can [generate a post repository](/data/repositories#generate-a-repository).

## Roll Back a Migration

Undo the last migration you applied to your local database.

```bash
forj migrate:rollback
```

GoForj runs that migration's `Down` method. In this example, it drops `posts` and its rows. Running `forj migrate` again creates an empty table.

## Add Comments to Posts

Each comment belongs to one post. After applying the posts migration, create a second migration.

```bash
forj make:migration create_comments
```

Use a foreign key so each `post_id` refers to a row in `posts`.

<!-- go-example: illustrative-fragment -->
```go
func (CreateComments) Up(s *schema.Editor) {
	s.CreateTable("comments",
		schema.ID("id"),
		schema.ForeignID("post_id").References("posts", "id"),
		schema.Text("body"),
	)
}

func (CreateComments) Down(s *schema.Editor) {
	s.DropTable("comments")
}
```

Run `forj migrate` to create the table. The [transaction example](/data/transactions) shows how to delete a post and its comments together.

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

If your Project already has SQL migrations, keep their recorded names when moving them to Go. Before your first full render, follow the [SQL migration upgrade guide](https://github.com/goforj/goforj/blob/68ce2b22c407b559196292b8fa2f93ed5dfff0e1/docs/upgrades/migrations.md).
