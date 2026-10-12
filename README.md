# Siftwing

Siftwing is a personal research and Actor platform built by reusing code from **Wagalo, Wigolo, and Crawlee Cloud**. It connects retained evidence with reusable collection jobs and exposes those jobs through a local console, HTTP API, CLI, and MCP.

This repository begins with a native Actor integration slice. It is not yet a complete research product or a drop-in replacement for every Apify service or Actor. See [the PRD](docs/PRD.md) and [implementation plan](docs/IMPLEMENTATION-PLAN.md).

## Requirements

- Windows or Linux with Node **24.21 or later within Node 24**, npm, and Git.
- Trusted local Node Actors for this first runtime. Docker is not required for this slice.
- No paid account or AI model is required to run the bundled Actor fixture.

The native Actor profile executes explicitly registered local code with the current user's capabilities. It is not a security sandbox. Actor files must be beneath the configured trusted Actor root.

## Quick start

1. Clone this repository and change into its directory.
2. Run `npm ci`.
3. Run `npm test` and `npm run check`.
4. Run `npm start` and open `http://127.0.0.1:4310`.
5. Read the locally generated `.siftwing/api-token` file and enter its value in the console's connection field. Register `collector.mjs` from the bundled Actor root, then run it with an input such as `{"text":"My first Siftwing run"}`.

The token is a local credential; never commit or share it. The console/API bind to loopback. Application data is in `.siftwing` by default and excluded from Git.

## Interfaces

The shared operation manifest is available at authenticated `GET /v1/tools`. Invoke an operation with `POST /v1/tools/<name>` and a JSON argument object. Resource routes expose Actors, Tasks, runs, schedules, webhooks, and results.

For example, from PowerShell after starting the service:

```powershell
npm run cli -- actors_list
npm run cli -- runs_list
```

The CLI reads the local token file. For arguments, use a correctly shell-quoted JSON object; the console is convenient for entering initial Actor/Task inputs.

MCP HTTP clients use `/mcp/stream` or `/mcp/stateless` with the same Bearer credential. Stdio clients launch `node apps/mcp.mjs` while the service is running. The stdio adapter forwards calls to the service instead of creating another scheduler/storage owner.

Tools include Actor registration/run, saved Tasks, run inspection/abort, persistent datasets/records/logs, schedules, and webhook history. The checked-in manifest is authoritative for this development version. Operations not yet supported are not advertised as implemented.

## Configuration

| Variable | Purpose |
|---|---|
| `SIFTWING_DATA_DIR` | Local data directory; default `.siftwing` in the working directory. |
| `SIFTWING_PORT` | Service port; default `4310`. |
| `SIFTWING_ACTOR_ROOT` | Trusted directory containing registered Actor entrypoints; default bundled `fixtures/actors`. |
| `SIFTWING_TOKEN` | Explicit credential instead of the generated token file. Keep it outside source control. |
| `SIFTWING_URL` | CLI/stdio upstream service URL; currently HTTP loopback only. |

Restarting the service preserves its local database and Actor storage. Runtime interruption, retry, webhook, and scheduling semantics are documented with the gate evidence as they are verified.

## Reuse and scope

- **Crawlee Cloud:** selected Actor/run/schedule/webhook schemas and webhook-template code, adapted to a native execution boundary.
- **Wagalo:** retained evidence, signed cursor, paging, and storage patterns.
- **Wigolo:** actual reciprocal-rank-fusion code, exercised through a discovery adapter.
- **Official Apify SDK:** real Actor input and persistent dataset/key-value output.

New code supplies the missing native supervisor and glue between these contracts. The wider Wagalo research engine, Wigolo search engines/extractors, model picker, OCR, and Crawlee Cloud container service remain later integration milestones. Included source is not a claim that those complete capabilities already work here.

The [import manifest](third-party/imports.json) records exact origins and adaptations. Public history is fresh; private Wagalo history, personal data, and credentials are not imported.

## Development and license

See [CONTRIBUTING.md](CONTRIBUTING.md), [CHANGELOG.md](CHANGELOG.md), and milestone verification reports under `docs/`.

Siftwing is provisionally **AGPL-3.0-only**. Reused code retains its upstream license and attribution under `third-party/`; see [LICENSE](LICENSE).
