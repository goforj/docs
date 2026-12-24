---
title: Library releases
description: Compare Go requirements, release dates and upgrade notes for GoForj libraries and their separately versioned drivers.
---

# Library releases

[Framework releases](/versions/changelog) · [Drivers and helpers](#driver-and-test-hygiene) · [Library catalog](/libraries/)

## Since GoForj v0.60.0 {#since-latest}

### Ingress v0.1.0 {#ingress-v0-1-0}

Serve several Docker Projects through one NGINX container. Ingress handles certificates, renewals and WebSocket traffic without mounting the Docker socket. The [setup guide](https://github.com/goforj/ingress/blob/v0.1.0/README.md#serve-an-app) connects each Project to the proxy on its own network.

After registering a domain, check the route and its certificate separately. For a container named `forj-ingress`, replace the example domain with the one you registered.

```sh
docker exec forj-ingress ingress status --domain shop.example.com
```

Registration checks the upstream and waits for NGINX to activate the route. Certificate issuance runs asynchronously, so a working upstream can still have a pending certificate.

### ORM v0.7.0 and ormgen v0.5.0 {#orm-v0-7-0}

The new field declarations let you keep structured values in Go and choose how the database stores each field. [GoForj v0.60.0](/versions/releases/v0.60.0) still selects ORM v0.6.0 for database Projects.

In the [Envelope model](https://github.com/goforj/orm/blob/v0.7.0/integration/catalog/envelope.go), settings are a struct and metadata is a map. The declarations below store both as JSON and apply compression and encryption only to the metadata.

```go
func (m Envelope) Fields(f orm.Fields) {
    f.Field(m.Settings).JSON()
    f.Field(m.Metadata).JSON().Compress().Encrypt()
}
```

On a read, the ORM decrypts the metadata, decompresses it and decodes the JSON into the map. Supply the compression and encryption providers and manage the keys in your application. Keep fields used for comparisons, ordering or grouping in ordinary columns. Raw SQL sees the stored representation.

**Before deploying**, switch positional `orm.Config` and `orm.Model` literals to named fields. Existing generated bindings still work. To adopt new declarations, install the matching tools and run the generator in the model package.

```sh
go get goforj.dev/orm@v0.7.0
go install goforj.dev/orm/cmd/ormgen@v0.5.0
ormgen sync
```

Review the column sizes and migrate existing rows and defaults before using the new bindings. Compressed values use bytes in binary columns and base64 in variable-length text columns. [Review field storage and upgrade details](https://github.com/goforj/orm/releases/tag/v0.7.0).

## Library Release Lines

Select a library for its history or a version for its source or release notes. The Go minimum comes from the root module at the latest non-retracted numbered tag. [Drivers and helpers](#driver-and-test-hygiene) can differ. See the [Library Catalog](/libraries/) for installation and examples.

| Library | Version | Minimum Go | What it provides |
| --- | --- | --- | --- |
| [Atlas](#atlas) | [v0.4.15](https://github.com/goforj/atlas/releases/tag/v0.4.15) | 1.26.0 | Project guidance, skills, MCP tools, and agent evaluations. |
| [Authz](#authz) | [v0.3.0](https://github.com/goforj/authz/releases/tag/v0.3.0) | 1.24.0 | Permission checks, scoped roles and audited role changes. |
| [Cache](#cache) | [v0.10.2](https://github.com/goforj/cache/releases/tag/v0.10.2) | 1.27.0 | Cache helpers, locks, inspectors, and local, distributed, and SQL drivers. |
| [Collection](#collection) | [v4.1.0](https://github.com/goforj/collection/releases/tag/v4.1.0) | 1.27.0 | Slice-backed collections, fluent transformations, and explicit mutation. |
| [Command](#command) | [v0.4.0](https://github.com/goforj/command/releases/tag/v0.4.0) | 1.27.0 | Typed commands, flags, arguments and shell completion. |
| [Console](#console) | [v0.8.0](https://github.com/goforj/console/releases/tag/v0.8.0) | 1.26.0 | Semantic CLI output, layouts, prompts, loaders, and progress. |
| [Crypt](#crypt) | [v2.0.0](https://github.com/goforj/crypt/releases/tag/v2.0.0) | 1.27.0 | Typed decryption for text, bytes, and JSON values with key rotation. |
| [Env](#env) | [v3.0.0](https://github.com/goforj/env/releases/tag/v3.0.0) | 1.24.4 | Typed environment values, layered loading, scoped keys, and reloads. |
| [Events](#events) | [v0.5.2](https://github.com/goforj/events/releases/tag/v0.5.2) | 1.24.0 | Typed event delivery with local and distributed transports. |
| [Execx](#execx) | [v1.2.2](https://github.com/goforj/execx/releases/tag/v1.2.2) | 1.27.0 | Legacy subprocess helpers. See [Process](#process). |
| [Feature](#feature) | [v0.3.0](https://github.com/goforj/feature/releases/tag/v0.3.0) | 1.24.0 | Typed flags, targeting and live refresh. |
| [GoDump](#godump) | [v1.11.0](https://github.com/goforj/godump/releases/tag/v1.11.0) | 1.18 | Debug dumps, diffs, type controls, and field redaction. |
| [httpclient](#httpclient) | [v0.6.0](https://github.com/goforj/httpclient/releases/tag/v0.6.0) | 1.27.0 | Typed outbound HTTP requests, retries, and a recording test transport. |
| [HTTPX](#httpx) | [v2.1.4](https://github.com/goforj/httpx/releases/tag/v2.1.4) | 1.27.0 | Legacy HTTP client. See [httpclient](#httpclient). |
| [Ingress](#ingress) | [v0.1.0](https://github.com/goforj/ingress/releases/tag/v0.1.0) | 1.25 | Shared NGINX proxy and automatic TLS for Docker Projects. |
| [Mail](#mail) | [v0.4.1](https://github.com/goforj/mail/releases/tag/v0.4.1) | 1.24.0 | Message building, attachments, and mail delivery transports. |
| [Metrics](#metrics) | [v0.3.0](https://github.com/goforj/metrics/releases/tag/v0.3.0) | 1.24.0 | Registries, counters, gauges, histograms, and Prometheus exposition. |
| [Notification](#notification) | [v0.2.1](https://github.com/goforj/notification/releases/tag/v0.2.1) | 1.24.0 | Email, SMS, chat, push and on-call delivery. |
| [Null](#null) | [v6.0.2](https://github.com/goforj/null/commits/v6.0.2) | 1.22.12 | Compatibility fork for nullable SQL and JSON values. |
| [ORM](#orm) | [v0.7.0](https://github.com/goforj/orm/releases/tag/v0.7.0) | 1.27.0 | Model queries, transactions, SQL reports and field storage. |
| [Process](#process) | [v0.6.0](https://github.com/goforj/process/releases/tag/v0.6.0) | 1.27.0 | Subprocesses, pipelines, streaming and test fakes. |
| [Queue](#queue) | [v0.8.1](https://github.com/goforj/queue/releases/tag/v0.8.1) | 1.27.0 | Typed jobs, workers, retries and backend drivers. |
| [Scheduler](#scheduler) | [v2.6.0](https://github.com/goforj/scheduler/releases/tag/v2.6.0) | 1.27.0 | Recurring work, locks, execution controls, and task contexts. |
| [Search](#search) | [v0.3.0](https://github.com/goforj/search/releases/tag/v0.3.0) | 1.24.0 | Typed document search, filters, facets and highlights. |
| [Secret](#secret) | [v0.2.0](https://github.com/goforj/secret/releases/tag/v0.2.0) | 1.24.4 | Secret lookup across files and cloud providers. |
| [SQLite](#sqlite) | [v1.0.0](https://github.com/goforj/sqlite/releases/tag/v1.0.0) | 1.26.0 | Pure Go SQLite driver. |
| [Storage](#storage) | [v0.21.0](https://github.com/goforj/storage/releases/tag/v0.21.0) | 1.24.4 | File and object storage, driver capabilities, and streaming S3 operations. |
| [Str](#str) | [v3.1.0](https://github.com/goforj/str/releases/tag/v3.1.0) | 1.24.0 | Fluent string operations with standard-library contracts and application helpers. |
| [Validation](#validation) | [v0.5.0](https://github.com/goforj/validation/releases/tag/v0.5.0) | 1.24.0 | Typed rules, JSON binding and field errors. |
| [Web](#web) | [v0.14.0](https://github.com/goforj/web/releases/tag/v0.14.0) | 1.26.0 | HTTP contracts, the Echo adapter, middleware, testing, and API indexing. |
| [Wire](#wire) | [v1.4.0](https://github.com/goforj/wire/releases/tag/v1.4.0) | 1.25.0 | Compile-time dependency generation, caching, and watch mode. |
| [Workflow](#workflow) | [v0.2.0](https://github.com/goforj/workflow/releases/tag/v0.2.0) | 1.26.0 | Durable steps, retries and approvals. |

## Reading the History

Entries follow version order. **Release** dates come from GitHub in UTC. **Source** dates identify the tagged commit when there is no published release. Some early framework tags were assigned retrospectively.

The historical `process/v…` and `httpclient/v…` tags preserve [Execx](#execx) and [HTTPX](#httpx) history. The archive counts them under their original libraries.

The tables cover numbered root tags, including documentation updates and tags that share a commit. They omit moving aliases and prereleases. [Auth](https://github.com/goforj/auth) has no numbered root release yet. See [v0.58.0](/versions/releases/v0.58.0) for its framework integration.

## Atlas {#atlas}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.4.15](https://github.com/goforj/atlas/releases/tag/v0.4.15) | 2026-12-01 (release) | Updated dependencies and refreshed the README artwork. |
| [v0.4.14](https://github.com/goforj/atlas/commits/v0.4.14) | 2026-11-27 (source) | Distinguished Teams recipients from email addresses and respected explicit Notification resource requests. Requires Go 1.26. |
| [v0.4.13](https://github.com/goforj/atlas/commits/v0.4.13) | 2026-08-20 (source) | Added composed application workflows and data-generation evaluations. |
| [v0.4.12](https://github.com/goforj/atlas/commits/v0.4.12) | 2026-08-19 (source) | Initialized validated write-probe repositories. |
| [v0.4.11](https://github.com/goforj/atlas/commits/v0.4.11) | 2026-08-19 (source) | Removed stale event-probe imports. |
| [v0.4.10](https://github.com/goforj/atlas/commits/v0.4.10) | 2026-08-19 (source) | Verified resilient job boundaries structurally. |
| [v0.4.9](https://github.com/goforj/atlas/commits/v0.4.9) | 2026-08-19 (source) | Aligned evaluations with App layouts. |
| [v0.4.8](https://github.com/goforj/atlas/commits/v0.4.8) | 2026-08-19 (source) | Calibrated evaluation contracts. |
| [v0.4.7](https://github.com/goforj/atlas/commits/v0.4.7) | 2026-08-19 (source) | Scoped event-context verification. |
| [v0.4.6](https://github.com/goforj/atlas/commits/v0.4.6) | 2026-08-19 (source) | Included event subscriptions in verifier scope. |
| [v0.4.5](https://github.com/goforj/atlas/commits/v0.4.5) | 2026-08-19 (source) | Decoupled domain-event behavior probes. |
| [v0.4.4](https://github.com/goforj/atlas/commits/v0.4.4) | 2026-08-19 (source) | Accepted equivalent evaluation implementations. |
| [v0.4.3](https://github.com/goforj/atlas/commits/v0.4.3) | 2026-08-19 (source) | Scoped domain-event context validation. |
| [v0.4.2](https://github.com/goforj/atlas/commits/v0.4.2) | 2026-08-19 (source) | Accepted equivalent implementations and documented evaluation handoff state. |
| [v0.4.1](https://github.com/goforj/atlas/commits/v0.4.1) | 2026-08-17 (source) | Required Codex Atlas MCP startup and removed workspace-specific documentation paths. |
| [v0.4.0](https://github.com/goforj/atlas/commits/v0.4.0) | 2026-08-17 (source) | Added evaluation coverage mapping, guidance treatments, framework verifiers, and executable calibration. |
| [v0.3.1](https://github.com/goforj/atlas/commits/v0.3.1) | 2026-08-07 (source) | Kept agent-specific guideline, skill, and MCP projections intentional. |
| [v0.3.0](https://github.com/goforj/atlas/commits/v0.3.0) | 2026-06-24 (source) | Expanded framework workflow guidance. |
| [v0.2.2](https://github.com/goforj/atlas/commits/v0.2.2) | 2026-06-21 (source) | Corrected skills and refreshed documentation. |
| [v0.2.0](https://github.com/goforj/atlas/commits/v0.2.0) | 2026-06-16 (source) | Added Gemini support. |
| [v0.1.2](https://github.com/goforj/atlas/commits/v0.1.2) | 2026-06-16 (source) | Added project skill helpers. |
| [v0.1.1](https://github.com/goforj/atlas/commits/v0.1.1) | 2026-06-16 (source) | Loaded documentation through the runtime Git cache. |
| [v0.1.0](https://github.com/goforj/atlas/commits/v0.1.0) | 2026-06-16 (source) | Established project-local agent guidance and tooling. |

## Authz {#authz}

The core module uses the Go standard library. The separate [GoForj ORM adapter](https://github.com/goforj/authz/tree/v0.3.0/rbac/ormrbac) requires Go 1.27. Installing `github.com/goforj/authz/rbac/ormrbac@v0.1.0` selects authz v0.3.0.

| Version | Date | Changes |
| --- | --- | --- |
| [v0.3.0](https://github.com/goforj/authz/releases/tag/v0.3.0) | 2026-12-23 (release) | [Move from `authzadmin` to `rbac`](https://github.com/goforj/authz/blob/v0.3.0/docs/administration.md#move-from-authzadmin). Keep the existing tables and audit history. Transfer a role between members in one transaction. |
| [v0.2.0](https://github.com/goforj/authz/releases/tag/v0.2.0) | 2026-12-12 (release) | Configure a cache once for subsequent grant lookups. |
| [v0.1.0](https://github.com/goforj/authz/releases/tag/v0.1.0) | 2026-12-12 (release) | Define roles in Go, compose policies and check permissions in memory. |

## Cache {#cache}

The root module requires Go 1.27 from v0.4.1 onward. In v0.4.3, `cachecore`, `cachetest`, and most driver modules retain Go 1.24.4; PostgreSQL and SQLite require Go 1.25, and NATS requires Go 1.26. Applications retaining Go 1.26 can keep the root at v0.4.0 and select newer core and driver modules as documented in the [v0.4.3 release](https://github.com/goforj/cache/releases/tag/v0.4.3). For ownership-safe locks, drain older binaries with unconditional unlock behavior before relying on the new release semantics. Direct lock acquisition and release must use the same Cache instance.

| Version | Date | Changes |
| --- | --- | --- |
| [v0.10.2](https://github.com/goforj/cache/releases/tag/v0.10.2) | 2026-12-19 (release) | The fake supports virtual time for expiration tests. Releasing an expired lock leaves its successor intact. |
| [v0.10.1](https://github.com/goforj/cache/releases/tag/v0.10.1) | 2026-12-13 (release) | Pipelined Redis inspection and made counter changes and TTL refreshes atomic. |
| [v0.10.0](https://github.com/goforj/cache/releases/tag/v0.10.0) | 2026-12-13 (release) | Reduced read overhead, added optional coalescing for concurrent loads and fixed driver pagination and deletes. |
| [v0.9.0](https://github.com/goforj/cache/releases/tag/v0.9.0) | 2026-12-13 (release) | Switched Redis connections to Redigo. Review how you supply an existing connection pool. |
| [v0.8.0](https://github.com/goforj/cache/releases/tag/v0.8.0) | 2026-12-13 (release) | Added `cache.NewMemory()` to create an isolated cache with default settings in one call. |
| [v0.7.0](https://github.com/goforj/cache/releases/tag/v0.7.0) | 2026-12-10 (release) | Moved the root and driver imports to `goforj.dev/cache`. |
| [v0.6.1](https://github.com/goforj/cache/releases/tag/v0.6.1) | 2026-12-10 (release) | Updated OpenTelemetry Trace in the tooling modules. |
| [v0.6.0](https://github.com/goforj/cache/releases/tag/v0.6.0) | 2026-12-05 (release) | Pass a context as the first argument to cache operations so cancellation reaches the driver. |
| [v0.5.1](https://github.com/goforj/cache/releases/tag/v0.5.1) | 2026-12-01 (release) | Updated DynamoDB, MySQL, PostgreSQL and NATS dependencies. |
| [v0.5.0](https://github.com/goforj/cache/releases/tag/v0.5.0) | 2026-11-27 (release) | Scoped SQL inspection and flushes to the configured prefix. Drain older clients before relying on atomic PostgreSQL counter initialization or shared locks across Memcached peers. |
| [v0.4.3](https://github.com/goforj/cache/releases/tag/v0.4.3) | 2026-11-02 (release) | Updated DynamoDB, NATS, PostgreSQL, SQLite, and compression dependencies across eleven modules, preserving their Go requirements. |
| [v0.4.2](https://github.com/goforj/cache/releases/tag/v0.4.2) | 2026-10-17 (release) | Coordinated dependency updates across eleven published modules, preserving Redis timing defaults. Compiler requirements vary by module. |
| [v0.4.1](https://github.com/goforj/cache/releases/tag/v0.4.1) | 2026-08-31 (release) | Added ownership-safe lock release and Go 1.27 generic Cache methods; retained package-level helpers. |
| [v0.4.0](https://github.com/goforj/cache/commits/v0.4.0) | 2026-07-16 (source) | Unified Cache shaping and cross-driver behavior, with coordinated module publication. |
| [v0.3.0](https://github.com/goforj/cache/commits/v0.3.0) | 2026-05-20 (source) | Adopted structured observer event payloads. |
| [v0.2.2](https://github.com/goforj/cache/commits/v0.2.2) | 2026-05-06 (source) | Added cross-driver observer-context tests. |
| [v0.2.1](https://github.com/goforj/cache/commits/v0.2.1) | 2026-05-05 (source) | Adopted context-bound Cache facades through `WithContext`. |
| [v0.2.0](https://github.com/goforj/cache/commits/v0.2.0) | 2026-04-08 (source) | Added Cache inspectors for browsing stored entries. |
| [v0.1.5](https://github.com/goforj/cache/commits/v0.1.5) | 2026-03-06 (source) | Renamed context-aware variants from `Ctx` to `Context`. |
| [v0.1.4](https://github.com/goforj/cache/commits/v0.1.4) | 2026-03-01 (source) | Added readiness probes. |
| [v0.1.3](https://github.com/goforj/cache/commits/v0.1.3) | 2026-02-26 (source) | Corrected module references and generated examples. |
| [v0.1.2](https://github.com/goforj/cache/releases/tag/v0.1.2) | 2026-02-25 (release) | Decoupled the driver API from the Redis client. |
| [v0.1.1](https://github.com/goforj/cache/releases/tag/v0.1.1) | 2026-02-25 (release) | Separated examples into their own module. |
| [v0.1.0](https://github.com/goforj/cache/releases/tag/v0.1.0) | 2026-02-23 (release) | Established the modular Cache facade and driver packages, replacing the legacy root factory and options. |

## Collection {#collection}

The slice-backed v4 line requires Go 1.27. Use `goforj.dev/collection/v4` starting at v4.1.0. v3 is superseded because its module archive included a repository-only test. Existing v2 consumers can retain `/v2`; moving to v4 also changes API and ownership semantics. See the [v4 migration guide](https://github.com/goforj/collection/blob/v4.0.0/MIGRATING_TO_V4.md).

| Version | Date | Changes |
| --- | --- | --- |
| [v4.1.0](https://github.com/goforj/collection/releases/tag/v4.1.0) | 2026-12-10 (release) | Update imports to `goforj.dev/collection/v4` and run `go mod tidy`. |
| [v4.0.0](https://github.com/goforj/collection/releases/tag/v4.0.0) | 2026-08-23 (release) | Published the corrected slice-backed module at `/v4`, excluding repository-only tests from consumer downloads. Requires Go 1.27. |
| [v3.0.0](https://github.com/goforj/collection/releases/tag/v3.0.0) | 2026-08-23 (release) | Introduced slice-backed collections and generic methods. Superseded by v4 because a repository-only test was included in the module archive. |
| [v2.0.2](https://github.com/goforj/collection/commits/v2.0.2) | 2026-05-26 (source) | Strengthened collection contracts and CI coverage. |
| [v2.0.1](https://github.com/goforj/collection/commits/v2.0.1) | 2026-05-26 (source) | Separated documentation and executable examples into tooling modules; refreshed examples and API documentation. |
| [v2.0.0](https://github.com/goforj/collection/releases/tag/v2.0.0) | 2026-01-02 (release) | Made constructors borrow slices by default, made copying explicit, and simplified transformation, filtering, and mutation APIs. |
| [v1.3.0](https://github.com/goforj/collection/releases/tag/v1.3.0) | 2026-01-01 (release) | Added `Where` as an alias for `Filter` in the v1 API. |
| [v1.2.0](https://github.com/goforj/collection/releases/tag/v1.2.0) | 2025-12-30 (release) | Tagged the same source commit as v1.1.0; no additional source changes. |
| [v1.1.0](https://github.com/goforj/collection/releases/tag/v1.1.0) | 2025-12-20 (release) | Refreshed API examples and benchmark documentation. |
| [v1.0.0](https://github.com/goforj/collection/releases/tag/v1.0.0) | 2025-12-16 (release) | Established fluent slice pipelines, set operations, grouping, map conversion, windows, partitioning, and explicit cloning. |

## Command {#command}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.4.0](https://github.com/goforj/command/releases/tag/v0.4.0) | 2026-12-13 (release) | Scoped completion to the selected command and allowed commands to share static suggestions. |
| [v0.3.0](https://github.com/goforj/command/releases/tag/v0.3.0) | 2026-12-13 (release) | Chain metadata calls such as `Name` and `Summary`. Separate calls still work. |
| [v0.2.0](https://github.com/goforj/command/releases/tag/v0.2.0) | 2026-12-13 (release) | Implement `command.Definition` with a `Define` method. Set the command name and summary explicitly. |
| [v0.1.0](https://github.com/goforj/command/releases/tag/v0.1.0) | 2026-12-13 (release) | Bound typed flags and arguments to Go fields and supported shell completion. |

## Console {#console}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.8.0](https://github.com/goforj/console/releases/tag/v0.8.0) | 2026-12-23 (release) | Build trees, tables, boxes and dotted summaries with chained calls. Finish with `Print()` or `Render()`. A step loader can show overlapping work on one line. |
| [v0.7.0](https://github.com/goforj/console/releases/tag/v0.7.0) | 2026-12-13 (release) | Added optional text labels for messages. |
| [v0.6.0](https://github.com/goforj/console/releases/tag/v0.6.0) | 2026-12-12 (release) | Added task progress, validated prompts and status summaries. |
| [v0.5.0](https://github.com/goforj/console/releases/tag/v0.5.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/console`. |
| [v0.4.0](https://github.com/goforj/console/releases/tag/v0.4.0) | 2026-12-02 (release) | Updated terminal dependencies and raised the minimum to Go 1.26. |
| [v0.3.0](https://github.com/goforj/console/releases/tag/v0.3.0) | 2026-12-02 (release) | Added output modes on existing consoles. Requires Go 1.25. |
| [v0.2.0](https://github.com/goforj/console/commits/v0.2.0) | 2026-08-08 (source) | Added opt-in OSC 9;4 terminal progress indicators for loaders and determinate progress, without control sequences in redirected output. |
| [v0.1.1](https://github.com/goforj/console/commits/v0.1.1) | 2026-07-16 (source) | Linked the API index to generated executable examples. |
| [v0.1.0](https://github.com/goforj/console/commits/v0.1.0) | 2026-07-16 (source) | Established semantic messages, ANSI-aware layouts, tables, trees, prompts, loaders, progress, and isolated console instances. |

## Crypt {#crypt}

v1.2.0 preserves Go signatures and reads of old ciphertext, but new writes use a different CBC envelope. Older readers cannot read those new writes. Roll out compatible readers before switching writers, or pause writes for a coordinated upgrade. Retain needed historical keys. Existing ciphertext does not generally need re-encryption. See the [wire-format migration](https://github.com/goforj/crypt/blob/v1.2.0/README.md#wire-format-migration).

| Version | Date | Changes |
| --- | --- | --- |
| [v2.0.0](https://github.com/goforj/crypt/releases/tag/v2.0.0) | 2026-12-12 (release) | Unified encryption under `Encrypt` and typed `Decrypt[T]` in `goforj.dev/crypt/v2`. Requires Go 1.27. |
| [v1.4.0](https://github.com/goforj/crypt/releases/tag/v1.4.0) | 2026-12-12 (release) | Added JSON helpers and support for encoded application keys. |
| [v1.3.0](https://github.com/goforj/crypt/releases/tag/v1.3.0) | 2026-12-10 (release) | Moved the module to `goforj.dev/crypt`. |
| [v1.2.0](https://github.com/goforj/crypt/commits/v1.2.0) | 2026-07-15 (source) | Changed CBC writes to the interoperable hex-MAC envelope, retained reads of historical ciphertext, and hardened key rotation. |
| [v1.1.0](https://github.com/goforj/crypt/releases/tag/v1.1.0) | 2026-02-26 (release) | Added instance-based Cipher methods and separated examples from runtime dependencies. |
| [v1.0.0](https://github.com/goforj/crypt/releases/tag/v1.0.0) | 2025-12-16 (release) | Established encryption, environment-backed key generation, and key rotation helpers. |

## Env {#env}

v2.0.3 moves loader debugging to `ENV_DEBUG`. v2.5.0 makes loading transactional, and v2.6.0 makes process environment variables override dotenv values. Review code that depended on file values overriding an existing process variable.

| Version | Date | Changes |
| --- | --- | --- |
| [v3.0.0](https://github.com/goforj/env/releases/tag/v3.0.0) | 2026-12-12 (release) | Consolidated scalar reads into `Get` and `MustGet[T]`. See the [migration guide](https://github.com/goforj/env/blob/v3.0.0/UPGRADING.md). |
| [v2.8.0](https://github.com/goforj/env/releases/tag/v2.8.0) | 2026-12-12 (release) | Added `Value` to infer the result type from a Go default. |
| [v2.7.0](https://github.com/goforj/env/releases/tag/v2.7.0) | 2026-12-10 (release) | Moved the module to `goforj.dev/env/v2`. |
| [v2.6.1](https://github.com/goforj/env/commits/v2.6.1) | 2026-08-12 (source) | Expanded accepted boolean environment values. |
| [v2.6.0](https://github.com/goforj/env/commits/v2.6.0) | 2026-07-23 (source) | Made process environment variables take precedence over dotenv files. |
| [v2.5.0](https://github.com/goforj/env/commits/v2.5.0) | 2026-07-16 (source) | Made environment loading transactional and clarified its failure behavior. |
| [v2.4.0](https://github.com/goforj/env/commits/v2.4.0) | 2026-04-03 (source) | Added reload support for changed environment files. |
| [v2.3.1](https://github.com/goforj/env/commits/v2.3.1) | 2026-03-13 (source) | Fixed scoped discovery of multi-word child names. |
| [v2.3.0](https://github.com/goforj/env/commits/v2.3.0) | 2026-03-11 (source) | Added `Load` as an entry point for layered environment loading. |
| [v2.2.0](https://github.com/goforj/env/commits/v2.2.0) | 2026-03-10 (source) | Added scoped prefixes. |
| [v2.1.0](https://github.com/goforj/env/commits/v2.1.0) | 2026-03-06 (source) | Added integer-map parsing through `GetMapInt`. |
| [v2.0.4](https://github.com/goforj/env/releases/tag/v2.0.4) | 2026-02-26 (release) | Separated examples from the runtime dependency tree. |
| [v2.0.3](https://github.com/goforj/env/releases/tag/v2.0.3) | 2026-02-10 (release) | Moved environment-loader debug output from `APP_DEBUG` to `ENV_DEBUG`. |
| [v2.0.2](https://github.com/goforj/env/releases/tag/v2.0.2) | 2026-01-14 (release) | Corrected examples and documentation. |
| [v2.0.1](https://github.com/goforj/env/releases/tag/v2.0.1) | 2026-01-14 (release) | Corrected the `/v2` module path and consolidated the `dev` environment name into `local`. |
| [v1.1.0](https://github.com/goforj/env/releases/tag/v1.1.0) | 2026-01-13 (release) | Added environment-context loading. |
| [v1.0.1](https://github.com/goforj/env/releases/tag/v1.0.1) | 2026-01-12 (release) | Corrected environment loading order. |
| [v1.0.0](https://github.com/goforj/env/releases/tag/v1.0.0) | 2025-12-16 (release) | Established the standalone environment-loading package and refined its behavior and tests. |
| [v0.0.1](https://github.com/goforj/env/releases/tag/v0.0.1) | 2025-12-15 (release) | Established the initial environment helper package. |

## Events {#events}

v0.2.1 publishes ten runtime and helper modules. The root, core, test and fake helpers, Redis, and SNS retain Go 1.24. Kafka requires Go 1.25; Google Pub/Sub, NATS, and JetStream require Go 1.26. These compiler requirements depend on the modules imported. The release preserves the event serialization contract and requires no message-data migration.

| Version | Date | Changes |
| --- | --- | --- |
| [v0.5.2](https://github.com/goforj/events/releases/tag/v0.5.2) | 2026-12-20 (release) | Updated driver dependencies and retained each module's Go minimum. |
| [v0.5.1](https://github.com/goforj/events/releases/tag/v0.5.1) | 2026-12-19 (release) | Fakes copy mutable event fields so later edits leave earlier assertions intact. Redis reuses the driver lifetime for background publishes. |
| [v0.5.0](https://github.com/goforj/events/releases/tag/v0.5.0) | 2026-12-13 (release) | Switched Redis Pub/Sub to Redigo. Update injected Redis clients when upgrading. |
| [v0.4.1](https://github.com/goforj/events/releases/tag/v0.4.1) | 2026-12-10 (release) | Updated HTTP dependencies across the published modules. |
| [v0.4.0](https://github.com/goforj/events/commits/v0.4.0) | 2026-12-10 (source) | Moved the bus and driver imports to `goforj.dev/events`. |
| [v0.3.0](https://github.com/goforj/events/releases/tag/v0.3.0) | 2026-12-05 (release) | Pass a context to event bus operations. |
| [v0.2.4](https://github.com/goforj/events/releases/tag/v0.2.4) | 2026-12-01 (release) | Refreshed transport dependencies without raising module Go requirements. |
| [v0.2.3](https://github.com/goforj/events/releases/tag/v0.2.3) | 2026-11-30 (release) | Updated OpenTelemetry Trace to a patched version. |
| [v0.2.2](https://github.com/goforj/events/releases/tag/v0.2.2) | 2026-11-11 (release) | Propagated trace context across event transports. |
| [v0.2.1](https://github.com/goforj/events/releases/tag/v0.2.1) | 2026-10-17 (release) | Updated compression and HTTP/2 dependencies across ten runtime and helper modules. Compiler requirements vary by driver. |
| [v0.2.0](https://github.com/goforj/events/commits/v0.2.0) | 2026-07-15 (source) | Hardened event delivery and teardown behavior while retaining Go 1.24 support. |
| [v0.1.3](https://github.com/goforj/events/commits/v0.1.3) | 2026-05-06 (source) | Added delivery-context propagation tests. |
| [v0.1.2](https://github.com/goforj/events/commits/v0.1.2) | 2026-05-05 (source) | Preserved delivery contexts in transport drivers. |
| [v0.1.1](https://github.com/goforj/events/commits/v0.1.1) | 2026-05-05 (source) | Adopted context-bound event facades through `WithContext`. |
| [v0.1.0](https://github.com/goforj/events/commits/v0.1.0) | 2026-03-10 (source) | Established typed events and transport drivers, including SNS and NATS JetStream. |

## Execx {#execx}

| Version | Date | Changes |
| --- | --- | --- |
| [v1.2.2](https://github.com/goforj/execx/releases/tag/v1.2.2) | 2026-12-03 (release) | Marked Execx deprecated. Use [Process](#process) for new integrations. |
| [v1.2.1](https://github.com/goforj/execx/releases/tag/v1.2.1) | 2026-12-01 (release) | Updated dependencies and build tooling. |
| [v1.2.0](https://github.com/goforj/execx/releases/tag/v1.2.0) | 2026-11-24 (release) | Fixed pipelines that hung when a downstream process exited early or was canceled. Requires Go 1.27. |
| [v1.1.4](https://github.com/goforj/execx/releases/tag/v1.1.4) | 2026-12-03 (release) | Waited through transient PTY reads instead of treating them as completed output. |
| [v1.1.3](https://github.com/goforj/execx/releases/tag/v1.1.3) | 2026-12-03 (release) | Handled PTY hangup as EOF. |
| [v1.1.2](https://github.com/goforj/execx/releases/tag/v1.1.2) | 2026-12-03 (release) | Made subprocess and pipeline lifecycles failure-safe. |
| [v1.1.1](https://github.com/goforj/execx/releases/tag/v1.1.1) | 2026-12-03 (release) | Excluded documentation and examples from runtime module downloads. |
| [v1.1.0](https://github.com/goforj/execx/releases/tag/v1.1.0) | 2026-01-09 (release) | Added PTY support. |
| [v1.0.1](https://github.com/goforj/execx/releases/tag/v1.0.1) | 2026-01-09 (release) | Fixed TTY passthrough. |
| [v1.0.0](https://github.com/goforj/execx/releases/tag/v1.0.0) | 2026-01-03 (release) | Standardized shadow-print spacing. |
| [v0.1.0](https://github.com/goforj/execx/releases/tag/v0.1.0) | 2026-01-03 (release) | Added decoder pipelines. |
| [v0.0.1](https://github.com/goforj/execx/releases/tag/v0.0.1) | 2025-12-31 (release) | Established command execution and configurable shadow printing. |

## Feature {#feature}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.3.0](https://github.com/goforj/feature/releases/tag/v0.3.0) | 2026-12-13 (release) | Added `feature.NewMemory` and ordered `Default(...).When(...)` rules. Clients can share a compiled memory revision until they refresh. |
| [v0.2.0](https://github.com/goforj/feature/releases/tag/v0.2.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/feature`. |
| [v0.1.1](https://github.com/goforj/feature/commits/v0.1.1) | 2026-11-25 (source) | Prevented file sources from blocking on named pipes. |
| [v0.1.0](https://github.com/goforj/feature/releases/tag/v0.1.0) | 2026-11-14 (release) | Added typed flags, targeted rollouts and live refresh. |

## GoDump {#godump}

| Version | Date | Changes |
| --- | --- | --- |
| [v1.11.0](https://github.com/goforj/godump/releases/tag/v1.11.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/godump`. |
| [v1.10.0](https://github.com/goforj/godump/releases/tag/v1.10.0) | 2026-10-17 (release) | Added opt-in `WithoutTypes` and serialization-tag-based redaction while preserving default output and Go 1.18 support. |
| [v1.9.1](https://github.com/goforj/godump/releases/tag/v1.9.1) | 2026-02-27 (release) | Removed the Testify dependency and separated examples from the runtime module. |
| [v1.9.0](https://github.com/goforj/godump/releases/tag/v1.9.0) | 2025-12-24 (release) | Added field redaction and `WithoutHeader`, and fixed maximum-depth handling. |
| [v1.8.0](https://github.com/goforj/godump/releases/tag/v1.8.0) | 2025-12-20 (release) | Added diff output, no-color configuration, and documentation generation. |
| [v1.7.1](https://github.com/goforj/godump/releases/tag/v1.7.1) | 2025-12-07 (release) | Reverted the Windows ANSI color change introduced in v1.7.0. |
| [v1.7.0](https://github.com/goforj/godump/releases/tag/v1.7.0) | 2025-12-02 (release) | Added type-display and Stringer controls, plus Windows ANSI color support subsequently reverted in v1.7.1. |
| [v1.6.0](https://github.com/goforj/godump/releases/tag/v1.6.0) | 2025-08-11 (release) | Established Go 1.18 compatibility and refined caller and color handling. |
| [v1.5.0](https://github.com/goforj/godump/releases/tag/v1.5.0) | 2025-07-04 (release) | Added configurable stack-frame skipping and corrected HTML and struct rendering. |
| [v1.4.0](https://github.com/goforj/godump/releases/tag/v1.4.0) | 2025-06-30 (release) | Displayed function parameter and return types. |
| [v1.3.0](https://github.com/goforj/godump/releases/tag/v1.3.0) | 2025-06-29 (release) | Added JSON dumping and customization, and corrected embedded-field and HTML output. |
| [v1.2.0](https://github.com/goforj/godump/commits/v1.2.0) | 2025-06-20 (source) | Added hex dumping. |
| [v1.1.0](https://github.com/goforj/godump/releases/tag/v1.1.0) | 2025-06-01 (release) | Documented writer-directed dumping through `Fdump`. |
| [v1.0.7](https://github.com/goforj/godump/commits/v1.0.7) | 2025-06-01 (source) | Added `Fdump` for writer-directed output. |
| [v1.0.6](https://github.com/goforj/godump/releases/tag/v1.0.6) | 2025-06-01 (release) | Fixed an out-of-bounds field index. |
| [v1.0.5](https://github.com/goforj/godump/releases/tag/v1.0.5) | 2025-05-31 (release) | Improved handling of custom types. |
| [v1.0.4](https://github.com/goforj/godump/commits/v1.0.4) | 2025-05-30 (source) | Improved custom-type handling and modernized implementation details. |
| [v1.0.3](https://github.com/goforj/godump/commits/v1.0.3) | 2025-05-30 (source) | Recovered safely from panicking `String` methods. |
| [v1.0.2](https://github.com/goforj/godump/commits/v1.0.2) | 2025-05-29 (source) | Used `String` methods when present. |
| [v1.0.1](https://github.com/goforj/godump/commits/v1.0.1) | 2025-05-28 (source) | Located the first caller outside GoDump when printing headers. |
| [v1.0.0](https://github.com/goforj/godump/releases/tag/v1.0.0) | 2025-05-26 (release) | Established the standalone GoDump package and its dump output. |
| [v0.1.2](https://github.com/goforj/godump/commits/v0.1.2) | 2025-05-26 (source) | Corrected the initial tests. |
| [v0.1.1](https://github.com/goforj/godump/commits/v0.1.1) | 2025-05-26 (source) | Renamed the package to `godump`. |
| [v0.1.0](https://github.com/goforj/godump/commits/v0.1.0) | 2025-05-26 (source) | Established the initial dumping implementation and documentation. |

## httpclient {#httpclient}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.6.0](https://github.com/goforj/httpclient/releases/tag/v0.6.0) | 2026-12-19 (release) | Added assertions for recorded requests and unused test replies. |
| [v0.5.0](https://github.com/goforj/httpclient/releases/tag/v0.5.0) | 2026-12-12 (release) | Replaced req with Go's `net/http`. Move options to derived clients and enable diagnostics explicitly. See the [migration guide](https://github.com/goforj/httpclient/blob/v0.5.0/docs/migration/from-v0.4.md). |
| [v0.4.0](https://github.com/goforj/httpclient/releases/tag/v0.4.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/httpclient`. |
| [v0.3.0](https://github.com/goforj/httpclient/releases/tag/v0.3.0) | 2026-12-03 (release) | Removed package-level HTTP verb functions. Call the methods on a client. |
| [v0.2.0](https://github.com/goforj/httpclient/releases/tag/v0.2.0) | 2026-12-03 (release) | Made context the first argument on request calls and removed the `Ctx` variants. Added cancellable retry delays, `Client.Send`, and `httpclienttest.Transport`. |
| [v0.1.0](https://github.com/goforj/httpclient/releases/tag/v0.1.0) | 2026-12-03 (release) | Published the first release under `github.com/goforj/httpclient`. |

## HTTPX {#httpx}

v2.1.0 raises the minimum from Go 1.24.4 to Go 1.27 for generic client methods; existing package-level request helpers remain. Consumers on older compilers should retain v2.0.1. The historical `v1` compatibility alias is separate from the numbered versions below.

| Version | Date | Changes |
| --- | --- | --- |
| [v2.1.4](https://github.com/goforj/httpx/releases/tag/v2.1.4) | 2026-12-03 (release) | Deprecated HTTPX without changing runtime behavior. [Migrate to httpclient](https://github.com/goforj/httpclient/blob/v0.6.0/docs/migration/from-httpx.md). |
| [v2.1.3](https://github.com/goforj/httpx/releases/tag/v2.1.3) | 2026-12-03 (release) | Updated compression dependencies. |
| [v2.1.2](https://github.com/goforj/httpx/releases/tag/v2.1.2) | 2026-12-03 (release) | Updated Brotli to a patched release. |
| [v2.1.1](https://github.com/goforj/httpx/releases/tag/v2.1.1) | 2026-12-03 (release) | Updated GoDump and compression dependencies. Requires Go 1.27, unchanged. |
| [v2.1.0](https://github.com/goforj/httpx/releases/tag/v2.1.0) | 2026-12-03 (release) | Added generic client methods, fixed named string and byte-slice response decoding, and updated compression and network dependencies. Requires Go 1.27. |
| [v2.0.1](https://github.com/goforj/httpx/commits/v2.0.1) | 2026-03-08 (source) | Refreshed v2 tagging guidance, API documentation, and examples. |
| [v2.0.0](https://github.com/goforj/httpx/releases/tag/v2.0.0) | 2026-12-03 (release) | Introduced the v2 request API and refreshed its executable documentation. |
| [v1.1.0](https://github.com/goforj/httpx/commits/v1.1.0) | 2025-12-28 (source) | Added proxy, cookie, redirect, tracing, HEAD, OPTIONS, browser-profile, and fingerprinting helpers. |
| [v1.0.0](https://github.com/goforj/httpx/releases/tag/v1.0.0) | 2026-12-03 (release) | Established the HTTP client helpers, request API, and examples. |

## Ingress {#ingress}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.1.0](https://github.com/goforj/ingress/releases/tag/v0.1.0) | 2026-12-24 (release) | One NGINX container serves multiple Docker Projects with automatic TLS, HTTP and WebSocket proxying. |

## Mail {#mail}

v0.3.0 makes validation stricter: a sender must remain after defaults, unsafe headers and attachment metadata are rejected, fake and log delivery honor cancellation, and malformed custom endpoints fail at construction. Configure a default sender or provide one per message. Only the root and `mailses` are separately published modules; the other transport packages ship in the root module. See the [tagged compatibility notes](https://github.com/goforj/mail/blob/v0.3.0/README.md#unreleased-compatibility-notes), whose heading predates the tag.

| Version | Date | Changes |
| --- | --- | --- |
| [v0.4.1](https://github.com/goforj/mail/releases/tag/v0.4.1) | 2026-12-19 (release) | Added assertions for accepted messages directly on the mail fake. |
| [v0.4.0](https://github.com/goforj/mail/releases/tag/v0.4.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/mail`. |
| [v0.3.2](https://github.com/goforj/mail/releases/tag/v0.3.2) | 2026-12-02 (release) | Added reproducible driver benchmarks and refreshed transport dependencies. |
| [v0.3.1](https://github.com/goforj/mail/releases/tag/v0.3.1) | 2026-12-02 (release) | Isolated attachment test fixtures and staged SES dependency checksums. |
| [v0.3.0](https://github.com/goforj/mail/releases/tag/v0.3.0) | 2026-12-02 (release) | Enforced portable sender, header, attachment, endpoint, and cancellation contracts across bundled transports. |
| [v0.2.0](https://github.com/goforj/mail/releases/tag/v0.2.0) | 2026-12-02 (release) | Expanded core, fake, SMTP, and provider edge-case coverage. |
| [v0.1.0](https://github.com/goforj/mail/releases/tag/v0.1.0) | 2026-12-02 (release) | Established message building, attachments, fake and log delivery, SMTP, SES, Mailgun, Postmark, Resend, and SendGrid transports. |

## Metrics {#metrics}

v0.2.0 tightens registration and exposition validation and changes `Histogram.Sum` and `HistogramSnapshot.Sum` from `int64` to `float64`. Counter unit suffixes and escaped label values can change exported series identities. Review typed sum consumers, dashboards, and recording rules using the [migration guide](https://github.com/goforj/metrics/blob/v0.2.0/MIGRATING.md).

| Version | Date | Changes |
| --- | --- | --- |
| [v0.3.0](https://github.com/goforj/metrics/releases/tag/v0.3.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/metrics`. |
| [v0.2.1](https://github.com/goforj/metrics/releases/tag/v0.2.1) | 2026-12-06 (release) | Reduced lookup cost for counters, gauges and histograms with previously seen labels. |
| [v0.2.0](https://github.com/goforj/metrics/releases/tag/v0.2.0) | 2026-12-02 (release) | Hardened descriptor, label, and exposition validation; made histogram snapshots coherent and changed histogram sums to `float64`. |
| [v0.1.0](https://github.com/goforj/metrics/releases/tag/v0.1.0) | 2026-12-02 (release) | Established registries, counters, gauges, histograms, snapshots, and Prometheus exposition. |

## Notification {#notification}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.2.1](https://github.com/goforj/notification/releases/tag/v0.2.1) | 2026-12-19 (release) | Added scripted delivery results and assertions for recorded attempts. |
| [v0.2.0](https://github.com/goforj/notification/releases/tag/v0.2.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/notification`. |
| [v0.1.0](https://github.com/goforj/notification/releases/tag/v0.1.0) | 2026-11-10 (release) | Introduced a shared sender for chat, email, SMS, push and on-call notifications. |

## Null {#null}

This fork retains nullable SQL and JSON behavior from the upstream v6 lineage under `github.com/goforj/null/v6`. The two numbered tags resolve to the same source commit; the source date of v6.0.2 is not evidence that it was published before v6.0.1.

| Version | Date | Changes |
| --- | --- | --- |
| [v6.0.2](https://github.com/goforj/null/commits/v6.0.2) | 2025-07-15 (source) | Tagged the same source commit as v6.0.1; no additional source changes. |
| [v6.0.1](https://github.com/goforj/null/releases/tag/v6.0.1) | 2025-07-16 (release) | Established the GoForj module path for the nullable SQL and JSON compatibility fork, retaining the upstream v6 implementation. |

## ORM {#orm}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.7.0](https://github.com/goforj/orm/releases/tag/v0.7.0) | 2026-12-24 (release) | Added JSON and custom field codecs, compression and encryption. Check existing rows and column sizes before changing storage. |
| [v0.6.0](https://github.com/goforj/orm/releases/tag/v0.6.0) | 2026-12-24 (release) | `Raw` and `RawAs` reuse the active transaction. Return query and scan errors to the caller. To recover and continue, isolate the operation in a nested transaction. |
| [v0.5.0](https://github.com/goforj/orm/releases/tag/v0.5.0) | 2026-12-23 (release) | Mapped explicit SQL results into Go structs. |
| [v0.4.1](https://github.com/goforj/orm/releases/tag/v0.4.1) | 2026-12-20 (release) | Rejected overlapping operations across savepoints and preserved custom key encoders. |
| [v0.4.0](https://github.com/goforj/orm/releases/tag/v0.4.0) | 2026-12-20 (release) | Added `ormtest` fixtures and query assertions and reduced compilation work for generated code. |
| [v0.3.0](https://github.com/goforj/orm/releases/tag/v0.3.0) | 2026-12-18 (release) | Added per-query SQL debugging and session logging. |
| [v0.2.0](https://github.com/goforj/orm/releases/tag/v0.2.0) | 2026-12-17 (release) | Added grouped reports, scoped writes and support for existing models. Requires Go 1.27. |
| [v0.1.0](https://github.com/goforj/orm/releases/tag/v0.1.0) | 2026-12-13 (release) | Added model queries over existing `database/sql` pools. Requires Go 1.25. |

## Process {#process}

| Version | Date | Changes |
| --- | --- | --- |
| [v1.0.1](https://github.com/goforj/process/commits/v1.0.1) | 2026-12-03 (source) | Retracted the unintended v1.0.0 and v1.0.1 versions on the old GitHub path. Use the v0 line. |
| [v0.6.0](https://github.com/goforj/process/releases/tag/v0.6.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/process`. |
| [v0.5.0](https://github.com/goforj/process/releases/tag/v0.5.0) | 2026-12-08 (release) | Simplified fake responses and assertions in `processtest`. |
| [v0.4.0](https://github.com/goforj/process/releases/tag/v0.4.0) | 2026-12-05 (release) | Added execution limits and helpers for testing applications that run subprocesses. |
| [v0.3.0](https://github.com/goforj/process/releases/tag/v0.3.0) | 2026-12-04 (release) | Added bounded command groups and scoped background work. |
| [v0.2.0](https://github.com/goforj/process/releases/tag/v0.2.0) | 2026-12-03 (release) | Added reusable runners and worker cleanup. |
| [v0.1.0](https://github.com/goforj/process/releases/tag/v0.1.0) | 2026-12-03 (release) | Added subprocess control, pipelines and streaming output. |

## Queue {#queue}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.8.1](https://github.com/goforj/queue/releases/tag/v0.8.1) | 2026-12-19 (release) | Added typed payload assertions and on-demand execution of recorded handlers in tests. |
| [v0.8.0](https://github.com/goforj/queue/releases/tag/v0.8.0) | 2026-12-13 (release) | Replaced Asynq with a native Redis queue using Redigo. Drain Asynq jobs with the old workers before switching. |
| [v0.7.0](https://github.com/goforj/queue/releases/tag/v0.7.0) | 2026-12-13 (release) | Added typed job definitions and senders bound to a queue. |
| [v0.6.0](https://github.com/goforj/queue/releases/tag/v0.6.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/queue`. |
| [v0.5.1](https://github.com/goforj/queue/releases/tag/v0.5.1) | 2026-12-07 (release) | Fixed Redis enqueue reply handling. |
| [v0.5.0](https://github.com/goforj/queue/releases/tag/v0.5.0) | 2026-12-06 (release) | Removed chains, batches and workflow registration. Finish accepted workflows on v0.4.1 before replacing workers. Temporal still runs individual jobs. |
| [v0.4.1](https://github.com/goforj/queue/releases/tag/v0.4.1) | 2026-12-05 (release) | Restored context propagation across queue transports. See the [delivery migration guide](https://github.com/goforj/queue/blob/v0.4.1/docs/direct-delivery-migration.md). |
| [v0.4.0](https://github.com/goforj/queue/releases/tag/v0.4.0) | 2026-12-05 (release) | Pass a context when dispatching jobs. |
| [v0.3.2](https://github.com/goforj/queue/releases/tag/v0.3.2) | 2026-12-01 (release) | Refreshed driver dependencies and CI tooling. |
| [v0.3.1](https://github.com/goforj/queue/releases/tag/v0.3.1) | 2026-11-25 (release) | Updated driver dependencies. |
| [v0.3.0](https://github.com/goforj/queue/releases/tag/v0.3.0) | 2026-11-10 (release) | Added Temporal execution and durable follow-up jobs. Requires Go 1.27. |
| [v0.2.2](https://github.com/goforj/queue/releases/tag/v0.2.2) | 2026-11-11 (release) | Propagated trace context through queued work. |
| [v0.2.1](https://github.com/goforj/queue/commits/v0.2.1) | 2026-06-07 (source) | Aligned integration-test queue names with physical queue naming. |
| [v0.2.0](https://github.com/goforj/queue/commits/v0.2.0) | 2026-06-07 (source) | Tagged the same source commit as v0.1.17; no additional source changes. |
| [v0.1.17](https://github.com/goforj/queue/commits/v0.1.17) | 2026-06-07 (source) | Inferred physical queue names from driver defaults. |
| [v0.1.16](https://github.com/goforj/queue/commits/v0.1.16) | 2026-05-06 (source) | Added cross-driver coverage for handler context propagation. |
| [v0.1.15](https://github.com/goforj/queue/commits/v0.1.15) | 2026-05-06 (source) | Regenerated examples from the updated dispatch documentation. |
| [v0.1.14](https://github.com/goforj/queue/commits/v0.1.14) | 2026-05-06 (source) | Decorated handler contexts before process-observer events. |
| [v0.1.13](https://github.com/goforj/queue/commits/v0.1.13) | 2026-05-06 (source) | Corrected examples. |
| [v0.1.12](https://github.com/goforj/queue/commits/v0.1.12) | 2026-05-06 (source) | Adopted context-bound dispatch through `WithContext`. |
| [v0.1.11](https://github.com/goforj/queue/commits/v0.1.11) | 2026-05-05 (source) | Exposed queue event constants. |
| [v0.1.10](https://github.com/goforj/queue/commits/v0.1.10) | 2026-05-05 (source) | Completed observer context propagation in drivers. |
| [v0.1.9](https://github.com/goforj/queue/commits/v0.1.9) | 2026-05-05 (source) | Propagated contexts through queue observer events. |
| [v0.1.8](https://github.com/goforj/queue/commits/v0.1.8) | 2026-04-22 (source) | Normalized observed job types across drivers. |
| [v0.1.7](https://github.com/goforj/queue/commits/v0.1.7) | 2026-04-06 (source) | Aligned Redis worker shutdown timeout handling. |
| [v0.1.6](https://github.com/goforj/queue/commits/v0.1.6) | 2026-03-16 (source) | Added shared driver logger configuration and stabilized Redis tests. |
| [v0.1.5](https://github.com/goforj/queue/commits/v0.1.5) | 2026-03-02 (source) | Added administration contracts and Redis and SQL backend operations. |
| [v0.1.4](https://github.com/goforj/queue/commits/v0.1.4) | 2026-03-01 (source) | Added readiness checks. |
| [v0.1.3](https://github.com/goforj/queue/commits/v0.1.3) | 2026-02-27 (source) | Removed coupling to a specific driver implementation. |
| [v0.1.2](https://github.com/goforj/queue/commits/v0.1.2) | 2026-02-27 (source) | Added lifecycle event hooks. |
| [v0.1.1](https://github.com/goforj/queue/commits/v0.1.1) | 2026-02-26 (source) | Stabilized initialization through readiness handling. |
| [v0.1.0](https://github.com/goforj/queue/releases/tag/v0.1.0) | 2026-02-25 (release) | Established queue dispatch, workers, recovery policies, workflow primitives, fakes, and separately packaged backends. |

## Scheduler {#scheduler}

Early v2 releases made handlers and hooks error-aware and used the `github.com/goforj/scheduler/v2` module path. Update callback signatures when moving from v1. Tables follow version order; tagged-source dates are not necessarily monotonic.

| Version | Date | Changes |
| --- | --- | --- |
| [v2.6.0](https://github.com/goforj/scheduler/releases/tag/v2.6.0) | 2026-12-13 (release) | Use a Redigo pool for Redis locks. |
| [v2.5.0](https://github.com/goforj/scheduler/releases/tag/v2.5.0) | 2026-12-13 (release) | Removed go-redis from default builds. |
| [v2.4.1](https://github.com/goforj/scheduler/releases/tag/v2.4.1) | 2026-12-11 (release) | Updated terminal dependencies and module references. |
| [v2.4.0](https://github.com/goforj/scheduler/releases/tag/v2.4.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/scheduler/v2` and adopted context-first Cache calls. Requires Go 1.27. |
| [v2.3.0](https://github.com/goforj/scheduler/releases/tag/v2.3.0) | 2026-12-02 (release) | Added shared pauses and occurrence claims across replicas. Drain workers that share lock keys before adopting owner-aware leases. |
| [v2.2.0](https://github.com/goforj/scheduler/releases/tag/v2.2.0) | 2026-12-01 (release) | Updated gocron and the Redis cache driver. Requires Go 1.25. |
| [v2.1.4](https://github.com/goforj/scheduler/commits/v2.1.4) | 2026-07-17 (source) | Updated cache dependencies used by scheduler locking and refreshed API links. |
| [v2.1.3](https://github.com/goforj/scheduler/commits/v2.1.3) | 2026-05-05 (source) | Passed observer information through task context handling. |
| [v2.1.2](https://github.com/goforj/scheduler/commits/v2.1.2) | 2026-05-06 (source) | Added task context decorators. |
| [v2.1.1](https://github.com/goforj/scheduler/commits/v2.1.1) | 2026-05-05 (source) | Adapted cache-backed locking to the Cache `WithContext` API. |
| [v2.1.0](https://github.com/goforj/scheduler/commits/v2.1.0) | 2026-04-10 (source) | Added scheduler administration primitives. |
| [v2.0.0](https://github.com/goforj/scheduler/commits/v2.0.0) | 2026-04-10 (source) | Made handlers and hooks error-aware and moved the module to `/v2`. |
| [v1.4.0](https://github.com/goforj/scheduler/commits/v1.4.0) | 2026-03-06 (source) | Updated the Cache dependency and installation guidance. |
| [v1.3.0](https://github.com/goforj/scheduler/commits/v1.3.0) | 2026-03-03 (source) | Added pause and resume controls, shared runtime state, and paused-job metadata and execution semantics. |
| [v1.2.0](https://github.com/goforj/scheduler/commits/v1.2.0) | 2026-03-03 (source) | Added the Scheduler facade and command execution targets. |
| [v1.1.1](https://github.com/goforj/scheduler/commits/v1.1.1) | 2026-02-27 (source) | Refined documentation and maintenance fixes. |
| [v1.1.0](https://github.com/goforj/scheduler/commits/v1.1.0) | 2026-02-27 (source) | Added cache-backed locking and explicit empty-job-list output. |
| [v1.0.0](https://github.com/goforj/scheduler/releases/tag/v1.0.0) | 2025-12-17 (release) | Established the scheduling DSL, job registration, and examples. |

## Search {#search}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.3.0](https://github.com/goforj/search/releases/tag/v0.3.0) | 2026-12-13 (release) | Added typed collections, reusable queries and `UpsertAndWait`. The optional Bleve driver also ships at v0.3.0 and requires Go 1.25. |
| [v0.2.0](https://github.com/goforj/search/releases/tag/v0.2.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/search`. |
| [v0.1.1](https://github.com/goforj/search/releases/tag/v0.1.1) | 2026-11-09 (release) | Improved SQL query performance and Redis startup. |
| [v0.1.0](https://github.com/goforj/search/releases/tag/v0.1.0) | 2026-11-09 (release) | Added lexical search across embedded indexes and remote services. |

## Secret {#secret}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.2.0](https://github.com/goforj/secret/releases/tag/v0.2.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/secret`. |
| [v0.1.0](https://github.com/goforj/secret/releases/tag/v0.1.0) | 2026-12-02 (release) | Added secret lookup through a common interface with separate file and cloud drivers. |

## SQLite {#sqlite}

| Version | Date | Changes |
| --- | --- | --- |
| [v1.0.0](https://github.com/goforj/sqlite/releases/tag/v1.0.0) | 2026-12-13 (release) | Split the pure Go SQLite implementation across packages so Go can compile them in parallel. |

## Storage {#storage}

v0.6.1 publishes twelve runtime and helper modules. The root, core, FTP, memory, and S3 modules require Go 1.24.4; Dropbox and local storage require Go 1.25; GCS, rclone, Redis, SFTP, and `storagetest` require Go 1.26. These differences were introduced by v0.5.1, not the streaming addition. Streaming is an optional capability: existing `Storage`, buffered operations, and stored objects remain compatible. See [v0.5.1 upgrade requirements](https://github.com/goforj/storage/releases/tag/v0.5.1) and [v0.6.0 streaming contracts](https://github.com/goforj/storage/releases/tag/v0.6.0).

| Version | Date | Changes |
| --- | --- | --- |
| [v0.21.0](https://github.com/goforj/storage/releases/tag/v0.21.0) | 2026-12-13 (release) | Switched Redis storage to Redigo. Existing disk configuration, object hashes and directory indexes remain compatible. |
| [v0.20.0](https://github.com/goforj/storage/releases/tag/v0.20.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/storage`. |
| [v0.19.1](https://github.com/goforj/storage/releases/tag/v0.19.1) | 2026-12-05 (release) | Rejected incomplete S3 directory listings. |
| [v0.19.0](https://github.com/goforj/storage/releases/tag/v0.19.0) | 2026-12-04 (release) | Simplified pagination across storage drivers. |
| [v0.18.0](https://github.com/goforj/storage/releases/tag/v0.18.0) | 2026-12-04 (release) | Extended bounded reads across drivers and kept eligible large S3 copies on the provider. |
| [v0.17.1](https://github.com/goforj/storage/releases/tag/v0.17.1) | 2026-12-03 (release) | Reused Azure Blob upload buffers. |
| [v0.17.0](https://github.com/goforj/storage/releases/tag/v0.17.0) | 2026-12-03 (release) | Added GCS cursors, streaming cloud writes and typed S3 operations. |
| [v0.16.0](https://github.com/goforj/storage/releases/tag/v0.16.0) | 2026-12-03 (release) | Added streaming transfers and signed request helpers. |
| [v0.15.0](https://github.com/goforj/storage/releases/tag/v0.15.0) | 2026-12-03 (release) | Added cursor pagination for S3 listings. |
| [v0.14.0](https://github.com/goforj/storage/releases/tag/v0.14.0) | 2026-12-03 (release) | Added streaming reads and read limits. |
| [v0.13.0](https://github.com/goforj/storage/releases/tag/v0.13.0) | 2026-12-03 (release) | Pass a context to disk operations and close disks when finished. Custom implementations must implement `Close`. |
| [v0.12.0](https://github.com/goforj/storage/releases/tag/v0.12.0) | 2026-12-02 (release) | Added Azure Blob, SMB, Google Drive, OneDrive, SharePoint and WebDAV support. |
| [v0.11.1](https://github.com/goforj/storage/releases/tag/v0.11.1) | 2026-12-01 (release) | Updated driver dependencies. |
| [v0.11.0](https://github.com/goforj/storage/releases/tag/v0.11.0) | 2026-11-28 (release) | Added opt-in local `BufferedWrites` for rebuildable data. Keep the default for writes that need durability. |
| [v0.10.0](https://github.com/goforj/storage/releases/tag/v0.10.0) | 2026-11-28 (release) | Documented shared file operations across drivers and published performance measurements. |
| [v0.9.0](https://github.com/goforj/storage/releases/tag/v0.9.0) | 2026-11-27 (release) | Consolidated each driver's constructors into one. Update driver initialization before upgrading. |
| [v0.8.0](https://github.com/goforj/storage/releases/tag/v0.8.0) | 2026-11-27 (release) | Streamed remote copies to avoid buffering entire files. |
| [v0.7.0](https://github.com/goforj/storage/releases/tag/v0.7.0) | 2026-11-27 (release) | Checked the source before deleting moved directories and preserved S3 copy metadata. |
| [v0.6.2](https://github.com/goforj/storage/releases/tag/v0.6.2) | 2026-11-27 (release) | Updated four backend dependencies and OpenTelemetry. |
| [v0.6.1](https://github.com/goforj/storage/releases/tag/v0.6.1) | 2026-11-02 (release) | Patched Go JOSE and Chi security issues while preserving each module's Go requirement. |
| [v0.6.0](https://github.com/goforj/storage/releases/tag/v0.6.0) | 2026-10-18 (release) | Added optional streaming object storage, S3 pagination, metadata, conditional operations, and explicit bucket preparation across twelve coordinated module tags. |
| [v0.5.1](https://github.com/goforj/storage/releases/tag/v0.5.1) | 2026-10-17 (release) | Updated driver dependencies and compression, preserved Redis timing defaults, and clarified optional paging tests. Compiler requirements vary by module. |
| [v0.5.0](https://github.com/goforj/storage/commits/v0.5.0) | 2026-07-16 (source) | Hardened storage driver contracts and lifecycle behavior. |
| [v0.4.6](https://github.com/goforj/storage/commits/v0.4.6) | 2026-05-06 (source) | Added cross-driver context-handling tests and refreshed examples. |
| [v0.4.5](https://github.com/goforj/storage/commits/v0.4.5) | 2026-05-05 (source) | Adopted context-bound storage facades through `WithContext`. |
| [v0.4.4](https://github.com/goforj/storage/commits/v0.4.4) | 2026-04-07 (source) | Corrected listing sort behavior. |
| [v0.4.3](https://github.com/goforj/storage/commits/v0.4.3) | 2026-04-07 (source) | Updated coordinated release metadata. |
| [v0.4.2](https://github.com/goforj/storage/commits/v0.4.2) | 2026-04-07 (source) | Added directory operations and file counting, and made local listing order deterministic. |
| [v0.3.0](https://github.com/goforj/storage/commits/v0.3.0) | 2026-04-07 (source) | Added paged listing and corrected SFTP readiness. |
| [v0.2.5](https://github.com/goforj/storage/commits/v0.2.5) | 2026-03-11 (source) | Extracted `storagecore` so driver modules no longer depend on the root facade. |
| [v0.2.4](https://github.com/goforj/storage/commits/v0.2.4) | 2026-03-11 (source) | Refined module replacements and coverage maintenance. |
| [v0.2.3](https://github.com/goforj/storage/commits/v0.2.3) | 2026-03-11 (source) | Refined release metadata and repository maintenance. |
| [v0.2.2](https://github.com/goforj/storage/commits/v0.2.2) | 2026-03-11 (source) | Split storage modules. |
| [v0.2.1](https://github.com/goforj/storage/commits/v0.2.1) | 2026-03-08 (source) | Corrected module references. |
| [v0.2.0](https://github.com/goforj/storage/commits/v0.2.0) | 2026-03-08 (source) | Added Redis blob storage, improved listing and walking, and renamed local configuration from `Remote` to `Root`. |
| [v0.1.0](https://github.com/goforj/storage/commits/v0.1.0) | 2026-03-06 (source) | Added memory storage and fake interfaces, expanded examples, and corrected module builds. |
| [v0.0.1](https://github.com/goforj/storage/commits/v0.0.1) | 2025-12-21 (source) | Established the storage package, separate rclone integration, and remote-filesystem integration tests. |

## Str {#str}

v3 retains Go 1.24 as its minimum, but requires `/v3` imports and behavior review. Search indexes use bytes; trimming uses standard cutset semantics; `Lines` returns an iterator. Changing the import alone is insufficient. See the [v2 to v3 migration guide](https://github.com/goforj/str/blob/v3.0.0/MIGRATING.md).

| Version | Date | Changes |
| --- | --- | --- |
| [v3.1.0](https://github.com/goforj/str/releases/tag/v3.1.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/str/v3`. |
| [v3.0.1](https://github.com/goforj/str/releases/tag/v3.0.1) | 2026-11-24 (release) | Prevented overflow when `Excerpt` receives a large radius. |
| [v3.0.0](https://github.com/goforj/str/releases/tag/v3.0.0) | 2026-09-12 (release) | Aligned fluent operations with the standard `strings` contracts, including byte-based search indexes, cutset trimming, and iterator-based `Lines`. Requires import migration to `/v3`. |
| [v2.0.1](https://github.com/goforj/str/releases/tag/v2.0.1) | 2026-07-13 (release) | Excluded documentation and examples from runtime module downloads. |
| [v2.0.0](https://github.com/goforj/str/releases/tag/v2.0.0) | 2026-07-13 (release) | Simplified the API, removed aliases, standardized names, and clarified Unicode behavior. Requires import migration to `/v2` and method updates. |
| [v1.3.0](https://github.com/goforj/str/releases/tag/v1.3.0) | 2026-03-10 (release) | Added folded search indexes and counts, character predicates, affix helpers, common prefixes and suffixes, initials, and native-type parsing. |
| [v1.2.0](https://github.com/goforj/str/releases/tag/v1.2.0) | 2025-12-28 (release) | Added a `TrimSpace` wrapper to the v1 API. |
| [v1.1.2](https://github.com/goforj/str/releases/tag/v1.1.2) | 2025-12-28 (release) | Removed the negated predicate variants from the v1 API. |
| [v1.1.1](https://github.com/goforj/str/releases/tag/v1.1.1) | 2025-12-28 (release) | Removed the GoDump runtime dependency. |
| [v1.1.0](https://github.com/goforj/str/releases/tag/v1.1.0) | 2025-12-28 (release) | Added matching, pluralization, singularization, transliteration, normalization, and additional replacement helpers. |
| [v1.0.0](https://github.com/goforj/str/releases/tag/v1.0.0) | 2025-12-18 (release) | Established immutable fluent string construction, transformations, and executable examples. |

## Validation {#validation}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.5.0](https://github.com/goforj/validation/releases/tag/v0.5.0) | 2026-12-10 (release) | Shared rules between models and JSON and added format and time-window checks. |
| [v0.4.0](https://github.com/goforj/validation/releases/tag/v0.4.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/validation`. |
| [v0.3.0](https://github.com/goforj/validation/releases/tag/v0.3.0) | 2026-12-10 (release) | Restricted JSON binding to selected model fields and simplified PATCH validation. |
| [v0.2.0](https://github.com/goforj/validation/releases/tag/v0.2.0) | 2026-11-10 (release) | Added exact decimal, scale and currency checks. |
| [v0.1.0](https://github.com/goforj/validation/releases/tag/v0.1.0) | 2026-11-10 (release) | Added reusable typed rules and field errors. |

## Web {#web}

v0.6.3 raises the minimum from Go 1.25 to Go 1.26. Review TLS-terminating proxies before adopting v0.6.3 or later: forwarded scheme headers now depend on trusted proxy configuration. Public-address proxies and `100.64.0.0/10` need explicit trusted CIDRs where applicable. Client-IP extraction is a separate setting. See the [tagged proxy guidance](https://github.com/goforj/web/blob/v0.6.3/README.md#request-scheme-and-proxy-trust). v0.6.5 preserves the Web API and minimum compiler version. Applications using the Prometheus query client directly should review the [v0.6.5 release notes](https://github.com/goforj/web/releases/tag/v0.6.5) for its query API changes.

| Version | Date | Changes |
| --- | --- | --- |
| [v0.14.0](https://github.com/goforj/web/releases/tag/v0.14.0) | 2026-12-23 (release) | Discovered controllers mounted from dependencies by import path. |
| [v0.13.0](https://github.com/goforj/web/releases/tag/v0.13.0) | 2026-12-13 (release) | Added optional htmx helpers on `web.Context`. |
| [v0.12.0](https://github.com/goforj/web/releases/tag/v0.12.0) | 2026-12-12 (release) | Added typed path and query helpers and an in-process test client. |
| [v0.11.2](https://github.com/goforj/web/releases/tag/v0.11.2) | 2026-12-12 (release) | Closed unused connections during graceful shutdown. |
| [v0.11.1](https://github.com/goforj/web/releases/tag/v0.11.1) | 2026-12-12 (release) | Allowed API index writes to overlap. |
| [v0.11.0](https://github.com/goforj/web/releases/tag/v0.11.0) | 2026-12-11 (release) | Reused verified API contracts across builds. |
| [v0.10.1](https://github.com/goforj/web/releases/tag/v0.10.1) | 2026-12-10 (release) | Fixed OpenAPI descriptions for selected timestamp fields. |
| [v0.10.0](https://github.com/goforj/web/releases/tag/v0.10.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/web` and kept conditional fields out of OpenAPI's required list. |
| [v0.9.0](https://github.com/goforj/web/releases/tag/v0.9.0) | 2026-12-10 (release) | Added validated JSON binding and loaded API index type information on demand. |
| [v0.8.0](https://github.com/goforj/web/releases/tag/v0.8.0) | 2026-12-05 (release) | Rename `webmiddleware` imports to `middleware`. Echo forwards response headers directly. |
| [v0.7.0](https://github.com/goforj/web/releases/tag/v0.7.0) | 2026-12-05 (release) | Added OpenAPI response contract tests and indexed typed ingress handlers. |
| [v0.6.7](https://github.com/goforj/web/releases/tag/v0.6.7) | 2026-12-01 (release) | Refreshed Go dependencies and CI tooling. |
| [v0.6.6](https://github.com/goforj/web/releases/tag/v0.6.6) | 2026-11-30 (release) | Updated Gorilla WebSocket to a patched release. |
| [v0.6.5](https://github.com/goforj/web/releases/tag/v0.6.5) | 2026-11-02 (release) | Updated Echo security fixes and HTTP dependencies. Requires Go 1.26; direct Prometheus query-client users should review the release notes. |
| [v0.6.4](https://github.com/goforj/web/releases/tag/v0.6.4) | 2026-10-18 (release) | Reused middleware dispatch continuations to remove one allocation per benchmarked middleware operation. |
| [v0.6.3](https://github.com/goforj/web/releases/tag/v0.6.3) | 2026-10-17 (release) | Adopted Echo 5.4 security fixes and repaired Go 1.27 API indexing. Requires Go 1.26 and a review of forwarded-scheme proxy trust. |
| [v0.6.2](https://github.com/goforj/web/commits/v0.6.2) | 2026-07-21 (source) | Added and hardened incremental API-index caching and target-specific cache reads. |
| [v0.6.1](https://github.com/goforj/web/commits/v0.6.1) | 2026-07-18 (source) | Optimized Echo dispatch, expanded adapter guard-path tests, and added reproducible benchmarks. |
| [v0.6.0](https://github.com/goforj/web/commits/v0.6.0) | 2026-07-13 (source) | Hardened App-scoped API indexing, schema generation, and build-context handling. |
| [v0.5.3](https://github.com/goforj/web/commits/v0.5.3) | 2026-06-20 (source) | Added API-index filters. |
| [v0.5.2](https://github.com/goforj/web/commits/v0.5.2) | 2026-06-05 (source) | Preserved request context reuse through root middleware. |
| [v0.5.1](https://github.com/goforj/web/commits/v0.5.1) | 2026-06-05 (source) | Tightened target-scoped route indexing. |
| [v0.5.0](https://github.com/goforj/web/commits/v0.5.0) | 2026-06-05 (source) | Scoped API indexing to route composition. |
| [v0.4.2](https://github.com/goforj/web/commits/v0.4.2) | 2026-06-04 (source) | Inferred middleware names for route reporting and refined middleware examples. |
| [v0.4.1](https://github.com/goforj/web/commits/v0.4.1) | 2026-05-22 (source) | Improved Echo request fast paths and exposed adapter source names. |
| [v0.4.0](https://github.com/goforj/web/commits/v0.4.0) | 2026-04-20 (source) | Expanded adapter and middleware contract coverage and refreshed package documentation. |
| [v0.3.0](https://github.com/goforj/web/commits/v0.3.0) | 2026-04-09 (source) | Added first-class WebSocket routes. |
| [v0.2.0](https://github.com/goforj/web/commits/v0.2.0) | 2026-04-08 (source) | Added handler contexts for the `webtest` testing package. |
| [v0.1.0](https://github.com/goforj/web/commits/v0.1.0) | 2026-04-06 (source) | Established HTTP contracts, the Echo v5 adapter, declarative routes, lifecycle handling, response visibility, and Prometheus telemetry. |

## Wire {#wire}

v1.3.0 raises the minimum from Go 1.19 to Go 1.25 because of tooling dependencies. Provider APIs and the default generation command remain compatible. Custom generation commands are opt-in. v1.3.1 fixes cgo discovery without another minimum-Go increase.

| Version | Date | Changes |
| --- | --- | --- |
| [v1.4.0](https://github.com/goforj/wire/releases/tag/v1.4.0) | 2026-12-12 (release) | Accepted methods on package variables as providers. |
| [v1.3.2](https://github.com/goforj/wire/releases/tag/v1.3.2) | 2026-12-12 (release) | Reused generated output after dependency function bodies changed. Provider signature changes still trigger generation. |
| [v1.3.1](https://github.com/goforj/wire/releases/tag/v1.3.1) | 2026-10-21 (release) | Preserved cgo constructors during fresh and cached discovery and refreshed older discovery caches automatically. |
| [v1.3.0](https://github.com/goforj/wire/releases/tag/v1.3.0) | 2026-10-17 (release) | Invalidated stale workspace-provider caches and added opt-in custom generation commands. Requires Go 1.25. |
| [v1.2.0](https://github.com/goforj/wire/commits/v1.2.0) | 2026-04-28 (source) | Added the custom package loader and generation performance improvements. |
| [v1.1.0](https://github.com/goforj/wire/releases/tag/v1.1.0) | 2026-01-08 (release) | Added watch mode. |
| [v1.0.0](https://github.com/goforj/wire/releases/tag/v1.0.0) | 2026-01-08 (release) | Established the GoForj-maintained Wire fork and its generation-cache work. |

## Workflow {#workflow}

| Version | Date | Changes |
| --- | --- | --- |
| [v0.2.0](https://github.com/goforj/workflow/releases/tag/v0.2.0) | 2026-12-10 (release) | Moved imports to `goforj.dev/workflow`. |
| [v0.1.1](https://github.com/goforj/workflow/releases/tag/v0.1.1) | 2026-12-06 (release) | Updated the Queue adapter for context-first dispatch and Queue v0.5.0. |
| [v0.1.0](https://github.com/goforj/workflow/releases/tag/v0.1.0) | 2026-12-06 (release) | Added durable Go workflows with named steps for approvals, reminders and other long-running work. |

## Drivers and helpers {#driver-and-test-hygiene}

Each nested module has its own tags. For example, Queue v0.8.1 added test helpers in the root module. Its Redis driver remains at v0.8.0. The table lists the latest numbered tags for runtime modules and developer tools. Paths are relative to each repository.

| Library | Version | Minimum Go | Modules |
| --- | --- | --- | --- |
| [Authz](#authz) | v0.1.0 | 1.27.0 | [`rbac/ormrbac`](https://github.com/goforj/authz/tree/rbac/ormrbac/v0.1.0) |
| [Cache](#cache) | v0.10.2 | 1.24.4 | [`cachecore`](https://github.com/goforj/cache/tree/cachecore/v0.10.2), [`cachetest`](https://github.com/goforj/cache/tree/cachetest/v0.10.2), [`driver/dynamocache`](https://github.com/goforj/cache/tree/driver/dynamocache/v0.10.2), [`driver/memcachedcache`](https://github.com/goforj/cache/tree/driver/memcachedcache/v0.10.2), [`driver/mysqlcache`](https://github.com/goforj/cache/tree/driver/mysqlcache/v0.10.2), [`driver/rediscache`](https://github.com/goforj/cache/tree/driver/rediscache/v0.10.2), [`driver/sqlcore`](https://github.com/goforj/cache/tree/driver/sqlcore/v0.10.2) |
| [Cache](#cache) | v0.10.2 | 1.25.0 | [`driver/postgrescache`](https://github.com/goforj/cache/tree/driver/postgrescache/v0.10.2), [`driver/sqlitecache`](https://github.com/goforj/cache/tree/driver/sqlitecache/v0.10.2) |
| [Cache](#cache) | v0.10.2 | 1.26.0 | [`driver/natscache`](https://github.com/goforj/cache/tree/driver/natscache/v0.10.2) |
| [Events](#events) | v0.5.2 | 1.24.0 | [`driver/redisevents`](https://github.com/goforj/events/tree/driver/redisevents/v0.5.2), [`driver/snsevents`](https://github.com/goforj/events/tree/driver/snsevents/v0.5.2), [`eventscore`](https://github.com/goforj/events/tree/eventscore/v0.5.2), [`eventsfake`](https://github.com/goforj/events/tree/eventsfake/v0.5.2), [`eventstest`](https://github.com/goforj/events/tree/eventstest/v0.5.2) |
| [Events](#events) | v0.5.2 | 1.25.0 | [`driver/kafkaevents`](https://github.com/goforj/events/tree/driver/kafkaevents/v0.5.2) |
| [Events](#events) | v0.5.2 | 1.26.0 | [`driver/gcppubsubevents`](https://github.com/goforj/events/tree/driver/gcppubsubevents/v0.5.2), [`driver/natsevents`](https://github.com/goforj/events/tree/driver/natsevents/v0.5.2), [`driver/natsjetstreamevents`](https://github.com/goforj/events/tree/driver/natsjetstreamevents/v0.5.2) |
| [Feature](#feature) | v0.3.0 | 1.25.0 | [`driver/launchdarklyfeature`](https://github.com/goforj/feature/tree/driver/launchdarklyfeature/v0.3.0) |
| [Feature](#feature) | v0.3.0 | 1.26.0 | [`driver/openfeaturefeature`](https://github.com/goforj/feature/tree/driver/openfeaturefeature/v0.3.0) |
| [Mail](#mail) | v0.4.0 | 1.24.0 | [`mailses`](https://github.com/goforj/mail/tree/mailses/v0.4.0) |
| [Notification](#notification) | v0.2.0 | 1.24.0 | [`driver/apns`](https://github.com/goforj/notification/tree/driver/apns/v0.2.0), [`driver/mail`](https://github.com/goforj/notification/tree/driver/mail/v0.2.0), [`driver/sns`](https://github.com/goforj/notification/tree/driver/sns/v0.2.0), [`driver/webpush`](https://github.com/goforj/notification/tree/driver/webpush/v0.2.0) |
| [ORM](#orm) | v0.5.0 | 1.26.0 | [`cmd/ormgen`](https://github.com/goforj/orm/tree/cmd/ormgen/v0.5.0) |
| [ORM](#orm) | v0.4.0 | 1.26.0 | [`gorm`](https://github.com/goforj/orm/tree/gorm/v0.4.0) |
| [ORM](#orm) | v0.4.0 | 1.27.0 | [`plugins/dberrors`](https://github.com/goforj/orm/tree/plugins/dberrors/v0.4.0), [`plugins/gormbridge`](https://github.com/goforj/orm/tree/plugins/gormbridge/v0.4.0), [`plugins/otel`](https://github.com/goforj/orm/tree/plugins/otel/v0.4.0), [`plugins/prometheus`](https://github.com/goforj/orm/tree/plugins/prometheus/v0.4.0) |
| [Queue](#queue) | v0.8.0 | 1.27.0 | [`driver/mysqlqueue`](https://github.com/goforj/queue/tree/driver/mysqlqueue/v0.8.0), [`driver/natsqueue`](https://github.com/goforj/queue/tree/driver/natsqueue/v0.8.0), [`driver/postgresqueue`](https://github.com/goforj/queue/tree/driver/postgresqueue/v0.8.0), [`driver/rabbitmqqueue`](https://github.com/goforj/queue/tree/driver/rabbitmqqueue/v0.8.0), [`driver/redisqueue`](https://github.com/goforj/queue/tree/driver/redisqueue/v0.8.0), [`driver/sqlitequeue`](https://github.com/goforj/queue/tree/driver/sqlitequeue/v0.8.0), [`driver/sqlqueuecore`](https://github.com/goforj/queue/tree/driver/sqlqueuecore/v0.8.0), [`driver/sqsqueue`](https://github.com/goforj/queue/tree/driver/sqsqueue/v0.8.0), [`driver/temporalqueue`](https://github.com/goforj/queue/tree/driver/temporalqueue/v0.8.0) |
| [Search](#search) | v0.3.0 | 1.25.0 | [`driver/blevesearch`](https://github.com/goforj/search/tree/driver/blevesearch/v0.3.0) |
| [Secret](#secret) | v0.2.0 | 1.24.4 | [`driver/awssecret`](https://github.com/goforj/secret/tree/driver/awssecret/v0.2.0), [`secrettest`](https://github.com/goforj/secret/tree/secrettest/v0.2.0) |
| [Secret](#secret) | v0.2.0 | 1.25.12 | [`driver/filesecret`](https://github.com/goforj/secret/tree/driver/filesecret/v0.2.0) |
| [Secret](#secret) | v0.2.0 | 1.26.0 | [`driver/gcpsecret`](https://github.com/goforj/secret/tree/driver/gcpsecret/v0.2.0), [`driver/vaultsecret`](https://github.com/goforj/secret/tree/driver/vaultsecret/v0.2.0) |
| [Secret](#secret) | v0.2.1 | 1.26.0 | [`driver/azuresecret`](https://github.com/goforj/secret/tree/driver/azuresecret/v0.2.1) |
| [Storage](#storage) | v0.21.0 | 1.24.4 | [`driver/ftpstorage`](https://github.com/goforj/storage/tree/driver/ftpstorage/v0.21.0), [`driver/googledrivestorage`](https://github.com/goforj/storage/tree/driver/googledrivestorage/v0.21.0), [`driver/memorystorage`](https://github.com/goforj/storage/tree/driver/memorystorage/v0.21.0), [`driver/onedrivestorage`](https://github.com/goforj/storage/tree/driver/onedrivestorage/v0.21.0), [`driver/s3storage`](https://github.com/goforj/storage/tree/driver/s3storage/v0.21.0), [`driver/webdavstorage`](https://github.com/goforj/storage/tree/driver/webdavstorage/v0.21.0), [`storagecore`](https://github.com/goforj/storage/tree/storagecore/v0.21.0) |
| [Storage](#storage) | v0.21.0 | 1.25.0 | [`driver/localstorage`](https://github.com/goforj/storage/tree/driver/localstorage/v0.21.0), [`driver/smbstorage`](https://github.com/goforj/storage/tree/driver/smbstorage/v0.21.0) |
| [Storage](#storage) | v0.21.0 | 1.26.0 | [`driver/azureblobstorage`](https://github.com/goforj/storage/tree/driver/azureblobstorage/v0.21.0), [`driver/dropboxstorage`](https://github.com/goforj/storage/tree/driver/dropboxstorage/v0.21.0), [`driver/gcsstorage`](https://github.com/goforj/storage/tree/driver/gcsstorage/v0.21.0), [`driver/rclonestorage`](https://github.com/goforj/storage/tree/driver/rclonestorage/v0.21.0), [`driver/redisstorage`](https://github.com/goforj/storage/tree/driver/redisstorage/v0.21.0), [`driver/sftpstorage`](https://github.com/goforj/storage/tree/driver/sftpstorage/v0.21.0) |
| [Storage](#storage) | v0.21.1 | 1.26.0 | [`storagetest`](https://github.com/goforj/storage/tree/storagetest/v0.21.1) |
| [Workflow](#workflow) | v0.2.0 | 1.26.0 | [`driver/mysql`](https://github.com/goforj/workflow/tree/driver/mysql/v0.2.0), [`driver/postgres`](https://github.com/goforj/workflow/tree/driver/postgres/v0.2.0), [`driver/sqlite`](https://github.com/goforj/workflow/tree/driver/sqlite/v0.2.0), [`driver/temporal`](https://github.com/goforj/workflow/tree/driver/temporal/v0.2.0) |
| [Workflow](#workflow) | v0.2.0 | 1.27.0 | [`adapter/queue`](https://github.com/goforj/workflow/tree/adapter/queue/v0.2.0) |

### Releases outside the root version sequence

- [ormgen v0.5.0](https://github.com/goforj/orm/tree/cmd/ormgen/v0.5.0/cmd/ormgen) reads model field storage declarations for ORM v0.7.0 and checks column compatibility.

- [Azure Key Vault v0.2.1](https://github.com/goforj/secret/releases/tag/driver/azuresecret/v0.2.1) updated the networking dependency independently of Secret v0.2.0.
- Storage issued v0.20.1 dependency updates for [Azure Blob](https://github.com/goforj/storage/releases/tag/driver/azureblobstorage/v0.20.1), [rclone](https://github.com/goforj/storage/releases/tag/driver/rclonestorage/v0.20.1), [Redis](https://github.com/goforj/storage/releases/tag/driver/redisstorage/v0.20.1), [S3](https://github.com/goforj/storage/releases/tag/driver/s3storage/v0.20.1) and [storagetest](https://github.com/goforj/storage/releases/tag/storagetest/v0.20.1). The Azure Blob module now requires Go 1.26. [Azure Blob v0.20.2](https://github.com/goforj/storage/releases/tag/driver/azureblobstorage/v0.20.2) updated the Azure SDK.
- [storagetest v0.21.1](https://github.com/goforj/storage/releases/tag/storagetest/v0.21.1) added shared assertions for file existence and content without importing cloud clients.
