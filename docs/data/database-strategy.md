---
title: Database Connections
description: Connect your App to SQLite, open a database shell, or add a separate connection for analytics.
---

# Database Connections

Start your blog with one database for posts and comments. GoForj calls it the **default connection**. Add a named connection when part of the App needs a different database.

## Enable SQLite

For a new Project, select **Database (SQLite)** in `forj new`. For an existing App, stop `forj dev`, add `database_sqlite` to its `render.components` list in `.goforj.yml`, and run `forj render`.

Verify which database the App will open.

```bash
forj db --method local --print
# sqlite3 _data/sqlite/app.db
```

That file holds your local database. You're ready to [create the posts table](/data/migrations#create-a-migration).

## Configure the Database File {#default-connection}

To use a different SQLite file, set its path in your Project's `.env`.

```dotenv
DB_DRIVER=sqlite
DB_DATABASE=./_data/sqlite/blog.db
```

<span id="driver-support"></span>

For a network database, set the driver, host, database name, and credentials for that environment. See the [database settings](/reference/env-vars#database).

## Open a Shell {#shell-options}

<span id="open-the-default-connection"></span>
<span id="method-selection"></span>
<span id="non-interactive-queries"></span>

Run `forj db` to open the database shell. To run one query and exit, use `--exec`. After the posts migration, count the rows in the table.

```bash
forj db --exec "select count(*) from posts"
```

GoForj uses the local client when available. Use `--method compose` to open the client in a configured Compose service, or `--print` to inspect the command with credentials masked. Arguments after `--` go directly to the database client.

## Add a Named Connection {#named-connections}

Suppose you store readership analytics in PostgreSQL and keep posts in SQLite. In `.env`, add the driver to the supported list and give the analytics connection its own settings.

```dotenv
DB_SUPPORTED_DRIVERS=sqlite,postgres
DB_ANALYTICS_DRIVER=postgres
DB_ANALYTICS_HOST=127.0.0.1
DB_ANALYTICS_DATABASE=analytics
DB_ANALYTICS_USERNAME=blog
```

Supply `DB_ANALYTICS_PASSWORD` for your database. Run `forj build` after adding a connection or changing the supported drivers. Check which database the analytics connection reaches.

```bash
forj db analytics --exec "select current_database()"
```

<span id="accessing-connections"></span>
<span id="database-package"></span>

The query should return `analytics`. In Go, the generated `database.Connections` exposes `Default()` and `Analytics()`. Each opens its connection on first use and reuses it on later calls. For deployment settings, see [Driver Selection](/data/driver-selection).
