# Siftwing: personal research and automation platform

Product requirements draft v2 · 11 October 2026 · For Scott Converse

**Recommendation:** build Siftwing around Wagalo’s retained-evidence research core, selectively integrate Wigolo’s discovery and extraction capabilities, and adapt Crawlee Cloud’s Actor and console workflows. Create one coherent product rather than packaging three independent applications behind a launcher.

Siftwing should let Scott ask a question, inspect the sources behind the answer, turn useful collection work into a reusable Actor, and schedule that Actor to keep a dataset or research collection current. It should run locally, retain its work, and expose the same capabilities to a person in the console and to an AI through documented tools.

This is a proposed product, **not a verified working installation**. Repository code and documentation were inspected; no platform was built or run during this assessment. The attached Siftwing v1.1 specification supplies selected quality and operating requirements, but does not determine the architecture or release scope here.

## 1. What the product solves

Today, research assistants, web collectors, and automation consoles each solve part of the problem. An assistant can discover a useful source but lose its evidence after the conversation. A scraper can produce rows without retaining enough provenance to justify an answer. A platform can schedule jobs but offer little help deciding whether a source supports a claim.

Siftwing joins these workflows:

1. Discover and read sources without depending on a particular AI vendor.
2. Preserve source material, passages, extraction details, and run history.
3. Produce answers whose supporting evidence can be inspected later.
4. Package repeatable collection work as Actors with defined inputs and outputs.
5. Run, stop, retry, schedule, and observe those Actors from a local console.
6. Reuse results across research sessions and detect changes over time.

The primary user is Scott, operating a personal workstation and local AI services. The second user is an authorized assistant acting through CLI, HTTP, or MCP. A server or worker on another machine is a later deployment option; the product does not require public hosting.

## 2. Product shape

**A local research desk with an Actor workbench.** The console has six main areas: Research, Actors, Runs, Collections, Schedules, and Connections. Evidence is available from every result, rather than being a separate technical subsystem the user must understand.

### Research workflow

Scott enters a question, chooses a connection/model when synthesis is wanted, and sets a time or collection budget. Siftwing discovers sources, records engine failures, acquires documents, and selects passages across the retained document. It presents an answer or evidence brief alongside citations, unresolved questions, and contradictions. Scott can inspect the original acquisition, extracted text, PDF page, and cited passage; export the research; or run it again against fresh sources.

Search, fetching, extraction, and evidence inspection remain usable without a text-generation model. A missing model prevents synthesis, not collection.

### Actor workflow

Scott chooses or creates an Actor, sees its input form, selects a pinned version, and runs it. The console shows its execution, logs, resource limits, results, and errors. Scott can save the inputs as a Task, rerun the Task, attach a schedule, or configure a webhook. Dataset rows link to evidence when the Actor provides verifiable source material.

An Actor is a reusable program with an input schema, a version/build identity, execution requirements, and declared output contracts. An ad hoc research run is a job; it becomes an Actor only through an explicit packaging step. Arbitrary generated scripts are never silently promoted to trusted Actors.

### Change workflow

Scott chooses a document, collection, Task, or research question to monitor. Scheduled checks retain the observations and compare them. Changes link to before/after evidence. A missed interval is visible; the product does not imply it observed every intermediate change during downtime.

## 3. Goals and boundaries

| Goal | What success looks like |
|---|---|
| Useful personal Apify-style workflows | Actors, versions/builds, saved Tasks, runs, logs, datasets, key-value records, request queues, schedules, and webhook delivery can be operated together. |
| Evidence that survives the conversation | An exported answer resolves its citations from retained material with the network disconnected. |
| Reliable user control | Abort, timeout, restart, and retry have defined effects on actual workers and persisted state. |
| Local independence | Core discovery and collection require no paid account; AI synthesis and external search providers are optional. |
| Model choice without vendor coupling | The picker accurately represents configured connections and available models; each invocation records its actual route. |
| Repeatable, inspectable research | A run exposes sources considered, failures, budgets, evidence selected, and unanswered requirements. |

