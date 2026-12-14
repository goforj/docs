---
title: Library Catalog
description: Find a standalone GoForj library for HTTP services, background jobs, data, configuration, and developer tools.
ogImage: /assets/goforj-og-20261204-light.png
ogImageAlt: GoForj, the composable stack for building with Go
ogImageWidth: 2400
ogImageHeight: 1260
sidebar: false
aside: false
outline: false
noAutoTitle: true
---

<script setup>
import { withBase } from 'vitepress'
import { lucideIconBodies } from 'virtual:goforj-icons'
import LibraryCatalog from '../.vitepress/theme/components/LibraryCatalog.vue'
import LibraryEntry from '../.vitepress/theme/components/LibraryEntry.vue'
import LibraryHeaderArt from '../.vitepress/theme/components/LibraryHeaderArt.vue'
</script>

<div class="gf-library-page">
<header class="gf-library-intro">
<div class="gf-library-intro__copy">

# Library Catalog {#libraries}

**Ship faster. Trust what you build on.**

Good libraries feel simple because someone took the time to get the details right. We work through the edge cases, test against real services, and ship examples you can run. That care carries through the code, the documentation, and the performance. Use each library independently in your existing Go app, or bring them together within the GoForj framework.

<div class="gf-library-intro__actions">
  <a href="#library-catalog">
    <svg viewBox="0 0 24 24" aria-hidden="true" v-html="lucideIconBodies['package-2']"></svg>
    Browse packages
  </a>
  <a :href="withBase('/performance')">
    <svg viewBox="0 0 24 24" aria-hidden="true" v-html="lucideIconBodies.gauge"></svg>
    Compare benchmarks
  </a>
</div>
</div>
<LibraryHeaderArt />
</header>

<LibraryCatalog id="library-catalog">
<section class="gf-library-group" data-library-group="infrastructure">
<div class="gf-library-group__heading">

## Application Infrastructure

Serve requests, run jobs, and connect your app to infrastructure.

</div>
<div class="gf-library-list">
<LibraryEntry name="web">

### [Web](/web)

Build HTTP services with routing, middleware, route indexing, and testing helpers.

</LibraryEntry>
<LibraryEntry name="cache">

### [Cache](/cache)

Cache typed Go values, coordinate distributed locks, and enforce rate limits.

</LibraryEntry>
<LibraryEntry name="storage">

### [Storage](/storage)

Read and write files through the same API on local disk and object storage.

</LibraryEntry>
<LibraryEntry name="sqlite">

### [SQLite](/sqlite)

Use SQLite through database/sql or GORM with CGO-free builds and parallel compilation of the generated engine. Requires Go 1.26 or later.

</LibraryEntry>
<LibraryEntry name="queue">

### [Queue](/queue)

Dispatch background jobs to local or durable queues and configure workers and retries.

</LibraryEntry>
<LibraryEntry name="workflow">

### [Workflow](/workflow)

Write durable workflows in Go that resume after timers, signals, and worker restarts.

</LibraryEntry>
<LibraryEntry name="events">

### [Events](/events)

Publish typed events and subscribe to facts across your application.

</LibraryEntry>
<LibraryEntry name="mail">

### [Mail](/mail)

Compose transactional email once, then deliver through SMTP or a provider. Capture mail in tests.

</LibraryEntry>
<LibraryEntry name="notification">

### [Notification](/notification)

Send notifications through chat, email, SMS, push, and on-call drivers.

</LibraryEntry>
<LibraryEntry name="search">

### [Search](/search)

Return typed hits, facets, and highlights from an embedded index, SQL pool, or search service.

</LibraryEntry>
<LibraryEntry name="feature">

### [Feature](/feature)

Evaluate typed feature flags with user and tenant targeting, stable rollouts, and consistent request snapshots.

</LibraryEntry>
<LibraryEntry name="scheduler">

### [Scheduler](/scheduler)

Define recurring work with schedules and explicit execution controls.

</LibraryEntry>
<LibraryEntry name="metrics">

### [Metrics](/metrics)

Record in-memory metrics and expose Prometheus-compatible output.

</LibraryEntry>
</div>
</section>

<section class="gf-library-group" data-library-group="foundation">
<div class="gf-library-group__heading">

## Foundation Utilities

Set up configuration, secrets, validation, and dependencies.

</div>
<div class="gf-library-list">
<LibraryEntry name="env">

### [Env](/env)

Load environment configuration and read the settings your application needs.

</LibraryEntry>
<LibraryEntry name="crypt">

### [Crypt](/crypt)

Encrypt application data and manage key rotation with explicit policies.

</LibraryEntry>
<LibraryEntry name="secret">

### [Secret](/secret)

Read, replace, and delete bound secrets through encrypted files and managed providers.

</LibraryEntry>
<LibraryEntry name="validation">

### [Validation](/validation)

Validate inputs with typed fluent rules, presence-aware values, and structured field errors.

</LibraryEntry>
<LibraryEntry name="wire">

### [Wire](/wire)

Generate explicit dependency wiring while keeping constructors and ownership visible.

</LibraryEntry>
</div>
</section>

<section class="gf-library-group" data-library-group="utilities">
<div class="gf-library-group__heading">

## Go Utility Libraries

Useful tools for the Go code you write every day.

</div>
<div class="gf-library-list">
<LibraryEntry name="httpclient">

### [httpclient](/httpclient)

Send HTTP requests, decode responses into Go types, and configure retries and authentication.

</LibraryEntry>
<LibraryEntry name="process">

### [Process](/process)

Run external commands and work with process execution from Go.

</LibraryEntry>
<LibraryEntry name="command">

### [Command](/command)

Bind arguments and flags to Go fields, validate input, and offer shell completion.

</LibraryEntry>
<LibraryEntry name="console">

### [Console](/console)

Build readable CLI output with tables, trees, prompts, loaders, and progress.

</LibraryEntry>
<LibraryEntry name="collection">

### [Collection](/collection)

Transform and organize data with fluent collection helpers.

</LibraryEntry>
<LibraryEntry name="strings">

### [Strings](/strings)

Handle everyday text manipulation with focused string utilities.

</LibraryEntry>
<LibraryEntry name="godump">

### [GoDump](/godump)

Inspect values and understand your data while debugging Go code.

</LibraryEntry>
</div>
</section>

<section class="gf-library-group" data-library-group="tooling">
<div class="gf-library-group__heading">

## Developer Tooling

Give your coding tools context about your project.

</div>
<div class="gf-library-list">
<LibraryEntry name="atlas">

### [Atlas](/atlas)

Give coding agents local GoForj context, skills, and MCP tooling for your project.

</LibraryEntry>
</div>
</section>

</LibraryCatalog>

<footer class="gf-library-footer">

**Compatibility fork:** [Null](https://github.com/goforj/null) provides nullable SQL and JSON types, maintained as a fork of `guregu/null` v6.


Starting a new app? GoForj connects many of these packages through generated providers, configuration, and runtime lifecycle. [Explore the GoForj framework →](/getting-started/quickstart)

</footer>
</div>
