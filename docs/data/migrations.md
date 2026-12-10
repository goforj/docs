---
title: Migrations
description: Create a blog posts table with a Go migration, preview the SQL, and run or roll back the change.
---

# Migrations

A migration records a schema change in Go. Commit it with your App so every database can apply the same change. The blog starts with a table for posts.

## Create a Migration

<span id="enable-sqlite"></span>

From the root of your [database-enabled App](/data/database-strategy#enable-sqlite), generate the posts migration. If `dev.auto_migrate` is enabled, stop `forj dev` first to preview the SQL before it runs.

```bash
forj make:migration create_posts
```

Open the timestamped file in `migrations/app/default/`. GoForj registers it for you. Edit its two methods. If your maker generated SQL files, use the [SQL-file walkthrough](https://github.com/goforj/docs/blob/7aea780/docs/data/migrations.md#create-a-migration).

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

<span id="schema-changes-and-raw-sql"></span>
<span id="safe-migration-practice"></span>
<span id="common-mistakes"></span>

Commit the files the maker added. After a shared database has applied a migration, use a new migration for later changes. The [schema editor](https://github.com/goforj/goforj/tree/68ce2b22c407b559196292b8fa2f93ed5dfff0e1/schema) also supports columns, indexes, and raw SQL.

## Run Migrations

<span id="commands"></span>
<span id="migration-table"></span>

Preview the pending changes for this single-App Project.

```bash
forj migrate --dry-run
```

Look for `would apply` followed by the migration name and a `CREATE TABLE` statement. Apply the change, then verify that nothing is pending.

```bash
forj migrate
forj migrate --dry-run
# dry-run complete (0)
```

<span id="next-steps"></span>

With the table in place, you can [generate a post repository](/data/repositories#generate-a-repository).

## Roll Back a Migration

To undo the last migration on your local database, run the rollback command. For the posts migration, this deletes the table and its rows.

```bash
forj migrate:rollback
```

Run `forj migrate` again to recreate the empty table before adding comments.

## Add Comments to Posts

Each comment belongs to one post. After applying the posts migration, create a second migration.

```bash
forj make:migration create_comments
```

Use a foreign key so each `post_id` refers to a row in `posts`.

<!-- go-example: illustrative-fragment -->
```go
// Up adds comments linked to their parent posts.
func (CreateComments) Up(s *schema.Editor) {
	s.CreateTable("comments",
		schema.ID("id"),
		schema.ForeignID("post_id").References("posts", "id"),
		schema.Text("body"),
	)
}

// Down removes the comments table and keeps the posts.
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
