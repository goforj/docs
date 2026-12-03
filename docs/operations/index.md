---
title: Operations
description: Run, observe, inspect, and deploy GoForj applications with explicit runtime behavior.
---

# Operations

Start with [Deploy an App](/operations/deployment-basics) to build the binary, apply migrations if your App uses a database, and check the release before sending traffic to it. The guide includes a rollout and rollback checklist.

## Choose an Operational Task

| Task | Read |
| --- | --- |
| Choose a process layout and understand shutdown | [Runtime Topology](/core/runtime-topology) and [Runtime Processes](/operations/runtime-processes) |
| Operate the HTTP runtime | [HTTP Server](/operations/http-server) |
| Run background work | [Queue Workers](/operations/queue-workers) or [Scheduler Processes](/operations/scheduler-processes) |
| Configure probes | [Health and Readiness](/operations/health-readiness) |
| Investigate runtime behavior | [Logging](/operations/logging), [Metrics](/operations/metrics), and [Inspects](/operations/inspects) |
| Use the operator interface | [Lighthouse](/operations/lighthouse) |
| Compare HTTP and infrastructure performance safely | [Performance Benchmarks](/operations/performance-benchmarks) |
| Protect and recover durable state | [Backup and Restore](/operations/backups) |

## Related Sections

- [Core Concepts](/core/) explains runtime lifecycle and generated components.
- [Background Work](/async/) explains queues, jobs, events, and scheduled work.
