---
title: Migrations
description: Create a Go migration, preview its SQL, and apply or roll it back on the database connection your App owns.
---

# Migrations

A migration gives your App a repeatable way to change its database. Write the forward change in `Up` and its rollback in `Down`. Both methods live in one timestamped Go file and compile into the App binary. This guide adds the `photos` table used in [Repositories](/data/repositories#generate-a-repository).

::: info Which migration format does my Project use?
This guide covers the Go migration editor introduced in [framework PR #333](https://github.com/goforj/goforj/pull/333). The v0.45.5 maker generates SQL files. If your maker creates a `.up.sql` and `.down.sql` pair, use the [SQL-file walkthrough](https://github.com/goforj/docs/blob/7aea780/docs/data/migrations.md#create-a-migration) for that version. When upgrading, [port your existing history](#upgrade-existing-sql-migrations) before rendering.
:::

## Enable SQLite

If the App from [Your First Route](/getting-started/first-route) already has SQLite, go to [Create a Migration](#create-a-migration). Otherwise, stop `forj dev` and add `database_sqlite` to the existing `render.components` list in `.goforj.yml`.

```yaml
render:
  components: [cli, web_api, database_sqlite]
```

From the Project root, render database support and check the default connection.

```bash
forj render
forj db --method local --print
```

With the default SQLite settings, the second command prints `sqlite3 _data/sqlite/app.db`. For a new Project, select **Database (SQLite)** in `forj new`. See [Database Connections](/data/database-strategy#default-connection) to change the database path or use another driver.

## Create a Migration

If `dev.auto_migrate` is enabled, stop `forj dev` so you can preview the change before the watcher applies it. From the Project root, run the maker.

```bash
forj make:migration create_photos
```

Open `migrations/app/default/<timestamp>_create_photos.go`. The maker supplies the `schema` import, the `CreatePhotos` type, and an `init` function that calls `Migrations.Add(CreatePhotos{})`. Keep those declarations and replace the two generated methods with these definitions.

<!-- go-example: illustrative-fragment -->
```go
// Up creates the table used by the photo repository.
func (CreatePhotos) Up(s *schema.Editor) {
	s.CreateTable("photos",
		schema.ID("id"),
		schema.Text("storage_key"),
		schema.DateTime("created_at"),
	)
}

// Down removes the photos table and its rows.
func (CreatePhotos) Down(s *schema.Editor) {
	s.DropTable("photos")
}
```

Build the App to compile the edited methods, then preview the migration on the default connection.

```bash
forj build
forj migrate --connection default --dry-run
```

Look for `would apply`, the timestamped `create_photos` name, and the `CREATE TABLE` statement for SQLite. Preview reads existing history and leaves a fresh database without a `migrations` table.

```bash
forj migrate --connection default
forj migrate --connection default --dry-run
# dry-run complete (0)
```

The first command creates `photos` and records its migration name. The second confirms that the stream has no pending migrations.

## Commands

| Command | Result |
| --- | --- |
| `forj migrate --connection default --step 1` | Apply the next pending migration in this stream. Omit `--step` to apply all pending migrations. |
| `forj migrate:rollback --connection default` | Run `Down` for the most recently applied migration and remove its history row on success. Rollback defaults to one migration. |
| `forj admin make:migration add_photo_caption --connection archive` | Create a source file in the `admin/archive` stream. |
| `forj admin migrate --connection archive` | Apply only that App and connection's pending migrations. |

Test rollback on a disposable copy with representative rows. For the photos example, `Down` drops the table. Reapplying `Up` creates an empty table.

## Migration Order and Registration {#migration-table}

The first migration in a stream adds a package-level set in `migration_stream_gen.go` and links it from `migrations/migration_catalog_gen.go`. Commit those files with the migration. Later migrations in the same stream need only their timestamped Go file. When you add a new stream by hand, run `forj render` to link its package.

At startup, each file's `init` registers its migration. The registration reads the filename from the binary's Go metadata. When you run `migrate`, the runner selects the stream, sorts pending filenames by UTC timestamp and then by name for ties, and runs each `Up` in that order. Rollback follows the database's recorded application order, even if an older-dated file was added later.

Keep the filename once a migration has run on a shared database. It identifies the history row. To change a deployed schema, add another migration.

## Multi-App Projects

Each App and connection has its own directory, including a single App on its default connection. Adding another App leaves existing migration packages in place.

| Directory under `migrations/` | Database configuration |
| --- | --- |
| `app/default/` | Default `DB_*` connection |
| `app/analytics/` | `DB_ANALYTICS_*` |
| `admin/default/` | `DB_ADMIN_*` |
| `admin/archive/` | `DB_ADMIN_ARCHIVE_*` |

In a multi-App Project, an unqualified `forj migrate` runs all registered streams. Use `forj admin migrate` to select that App's streams, or pass `--connection` to select one. If streams share a physical database, give each schema change one owner. Migration names must be unique across that database.

## Schema Changes and Raw SQL

Use the same editor operations for SQLite, PostgreSQL, MySQL, and MariaDB where the schema matches.

| Change | Editor call |
| --- | --- |
| Add a column with a default | `s.AddColumn("photos", schema.Integer("views").Default(0))` |
| Create a named index | `s.Index("photos", "idx_photos_created_at", "created_at")` |
| Enforce a unique combination | `s.UniqueIndex("photos", "idx_photos_album_key", "album_id", "storage_key")` on a table with both columns |
| Drop a named index | `s.DropIndex("photos", "idx_photos_created_at")` |
| Reference a parent key at table creation | `schema.ForeignID("album_id").References("albums", "id")` |

Columns default to `NOT NULL`. Add `.Nullable()` where the database should accept nulls. Order operations within each method as the database must execute them.

For a backfill or engine-specific DDL, pass one complete statement to `s.SQL(...)` at the point where it should run. For example, after adding a nullable caption column, `s.SQL("UPDATE photos SET caption = storage_key WHERE caption IS NULL")` fills existing rows. Use `s.Dialect()` when the statement differs by driver. It returns `sqlite`, `postgres`, or `mysql`. MariaDB uses `mysql`.

On PostgreSQL, append `.Concurrently()` to `Index`, `UniqueIndex`, or `DropIndex` when the table must stay writable. Make that index the only operation in its direction. For a named foreign key or check constraint, PostgreSQL also supports `.NotValid()` followed by `ValidateConstraint` in a later migration. The [editor API](https://github.com/goforj/goforj/tree/68ce2b22c407b559196292b8fa2f93ed5dfff0e1/schema) documents driver support on each operation.

## Upgrade Existing SQL Migrations

Before the first render with the new CLI, group your old SQL files by App, connection, and recorded migration name. Port each group into one Go file under its original history name. Keep backfills, driver-specific behavior, and rollback order. Running the maker for a historical migration gives it a new timestamp.

The [migration upgrade guide](https://github.com/goforj/goforj/blob/68ce2b22c407b559196292b8fa2f93ed5dfff0e1/docs/upgrades/migrations.md) walks through the conversion and verification on fresh, partially migrated, and restored databases.

<span id="common-mistakes"></span>
<span id="safe-migration-practice"></span>

## Release Handoff

Build the App after editing the migration. Deploy the binary and run it with the release database configuration.

```bash
./bin/app migrate --connection default --dry-run
./bin/app migrate --connection default
./bin/app migrate --connection default --dry-run
# dry-run complete (0)
```

The binary contains both migration directions. You can run these commands without shipping the Go source directory. If a MySQL or MariaDB migration stops after a DDL statement commits, inspect the schema and the `migration_attempts` record before retrying. The [recovery instructions](https://github.com/goforj/goforj/blob/68ce2b22c407b559196292b8fa2f93ed5dfff0e1/docs/upgrades/migrations.md#interrupted-mysql-or-mariadb-migrations) explain how to reconcile partially applied changes.

## Next Steps

With the migration applied, run `forj make:model photos --package photos` to generate a model and repository from the live table. [Repositories](/data/repositories#generate-a-repository) shows how to query the photos in creation order and test the query against SQLite.
