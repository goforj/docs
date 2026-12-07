# Feature and Metrics benchmarks

Run the fixture with Go and Node.js. The module pins the released libraries in `go.mod`.

```sh
node benchmarks/library/run.mjs
node benchmarks/library/run.mjs --check
```

Each workload runs seven times with one Go scheduler thread. The site reports the median time, bytes, and allocations per operation. `results.txt` retains the original Go measurements.

Feature checks an unconditional flag, a tenant attribute, and a 50% rollout through the public API. The rollout cycles through 64 prebuilt scopes. The request workload captures a snapshot, creates a scope for one tenant, and evaluates four flags in each operation. The fixture validates the returned values during measurement. Provider refresh and network I/O are outside these workloads.

Metrics records one counter increment, a label lookup and increment, or one duration observation per operation. The scrape workloads collect a snapshot and encode 100 or 1,000 counter series in Prometheus format. They reuse the output buffer and exclude HTTP and network handling.
