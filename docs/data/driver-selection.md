---
title: Driver Selection
searchTitle: Choose Database, Cache, and Storage Drivers
description: Build your blog with the database drivers it needs and select a connection for each environment.
---

# Driver Selection

A blog can use SQLite on a laptop and PostgreSQL in production. `DB_SUPPORTED_DRIVERS` tells GoForj which drivers to build into the App. `DB_DRIVER` selects the one the default connection uses when the App starts.

## Build with Both Drivers {#two-decisions}

<span id="local-choices"></span>
<span id="apply-a-driver-change"></span>

To support both databases, set these values in the Project's `.env` before building.

```dotenv
DB_SUPPORTED_DRIVERS=sqlite,postgres
DB_DRIVER=sqlite
```

Run `forj build` after changing the supported list. This binary can connect to either database. MySQL uses the driver name `mysql`.

## Use PostgreSQL in Production {#production-drivers}

Set `DB_DRIVER=postgres` in the deployed App's environment and supply the database name, host, and credentials. Restart the App to use the new connection. See [Database Connections](/data/database-strategy#default-connection) for settings.

If the blog already has data, apply the schema migrations on the destination, copy the posts and comments, and check row counts before switching traffic. Keep the old database available until you verify the new one.

## Verify the Connection {#verify-the-boundary}

With the production configuration loaded, check the connection from the deployed binary.

```bash
./bin/app db --exec "select current_database()"
```

On PostgreSQL this returns the database name. Exercise a post read and write against that database before sending readers to the new deployment.

## Choose Drivers for Other Resources

<span id="decision-guide"></span>
<span id="where-to-find-driver-details"></span>

Cache, storage, queues, events, and mail also use `*_SUPPORTED_DRIVERS` at build time and `*_DRIVER` at runtime. Choose a shared backend when another process needs the same data or work.

| Blog feature | Local option | When to use a shared backend |
| --- | --- | --- |
| Cached post lists | `memory` | Use Redis when multiple App instances share the cached list. |
| Cover images | `local` | Use shared object storage when several hosts need the same upload. |
| Comment notifications | `workerpool` | Use a shared queue when a separate worker sends the notifications. |

The [driver reference](/reference/env-vars#driver-options) lists the supported values for each resource.
