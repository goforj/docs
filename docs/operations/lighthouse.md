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

For a built App that includes Lighthouse, supply the agent settings through the deployment environment and secret store.

```dotenv
LIGHTHOUSE_ENABLED=true
LIGHTHOUSE_URL=wss://ops.example.com/lighthouse/ws/agent
LIGHTHOUSE_SECRET=<shared-secret-from-your-secret-store>
APP_INSTANCE_ID=admin-worker-1
```

Use a unique `APP_INSTANCE_ID` for each process. Agents send the shared secret as a Bearer credential to the server's `/lighthouse/ws/agent` endpoint. Use the same secret on both sides. A missing secret disables the agent, and connection failures leave the App running while the agent reconnects.

Open `/lighthouse` on the server that hosts the UI. Sign in as `admin` with `LIGHTHOUSE_SECRET` and check that the expected App, source, and instance appear. Source identifies the role, such as `http` or `jobs`. A combined App can expose several roles.

<LighthouseImage name="overview" />

Restrict browser and agent access to an operator network or authenticated proxy. Use HTTPS and WSS. Protected API and websocket routes accept the HTTP-only, SameSite=Lax login cookie or the Bearer credential. Each operator uses the same credential. Coordinate secret rotation with the agents and sign in again after rotation.

To check the access boundary on a local App, confirm the [registered routes](/applications/routes#framework-routes) with `forj route:list`, then probe without credentials.

```bash
curl --silent --output /dev/null --write-out '%{http_code}\n' \
  http://127.0.0.1:3000/lighthouse/api/agents
# 401
```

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
| Agent receives HTTP 404 or no websocket upgrade | Check the agent URL, component enablement, and proxy upgrade routing. |
| An instance is missing | Check the process, agent logs, and network. Use direct health checks, metrics, and App commands while Lighthouse is unavailable. |
| A resource control is unavailable | Check the selected App's compiled components and driver capabilities. |

<span id="next-steps"></span>

See the [Lighthouse environment settings](/reference/env-vars#lighthouse-and-inspects) for connection and capture controls.
