# n8n Presentation Agent: Custom Node & Workflows

This repo contains a custom n8n node that wraps an AI presentation-building
agent (built in a previous homework) as a reusable n8n node, plus two
workflows demonstrating it:

- **Flow A** — a minimal workflow showing the custom node working on its own.
- **Flow B — Pipeline Post-Mortem Bot** — a concept-rich workflow that polls
  GitHub Actions for CI failures on the agent's repo, investigates the failing
  step, and posts a formatted alert to Discord.

## What's in this repo

```
credentials/
  PresentationAgentApi.credentials.ts   # stores API base URL + shared-secret key
nodes/
  PresentationAgent/
    PresentationAgent.node.ts           # the custom node itself
flow-a-presentation-agent-demo.json     # exported Flow A workflow
Pipeline Post-Mortem Bot.json           # exported Flow B workflow
```

The agent itself (Python, Gemini function-calling) lives in a separate repo:
`presentation-agent`. This repo only contains the n8n integration layer — an
HTTP API wrapper (`api.py`, in the agent repo) that exposes the agent, and
this custom node that calls it.

## Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (for
  self-hosting n8n)
- [Node.js](https://nodejs.org/) 18+ and npm (to build this custom node)
- Python 3.11+ with the `presentation-agent` repo set up, including a
  `.env` file containing `GEMINI_API_KEY` and `AGENT_API_KEY` (the shared
  secret used to authenticate n8n's requests)

## 1. Run the agent's API

In the `presentation-agent` repo:

```
pip install -r requirements.txt
python api.py
```

This starts a small FastAPI server on `http://localhost:8500` with two
endpoints:

- `GET /health` — quick connectivity check, no auth required
- `POST /generate` — runs the agent, requires an `X-API-Key` header matching
  `AGENT_API_KEY` from your `.env`

Leave this running in its own terminal.

## 2. Build the custom node

```
cd n8n-agent-node
npm install --legacy-peer-deps
npm run build
```

This compiles the TypeScript node/credential into `dist/`, which is what n8n
actually loads.

## 3. Self-host n8n with the node mounted

The `docker-compose.yml` (in the sibling `n8n-agent-docker-folder`) mounts
this project into n8n's custom extensions directory:

```yaml
environment:
  - N8N_CUSTOM_EXTENSIONS=/home/node/.n8n-custom
volumes:
  - n8n_data:/home/node/.n8n
  - ../n8n-agent-node:/home/node/.n8n-custom/n8n-nodes-presentation-agent
```

Start it:

```
cd ../n8n-agent-docker-folder
docker compose up -d
```

Open `http://localhost:5678`. On first run, create an n8n owner account.

**Note:** n8n runs inside Docker, so it can't reach your host machine via
`localhost`. The credential below uses `host.docker.internal` instead —
this is already the default in the credential, no change needed on a
standard Docker Desktop setup (Windows/Mac).

## 4. Add the credential in n8n

1. Add a **Presentation Agent** node to any workflow.
2. Click **Set up credential**.
3. **Base URL:** `http://host.docker.internal:8500` (default, leave as-is)
4. **API Key:** the same value as `AGENT_API_KEY` in the agent's `.env`
5. Test the connection — it should succeed against `/health`.

## 5. Run Flow A (node demo)

Import `flow-a-presentation-agent-demo.json` into n8n (Workflows → Import
from File). It's a minimal chain: a trigger → the Presentation Agent node
→ an email step that sends the generated `.pptx` as an attachment.

Fill in a topic and slide count, execute, and check the output — the
generated file should appear as a binary attachment under the property
`data`.

## 6. Run Flow B (Pipeline Post-Mortem Bot)

Import `Pipeline Post-Mortem Bot.json`.

This workflow needs two additional credentials:

- **GitHub API access** — a GitHub Personal Access Token (classic, `repo`
  scope), added as a Header Auth credential:
  `Authorization: Bearer <your PAT>`
- **Discord Webhook** — a webhook URL for a Discord channel you control

The workflow polls `presentation-agent`'s GitHub Actions runs on a schedule,
checks recent runs for failures, fetches the failing job's steps, categorizes
the error (dependency install, syntax, test, or deploy failure), and posts a
summary to Discord. Successful runs are filtered out before reaching Discord,
so it only alerts on real failures.

You can trigger it manually via **Execute Workflow** to test without waiting
for the schedule.

## Concepts demonstrated in Flow B

| Requirement        | Node(s)                                                      |
| ------------------ | ------------------------------------------------------------ |
| Non-manual trigger | Schedule Trigger                                             |
| External API call  | HTTP Request (×2, GitHub API)                                |
| Branching          | IF (run failed?)                                             |
| Merging            | Merge (rejoins failure/no-action branches)                   |
| Looping            | Loop Over Items                                              |
| Filtering          | Filter (×2 — failing step only, real failures only)          |
| Data shaping       | Edit Fields (Set) + Code node                                |
| Error handling     | HTTP Request set to Continue on Fail (error output)          |
| Output action      | Discord — Send a Message                                     |
| Sticky notes       | Five, documenting each stage                                 |
| Credentials        | GitHub PAT + Discord webhook, both in n8n's credential store |
