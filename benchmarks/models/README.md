# Database benchmark results

The [Database section](https://goforj.dev/performance#bench-database) reads four snapshots. The [ORM benchmark harness](https://github.com/goforj/orm/tree/main/benchmarks/models) owns the database fixtures, version pins and verification.

| File | What it measures |
| --- | --- |
| [results.json](results.json) | Raw SQL, GoForj ORM, GORM, Laravel Go, Bun and Ent on PostgreSQL, MySQL, MariaDB and in-memory SQLite |
| [extended.json](extended.json) | Batch writes, relationships and concurrent operations with GoForj models, named SQL, sqlc and raw SQL on file-backed SQLite |
| [alternatives.json](alternatives.json) | SQLite reads with raw SQL, GoForj ORM, sqlx, Bob and XORM |
| [history.json](history.json) | Two tagged ORM releases running the same in-memory driver benchmark without database execution |

## Refresh the page

Check out the ORM repository with its tags alongside `goforj-docs`. Install Go 1.27 or later, a C compiler for SQLite, and Docker. Run this command from the ORM root on an idle machine.

```sh
make benchmark-models
```

Set `DOCS_DIR` to the docs checkout for a different layout. The main suite verifies 5,184 samples across four databases. The two file-backed suites run separately. The history import uses the recorded release pair by default. To compare another pair, run `make bench-regression BASE=<older-tag> CURRENT=<newer-tag>` and pass its output directory as `HISTORY` to `make benchmark-supplement`.

If other work ran on the host during measurement, record what you observed in [observations.json](observations.json). Run `shasum -a 256 results.json` from `benchmarks/models` for the snapshot digest. The page shows each note under **Methodology** only for the listed database, ORM revision and UTC date. The chart tests check the digest to catch a second run on the same day. Keep every sample.

Review the four snapshot diffs together. Check that each measured revision is available on GitHub. To validate the charts, install Node.js and run `npm run test:performance` from the docs checkout’s `docs` directory. The Reproduce links point to the benchmark sources. The client versions in each report identify the libraries actually measured.

Each chart uses 24 rounds of 1,000 operations per client. The runner measures all six clients on one workload before starting the next. Every client starts in each position four times. Open **Round times** on a chart to compare the individual run averages. The raw snapshot stores the starting order in each sample’s zero-based `position` field.

Network inserts, updates, deletes and the 80/20 mix use [five-operation turns](https://github.com/goforj/orm/blob/main/benchmarks/models/SCHEDULE.md). Each client has its own tables and connection pool. One client runs at a time. Each write commits independently. Timers stop between turns. Go heap counters cover the whole period from the first timed operation to the last. Reads and in-memory SQLite workloads use one uninterrupted turn per client.

Compare results within a workload and environment. In the main charts, deltas compare medians. Each timing interval estimates the geometric mean of paired time ratios against the named reference. The intervals assume independent rounds and cover one comparison at a time. High variation can hide small differences, especially on shared machines and during disk writes.

The page keeps raw SQL in the chart as a baseline. It compares the lowest ORM median with each other ORM. It flags an inconclusive lead if the median advantage is under 5%, any ORM’s sample coefficient of variation exceeds 10%, any paired variation exceeds 5%, the 95% interval includes zero or favors another ORM, or a round is missing. Paired variation is the geometric mean of the coefficients of variation for the ratio and its reciprocal.
