---
title: Health Checks
description: Check whether the GoForj HTTP process is alive and ready for traffic, and inspect failed dependencies.
---

# Health Checks {#health-and-readiness}

Point your load balancer at `/-/ready` so it sends traffic only to instances that pass their dependency checks. Use `/-/health` to check whether the HTTP listener responds.

<span id="health"></span>

## Check a Running Instance {#readiness}

Send a `GET` request to the App's HTTP listener. Both endpoints accept `HEAD` when you need only the status code.

| Endpoint | Result |
| --- | --- |
| `/-/health` | HTTP 200 with `{"status":"ok"}` when the listener responds |
| `/-/ready` | HTTP 200 with `{"status":"ready","app":"app"}` when checks pass, or HTTP 503 with `{"status":"not_ready","app":"app"}` when one fails |

For a local listener on port 3000, check readiness with this command.

```bash
curl --fail-with-body http://127.0.0.1:3000/-/ready
```

Expect `{"status":"ready","app":"app"}` for the default App. If you receive HTTP 503, keep this instance out of traffic and look up the failed check. Readiness runs checks sequentially with a two-second timeout per check, so allow time for all configured dependencies in your load balancer.

## Inspect a Failed Dependency {#authorized-readiness}

GoForj logs failed checks on the server. To include individual checks in the readiness response, use the command below with `APP_DIAG_TOKEN` loaded, or send the HTTP process's token as a Bearer credential.

```text
Authorization: Bearer $APP_DIAG_TOKEN
```

Authorized results include each check's type, name, status, and driver when available. A failed check includes its raw error. For example, a failed `db` check for `default` can report a connection refusal.

## Check from the Command Line {#health-command}

The built App's `health` command probes a running instance without starting local dependencies.

```bash
./bin/app health --url http://127.0.0.1:3000 --timeout-ms 10000 --fail
```

Expect `ready`, HTTP 200, and exit status zero. The command defaults to readiness and sends the diagnostic token when configured. Use `--probe health` for liveness. `--fail` exits nonzero for an unhealthy result.

Use an explicit base URL or probe URL to check a particular replica. Without `--url`, the command uses `APP_URL` or the configured loopback HTTP port. The default request timeout is two seconds. For an additional App, use its binary and listener, such as `./bin/admin` at port 3100.

<span id="what-to-check"></span>
<span id="next-steps"></span>

Readiness covers checks registered for enabled dependencies, such as the database, storage, cache, queues, and events. Follow [release verification](/operations/#verify-before-sending-traffic) for an application smoke check and [runtime verification](/operations/runtime-processes#verify-runtime-work) for separate workers and schedulers.
