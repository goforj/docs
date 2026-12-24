# Model operation benchmarks

Compare GoForj ORM, GORM, Laravel Eloquent and handwritten Go `database/sql` on the [performance page](https://goforj.dev/performance#bench-models). Each client runs the same seven operations against a private in-memory SQLite database.

## Reproduce the chart

From this directory, use Node.js 22.22 or 24 and Docker with Linux containers. The first build downloads the images and dependencies. Run on an idle machine and keep Docker’s CPU and memory settings constant between comparisons.

```sh
node run.mjs
# Verified all 224 samples.
```

The runner replaces [results.json](results.json) only after all eight rounds pass. Review the machine, versions, timings and variation in the diff before publishing a new snapshot. To check the recorded data offline, run the following commands.

```sh
node run.mjs --check
# Verified all 224 samples.
node --test run.test.mjs
```

The check compares a fingerprint of the fixture, clients, runner, build instructions and dependency locks. It also verifies the client order, sample counts, elapsed times, checksums and final database state. Rerun the benchmark after changing those inputs. The site computes its charts directly from the recorded samples.

## What each operation includes

The [fixture](fixture.sql) creates 2,000 monitors and 4,000 checks. Odd monitor IDs are enabled. Each monitor has one successful check and one failed check. Each operation advances the input ID from 1 to 1,000, except for the count, which repeats the same predicate.

| Operation | Work per iteration |
| --- | --- |
| Find by ID | Fetch all five columns into one model or Go struct. |
| List | Fetch 20 enabled monitors at or above the starting ID in ascending ID order. |
| Relationships | Fetch the same page, load 40 checks in a second query and attach each pair to its parent. Raw SQL builds a map in Go. |
| Count | Count all 1,000 enabled monitors in SQL. |
| Insert | Write one new monitor, including a unique name and a null owner, and retrieve its generated ID. |
| Update | Change one status from up to down by primary key. |
| Delete | Physically remove one monitor by primary key. The fixture has no cascading deletes. |

[Go clients](main.go) share a binary and SQLite driver. [Eloquent](eloquent.php) uses Laravel’s database package with PDO SQLite. All clients run in the same image with the same SQLite shared library. The runner checks the SQLite source ID on every sample. The image sets `GOMAXPROCS=1`. Each client executes serially on one connection. GORM skips its extra transaction wrapper so SQLite commits each write separately for all four clients. Models have no automatic timestamps. Updates and deletes use a key predicate without a preliminary read.

## How to read the numbers

Each round starts a fresh process per client. Clients rotate through all four positions twice. The second set reverses client order, and alternate rounds reverse workload order. Each workload warms up for 32 iterations and resets the fixture before timing 1,000 operations. Timing includes query construction, execution, result handling and a running checksum. It excludes process startup, fixture setup and verification.

The first warmup page checks all parent values and child assignments. Timed reads contribute IDs, relationship counts or aggregate counts to the checksum. Writes contribute generated IDs or affected row counts. A separate [SQL check](state.sql) verifies row counts, ID sums, changed statuses and inserted values after the timer stops.

Time per operation is the median of the eight run averages. The whiskers show the smallest and largest run averages. Operations per second is the reciprocal of the displayed time before rounding. Overlapping ranges warrant another run before drawing conclusions about small differences.

These results include language runtime, driver and model costs. They do not predict request latency, concurrent throughput, durable disk writes or performance on a remote database. The raw baseline uses Go and includes scanning and relationship assembly. It cannot isolate Eloquent’s overhead relative to PHP’s PDO.
