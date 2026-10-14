# Siftwing

**Current milestone: M7 — a console a person can use.** The local Windows kit opens the console with its access key and connects automatically. Every button shows immediate busy feedback and a result or plain error; a sticky header shows connection, active jobs and the latest error. Research, PDF processing, cited answers and Ask show live progress, elapsed time and the next step. Research can process retained PDFs and cite completed PDF passages through the approved gateway. Answers remain at most 150 words, each sentence backed by a verbatim quote and citation, with unsupported claims listed as WITHHELD. See [M7 acceptance](docs/M7-ACCEPTANCE.md) and [CLI instructions](docs/CLI.md).

Siftwing is a personal research and Actor platform built by reusing code from **Wagalo, Wigolo, and Crawlee Cloud**. It connects retained evidence with reusable collection jobs and exposes those jobs through a local console, HTTP API, CLI, and MCP.

The current development build runs native Actors and bounded source research, retains acquired documents, and supports offline evidence search and collections. Research produces an evidence packet with candidate matches and visible gaps. Shared model operations and a Python SDK are implemented; integrated synthesis, document OCR, the complete model picker, packaging and host integrations retain their own acceptance work. See [the PRD](docs/PRD.md), [implementation plan](docs/IMPLEMENTATION-PLAN.md) and [full acceptance status](docs/REQUIREMENTS-STATUS.md).

## Requirements

- Windows or Linux with Node **24.21 or later within Node 24**, npm, and Git.
- Trusted local Node Actors for this first runtime. Docker is not required for this slice.
- No paid account or AI model is required to run the bundled Actor fixture.

The native Actor profile executes explicitly registered local code with the current user's capabilities. It is not a security sandbox. Actor files must be beneath the configured trusted Actor root.

## Install on Windows

Double-click `Install-Siftwing.cmd` from File Explorer; an install started from inside a packaged app (for example the Codex app) goes to that app's private copy of AppData and the Start Menu shortcuts will not find it.

Open the reviewed local release kit and double-click `Install-Siftwing.cmd`. The installer puts the app in `%LOCALAPPDATA%\Siftwing` and adds **Siftwing**, **Stop Siftwing** and **Uninstall Siftwing** to the Start Menu. Click **Siftwing** to start the local service and open its console with the local token filled in. Use **Stop Siftwing** when finished. **Uninstall Siftwing** removes the program files and shortcuts but keeps research data and configuration for a later reinstall.

For the approved gateway, the installer must be given `-GatewayKeyFile` with the path to the existing key file during install or upgrade. On this machine that file is `C:\Users\scott\Documents\Codex\2026-10-11\files-pasted-by-the-user-yes\work\cliproxyapi\client-key.txt`. The config stores only its path; the installed service reads the key when it starts. The [M6 Install instructions](docs/CLI.md#m6-install) show the installer arguments and rollback command.

## Quick start

1. Clone this repository and change into its directory.
2. Run `npm ci`.
3. Run `npm test` for the active research, synthesis, document and installer suite.
4. Run `npm start` and open `http://127.0.0.1:4310`.
5. Read the locally generated `.siftwing/api-token` file and enter its value in the console's connection field. In **Research workspace**, enter a question, press **Start research**, inspect progress, click **Read retained source**, and export the result. This path never calls an AI model.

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

Source operations include `web_search`, `web_fetch` and `document_extract` (deterministic by default). Research operations create a durable run, inspect its progress, pause/resume/cancel, and export its retained packet. `evidence_search` searches full retained text; collection operations preserve named membership and export source text offline. The console provides these same controls.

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

Run `npm run quality:retained -- --output <new-report.json>` for the bounded offline baseline HTML measurement. It reads the portable frozen corpus, validates consumed source/annotation hashes, applies explicit guarded encoding errata, and reports visible HTML snippet retention through extraction and individual selected passages. It preserves all locator denominators, leaves non-HTML material unmeasured, and does not read holdout annotations. This default mode does not certify discovery, OCR, semantic support or the full quality gate; measured misses remain in its report.

For a retained native run of the six-page owned document fixture, use `npm run quality:retained -- --document-receipt <native-report.json> --receipt-sha256 <expected-sha256> --output <new-report.json>`. Document mode checks the pinned receipt, original PDF/content, retained images, page ledger and passage offsets, then reports full text CER/WER, separate OCR-channel metrics, exact critical strings, text order, and native table positions/header flags/geometry against the frozen authored regions. Column associations, row-index labels, semantic row-header flags and printed-form geometry remain distinct. It reuses the completed run and performs no OCR or model calls. Synthetic results cannot establish independent civic accuracy or full acceptance. See [owned fixture results](docs/owned-hard-pages-fixtures.md) for the measured rotated-page failure, subsequent geometry repair and normalization policy. The Windows packager includes this command and corpus; the existing private archive predates document mode.

Siftwing is provisionally **AGPL-3.0-only**. Reused code retains its upstream license and attribution under `third-party/`; see [LICENSE](LICENSE).

Caller-schema page extraction now reuses Wigolo's deterministic extractor with local validation and exact retained-text bindings. Supply schema to document_extract (or the Python extract helper); unmatched fields remain withheld. An explicit frozen `routeId` can request missing-field model completion, with strict local validation, exact bindings and at most one format/type repair sharing the overall deadline. No route or model is selected automatically. One retained-source native CLI → HTTP → approved gateway check admitted a missing field with exact text bindings, one model call and no repair. This qualifies that execution boundary; model completion through the visible console, Python SDK and MCP remains source-wired but unobserved. See [schema extraction](docs/SCHEMA-EXTRACTION-MILESTONE.md) for controls, receipt and qualification limits.