Non-goals for the first release: reproducing Apify’s entire commercial marketplace, billing, public multi-tenant hosting, enterprise RBAC, a browser IDE, or every proprietary Actor; general desktop control; autonomous publishing or messaging; defeating access restrictions; guaranteeing comprehensive discovery of the whole web; or asserting that a valid citation proves a claim true.

Personal platform functionality remains the destination. Commercial service parity is not the definition of completion.

## 4. What each foundation contributes

The assessment is pinned to these source snapshots, accessed 11 October 2026:

| Foundation | Reuse priority | Concrete contribution | What must change or be proven |
|---|---|---|---|
| [Wagalo](https://github.com/scottconverse/wagalo/tree/3e69fe8e9cd51acb47e88906526e7b783fa2fe51), private, v0.4.0 | Primary research foundation | Retained evidence, fetch envelopes, offline paging, durable jobs, pause/resume/cancel, watches, source registry, research desk, daemon/MCP contracts, Windows packaging work. | Generalize specialty planning; distinguish source completeness from response truncation; strengthen raw acquisition retention, exact claim support, model routing, and lifecycle verification. |
| [Wigolo](https://github.com/KnockOutEZ/wigolo/tree/da59eee72ee5e6c6a79a290e9c0f6d3720588711), v0.2.1 | Selective modules and workflow reuse | Broader discovery verticals, search fusion and recovery, extraction interfaces, research/crawl/extract/diff workflows, plugin patterns, CLI/REST/MCP consistency. | Compare overlapping modules on fixtures before replacement; propagate hard cancellation; unify caches and evidence; avoid treating relevance scores as factual confidence. |
| [Crawlee Cloud](https://github.com/crawlee-cloud/crawlee-cloud/tree/4b2ede3657ead4f62b1cda5c90fbcd81583bb7ad), v1.6.0 | Platform workbench and execution-service foundation | Actor registry, builds, runs/logs, datasets, key-value stores, queues, schedules, webhooks, worker concepts, CLI and dashboard. | Prove the target runtime; add saved Tasks where needed; reconcile identities and lifecycles; adapt console and storage boundaries; establish the supported Apify compatibility subset. |

Wagalo is the starting point because evidence retention, durable research work, and a Windows desk are central to this product. This is a source-based architectural recommendation, **not a comparative performance finding**. No current benchmark establishes that its search or extraction is better than Wigolo’s.

Wagalo’s NOTICE describes an independent implementation, not a Wigolo fork. The plan therefore assumes deliberate integration, including dependency and schema reconciliation, rather than an easy merge of related codebases.

Official Apify SDK/Crawlee components and suitable official Actor examples should be reused where they satisfy these contracts. Do not recreate their crawler internals just to rename them. [Official Actor scraper sources](https://github.com/apify/actor-scraper/tree/69ae52e0eee1cd1894bc6f5589281da1c814af50) provide useful integration fixtures; their presence does not establish compatibility with every Apify Actor.

## 5. Architecture decision

Use a **TypeScript/Node application core**, based on the reviewed Wagalo code, with a local browser-based console and a background service. Integrate selected Wigolo engines/extractors behind Siftwing interfaces. Use isolated Python document workers where an OCR/document library requires them; do not rebuild the whole research application in Python solely because the older specification proposed it.

Preserve and adapt Crawlee Cloud’s platform service for container workers instead of casually rewriting its PostgreSQL/Redis/object-store assumptions into SQLite. Establish a native Windows process worker as a separately tested capability for supported Node Actors. Neither backend is considered delivered until its gate passes.

```mermaid
flowchart TD
    UI[Local console] --> API[Siftwing API and job coordinator]
    CLI[CLI / MCP clients] --> API
    API --> R[Research engine: Wagalo core + selected Wigolo modules]
    API --> N[Native process worker: supported local Actors]
    API --> C[Adapted Crawlee Cloud service: container Actors]
    R --> E[Evidence ledger and content storage]
    N --> D[Datasets / records / queues]
    C --> D
    D --> I[Provenance import and validation]
    I --> E
    R --> M[Model connection adapters]
```

The canonical job coordinator owns Siftwing job IDs, requested operations, event history, and user controls. Each execution backend owns its actual worker state. Adapters translate and reconcile that state into the canonical record; they do not maintain a second independently actionable schedule or contradictory terminal status. Persist backend identifiers and reconciliation events.

The desktop deployment uses a transactional local database and content-addressed files for research metadata, evidence, and coordination. Container deployment retains the platform service’s database, queue, and object storage. These are distinct storage responsibilities with explicit APIs, not competing research caches. A migration/import layer is required; three incompatible SQLite caches must not be concatenated.

On the inspected workstation, Docker was not found in the bounded installation checks, and the WSL status check reported that WSL2 could not start because virtualization was unavailable. This is observed setup evidence, not a complete virtualization diagnosis. It makes a native-worker proof especially important. Installing or changing system virtualization is outside this PRD-writing task.

### Execution profiles

- **Research:** source discovery/read/extract only, bounded network and document workers.
- **Trusted native Actor:** explicitly selected local code running with the declared Windows-user capabilities. Process supervision is not a security sandbox.
- **Container Actor:** declared runtime/image/resources and configured mounts/network; isolation depends on the verified deployment.
- **Authenticated source access:** separately configured sessions and explicit scope, not inherited from all browser activity.

Surface these choices at Actor installation/configuration. Keep normal research flows simple; do not expose implementation details unless they affect a meaningful choice.

## 6. Core contracts

### Job and outcome

Execution state and research outcome are different fields. A successfully executed research job may produce a partial answer.

Execution states: `QUEUED`, `RUNNING`, `PAUSE_REQUESTED`, `PAUSED`, `CANCEL_REQUESTED`, `CANCELLED`, `SUCCEEDED`, `FAILED`, `TIMED_OUT`, and `INTERRUPTED`. Events carry sequence numbers, timestamps, backend identity, and reasons. A terminal run cannot silently become running again.

Research outcomes: `COMPLETE`, `PARTIAL`, `FAILED`. Complete means the declared research requirements were addressed within the chosen scope; it does not mean all relevant facts on the internet were found. Requirements can be supported, contradicted, unresolved, or not established.

Pause applies only to jobs with resumable checkpoints. Generic Actors may support abort and rerun without supporting pause. The console reports the actual capability rather than offering a button with weaker semantics.

### Evidence

Each acquisition records original/final URL or local origin, retrieval time, available publication/event dates, request/result metadata, content type, acquisition method, and failure warnings. Preserve original bytes where available, extracted text, and separate hashes for both; version extraction and OCR settings. Store locator information such as text offsets, PDF pages, and available bounding boxes.

Separate four things: whether acquisition succeeded, whether the source was fully extracted, which excerpt was returned, and whether the source supports the cited claim. Paging an otherwise complete document does not make the source incomplete. A shell/challenge page does not become full evidence because its response was untruncated.

Answer claims refer to specific retained passages. Citation existence and quote matching are deterministic checks; claim support is an additional assessment with its own verdict and uncertainty. Entity, date, quantity, scope, modality, allegation, and final disposition matter. Preserve contrary evidence and abstain when a material claim is unsupported.

Actor rows without source evidence are valid dataset outputs, but are not automatically citable research evidence. Provenance import validates their references and acquisition material before exposing them as supported sources.

### Retention

Separate disposable search cache, run retention, and durable evidence collections. Pinned research/exported evidence is not subject to an ordinary cache TTL. Show retention policy and storage consumption. Removal must identify dependent answers, exports, or collections; never let a background cache eviction quietly break citations.

### Model connection

A connection declares transport, endpoint/auth reference, supported capabilities, and model discovery method. The picker is connection → actual model → supported effort when available. Do not invent equivalent effort settings across providers. A model list is not a proof of a successful generation.

Per-call receipts record requested and actual route/model/effort when reported, timestamps, usage when reported, duration, errors, and the evidence supplied. Unknown values stay unknown. Keep synthesis input bounded through ranked passage selection and coverage accounting; do not silently substitute only the beginning of each document.

## 7. Requirements and acceptance criteria

P0 is required for the first usable release. P1 completes the personal platform and strengthens research. P2 is optional expansion after the core works.

| ID | Priority | Requirement | Acceptance criteria |
|---|---|---|---|
| R01 | P0 | One local console and API | Research and Actor runs share navigation and run history. Opening a run resolves persisted inputs, events, logs, outputs, and evidence after a service restart. |
| R02 | P0 | Multi-engine discovery | Reuse a tested selection of existing engines. Show per-engine success/error/timeout/skipped, query, retrieval time, and coverage warnings. A dead engine does not erase successful results. Engine policy and opt-in providers are explicit. |
| R03 | P0 | Public-web and document acquisition | Support HTML, text PDFs, scanned PDFs/images, and approved local imports. Preserve originals and extraction/OCR artifacts. Shell, blocked, corrupt, or partially extracted content is identified and cannot silently pass as full text. |
| R04 | P0 | Persistent evidence and citations | Every factual claim in a generated answer has passage references or is explicitly unsupported. Offline inspection resolves the references. Mutation of an artifact is detectable by its hash. |
| R05 | P0 | Durable research jobs | Budgets, requirement progress, failures, and selected evidence persist. Pause/resume at defined checkpoints does not duplicate acquisitions. Cancel and timeout stop launching work and terminate owned workers within the declared deadline. |
| R06 | P0 | Actor registry and versions | Install an explicitly chosen local/official fixture; pin its source/build identity, input schema, runtime profile, and provenance. A run can be traced to exactly that version. No automatic claim of whole-store compatibility. |
| R07 | P0 | Real Actor execution and storage | Through the console, execute an Actor that consumes input and produces persistent dataset items and a key-value result. Dataset paging/export and rerun work after restart. Native and container backends receive separate test reports. |
| R08 | P0 | Saved Tasks and repeat runs | Save validated Actor/version/input/limits as a Task; run it again without re-entering input. Editing a Task does not mutate prior runs. Pin versions by default. |
| R09 | P0 | Schedules | A saved Task runs on a chosen schedule with timezone, overlap rule, next-run time, and explicit missed-run policy. Restart reconciles due work without unintended duplicate execution. Disable stops future dispatch. |
| R10 | P0 | Webhooks | Configure event and destination; retain payload, delivery attempt, status, and retry history. Use event IDs and a documented at-least-once contract. Redelivery preserves the event ID; secrets are redacted. |
| R11 | P0 | Real execution controls | Slow and child-process Actors pass abort and timeout tests. Restart produces a defined interrupted/reconciled state. Late outputs from a cancelled generation cannot be presented as its successful final result. |
| R12 | P0 | Model picker and optional synthesis | Prove one local documented HTTP adapter and one available remote adapter end to end when credentials exist. Unavailable connections show their reason. Research collection works with synthesis disabled. |
| R13 | P0 | CLI, HTTP, MCP | Search, fetch/extract, research, run status/control, evidence paging, Actor run, and result export share versioned contracts. MCP scope cannot exceed its configured service profile. HTTP binds to loopback by default and authenticates privileged operations. |
| R14 | P0 | Windows install and repair | Isolated application/dependency paths, documented data directory, doctor, upgrade/rollback, and uninstall preserving user data by default. Preserve existing AI services and CUDA/ROCm environments. First-run collection succeeds on a clean supported Windows setup. |
| R15 | P0 | Network and resource policy | Source fetches validate destinations, redirects, and browser subresources against the chosen policy; block unintended private-network access in public research. Trusted model endpoints use a separate explicit allowlist. Enforce time, bytes, request, concurrency, and worker limits. |
| R16 | P1 | Crawl and structured extraction | Bounded multi-page collection, tables, metadata/JSON-LD, and JSON-schema output reuse existing capable modules. Extracted values retain source locators; invalid schema output is an error or partial result, not a valid record. |
| R17 | P1 | Watches and diffs | Monitor sources, collections, or Tasks; retain before/after evidence and meaningful diffs. Distinguish observed change from interpreted significance. Downtime gaps and initial baselines are explicit. |
| R18 | P1 | Search within retained collections | Keyword retrieval always works. Enable embeddings/reranking only after a measured improvement and recorded resource cost. Search coverage extends beyond document prefixes. |
| R19 | P1 | Full personal platform storage controls | Named datasets, key-value stores, and request queues have inspectable records, retention/export, retry/lease behavior, and scoped access. Actor append/checkpoint behavior is tested under retries. |
| R20 | P1 | Actor build and import workflows | Build from declared sources using supported runtimes; show build logs, failure, dependency identities, and resulting artifact. Import existing inputs/results through explicit format adapters. |
| R21 | P1 | Specialty research packs | Legal/civic/document packs define source types, requirements, and planning policies. A generic question is not forced through legal tracks or regex-based authority assumptions. |
| R22 | P1 | More AI connections | Ollama and LM Studio via their documented serving APIs; Claude/OpenAI APIs via explicit credentials; authenticated coding CLIs only through separately documented adapters. Subscription sign-in is not represented as an API key. |
| R23 | P1 | Hardware-aware OCR/model operation | CPU OCR baseline; optional stronger workers pass hardware/backend preflight. Model-server residency remains under owner control. Jobs report unavailable routes without automatically swapping loaded models. |
| R24 | P2 | Worker expansion | Explicitly configured additional machines/container workers, health, routing, and resource accounting. Local evidence remains usable when a worker is unavailable. |
| R25 | P2 | Authoring conveniences | Templates, input-schema editor, assisted Actor creation, and richer diagnostics after execution and evidence contracts are stable. |

Provider adapters in this table are proposed integrations, not assertions that every reviewed repository already supports them. Before implementation, check current official provider documentation and exact installed versions. A ChatGPT/Codex or Claude desktop subscription must not be assumed to supply a generic text-generation HTTP API.

## 8. The first engineering gate

Before broad integration, implement one narrow vertical slice. **A real Actor must run from the local Siftwing console and retain real results.** Passing a unit test, discovering a route, or displaying a mock run is insufficient.

Use a pinned official SDK Actor fixture plus a deterministic local HTTP fixture. Give the Actor an input schema; make it fetch fixture pages, append dataset items, save a key-value summary, log progress, and optionally spawn a child process for lifecycle testing. Use a controlled receiver for webhooks. Do not depend on a changing public website to prove lifecycle behavior.

| Check | Required evidence |
|---|---|
| Normal run | Console input → actual process → stored dataset and key-value output → export. Record runtime, Actor revision, backend, logs, and output hashes. |
| Abort | Abort a slow run with an owned child process. Verify process-tree termination, terminal status, no new output after acknowledgement, and retained partial outputs clearly labeled. Initial target: finish cancellation within 10 seconds on the fixture, or fail the gate with the measured reason. |
| Timeout | A deliberately overlong run stops at its configured limit within the declared enforcement tolerance. Worker and coordinator agree on timeout, not success. |
| Restart | Restart the service during execution and after completion. Completed outputs remain; interrupted work is reconciled or resumed only under a documented safe rule. No silent duplicate append. |
| Schedule | Dispatch the saved Task, restart around a due time, test overlap, and disable it. Record time-zone behavior and missed-run handling. |
| Webhook | Deliver success/failure/abort events to the controlled receiver; induce a delivery failure and observe retry with the same event identity. |
| Evidence bridge | Import fixture source material from an Actor result, then resolve a passage offline from the research console. |

All checks must be observed end to end. Keep a test report and artifacts. Failure means the selected runtime is still a candidate. A working native Node Actor does not certify Docker Actors, Python Actors, or full Apify API compatibility; those receive their own gates.

This gate intentionally includes schedules and webhooks early. They expose persistence and identity defects that a happy-path scraper demonstration misses.

## 9. Research quality gate

Retain the older spec’s insistence on evidence-grounded evaluation. Build at least 20 representative questions, including Longmont/civic research, general discovery, late-document answers, competing entities, dates, and contradictory sources. Include separately annotated HTML, digital PDFs, scanned pages, tables, rotated/noisy pages, and blocked/shell responses. Freeze expected primary sources and scoring rules before tuning; reserve a holdout set.

Measure discovery recall at a fixed result count, accessible-source coverage, extraction coverage, citation integrity, semantic support, contradictions handled, and critical OCR values correct or withheld. Report unavailable sources separately from discovery misses. Search relevance is not a truth score.

Initial release targets:

- 100% of exported citation references resolve to retained passages in the test suite.
- No hash mismatch accepted and no known blocked/shell fixture mislabeled as full evidence.
- No unsupported critical entity/date/amount promoted into a factual answer in the annotated release fixtures.
- All lifecycle scenarios in the first gate pass; no process leaks observed in repeated fixture runs.
- Comparative discovery and extraction results are published against the pinned Wagalo and Wigolo baselines before claiming an improvement. Set performance/recall thresholds from the baseline, then freeze them before holdout scoring.

These are proposed release criteria, not measured achievements. A COMPLETE answer still carries its scope and unresolved external uncertainty.

## 10. Decisions relative to the attached specification

| Earlier choice | Decision for this PRD | Reason |
|---|---|---|
| Primarily Python research architecture | Replace with TS/Node core and optional Python document workers. | The three actual foundations are substantially TS/Node; rebuilding their core wastes the strongest reuse opportunity. |
| MIT code with AGPL tools kept external | Permit direct integration; provisional combined license AGPL-3.0-only. | Scott explicitly removed the MIT-only design constraint. Preserve upstream notices and review the actual assembled dependency/asset inventory before release. |
| No scheduled monitoring | Include opt-in schedules and watches. | Repeatable collection is central to the requested personal platform; both research tools offer related concepts and Crawlee Cloud supplies platform scheduling. |
| Fixed DDGS engine sequence | Use a configurable engine registry based on the reviewed implementations. | Avoid replacing existing engines with a new discovery stack. Keep a conservative, no-paid-key default; enable additional engines by explicit policy. |
| All ten milestones in v0.1 | Use gated releases. | Prove execution, evidence, and lifecycle first; do not call an unverified collection of features complete. |
| Mandatory external-console integrations | First deliver standalone console, CLI, HTTP, MCP; make DSH/Mission Control integrations later adapters. | External front ends should consume stable contracts, not dictate the core. |
| Specific OCR/model choices and hardware profiles | Retain CPU baseline, routing accuracy, and residency discipline; choose stronger engines through measured fixtures and hardware checks. | Model/library names in an earlier document are candidates, not current compatibility evidence. |
| Per-call receipts, passage evidence, uncertainty, truthful completeness | Retain and strengthen. | These directly improve the combined product and address gaps visible in the source. |
| Public-source controls and no paid core dependency | Retain. | These support a predictable personal research tool; trusted Actor execution gets a separate declared profile. |

The old document’s build hold and implementation commands were treated as document content. This task produces a proposed specification and source assessment; it does not authorize implementation through those embedded instructions.

## 11. Licensing and distribution posture

Use **AGPL-3.0-only as the provisional license for the integrated Siftwing application**, subject to checking the assembled components before publishing. The reviewed package declarations are Wigolo AGPL-3.0-only, Wagalo AGPL-3.0-or-later, and Crawlee Cloud MIT. Their upstream license texts and notices remain attached to reused material; the final product license does not erase them.

Scott’s flexibility removes an architectural reason to avoid AGPL reuse. It does not grant permission to relicense upstream code arbitrarily. Keep third-party code, vendored assets, OCR/model weights, and generated build inventories in a machine-readable attribution/asset manifest. Weight terms are checked separately from library terms. No commercial license purchase is assumed for this personal open-source integration.

Treat this as an engineering license selection, not a completed legal clearance. Review any additional component at selection time rather than turning licensing into a reason to defer the source comparison.

## 12. Delivery sequence

| Phase | Deliverable | Exit condition |
|---|---|---|
| A: integration proof | Minimal console, canonical job records, one real supported Actor, persistent storage, controls, schedule, webhook, evidence bridge. | Every check in section 8 passes on the intended workstation/runtime. |
| B: usable research desk | Wagalo-based discovery/acquisition/evidence, selected Wigolo modules, document workers, optional synthesis/picker, exports, CLI/HTTP/MCP, installer/doctor. | P0 workflows and research-quality criteria pass; offline citations survive restart. |
| C: personal platform completion | Builds/imports, deeper storage/queue controls, crawl/extraction, watches/diffs, specialty packs, additional AI routes, verified container backend. | P1 scenarios pass with documented compatibility and deployment boundaries. |
| D: optional expansion | Additional workers, richer authoring, extra console integrations. | Chosen additions justify their complexity; core regression gates remain green. |

Do not estimate delivery dates from repository feature lists. Phase A establishes the integration cost; then estimate the remaining work using measured defects and retained/replaced module counts.

## 13. Risks and how to retire them

| Risk | Concrete response |
|---|---|
| Three lifecycles and storage models disagree | Establish canonical contracts first, use backend adapters, and test restart/cancel before importing more features. |
| Native Windows cannot run the chosen Actor runtime reliably | Prove the native worker during Phase A. If it fails, record the cause and make the runtime/deployment decision explicit before expanding the build. |
| Reuse breaks on dependency versions/native packages | Inventory Node/native/ONNX/browser dependencies; isolate workers and asset directories; test a clean install instead of trusting the development machine. |
| Existing search heuristics overfit legal/brand questions | Compare general and specialty fixtures; move specialty policies out of the universal planner. |
| Valid citations hide weak answers | Require exact passage references, separate support verdicts, and deliberate unsupported/contradictory fixtures. |
| Soft deadlines leave work active | Propagate cancellation through adapters; gate late writes; measure process/request cleanup. |
| Actor output pollutes evidence | Validate provenance at import; keep uncited dataset output visibly distinct. |
| Durable evidence grows without limit | Explicit retention classes, pinned collections, usage reporting, and dependency-aware cleanup. |

## 14. Decisions still requiring engineering evidence

These are proof questions, not requests for Scott to restate the product scope:

1. Which native Actor execution adapter can satisfy the first gate on the intended Windows host?
2. Which overlapping Wigolo engines/extractors outperform or extend Wagalo on the frozen fixture set?
3. Which Crawlee Cloud API endpoints can be preserved faithfully, and which need Siftwing-specific semantics?
4. Which checkpoint/retry operations are idempotent for each execution backend and storage adapter?
5. Which OCR pipeline improves critical-value accuracy at acceptable resource cost on each machine?
6. Which documented AI routes are available with the owner’s actual installed services and authentication?

The product direction is sufficiently defined to begin Phase A once implementation is authorized. Its first deliverable is a verified execution-and-evidence slice, not another broad feature inventory.

See [the companion source assessment](SOURCE-ASSESSMENT.md) for the code-level observations behind these decisions.
