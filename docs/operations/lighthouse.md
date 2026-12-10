---
title: Lighthouse
description: Connect a running App to Lighthouse, identify the right instance, and verify operator actions.
---

<script setup>
import LighthouseImage from '../.vitepress/theme/components/LighthouseImage.vue'
</script>

# Lighthouse

Open Lighthouse to inspect a live App, see its queue and schedule state, or act on a connected resource. Check the App and instance before taking an action, especially when several replicas use the same drivers.

<span id="role"></span>
<span id="runtime-agents"></span>
<span id="production-checklist"></span>

## Connect an App {#connection-and-access}

Start an HTTP App with Lighthouse enabled and open `http://localhost:3000/lighthouse` on the same machine. Use the App's HTTP port if it differs. Sign in as `admin` with `LIGHTHOUSE_SECRET`. In the dashboard, check the App name, instance, and role. A combined App can show separate HTTP, jobs, and scheduler agents.

<LighthouseImage name="overview" />

Starting with scaffold version `0.21.0`, an HTTP App serves the dashboard embedded in the framework. By default, the dashboard, login, API, and WebSockets accept only direct loopback connections. Use `localhost` or a loopback IP address. If your Project still has an `internal/lighthouse` directory, follow the [Lighthouse upgrade steps](/getting-started/upgrading#migrate-lighthouse) when adopting this version.

From the App host, request the agent list without credentials. A running console returns HTTP 401.

```bash
curl --silent --output /dev/null --write-out '%{http_code}\n' \
  http://127.0.0.1:3000/lighthouse/api/agents
# 401
```

### Connect Remote Agents or Operators

For an agent on another host, access through a container gateway, or an operator reverse proxy, set the following on the **HTTP App serving Lighthouse** and restart it. This enables remote connections to the whole console, including sign-in, the API, and WebSockets. Restrict access to your operator network and use HTTPS and WSS.

```dotenv
LIGHTHOUSE_ALLOW_REMOTE=true
```

On each remote agent, set its destination and give each process a unique instance ID. Supply the same `LIGHTHOUSE_SECRET` to the server and agents through your secret store.

```dotenv
LIGHTHOUSE_ENABLED=true
LIGHTHOUSE_URL=wss://ops.example.com/lighthouse/ws/agent
APP_INSTANCE_ID=admin-worker-1
```

Open `https://ops.example.com/lighthouse` in the example deployment and check that the instance appears. Agents authenticate with the shared secret as a Bearer credential. If an agent loses its connection, the App keeps running while the agent reconnects. The protected API and WebSockets accept the operator's HTTP-only login cookie or a Bearer credential. Coordinate rotation across the server and agents, then sign in again.

<span id="operational-workflow"></span>

## Find the Affected Instance {#inspects}

Start with the App, role, and time from the alert or log. Select that App and instance in Lighthouse. With [inspect capture enabled](/operations/metrics#safe-capture-and-sampling), open the matching execution and compare its status and timeline. If the incident predates Lighthouse's [in-memory history](/operations/metrics#retention-model), look for it in retained logs or traces.

For an HTTP request, open **Requests** under **Inspect**. Search by path or inspect ID, then select the request. The timeline shows the cache calls and SQLite query for this sample session request. Open **Request** or **Response** to see the captured headers and body.

<LighthouseImage name="requests" />

## Take an Operator Action {#operator-actions}

Before sending an action, check the selected instance, named resource, and available driver controls.

| Action | Check |
| --- | --- |
| Retry, cancel, or clear queue work | Confirm the queue, job, driver capabilities, and effects of retrying or deleting the job. |
| Run or control a schedule | Confirm its name, overlap policy, and what it will do when triggered. |
| Change cache or storage | Confirm the resource, key or object, and how you would recover it. |
| Run a command | Check the target process, arguments, and side effects. |
| Run a benchmark | Follow [Performance Benchmarks](/operations/performance-benchmarks) for target selection and cleanup. |

Run the action once and verify the result in the resource's state, logs, or metrics. If the agent disconnects, check the App or backend directly before repeating the action. Record the outcome without copying secrets from captured data.

## Troubleshoot a Connection {#failure-modes}

| Symptom | Check |
| --- | --- |
| Agent logs a missing secret or HTTP 401 | Confirm the server and agents receive the same current `LIGHTHOUSE_SECRET`. |
| Agent receives HTTP 404 or no websocket upgrade | With scaffold `0.21.0` or later, remote and forwarded requests receive 404 by default. Check `LIGHTHOUSE_ALLOW_REMOTE` on the serving App, then check the agent URL, Lighthouse enablement, and proxy WebSocket routing. |
| An instance is missing | Check the process, agent logs, and network. Use direct health checks, metrics, and App commands while Lighthouse is unavailable. |
| A resource control is unavailable | Check the selected App's compiled components and driver capabilities. |

<span id="next-steps"></span>

See the [Lighthouse environment settings](/reference/env-vars#lighthouse-and-inspects) for connection and capture controls.
