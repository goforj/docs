---
title: Observability
description: Explore the Grafana dashboards, OpenTelemetry traces, and structured logs that come with GoForj. See 15 minutes of real Uptime Gopher activity across 1,000 simulated targets.
sidebar: false
aside: false
noAutoTitle: true
---

<script setup>
import GrafanaDashboards from './.vitepress/theme/components/GrafanaDashboards.vue'
import GrafanaScreenshot from './.vitepress/theme/components/GrafanaScreenshot.vue'
</script>

<div class="gf-starter-page gf-kits gf-observability">
<section class="gf-kits-block gf-kits-hero">
<div class="gf-kits-copy">
<p class="gf-kits-eyebrow">Observability</p>
<h1>A full suite of<br><em>Grafana dashboards</em></h1>
<p class="gf-kits-lead">GoForj sets up the dashboards and data sources out of the box. Find slow routes, queue retries, cache misses, and query latency by SQL fingerprint. Follow a request through its OpenTelemetry spans and jump to the matching structured logs.</p>
<div class="gf-kits-actions"><a class="gf-kits-primary" href="#dashboards">Explore dashboards ↓</a><a href="/operations/metrics#local-grafana-stack">Run it locally →</a></div>
</div>
<GrafanaScreenshot name="platform" priority alt="GoForj Platform Overview in Grafana with request throughput, queue completions, scheduler activity, database latency, and cache hit rate" />
</section>

<section class="gf-kits-block" id="workload">
<div class="gf-kits-heading">
<div><p class="gf-kits-eyebrow">The workload</p><h2>1,000 targets.<br><em>15 minutes of activity</em></h2></div>
<p class="gf-kits-lead">Uptime Gopher ran 30,000 checks against 1,000 simulated HTTP targets and recorded the results in MariaDB. The scheduler queued the checks while operator traffic exercised the monitoring API, authentication, favicon storage, and password recovery.</p>
</div>
<GrafanaScreenshot name="queue" alt="Grafana Queue Overview showing completed jobs, in-flight jobs, and queue duration during Uptime Gopher's scheduled monitor checks" />
<p>Some targets slowed down or returned errors in two planned windows. The screenshots cover the same 15-minute run, so you can compare shifts in queue work, database queries, and incident events. Select any screenshot to enlarge it.</p>
</section>

<section class="gf-kits-block" id="trace-and-logs">
<div class="gf-kits-heading">
<div><p class="gf-kits-eyebrow">OpenTelemetry</p><h2>Follow one execution</h2></div>
<p class="gf-kits-lead">The monitoring summary request took 14.07 ms across 13 spans. Its longest database query took 6.76 ms. Expanding that span in Tempo shows the connection, driver, and outcome.</p>
</div>
<GrafanaScreenshot name="trace-detail" :height="1500" alt="A Tempo waterfall with a 6.76 ms database span expanded to show its default connection, MySQL driver, and successful query outcome" />
<p>Filter Loki by the same trace ID to find the HTTP request log and the app's summary log. The expanded summary shows that 111 of 1,000 monitors were down and 111 incidents were open when the request ran.</p>
<GrafanaScreenshot name="trace-logs" :height="1500" alt="Grafana Explore showing a Tempo waterfall beside an expanded Loki log with incident and monitor counts for the same trace ID" />
<div class="gf-kits-actions"><a href="/applications/tracing">Read the tracing guide →</a><a href="/operations/logging">Read the logging guide →</a></div>
</section>

<section class="gf-kits-block" id="query-shapes">
<div class="gf-kits-heading">
<div><p class="gf-kits-eyebrow">Database</p><h2>See the SQL behind the workload</h2></div>
<p class="gf-kits-lead">The Database dashboard shows normalized SQL by connection, table, and fingerprint. Filter to <code>incidents</code> to find the query that counts open incidents and the queries that look up incident history.</p>
</div>
<GrafanaScreenshot name="trace-queries" :height="600" alt="Grafana Query Fingerprint Lookup showing six SQL query shapes for the incidents table, including a count of incidents where resolved_at is null" />
<div class="gf-kits-actions"><a href="/operations/lighthouse#inspects">See statement text in Lighthouse →</a></div>
</section>

<section class="gf-kits-block" id="dashboards">
<div class="gf-kits-heading">
<div><p class="gf-kits-eyebrow">Bundled dashboards</p><h2>Find the signal you need</h2></div>
<p class="gf-kits-lead">The local Grafana stack provisions dashboards for the components enabled in your app.</p>
</div>
<GrafanaDashboards />
</section>

<section class="gf-kits-block gf-kits-closing">
<h2>Run the stack locally</h2>
<p class="gf-kits-lead">Select Docker, Metrics, Observability, and Grafana for your project. The stack runs on your machine with no hosted subscription. vmagent scrapes your app's metrics into VictoriaMetrics. Alloy receives OpenTelemetry traces and logs and forwards them to Tempo and Loki.</p>
<div class="gf-kits-actions"><a class="gf-kits-primary" href="/operations/metrics#local-grafana-stack">Set up Grafana →</a><a href="/operations/lighthouse">Explore Lighthouse →</a></div>
</section>
</div>
