---
title: Backup and Restore
description: Plan, create, verify, retain, and safely restore GoForj App data.
---

# Backup and Restore

Create and verify a backup before a deployment or data change. Run the commands from the Project root with the target App's database and storage configuration loaded.

`forj backup:*` uses the checkout's App settings and environment. Selecting production with `forj use production` leaves those settings unchanged. The configured database or storage can be remote. Check `forj backup:plan` before creating or restoring a backup.

## Plan and Create a Backup {#safe-workflow}

Review the resources and strategies before creating a backup.

```bash
forj backup:plan
```

Use `--json` to read the plan from automation. Once the plan shows the expected resources, create the backup.

```bash
forj backup:create
```

The default location is `.goforj/backups/backup-<UTC timestamp>`. A completed set contains `manifest.json`, `checksums.txt`, and the listed data artifacts. Keep `.goforj/backups/` out of Git, public artifacts, and unencrypted sync.

## Verify a Backup

List completed backups, then replace the example path with the set you want to verify.

```bash
forj backup:list
forj backup:verify --from .goforj/backups/backup-20260713T150000Z
```

Expect verification to pass before you count the set as a recovery point. A restore drill also checks that the App can read the recovered data.

## Restore a Backup

Preview the restore against the intended database and storage destinations.

```bash
forj backup:restore --from .goforj/backups/backup-20260713T150000Z --dry-run
```

::: warning Stop writers before restoring
Review the restore plan in an isolated environment first. Before restoring live data, stop or isolate any processes writing to the affected resources.
:::

Once the plan targets the intended resources, run the restore.

```bash
forj backup:restore --from .goforj/backups/backup-20260713T150000Z --confirm restore-production
```

Native restore verifies the manifest and checksums before changing resources. After the command succeeds, check that the App can read a known record or file before reopening writes.

## Select an App or Resource

Use `forj admin backup:plan` and `forj admin backup:create` for the `admin` App. Unprefixed commands use the default App.

Pass `--resource` to plan, create, or restore a specific connection or disk. Use `reporting` or `db.reporting` for a connection and `storage.private` for a disk. For example, `forj backup:create --resource reporting` backs up that connection.

## Native Strategies

| Resource | Backup strategy | Restore behavior |
| --- | --- | --- |
| SQLite | SQLite `VACUUM INTO` | Prepares a native copy, then replaces the target database. |
| MySQL or MariaDB | `mysqldump` or `mariadb-dump` | Restores with `mysql` or `mariadb`. |
| PostgreSQL | Custom-format `pg_dump` | Restores with `pg_restore --clean --if-exists`. |
| Local storage | `tar.zst` directory archive | Overlays archived files onto the selected root. Matching files are replaced; unrelated existing files remain. |
| S3 App storage | Manifest-checksummed key/size inventory | Metadata only; GoForj refuses to restore objects from this artifact. |

MySQL, MariaDB, and PostgreSQL commands require the matching native client tools on the machine running `forj`. Connection secrets stay in the command environment and are not written to the manifest or printed as command arguments.

Unsupported external storage drivers are skipped during a complete backup. Explicitly selecting one fails rather than reporting a backup that GoForj cannot create.

The current backup plan requires at least one configured database with a supported driver. Storage-only Apps cannot create a framework backup set yet.

## Move Data Between Drivers {#native-and-portable-database-backups}

Use native backups for routine same-driver recovery. A native database artifact can only be restored into the matching driver.

Use `--portable` when transferring SQL data across supported database drivers:

```bash
forj backup:create --resource reporting --portable
forj backup:restore --from .goforj/backups/portable-20260713T150000Z --resource reporting --portable --target-driver postgres --dry-run
forj backup:restore --from .goforj/backups/portable-20260713T150000Z --resource reporting --portable --target-driver postgres --confirm restore-production
```

A portable backup contains canonical table metadata and rows rather than a native dump. The target schema must already exist, and its columns must be compatible. When both the archive and Project provide a migration fingerprint, they must match.

Portable restore inserts the archived rows in one database transaction. It does not clear target tables first, so restore into an empty target unless additive inserts are intentional. Existing rows can cause duplicate-key failures.

Portable backup is a transfer path, not a replacement for the database vendor's native production backup tooling.

## Keep an Off-Host Copy {#remote-repositories}

Set `APP_BACKUP_DRIVER` to `s3` or `b2-s3` to copy verified local backup contents to an S3-compatible repository:

```text
APP_BACKUP_DRIVER=s3
APP_BACKUP_S3_BUCKET=example-backups
APP_BACKUP_S3_REGION=us-east-1
APP_BACKUP_S3_PREFIX=production/app
```

`backup:create` first creates and verifies the local set, then uploads its files. With a remote repository configured:

- `backup:list` lists remote names whose prefix contains a manifest.
- `backup:verify --from <name>` downloads and verifies a remote set.
- `backup:restore --from <name>` downloads the set before planning or restoring it.
- `backup:prune` removes older remote sets.

Remote upload writes files individually and is not an atomic completion protocol. A failed upload can leave a partial prefix, and `backup:list` alone does not prove that every artifact arrived. Run `backup:verify --from <name>` after upload before treating the remote copy as a recovery point. If upload fails, clean the partial prefix through the repository provider before retrying.

Use `APP_BACKUP_S3_ENDPOINT` and `APP_BACKUP_S3_USE_PATH_STYLE` for compatible services that require them. Credentials use `APP_BACKUP_S3_ACCESS_KEY_ID` and `APP_BACKUP_S3_SECRET_ACCESS_KEY`.

This repository is separate from S3-backed App storage. An S3 backup repository stores completed backup sets. An S3 App storage backup currently stores only an object inventory.

## Rotate Old Backups {#retention-and-freshness}

Keep the newest local completed sets by count:

```bash
forj backup:prune --keep 14 --dry-run
forj backup:prune --keep 14
```

Set calendar-bucket retention when backup frequency varies over time:

```text
APP_BACKUP_KEEP_DAILY=14
APP_BACKUP_KEEP_WEEKLY=4
APP_BACKUP_KEEP_MONTHLY=6
```

When any calendar-retention variable is set, local pruning keeps at most that many completed sets in each applicable day, ISO week, or month bucket. Values must be non-negative integers; invalid values fall back to the defaults shown above. Remote repositories currently prune by `--keep` count.

Check the newest local completed backup:

```bash
forj backup:status
```

`backup:status` reports whether a local backup exists, its creation time, age, and resource count. It does not currently query remote repository freshness.

Use `BACKUP_PATH` or the command-specific `--to` and `--path` flags to move local sets outside the default location:

```bash
BACKUP_PATH=/var/backups/example forj backup:create
forj backup:list --path /var/backups/example
```

<span id="production-practice"></span>

For scheduled backups, verify each new set and alert on age using `backup:status` or the repository inventory. Recheck the plan when you change a database or disk. Give the backup repository its own credentials and keep binaries, configuration, and deployment archives separately.

## Next Steps

- [Deploy an App](/operations/#prepare-data-before-traffic-moves)
- [Driver Selection](/data/driver-selection)
- [Environment Reference](/reference/env-vars)
- [CLI Reference](/reference/cli)
