---
title: Migrations
description: How GoForj Apps create, run, rollback, and organize database migrations.
---

# Migrations

Migrations record database changes as ordered SQL files. Add a `photos` table to the App from [Your First Route](/getting-started/first-route), then generate a repository from the resulting schema.

## Enable SQLite

If the Quickstart App already has SQLite, go to [Create a Migration](#create-a-migration). Otherwise, stop `forj dev` and add `database_sqlite` to the existing `render.components` list in `.goforj.yml`.

```yaml
render:
  components: [cli, web_api, database_sqlite]
```

From the Project root, render the database support and check the default connection.

```bash
forj render &&
  forj db --method local --print
```

With the default SQLite settings, the second command prints `sqlite3 _data/sqlite/app.db`. For a new Project, select **Database (SQLite)** in `forj new`. See [Database Connections](/data/database-strategy#default-connection) to change the database path or use another driver.

## Create a Migration

From the Project root, generate the migration files.

```bash
forj make:migration create_photos
```

The command creates matching `migrations/<timestamp>_create_photos.up.sql` and `.down.sql` files. Replace the starter comment in the up file with the table definition.

```sql
CREATE TABLE photos (
    id INTEGER PRIMARY KEY,
    storage_key TEXT NOT NULL,
    created_at DATETIME NOT NULL
);
```

Put the rollback in the down file.

```sql
DROP TABLE photos;
```

Apply the schema through the App's migration command.

```bash
forj migrate
```

Expect an `applied` line for `create_photos` followed by `migrations complete (1)` in the Quickstart Project. Once `photos` exists, [generate the repository](/data/repositories#generate-a-repository) from the live schema.

## Commands

Run `forj migrate` to apply pending migrations. For an additional App named `admin`, run `forj admin migrate`.

Use `--connection analytics` on `make:migration` to target a named connection. The [`make:migration` reference](/reference/make-commands#make-migration) has the generated paths, UTC timestamp format, driver suffixes, and `--remove` behavior for the up/down pair.

To undo an applied migration, run the App's rollback command.

```bash
forj migrate:rollback
```

For an additional app:

```bash
forj admin migrate:rollback
```

The generated migration command supports options such as step count, dry run, and connection selection.

## Multi-App Projects

App-prefixed commands scope execution to that app:

```bash
forj admin migrate
forj admin migrate --connection archive
```

The first command runs every migration stream under `migrations/admin/*`. The second runs only `migrations/admin/archive`.

Migration streams map to the generated flat connection registry:

| Migration stream | Database configuration |
| --- | --- |
| `migrations/app/default/*` | Default `DB_*` connection |
| `migrations/app/analytics/*` | `DB_ANALYTICS_*` |
| `migrations/admin/default/*` | `DB_ADMIN_*` |
| `migrations/admin/archive/*` | `DB_ADMIN_ARCHIVE_*` |

Adding another App expands the original App's streams beneath `migrations/app/` so every migration has an explicit App and connection owner. The additional App's name becomes part of its database connection name even when the migration stream is named `default`.

If two apps share one physical database, pick one app to own that database's migration stream. Do not duplicate the same schema history under two app directories. Migration records use a unique migration name within each physical database, so migration filenames across App streams that intentionally share one database must also remain unique.

## Migration Table

Each connection maintains its own migration table in that database.

This lets default and named connections migrate independently.

## Safe Migration Practice

Prefer migrations that are:

- explicit
- reversible when practical
- small enough to review
- driver-specific when SQL differs by backend
- run through the App command path

Use dry run before applying migrations when you need visibility:

```bash
forj migrate --dry-run
```

Expected result: each pending migration is printed with its app, connection, and database connection, followed by `dry-run complete (<count>)`. The command creates the migration table when needed but does not apply pending migration SQL.

## Release Handoff

Use the built artifact and the release environment for deployment:

```bash
./bin/app migrate --dry-run
./bin/app migrate
./bin/app migrate --dry-run
```

The first command is the reviewable plan. The second applies it. The final command should report `dry-run complete (0)`. Run the same sequence with `--connection <name>` when a release owns only one named stream.

Do not use rollback as the first production recovery test. Exercise each new down migration against disposable data before release, and restore from backup when a destructive forward migration cannot be reversed safely.

## Common Mistakes

::: warning Common mistakes
- Do not assume one SQL file works for every driver.
- Do not put named-connection migrations in the root directory.
- Do not manually edit migration history unless you are intentionally repairing a database.
- Do not run migrations outside the App path when the generated command owns connection selection.
- Do not forget that each connection has its own migration table.
- Do not mix one app's migrations into another app's migration directory.
:::

## Next Steps

- [Database Connections](/data/database-strategy) explains connection configuration.
- [Repositories](/data/repositories) explains where query code should live.
- [Choose a Test Layer](/testing/unit-tests#choose-a-test-layer) explains GoForj App testing direction.
- [`make:migration` Reference](/reference/make-commands#make-migration) lists connection selection, removal, and shared options.
