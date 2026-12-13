---
title: Search Library for Go
description: "Portable lexical search with typed filters, facets, highlights, and interchangeable drivers."
repoSlug: search
repoUrl: https://github.com/goforj/search
noAutoTitle: true
---

# Search Library for Go {#search-library-for-go}

<p align="center">
  <img src="https://raw.githubusercontent.com/goforj/search/main/docs/assets/logo.png" width="300" alt="search logo">
</p>

<p align="center">
  Portable lexical search for Go, from an embedded index to a search service.
</p>

<p align="center">
  <a href="https://pkg.go.dev/goforj.dev/search"><img src="https://pkg.go.dev/badge/goforj.dev/search.svg" alt="Go Reference"></a>
  <a href="https://github.com/goforj/search/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
  <a href="https://github.com/goforj/search/actions/workflows/ci.yml"><img src="https://github.com/goforj/search/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/goforj/search/actions/workflows/security.yml"><img src="https://github.com/goforj/search/actions/workflows/security.yml/badge.svg" alt="Security"></a>
  <a href="https://go.dev"><img src="https://img.shields.io/badge/go-1.24%2B-blue?logo=go" alt="Go 1.24 or newer"></a>
  <a href="https://codecov.io/gh/goforj/search"><img src="https://codecov.io/gh/goforj/search/graph/badge.svg" alt="Coverage"></a>
  <!-- goforj:release-badges:start -->
<a href="https://github.com/goforj/search/tags"><img src="https://raw.githubusercontent.com/goforj/search/main/docs/assets/status.svg" alt="Version v0.3.0"></a>
  <a href="https://github.com/goforj/search/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fgoforj%2Fsearch%2Frelease-badges%2Frelease.json&amp;query=%24.count&amp;label=releases&amp;color=blue" alt="Published GitHub release count"></a>
<!-- goforj:release-badges:end -->
<!-- test-count:embed:start -->
<img src="https://raw.githubusercontent.com/goforj/search/main/docs/assets/badges/unit-tests.svg" alt="Executed unit tests, including subtests">
  <img src="https://raw.githubusercontent.com/goforj/search/main/docs/assets/badges/integration-tests.svg" alt="Executed integration tests, including subtests">
  <a href="https://github.com/goforj/search/blob/main/docs/coverage.json"><img src="https://raw.githubusercontent.com/goforj/search/main/docs/assets/badges/coverage.svg" alt="Merged statement coverage"></a>
<!-- test-count:embed:end -->

</p>

<!-- goforj:navigation:start -->
<p align="center">
  <a href="#quick-start">Quick Start</a> ·
  <a href="#drivers">Drivers</a> ·
  <a href="#performance">Performance</a> ·
  <a href="#api-index">API</a>
</p>
<!-- goforj:navigation:end -->

<!-- quickstart:embed:start -->
## Quick Start {#quick-start}

This example opens an in-memory Bleve index. Use the returned collection to write and search products, then call `Close` to release the index.

```go
// Command quickstart demonstrates embedded indexing and search.
package main

import (
	"context"
	"fmt"
	"log"

	"goforj.dev/search"
	"goforj.dev/search/driver/blevesearch"
)

// Product stores catalog fields separately from the document ID.
type Product struct {
	Title    string `json:"title"`
	Category string `json:"category"`
}

// main demonstrates the complete embedded indexing and typed-query lifecycle.
func main() {
	if err := run(context.Background()); err != nil {
		log.Fatal(err)
	}
}

// run indexes a product and prints matching search results.
func run(ctx context.Context) error {
	products, err := search.Define[Product]("products").
		Text("title").
		Keyword("category").
		Open(ctx, blevesearch.NewMemory)
	if err != nil {
		return err
	}
	defer products.Close()

	product := Product{Title: "Blue mug", Category: "kitchen"}
	if err := products.UpsertAndWait(ctx, "mug-1", product); err != nil {
		return err
	}

	page, err := products.Where("category", "kitchen").Search(ctx, "blue mug")
	if err != nil {
		return err
	}
	for _, hit := range page.Hits {
		fmt.Println(hit.ID, hit.Value.Title)
		// mug-1 Blue mug
	}

	return nil
}
```

