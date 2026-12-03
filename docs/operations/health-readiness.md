---
title: Health and Readiness
description: How GoForj Apps expose liveness and readiness checks.
---

# Health and Readiness

Use liveness to decide whether the HTTP process needs a restart. Use readiness to decide whether it should receive traffic. These endpoints belong to the HTTP runtime. A passing HTTP probe does not prove that a separate worker or scheduler is running.

Start the built App as described in [Deploy an App](/operations/deployment-basics). Run the probe commands below from another terminal. Replace port `3000` with the listener you configured.

## Health

```bash
curl --fail http://127.0.0.1:3000/-/health
```

GoForj Apps return a fixed `200` response:

```json
{"status":"ok"}
```

Health does not run dependency checks. Use it for container liveness and "is the process answering HTTP?" probes.

## Readiness

```bash
curl --fail-with-body http://127.0.0.1:3000/-/ready
```

GoForj Apps return:

- `200` with `{"status":"ready","app":"app"}` when all readiness checks pass
- `503` with `{"status":"not_ready","app":"app"}` when any readiness check fails

Readiness checks run sequentially against enabled infrastructure components and use a two-second timeout per check. Set the deployment probe's total timeout high enough for the number of configured checks. Failed readiness checks are logged server-side.

## Authorized Readiness

Set `APP_DIAG_TOKEN` on the HTTP process and send the matching token to request detailed readiness:

```text
Authorization: Bearer $APP_DIAG_TOKEN
```

Public readiness omits raw dependency errors and infrastructure details. Authorized readiness includes structured checks with type, name, driver, status, and the raw error for failed checks.

Example authorized failure shape:

```json
{
  "status": "not_ready",
  "app": "app",
  "checks": [
    {
      "type": "db",
      "name": "default",
      "driver": "mysql",
      "status": "failed",
      "error": "dial tcp 127.0.0.1:3306: connect: connection refused"
    }
  ]
}
```

## Health Command

GoForj Apps include a generated `health` command that queries a live App without booting local runtime dependencies.

```bash
./bin/app health --url http://127.0.0.1:3000 --probe ready --timeout-ms 10000 --fail
```

Expected result: the command reports `ready`, HTTP 200, and exits zero. With a matching `APP_DIAG_TOKEN`, it lists individual dependency checks.

Without `--url`, the command uses `APP_URL` when set, then falls back to `http://127.0.0.1:<configured HTTP port>`. It uses `ready` by default and sends the diagnostic token for readiness when configured. Pass an explicit URL to check a particular instance during rollout.

Its default request timeout is two seconds. Increase `--timeout-ms` when the App has several readiness checks. Keep `--fail` for rollout scripts so an unhealthy probe returns a nonzero exit status.

For an additional App named `admin`, use its binary and listener. A base URL or full probe URL is accepted.

```bash
./bin/admin health --url http://127.0.0.1:3100 --probe ready --fail
```

## What to Check

Readiness can cover:

- database connectivity
- required storage disks
- required cache accessors
- queue backend readiness
- event backend readiness
- generated component state

A registered check failure makes readiness return HTTP 503. The probe does not validate an application workflow or prove that pending jobs will survive process replacement. After readiness passes, run the application smoke check in [Deploy an App](/operations/deployment-basics#verify-before-sending-traffic).

## Next Steps

- [HTTP Server](/operations/http-server)
- [Deploy an App](/operations/deployment-basics#production-checklist)
