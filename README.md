# Siftwing

Siftwing is a personal research and Actor platform built by reusing code from **Wagalo, Wigolo, and Crawlee Cloud**. It connects retained evidence with reusable collection jobs and exposes those jobs through a local console, HTTP API, CLI, and MCP.

The current development build runs native Actors and bounded source research, retains acquired documents, and supports offline evidence search and collections. Research produces an evidence packet with candidate matches and visible gaps. Shared model operations and a Python SDK are implemented; integrated synthesis, document OCR, the complete model picker, packaging and host integrations retain their own acceptance work. See [the PRD](docs/PRD.md), [implementation plan](docs/IMPLEMENTATION-PLAN.md) and [full acceptance status](docs/REQUIREMENTS-STATUS.md).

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

Source operations include `web_search`, `web_fetch` and deterministic `document_extract`. Research operations create a durable run, inspect its progress, pause/resume/cancel, and export its retained packet. `evidence_search` searches full retained text; collection operations preserve named membership and export source text offline. The console provides these same controls.

The current named search engines are DuckDuckGo and Mojeek, with Wikipedia available for entity lookup. A blocked engine remains visible even when another engine returns results. Explicit seed URLs take acquisition priority within the fetch budget. Static HTML/text and structured extraction are supported; browser-required pages and PDF/OCR acquisition remain separate acceptance work.

Model operations register explicit LM Studio or Ollama origins, read native inventories, freeze an exact resident instance/context/effort, and retain generation receipts. `model_load_preflight` evaluates explicit memory estimates; `model_load` and `model_unload` are separate caller-requested actions. No inventory, route selection, service startup or generation automatically loads or swaps a model. Unknown capacity or estimates deny load admission. Current HTTP providers support residency preflight; atomic resident-only generation is unavailable. Missing actual response attributes stay unknown. `hardware_doctor` reads hardware and distinguishes detection from explicit policy overrides; an override does not change or prove hardware capacity.

The dependency-free [Python SDK](sdks/python/README.md) calls the same service and durable jobs. Its generic `Client.call()` supports the operation manifest; it starts no daemon and creates no separate job store. Fixture transport checks prove API behavior; live model generation and the two-machine acceptance suite remain open. See [broker verification](docs/broker-verification.md), [hardware verification](docs/hardware-verification.md), and [Python SDK verification](docs/python-sdk-verification.md).

## Configuration

| Variable | Purpose |
|---|---|
| `SIFTWING_DATA_DIR` | Local data directory; default `.siftwing` in the working directory. |
| `SIFTWING_PORT` | Service port; default `4310`. |
| `SIFTWING_ACTOR_ROOT` | Trusted directory containing registered Actor entrypoints; default bundled `fixtures/actors`. |
| `SIFTWING_TOKEN` | Explicit credential instead of the generated token file. Keep it outside source control. |
| `SIFTWING_URL` | CLI/stdio upstream service URL; currently HTTP loopback only. |
| `SIFTWING_SECRET_<ref>` | Optional server-side model credential. Register only its alphanumeric/underscore reference name; never put its value in arguments, logs or source. |

Restarting the service preserves its local database and Actor storage. Runtime interruption, retry, webhook, and scheduling semantics are documented with the gate evidence as they are verified.

## Reuse and scope

- **Crawlee Cloud:** selected Actor/run/schedule/webhook schemas and webhook-template code, adapted to a native execution boundary.
- **Wagalo:** selected bounded research collector, planner, durable state, requirement matching and passage ranking; guarded HTTP; retained evidence, FTS5, signed cursor, paging and storage patterns.
- **Wigolo:** named search engines, reciprocal-rank fusion, robots/URL guards, deterministic extractors, selected text-adapter validation, a concurrency semaphore and the Python transport/error flow.
- **Official Apify SDK:** real Actor input and persistent dataset/key-value output.

New code supplies the native supervisor and glue between the reused components. Collection outcomes describe the declared acquisition requirements; lexical candidate matches do not verify factual support. Model routing, OCR, the picker and Crawlee Cloud container compatibility retain their own gates. See [research verification](docs/research-verification.md), [discovery verification](docs/discovery-verification.md), and [transport verification](docs/transport-research-verification.md).

The [import manifest](third-party/imports.json) records exact origins and adaptations. Public history is fresh; private Wagalo history, personal data, and credentials are not imported.

## Development and license

See [CONTRIBUTING.md](CONTRIBUTING.md), [CHANGELOG.md](CHANGELOG.md), and milestone verification reports under `docs/`.

Siftwing is provisionally **AGPL-3.0-only**. Reused code retains its upstream license and attribution under `third-party/`; see [LICENSE](LICENSE).
