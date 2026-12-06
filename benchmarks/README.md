# Database benchmark fixtures

The [Performance page](https://goforj.dev/performance#bench-database) compares SQLite, MySQL, and PostgreSQL on four GORM workloads.

- **Point read** fetches one full row by primary key.
- **Range read** fetches 20 consecutive rows ordered by primary key.
- **Update** increments a revision column on one row and commits the change.
- **80/20 mix** runs four point reads followed by one committed update. The reads and writes each cycle through every key. Each measured operation is one statement.

Run the suite with Go 1.26 or later, Node.js, and Docker.

```sh
node benchmarks/run.mjs
node benchmarks/check.mjs
node bin/collect-performance-stats.mjs /path/to/sibling/repos
```

Commit the refreshed results before collecting page data so the source link points to the recorded run.

The runner starts disposable MySQL 8.4 and PostgreSQL 16 containers on random loopback ports. SQLite uses a temporary file and the same pure-Go driver family as GoForj. Each workload runs sequentially against 1,000 rows on one pooled connection. The fixtures keep the databases' default durability settings. Startup, migrations, seeding, and warmup happen outside the timer.

The page shows the median and observed range across seven one-second samples per workload and driver at `GOMAXPROCS=1`. `results.txt` retains Go's original benchmark output. `results.json` retains every sample, host and Go versions, container image IDs, package versions, and harness fingerprints.

The fixtures use GoForj's GORM defaults for write transactions, foreign-key creation during migration, silent logging, and UTC timestamps. The timer covers GORM and the local database round trip. Generated application code and instrumentation run outside this harness.

CI tests and vets the fixtures. Documentation builds verify that the samples match the raw output and the current harness. Mail benchmarks come from the [Mail repository](https://github.com/goforj/mail/tree/main/docs/bench).

Use the runner's disposable databases. The benchmark recreates the fixture table between samples.
