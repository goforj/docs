---
title: Database
description: Connect a database, apply migrations, generate repositories, and persist data in a GoForj app.
---

# Database {#data-and-persistence}

Add a database to the App from [Your First Route](/getting-started/first-route), then use it to store photo metadata. GoForj derives the model and repository from the schema you apply.

## Enable SQLite

For the Quickstart Project, stop `forj dev` and add `database_sqlite` to the existing `render.components` list in `.goforj.yml`. Keep the other Project settings.

```yaml
render:
  components: [cli, web_api, database_sqlite]
```

From the Project root, render the database support and check the default connection settings.

```bash
forj render &&
  forj db --method local --print
```

With the default SQLite settings, the second command prints `sqlite3 _data/sqlite/app.db`. For a new Project, select **Database (SQLite)** in `forj new`. If your App already has SQLite, continue with the migration.

## Add a Database-Backed Feature {#choose-a-data-task}

1. [Create and apply a migration](/data/migrations#create-a-migration) for a `photos` table.
2. [Generate a model and repository](/data/repositories#generate-a-repository) from the table and add a query.
3. [Test the query](/data/repositories#testing) against a disposable SQLite file.
4. [Save and list photos](/data/save-photos) over HTTP, then restart the App and read the same record.

See [Database Connections](/data/database-strategy#default-connection) to change the default SQLite path or configure another backend. Use [transactions](/data/transactions) when several writes must succeed together.

## Related Sections

- [Cache](/data/cache-patterns) covers temporary and derived values.
- [File Storage](/data/storage-patterns) covers files and objects.
