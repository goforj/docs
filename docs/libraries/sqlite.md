---
title: SQLite Library for Go
description: "SQLite for database/sql and GORM, with generated Go source for parallel compilation and CGO-free builds."
repoSlug: sqlite
repoUrl: https://github.com/goforj/sqlite
noAutoTitle: true
---

# SQLite Library for Go {#sqlite}

**Pure Go SQLite that compiles in parallel.** Use `database/sql` or GORM and ship a single binary. No C toolchain, system SQLite installation, or special build flags required.

<p align="left">
  <a href="https://pkg.go.dev/goforj.dev/sqlite"><img src="https://pkg.go.dev/badge/goforj.dev/sqlite.svg" alt="Go Reference"></a>
  <a href="https://github.com/goforj/sqlite/actions/workflows/verify.yml"><img src="https://github.com/goforj/sqlite/actions/workflows/verify.yml/badge.svg?branch=main" alt="Verify SQLite"></a>
  <img src="https://img.shields.io/badge/go-1.26%2B-blue.svg" alt="Go 1.26 or newer">
<!-- goforj:release-badges:start -->
  <a href="https://github.com/goforj/sqlite/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fgoforj%2Fsqlite%2Frelease-badges%2Frelease.json&amp;query=%24.count&amp;label=releases&amp;color=blue" alt="Published GitHub release count"></a>
  <a href="https://github.com/goforj/sqlite/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fgoforj%2Fsqlite%2Frelease-badges%2Frelease.json&amp;query=%24.display&amp;label=version&amp;color=blue" alt="Latest published release or module tag"></a>
<!-- goforj:release-badges:end -->
</p>

We switched a GoForj CLI and web API app from `github.com/glebarez/sqlite` to this driver. With SQLite uncached, the same app went from **5.01 s to 3.13 s** to compile and link. The SQLite engine itself took **366 ms**, down from 1.85 s.

![App build time fell from 5.012 to 3.132 seconds. SQLite engine compile time fell from 1.846 to 0.366 seconds.](https://raw.githubusercontent.com/goforj/sqlite/main/docs/assets/build-times.svg)

## Where the time went {#where-the-time-went}

Go can compile independent packages at the same time. The pure Go port of SQLite puts most of the engine in one large package. Even on a machine with plenty of idle cores, the rest of your build can end up waiting on that one package.

Our [generator](https://github.com/goforj/sqlite/tree/main/tools/generate) splits the engine into twelve packages of functions, a shared package, and an initializer. We publish the generated Go source. Your usual `go build` can then spread the work across cores. At runtime, SQLite runs inside your process and reads and writes ordinary SQLite files.

The biggest win is on a fresh CI runner, after a Go toolchain change, or when building for a new target. If Go already cached SQLite, expect little difference. A fresh link with warm packages took 0.99 s with the stock driver and 0.94 s with GoForj.

## Installation {#installation}

Use Go 1.26 or later. The driver works in any Go project.

```sh
go get goforj.dev/sqlite
```

### database/sql {#database/sql}

```go
package main

import (
	"database/sql"
	"fmt"
	"log"

	"goforj.dev/sqlite"
)

// main opens a temporary database so the example leaves no files behind.
func main() {
	db, err := sql.Open(sqlite.DriverName, ":memory:")
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()

	var answer int
	if err := db.QueryRow("SELECT 6 * 7").Scan(&answer); err != nil {
		log.Fatal(err)
	}
	fmt.Println(answer)
	// 42
}
```

For a persistent database, replace `:memory:` with a file path such as `app.db`. The driver registers as `goforj-sqlite`, so a dependency can still register a driver named `sqlite`.

### GORM {#gorm}

If you use `github.com/glebarez/sqlite`, change the import to `goforj.dev/sqlite/gorm`. The package name stays `sqlite`. Keep your connection string, models, and migrations.

```go
import (
	"goforj.dev/sqlite/gorm"
	"gorm.io/gorm"
)
```

```go
db, err := gorm.Open(sqlite.Open("app.db"), &gorm.Config{})
```

Before switching drivers on an existing file, back it up, stop writers, and close open connections. Our [compatibility tests](https://github.com/goforj/sqlite/blob/main/tools/compare.py) write a database with each driver, reopen it with the other, and verify changes in both directions.

## What about query speed? {#what-about-query-speed}

We benchmark both drivers in separate processes on every change. In [one Linux amd64 run](https://github.com/goforj/sqlite/actions/runs/49068571299/job/150936578400), **all 14 workloads matched the stock driver's allocation counts**. Eleven ran faster and three took 0.6% to 2.2% longer. Each workload ran in 20 alternating pairs.

| Workload | Stock | GoForj | Allocations per operation, both drivers |
| --- | ---: | ---: | ---: |
| Point lookup | 6.37 µs | 6.39 µs | 15 |
| Update | 19.27 µs | 19.49 µs | 12 |
| Join | 76.16 µs | 65.43 µs | 14 |
| Full-text search | 394.84 µs | 360.99 µs | 13 |
| Scan | 678.40 µs | 612.35 µs | 14 |

On that same Linux runner, engine compilation went from 7.26 s to 3.84 s. Core count and cache state matter. The app chart above compares five builds per driver on an Apple M4 Max with Go 1.27.0 and cgo disabled. Unrelated dependencies were warm. Both drivers used the same SQLite engine version. Timings exclude downloads and code generation.

Run `make benchmark` from this repository to compare the drivers on your hardware. See [measurement details and regression thresholds](https://github.com/goforj/sqlite/blob/main/MAINTAINING.md) for the full methodology.

## Platforms and compatibility {#platforms-and-compatibility}

The parallel build supports **Linux, macOS, and Windows on amd64 and arm64**. CI runs native tests on all six targets with Go 1.26 and 1.27. Other supported targets use the upstream engine, which is why `modernc.org/sqlite` remains in the module graph.

The generated engine has its own SQLite state. If you register extensions or virtual filesystems directly through `modernc.org/sqlite/lib`, those registrations stay with that copy of the engine. Keep your existing driver if you rely on them.

## How we verify the driver {#how-we-verify-the-driver}

The engine comes from [modernc.org/sqlite](https://modernc.org/sqlite) and the driver and GORM adapter build on [glebarez/go-sqlite](https://github.com/glebarez/go-sqlite) and [glebarez/sqlite](https://github.com/glebarez/sqlite). We pin all three inputs and check that regeneration reproduces the published source byte for byte.

Alongside upstream tests, we compare query results across eight page sizes, exercise concurrent writers, and force a process to exit mid-transaction to test recovery in WAL and rollback journal modes. See [Maintaining the driver](https://github.com/goforj/sqlite/blob/main/MAINTAINING.md) for the pinned versions and commands to run the suites.