If your application already manages an index, use [`search.Typed[Product](index)`](https://github.com/goforj/search/blob/main/examples/search/main.go). The application still owns the index and closes it.
<!-- quickstart:embed:end -->

## Drivers {#drivers}

Choose an embedded index, an existing SQL pool, or a shared search service.

<!-- drivers:embed:start -->
| Driver | Tested version | Mutation visibility | Bulk precision | Topology |
| ---: | --- | --- | --- | --- |
| [![Bleve](https://raw.githubusercontent.com/goforj/search/main/docs/assets/badges/driver-bleve.svg)](https://github.com/goforj/search/tree/main/driver/blevesearch) | v2.6.3 | synchronous | per item | single process; memory or disk |
| [![Meilisearch](https://raw.githubusercontent.com/goforj/search/main/docs/assets/badges/driver-meilisearch.svg)](https://github.com/goforj/search/tree/main/driver/meilisearch) | v1.17.0 | asynchronous receipt | aggregate task | shared service |
| [![Typesense](https://raw.githubusercontent.com/goforj/search/main/docs/assets/badges/driver-typesense.svg)](https://github.com/goforj/search/tree/main/driver/typesensesearch) | 30.0 | synchronous | per item | shared service |
| [![OpenSearch](https://raw.githubusercontent.com/goforj/search/main/docs/assets/badges/driver-opensearch.svg)](https://github.com/goforj/search/tree/main/driver/opensearch) | 3.9.0 | refresh-waiting | per item | shared service |
| [![Elasticsearch](https://raw.githubusercontent.com/goforj/search/main/docs/assets/badges/driver-elasticsearch.svg)](https://github.com/goforj/search/tree/main/driver/elasticsearch) | 9.5.6 | refresh-waiting | per item | shared service |
| [![PostgreSQL FTS](https://raw.githubusercontent.com/goforj/search/main/docs/assets/badges/driver-postgres.svg)](https://github.com/goforj/search/tree/main/driver/postgressearch) | 18.6 | synchronous | per item | application-owned SQL pool |
| [![SQLite FTS5](https://raw.githubusercontent.com/goforj/search/main/docs/assets/badges/driver-sqlite.svg)](https://github.com/goforj/search/tree/main/driver/sqlitesearch) | 3.54.1 | synchronous | per item | embedded SQL; application-owned pool |
| [![Redis Search](https://raw.githubusercontent.com/goforj/search/main/docs/assets/badges/driver-redis.svg)](https://github.com/goforj/search/tree/main/driver/redissearch) | 8.10.3 | synchronous | per item | standalone service; at most 4096 matches |

All listed engines pass the same literal all-terms, typed-filter, stable-sort, pagination, facet, highlight, replacement, receipt, bulk, cancellation, and concurrent-call fixtures. See [executed driver evidence](https://github.com/goforj/search/blob/main/docs/driver-results.json) for exact scenario names and the source fingerprint.
<!-- drivers:embed:end -->

<details>
<summary>Driver behavior and limits</summary>

### Meilisearch {#meilisearch}

Meilisearch facets support at most 4096 distinct terms per requested field after filtering. Higher cardinality returns `ErrUnsupported`; it does not return an incorrectly chosen top bucket. The driver collects a bounded complete distribution because the engine does not preserve portable lexical ties at its native count cutoff.

Meilisearch accepts at most ten backend words. Queries in scripts with finer native segmentation use a conservative rune bound to prevent silent truncation. Its validated server search cutoff exceeds the enforced 30-second maximum HTTP deadline, so the client fails before the engine can return a silently timed-out response. As with schema validation, this assumes administrators do not change settings behind a running client.

### Elasticsearch and OpenSearch {#elasticsearch-and-opensearch}

Elasticsearch and OpenSearch each have an independent driver and tested version matrix. Their writes wait for refresh and active shard copies before reporting visibility. Native bulk responses retain per-item failures even when HTTP succeeds. Queries reject timeouts and partial shard responses. Multi-shard facet counts retain the engine's estimated precision when native error bounds are nonzero. Keyword values are limited to 16382 UTF-8 bytes because their ordered encoding must fit Lucene's term limit. Provisioning defaults to one primary shard and no replicas; configure replicas explicitly for a production cluster.

### PostgreSQL FTS and SQLite FTS5 {#postgresql-fts-and-sqlite-fts5}

PostgreSQL FTS and SQLite FTS5 accept an application-owned `*sql.DB`. The application selects and registers its SQL client, configures the pool, and closes it. The search driver creates dedicated tables, native full-text projections, and schema ownership metadata. Writes and their projections commit in one transaction. Queries compute hits, totals, and facets from one database snapshot. PostgreSQL uses the `simple` text-search configuration and byte-order collation. SQLite requires an FTS5-enabled provider. Driver `Close` preserves the injected pool.

### Redis Search {#redis-search}

Redis Search targets standalone Redis with its native Search module. It uses native literal matching and typed filtering, then collects at most 4096 matching documents to provide deterministic multiple sorts and exact array facets. More matches return `ErrUnsupported`. Mutations execute as one Lua command, and interrupted or failed scripts report uncertainty rather than implying rollback. Native query timeout exceeds the enforced maximum client deadline to avoid accepting partial timed-out results. Cluster routing is not supported by this driver.

### Bleve {#bleve}

Bleve owns a single index path in one process. Its ownership lock refuses a second writer. Use a shared service when querying and indexing from separate processes. Close concrete drivers at the application lifecycle boundary.

</details>

## Installation {#installation}

The root package and service drivers require **Go 1.24+** and have no third-party dependencies. The optional Bleve module requires **Go 1.25+**.

Install the root package and the drivers you need:

```sh
go get goforj.dev/search

# Bleve (embedded, Go 1.25+)
go get goforj.dev/search/driver/blevesearch

# Meilisearch
go get goforj.dev/search/driver/meilisearch

# Typesense
go get goforj.dev/search/driver/typesensesearch

# OpenSearch
go get goforj.dev/search/driver/opensearch

# Elasticsearch
go get goforj.dev/search/driver/elasticsearch

# PostgreSQL FTS
go get goforj.dev/search/driver/postgressearch

# SQLite FTS5
go get goforj.dev/search/driver/sqlitesearch

# Redis Search
go get goforj.dev/search/driver/redissearch
```

Install the drivers you need. All drivers except Bleve are packages in the root module and are included when you install `search`; their commands above are provided for convenient copying. Bleve is a separate optional module. See [module ownership and release order](https://github.com/goforj/search/blob/main/docs/development.md).

See [search behavior and recovery](https://github.com/goforj/search/blob/main/docs/development.md#search-behavior) for write visibility, query semantics, and receipt lifetime.

<!-- bench:embed:start -->
## Performance {#performance}

The same **1,000,000-document synthetic catalog** and query sequence across all eight drivers, using the public `search.Index` API. Latency charts show client-observed p95 from 200 searches after 30 warm-up requests per workload. Latency axes are logarithmic; indexing throughput is linear.

### Literal search {#literal-search}

![Literal search benchmark](https://raw.githubusercontent.com/goforj/search/main/docs/bench/benchmarks_literal.svg)

### Filter and sort {#filter-and-sort}

![Filter and sort benchmark](https://raw.githubusercontent.com/goforj/search/main/docs/bench/benchmarks_sort.svg)

### Text and facets {#text-and-facets}

![Text and facets benchmark](https://raw.githubusercontent.com/goforj/search/main/docs/bench/benchmarks_facets.svg)

### Indexing throughput {#indexing-throughput}

![Indexing throughput benchmark](https://raw.githubusercontent.com/goforj/search/main/docs/bench/benchmarks_ingest.svg)

| Driver | Load (s) | Literal p50 / p95 (ms) | Filter + sort p50 / p95 (ms) | Facets p50 / p95 (ms) |
| ---: | ---: | ---: | ---: | ---: |
| <img src="https://raw.githubusercontent.com/goforj/search/main/docs/assets/badges/driver-bleve.svg" alt="Bleve" height="22"> | 45.1 | 7.984 / 14.845 | 0.868 / 2.105 | 0.874 / 1.331 |
| <img src="https://raw.githubusercontent.com/goforj/search/main/docs/assets/badges/driver-meilisearch.svg" alt="Meilisearch" height="22"> | 274.9 | 1.350 / 1.829 | 1.896 / 2.494 | 1.941 / 2.710 |
| <img src="https://raw.githubusercontent.com/goforj/search/main/docs/assets/badges/driver-typesense.svg" alt="Typesense" height="22"> | 67.5 | 5.973 / 6.675 | 1.387 / 1.573 | 1.770 / 3.031 |
| <img src="https://raw.githubusercontent.com/goforj/search/main/docs/assets/badges/driver-opensearch.svg" alt="OpenSearch" height="22"> | 116.9 | 2.161 / 3.526 | 2.076 / 3.299 | 2.445 / 4.101 |
| <img src="https://raw.githubusercontent.com/goforj/search/main/docs/assets/badges/driver-elasticsearch.svg" alt="Elasticsearch" height="22"> | 110.4 | 2.179 / 5.343 | 1.886 / 4.407 | 1.899 / 5.216 |
| <img src="https://raw.githubusercontent.com/goforj/search/main/docs/assets/badges/driver-postgres.svg" alt="PostgreSQL FTS" height="22"> | 697.1 | 4.587 / 6.903 | 2.180 / 3.798 | 86.901 / 97.977 |
| <img src="https://raw.githubusercontent.com/goforj/search/main/docs/assets/badges/driver-sqlite.svg" alt="SQLite FTS5" height="22"> | 204.3 | 17.569 / 22.071 | 0.686 / 5.012 | 922.885 / 1496.732 |
| <img src="https://raw.githubusercontent.com/goforj/search/main/docs/assets/badges/driver-redis.svg" alt="Redis Search" height="22"> | 30.1 | 6.256 / 7.844 | 5.970 / 7.508 | 8.029 / 10.369 |

SQL measurements include generated secondary indexes; broad-term facets remain comparatively expensive. The [SQL benchmark audit](https://github.com/goforj/search/blob/main/docs/bench/sql-audit.md) records the original bottlenecks and subsequent improvements.

Measured on Apple M4 Max, 16 CPU cores, 48 GiB RAM; OrbStack 16 CPUs, 19.57 GiB reported RAM. Embedded engines run on the host; service engines run in Docker. These are warmed, single-client, selective searches returning at most 1,024 matches and 20 hits, without concurrent writes. Indexing includes document generation, validation, and waiting for visibility in batches of 1,000.

See [methodology and reproduction](https://github.com/goforj/search/blob/main/docs/bench/README.md) for workload details, pinned versions, persistence settings, and limitations. The [measurement snapshot](https://github.com/goforj/search/blob/main/docs/bench/benchmarks_rows.json) contains corpus fingerprints, environment metadata, count precision, and every latency sample. Run `make bench-drivers` to measure or `make bench-render` to redraw the recorded results.
<!-- bench:embed:end -->

## Testing {#testing}

Use [`searchfake`](https://github.com/goforj/search/tree/main/searchfake) to queue search results and inspect recorded calls in application tests. It implements `search.Backend` without a running search engine. The [fake backend example](https://github.com/goforj/search/blob/main/examples/fake/main.go) shows the complete workflow.

Driver authors can reuse [`searchtest`](https://github.com/goforj/search/tree/main/searchtest) to verify the portable behavior contract. Integration tests run against real Bleve indexes and SQLite FTS5 databases, plus Testcontainers with pinned Meilisearch, Typesense, OpenSearch, Elasticsearch, PostgreSQL, and Redis images. Each service container starts once per run; tests use separate index namespaces. OpenSearch and Elasticsearch run with authentication enabled and execute the shared contract with one and two primary shards.

See the [executed driver evidence](https://github.com/goforj/search/blob/main/docs/driver-results.json), [unit test inventory](https://github.com/goforj/search/blob/main/docs/unit-results.json), and [integration test inventory](https://github.com/goforj/search/blob/main/docs/integration-results.json) for the scenarios that actually ran.

Run `make bench` for allocation-aware [document validation benchmarks](https://github.com/goforj/search/blob/main/validation_test.go) and [embedded search over 1,000 documents](https://github.com/goforj/search/blob/main/examples/benchmark_test.go).

<!-- examples:embed:start -->
## Runnable examples {#runnable-examples}

Run the quick start from the repository root with Go 1.25 or later.

```sh
go -C examples/quickstart run .
```

Use `Get(ctx)` to return a page of filtered results or `Search(ctx, text)` to match text as well. You can reuse a selection across pages with `Offset` and `Limit`. For nested filters or custom facet names, pass a `search.Query` to `products.Query(ctx, query)`.

Replace `quickstart` with another example directory. The filtering, facet, highlight, typed search and bulk examples share a [three-product catalog](https://github.com/goforj/search/blob/main/examples/internal/catalog/catalog.go). [Tests](https://github.com/goforj/search/blob/main/examples/example_test.go) verify each program's output.

- [Inspect bulk visibility](https://github.com/goforj/search/blob/main/examples/bulk/main.go) (`bulk`)
- [Declare a category facet and a required price for sorting](https://github.com/goforj/search/blob/main/examples/definition/main.go) (`definition`)
- [Combine alternative categories with a price ceiling](https://github.com/goforj/search/blob/main/examples/expressions/main.go) (`expressions`)
- [Count facets before pagination](https://github.com/goforj/search/blob/main/examples/facets/main.go) (`facets`)
- [Test an application service](https://github.com/goforj/search/blob/main/examples/fake/main.go) (`fake`)
- [Filter and sort results](https://github.com/goforj/search/blob/main/examples/filters/main.go) (`filters`)
- [Escape structured highlights](https://github.com/goforj/search/blob/main/examples/highlights/main.go) (`highlights`)
- [Index and search a document](https://github.com/goforj/search/blob/main/examples/quickstart/main.go) (`quickstart`)
- [Wait for a previously submitted document to become searchable](https://github.com/goforj/search/blob/main/examples/receipts/main.go) (`receipts`)
- [Search an existing index](https://github.com/goforj/search/blob/main/examples/search/main.go) (`search`)
- [Construct service drivers](https://github.com/goforj/search/blob/main/examples/services/main.go) (`services`)
<!-- examples:embed:end -->

## Development {#development}

```sh
make test
make test-race
make vet
make test-integration
make test-coverage
make generate
make check-generated
```

API descriptions come from GoDoc. Runnable examples and their expected output live in `examples/<name>/main.go`. A shared test runner executes those programs. Edit those sources and run `make generate`; generation refreshes the quick start, example index, feature badges, and API index. CI checks that regeneration produces no diff.

See [development and release notes](https://github.com/goforj/search/blob/main/docs/development.md) for focused driver tests, module boundaries, and publishing. Report problems or request features in [GitHub issues](https://github.com/goforj/search/issues).

<!-- api:embed:start -->
## API Index {#api-index}

| Group | Functions |
| ---: | --- |
| **Construction** | [blevesearch.NewMemory](#api-blevesearch-newmemory) · [Define](#api-define) · [Schema.Text](#api-schema-text) · [Schema.Keyword](#api-schema-keyword) · [Schema.Open](#api-schema-open) · [Collection.Close](#api-collection-close) · [Definition](#api-definition) · [NewIndex](#api-newindex) |
| **Fields** | [Schema.Integer](#api-schema-integer) · [Faceted](#api-faceted) · [Sortable](#api-sortable) · [Definition.Validate](#api-definition-validate) |
| **Facets** | [Selection.Facet](#api-selection-facet) |
| **Filters** | [Selection.Where](#api-selection-where) · [Selection.WhereIn](#api-selection-wherein) · [Selection.LessThan](#api-selection-lessthan) · [Selection.Limit](#api-selection-limit) · [Selection.Get](#api-selection-get) |
| **Highlights** | [Selection.Highlight](#api-selection-highlight) |
| **Mutations** | [DeleteMutation](#api-deletemutation) · [Index.Bulk](#api-index-bulk) · [TypedIndex.UpsertAndWait](#api-typedindex-upsertandwait) |
| **Queries** | [Typed](#api-typed) · [Selection.Search](#api-selection-search) · [Index.Search](#api-index-search) · [Query](#api-query) |
| **Sorting** | [Selection.Asc](#api-selection-asc) |
| **Testing** | [searchfake.Backend.Calls](#api-searchfake-backend-calls) · [searchfake.Backend.QueueSearch](#api-searchfake-backend-queuesearch) · [searchfake.New](#api-searchfake-new) |
| **Visibility** | [Collection.Index](#api-collection-index) · [Upsert](#api-upsert) · [Index.Wait](#api-index-wait) · [Outcome](#api-outcome) |

Find complete programs and setup in [Runnable examples](#runnable-examples).

## Construction {#construction}

<a id="example-quickstart"></a>

### blevesearch.NewMemory · <a id="api-define"></a>Define · <a id="api-schema-text"></a>Schema.Text · <a id="api-schema-keyword"></a>Schema.Keyword · <a id="api-schema-open"></a>Schema.Open · <a id="api-collection-close"></a>Collection.Close {#api-blevesearch-newmemory}

Index and search a document.

```go
products, err := search.Define[Product]("products").
	Text("title").
	Keyword("category").
	Open(ctx, blevesearch.NewMemory)
if err != nil {
	return err
}
defer products.Close()

product := Product{Title: "Blue mug", Category: "kitchen"}
if err := products.UpsertAndWait(ctx, "mug-1", product); err != nil {
	return err
}

page, err := products.Where("category", "kitchen").Search(ctx, "blue mug")
if err != nil {
	return err
}
for _, hit := range page.Hits {
	fmt.Println(hit.ID, hit.Value.Title)
	// mug-1 Blue mug
}
```

<a id="example-fake"></a>

### Definition · <a id="api-newindex"></a>NewIndex {#api-definition}

Test an application service.

```go
backend := searchfake.New()
backend.QueueSearch(search.Result{Total: search.Total{Value: 3, Relation: search.TotalExact}}, nil)
index, err := search.NewIndex(backend, search.Definition{
	Name:   "products",
	Fields: []search.Field{{Name: "title", Type: search.TextField, Searchable: true}},
})
if err != nil {
	return err
}
result, err := index.Search(ctx, search.Query{Text: "mug"})
if err != nil {
	return err
}
for _, call := range backend.Calls() {
	fmt.Println(result.Total.Value, call.Kind)
	// 3 search
}
```

## Fields {#fields}

<a id="example-definition"></a>

### Schema.Integer · <a id="api-faceted"></a>Faceted · <a id="api-sortable"></a>Sortable · <a id="api-definition-validate"></a>Definition.Validate {#api-schema-integer}

Declare a category facet and a required price for sorting.

```go
products := search.Define[map[string]any]("products").
	Text("title").
	Keyword("category", search.Faceted).
	Integer("price", search.Sortable)
if err := products.Validate(); err != nil {
	log.Fatal(err)
}
fmt.Println("Product schema is valid")
// Product schema is valid
```

## Facets {#facets}

<a id="example-facets"></a>

### Selection.Facet {#api-selection-facet}

Count facets before pagination.

```go
result, err := products.Facet("category").Limit(1).Get(ctx)
if err != nil {
	return err
}
for _, facet := range result.Facets {
	for _, bucket := range facet.Buckets {
		value, _ := bucket.Value.Keyword()
		fmt.Println(value, bucket.Count)
		// kitchen 2
		// books 1
	}
}
```

## Filters {#filters}

<a id="example-filters"></a>

### Selection.Where · <a id="api-selection-lessthan"></a>Selection.LessThan · <a id="api-selection-limit"></a>Selection.Limit · <a id="api-selection-get"></a>Selection.Get {#api-selection-where}

Filter and sort results.

```go
result, err := products.Where("category", "kitchen").
	LessThan("price", 1500).
	Asc("price").
	Limit(1).
	Get(ctx)
if err != nil {
	return err
}
for _, hit := range result.Hits {
	fmt.Println(hit.ID)
	// two
}
fmt.Println(result.Total.Value)
// 2
```

<a id="example-expressions"></a>

### Selection.WhereIn {#api-selection-wherein}

Combine alternative categories with a price ceiling.

```go
result, err := products.WhereIn("category", "kitchen", "books").
	LessThan("price", 3000).
	Asc("price").
	Limit(1).
	Get(ctx)
if err != nil {
	return err
}
for _, hit := range result.Hits {
	fmt.Println(hit.ID)
	// two
}
fmt.Println(result.Total.Value)
// 3
```

## Highlights {#highlights}

<a id="example-highlights"></a>

### Selection.Highlight {#api-selection-highlight}

Escape structured highlights.

```go
result, err := products.Highlight("title").Search(ctx, "blue")
if err != nil {
	return err
}
for _, hit := range result.Hits {
	for _, fragment := range hit.Highlights["title"] {
		for _, segment := range fragment.Segments {
			text := html.EscapeString(segment.Text)
			if segment.Matched {
				fmt.Print("<mark>" + text + "</mark>")
			} else {
				fmt.Print(text)
			}
		}
		fmt.Println()
		// <mark>Blue</mark> mug
	}
}
```

## Mutations {#mutations}

<a id="example-bulk"></a>

### DeleteMutation · <a id="api-index-bulk"></a>Index.Bulk {#api-deletemutation}

Inspect bulk visibility.

```go
first, err := search.DeleteMutation("one")
if err != nil {
	return err
}
second, err := search.DeleteMutation("two")
if err != nil {
	return err
}
batch, err := index.Bulk(ctx, []search.Mutation{first, second})
if err != nil {
	return err
}
outcome, err := index.Wait(ctx, batch.Receipt)
if err != nil {
	return err
}
if outcome.State != search.OutcomeSucceeded {
	return outcome.Error
}
if outcome.Bulk == nil {
	return fmt.Errorf("missing bulk outcome")
}
for _, item := range outcome.Bulk.Items {
	fmt.Println(item.ID, item.Status)
	// one succeeded
	// two succeeded
}
```

### TypedIndex.UpsertAndWait {#api-typedindex-upsertandwait}

See [Index and search a document](#example-quickstart).

## Queries {#queries}

### Selection.Search {#api-selection-search}

See [Index and search a document](#example-quickstart).

<a id="example-search"></a>

### Typed {#api-typed}

Search an existing index.

```go
products := search.Typed[catalog.Product](index)
page, err := products.Search(ctx, "blue mug")
if err != nil {
	return err
}
for _, hit := range page.Hits {
	fmt.Println(hit.Value.Title)
	// Blue mug
}
fmt.Println(page.Total.Value)
// 1
```

### Index.Search · <a id="api-query"></a>Query {#api-index-search}

See [Test an application service](#example-fake).

## Sorting {#sorting}

### Selection.Asc {#api-selection-asc}

See [Filter and sort results](#example-filters).

## Testing {#testing-2}

### searchfake.Backend.Calls · <a id="api-searchfake-backend-queuesearch"></a>searchfake.Backend.QueueSearch · <a id="api-searchfake-new"></a>searchfake.New {#api-searchfake-backend-calls}

See [Test an application service](#example-fake).

## Visibility {#visibility}

<a id="example-receipts"></a>

### Collection.Index · <a id="api-upsert"></a>Upsert · <a id="api-index-wait"></a>Index.Wait · <a id="api-outcome"></a>Outcome {#api-collection-index}

Wait for a previously submitted document to become searchable.

```go
index := products.Index()
receipt, err := search.Upsert(ctx, index, "mug-1", map[string]string{"title": "Blue mug"})
if err != nil {
	return err
}
outcome, err := index.Wait(ctx, receipt)
if err != nil {
	return err
}
if outcome.State != search.OutcomeSucceeded {
	return outcome.Error
}
fmt.Println("Blue mug is searchable")
// Blue mug is searchable
```
<!-- api:embed:end -->
