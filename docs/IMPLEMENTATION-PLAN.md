# Siftwing implementation plan

Version 1 · 11 October 2026 · Status: approved sequence, implementation in progress

Based on [Siftwing PRD v2](PRD.md) and the [source assessment](SOURCE-ASSESSMENT.md).

## 1. Intended result

Create **a new public Siftwing repository** and build a local research and Actor platform. Use Wagalo as the research foundation, selected Wigolo capabilities for discovery/extraction, and Crawlee Cloud for platform workflows and a container execution backend.

The first milestone is a real, controlled Actor run through the console, with persistent results, abort, timeout, restart, scheduling, webhook delivery, and an evidence import. Expand the product only after that vertical slice passes.

This document records the approved implementation sequence. The public repository now exists; native Actor checkpoint ed47049, research checkpoint e01e427 and model/SDK checkpoint 44350f8 have been published with selected, attributed source imports. Their component gates do not establish completion of the full product. The original acceptance ledger in REQUIREMENTS-STATUS.md remains authoritative; original source repositories and unrelated installed services are preserved.

Repository identity: **[`scottconverse/siftwing`](https://github.com/scottconverse/siftwing)**, public, with fresh history. Import selected Wagalo source with attribution; preserve its private history and unrelated material.

## 2. Architecture decisions

### ADR-001: shared application services and contracts

**Status:** Proposed. **Date:** 2026-10-11. **Decider:** Scott, with runtime choices validated by the first gate.

**Context:** Three foundations overlap in search, storage, execution, and scheduling. Separate implementations behind one interface would create conflicting ownership and inconsistent controls.

**Decision:** Use a TypeScript/Node monorepo. Put domain services and versioned schemas below HTTP, MCP, CLI, and console adapters. Reuse Wagalo selectively inside the research service. Native process and Crawlee Cloud execution are separate worker adapters with explicitly different capabilities.

**Options considered:** wrapping three unchanged servers is quicker initially but leaves multiple schedulers, caches, and job semantics; rewriting everything loses working component candidates; selective reuse behind shared services costs integration work but gives one product contract. Choose selective reuse.

**Consequences:** source imports need attribution, dependency reconciliation, and contract tests. Backend differences stay visible. Transport adapters cannot bypass validation, authorization, or job accounting.

### ADR-002: native desktop first; container backend separately gated

**Status:** Proposed. **Date:** 2026-10-11.

**Context:** The primary workstation is Windows. Crawlee Cloud's reviewed deployment assumes Docker and supporting services. Neither a native Actor runner nor a working container installation has been demonstrated here.

**Decision:** First prove a supervised native Node Actor using the official SDK and local storage. In parallel only when justified by implementation progress, adapt Crawlee Cloud as the container backend. Preserve its service/storage boundary instead of replacing its database and queue with SQLite during the first slice.

**Trade-off:** native execution avoids a mandatory container installation for basic use, but supports a narrower Actor/runtime set and is not a security sandbox. Container execution adds deployment burden and needs its own compatibility and isolation checks.

**Consequences:** expose a capabilities matrix. If the native SDK/storage route cannot pass the gate, document the failure and revise the runtime decision before expanding the implementation; do not substitute mock execution or quietly require a different deployment.

### ADR-003: agents are first-class operators

**Status:** Proposed. **Date:** 2026-10-11.

**Decision:** all supported product operations are callable through the application API. MCP and CLI provide equivalent operations subject to configured scopes and runtime capabilities. The console consumes those same services. Add this as a clarification to PRD R13 during the first implementation milestone.

**Consequences:** the agent surface includes Actor installation/version selection, Tasks, schedules, webhooks, collections, configuration references, and exports. File pickers are conveniences, not the only way to provide inputs. Large outputs use paging/artifact references; long work returns job handles.

## 3. Public repository bootstrap

Start a fresh repository with the PRD, this plan, architecture decisions, and a small executable vertical slice. Preserve source origin in an import manifest, not by importing private Git history.

Before the first public push:

1. Create a local staging checkout, independent of the three source snapshots.
2. Add license/attribution files and record exact upstream commits and imported paths.
3. Import only required code/assets. Exclude credentials, personal documents, runtime databases, sessions/cookies, private service endpoints, model caches, binaries not intended for distribution, and unrelated product code.
4. Inspect the complete staged tree and scan for secrets/private data. A scan supplements manual review of configuration, fixtures, and documentation.
5. Make public docs self-contained. Describe selected Wagalo origins without requiring readers to access a private repository. Publish only deliberately selected reusable source and sanitized fixtures.
6. Create the public GitHub repository under the agreed identity and push the reviewed initial commit. The public-repository request establishes the intended destination; publication is a recorded implementation step, not part of this planning-only deliverable.

Provisional application license: AGPL-3.0-only, retaining upstream license texts and notices. Track code and model/assets separately. Confirm the inventory for each import; do not treat choosing a top-level license as permission to erase original terms.

Suggested structure:

```text
siftwing/
  apps/
    service/                # HTTP API, orchestration, local service lifecycle
    console/                # one browser-based research/Actor console
    cli/                    # thin command adapter
    mcp/                    # stdio and supported HTTP MCP transports
  packages/
    contracts/              # schemas, errors, API/MCP capability definitions
    core/                   # domain services, jobs, events, authorization
    storage/                # migrations, artifact files, datasets, repositories
    research/               # adapted Wagalo core and planning policies
    discovery/              # selected Wagalo/Wigolo engines and ranking
    extraction/             # extraction interfaces and adapters
    evidence/               # acquisition, passages, claims, provenance imports
    models/                 # connection/model discovery and invocation receipts
    scheduler/              # Task schedules, watches, dispatch, outbox
    worker-native/          # supervised supported local Actor execution
    worker-container/       # Crawlee Cloud adapter and deployment integration
  workers/documents/        # isolated Python workers only where needed
  fixtures/actors/          # deterministic SDK Actor and lifecycle fixtures
  fixtures/sources/         # synthetic/reusable document and HTTP fixtures
  tests/                    # contract, integration, lifecycle, quality
  docs/                     # PRD, ADRs, setup, capabilities, compatibility
  scripts/                  # development, packaging, doctor, release checks
  third-party/              # notices and source-import inventory
```

This is a boundary map, not a requirement to create empty packages. Materialize a package when it has code and a clear responsibility. Select package-manager/framework versions after inspecting the imported dependencies; pin them in the repository lockfile and record supported Node/Windows versions.

## 4. Contracts before broad imports

Define schemas for Actor/version/build, Task, job/run, execution capability, run event, dataset/item, key-value record, request/lease, acquisition/artifact, passage, claim/support verdict, collection, schedule, webhook/event/delivery, connection/model, and invocation receipt.

Important invariants:

- Execution status and research completeness are independent.
- Each dispatch/run has a stable identity; every retry records its attempt and cause.
- Task edits create new input/version snapshots and cannot rewrite old run inputs.
- Terminal transitions require backend evidence. A late response cannot undo cancellation.
- Native processes are tracked by launch/run identity; PID alone is insufficient after restart because it can be reused.
- Original bytes, extracted text, excerpt windows, and support assessments are distinct artifacts/fields.
- Scheduling has one dispatch authority for each Task. Watches express observation/diff policy and consume scheduled jobs.
- Durable answer evidence is separate from disposable search cache.
- Secret references may be readable as metadata; secret values are not returned by ordinary list/status operations.

Use one migration chain per owned database, with upgrade/rollback tests and backup guidance. The container platform's own storage is accessed through its adapter; no cross-database transaction is assumed. Use durable commands/events and reconciliation for cross-service operations.

## 5. API, MCP, and CLI work plan

HTTP uses a versioned `/v1` surface and an OpenAPI document generated from shared schemas. MCP tools validate against those schemas and call the same domain services. CLI commands call the service or a clearly documented embedded mode with identical semantics. Specify supported MCP transports during bootstrap using the selected SDK's current documentation.

The following are planned operation groups, not implemented endpoints or final frozen tool names:

| Group | HTTP resource/action examples | MCP tool family examples |
|---|---|---|
| Discovery/documents | `POST /v1/search`, `/fetch`, `/extract`, `/research` | `siftwing_search`, `siftwing_fetch`, `siftwing_extract`, `siftwing_research` |
| Jobs | `GET /v1/jobs/{id}`, events/logs; control actions | `siftwing_jobs_list/get`, `siftwing_job_cancel/pause/resume` |
| Actors/builds | Actor registration, version listing, build creation/status, run submission | `siftwing_actors_list/get/register`, `siftwing_actor_build/run` |
| Tasks | Task create/get/update/list/run | `siftwing_tasks_list/get/create/update/run` |
| Results/storage | Dataset paging/export, key-value access, queue inspection/operations | `siftwing_dataset_*`, `siftwing_record_*`, `siftwing_queue_*` |
| Evidence/collections | Acquisition/passage lookup, collection/import/export/pin | `siftwing_evidence_*`, `siftwing_collection_*` |
| Scheduling/monitoring | Schedule/watch create/update/list/disable and observation history | `siftwing_schedule_*`, `siftwing_watch_*` |
| Webhooks | Create/update/list/disable, delivery history and retry | `siftwing_webhook_*` |
| Models/configuration | Connections, model discovery, capabilities, explicit configuration and test operations | `siftwing_connections_*`, `siftwing_models_list`, `siftwing_connection_test` |
| Diagnostics | Health/version/capabilities/doctor | `siftwing_health`, `siftwing_capabilities`, `siftwing_doctor` |

Enumerate individual tools in a checked-in capability manifest, not wildcard tools at runtime. Offer focused research and operator profiles plus capability discovery so clients can avoid a needlessly large tool list. Platform mutations require configured operator scopes; code execution uses its declared execution profile. Agents with the required configured scope can perform the operation without relying on a console-only approval mechanism.

All long-running operations return a job ID and status/event links. Define cursor paging, bounded responses, artifact downloads, validation errors, cancellation semantics, idempotency keys, version pinning, and streaming reconnection. Document at-least-once webhook delivery. Use loopback by default; remote operation is an explicit authenticated configuration.

**Parity test:** create a Task, run it, inspect evidence/results, configure/disable a schedule, and inspect/retry a webhook entirely through API and MCP without interacting with the console. Compare persisted outcomes against console actions. Test every operation group as it ships; do not claim whole-platform parity from a successful search call.

## 6. Milestones and reviewable exits

### M0 — repository and contract skeleton

Deliver: reviewed public-repo bootstrap, license/notices/import manifest, executable service/console/CLI/MCP skeleton, schema package, initial migrations, health/capabilities, and architecture decisions.

Checks: a clean checkout installs/builds; CI exercises schemas and migrations; service starts on Windows; console reads real health; CLI/MCP connect; no included private runtime state. A stub is acceptable for a not-yet-supported capability only when it returns a clear unavailable status and is not represented as working.

Exit: repository is reproducible and its narrow supported surface is accurate. Requirements: foundation for R01/R13/R14.

### M1 — native Actor, storage, and console slice

Deliver: pinned local Actor registration, validated input form, run submission, supervised worker, persistent run events/logs, dataset append/page/export, key-value output, and saved Tasks. Use official SDK local-storage behavior where possible rather than inventing an SDK clone.

Tests: deterministic HTTP fixture; successful Actor; invalid input; process launch failure; storage failure; duplicate submission with an idempotency key; restart after completion. Check output identity, persistence, and exact Actor/input/version snapshot.

Exit: real results can be operated from console and API/MCP. Requirements: R01/R06/R07/R08.

### M2 — lifecycle, schedules, webhook, evidence gate

Deliver: abort/timeout/process-tree containment; restart reconciliation; scheduler with timezone/overlap/missed-run rules; durable webhook outbox/retries; source artifact and passage import from Actor output.

Tests: all PRD section 8 scenarios, including child processes, restart during execution, late writes, a due schedule across restart, disabled schedule, failed webhook then retry, and offline passage resolution. Verify actual termination, not just a status update. Initial abort target is the PRD's 10 seconds for the controlled fixture.

Exit: publish a gate report with machine/runtime versions, observed behavior, failures, logs, and output hashes. Every first-gate check passes. Requirements: R04/R09/R10/R11/R15. **M1 plus M2 are the first engineering gate.**

### M3 — research/evidence integration

Deliver: adapted Wagalo search/fetch/research/job paths; engine outcome envelopes; raw/text artifact storage; source/extraction/window completeness fields; passages and pinned collections; offline paging/export; generic planner with specialty policies separated.

Import only modules needed for these contracts. Run compatibility fixtures around imported behavior. Reconcile database paths and native dependencies; do not copy the existing cache as the new product's storage schema.

Tests: dead engine with remaining results; redirects and disallowed destinations; blocked/shell content; long documents with relevant late passages; interrupted acquisition; immutable artifacts; cache eviction that leaves pinned citations intact; resumable research checkpoints.

Exit: collection works without synthesis; retained sources resolve offline and after restart. Requirements: R02/R03/R04/R05/R13/R15/R18/R21.

### M4 — model picker and evidence-bearing synthesis

Deliver: connection adapters, discovery/capability caching, truthful model/effort picker, explicit connection tests, per-call receipts, ranked full-document passage selection, claim-to-passage references, support/contradiction/uncertainty representation.

Start with installed local documented HTTP routes; add remote API routes when actual credentials exist. Keep provider APIs and authenticated coding-CLI adapters distinct. Verify current official interfaces before implementing; the plan does not assume subscription access creates a generic API.

Tests: successful generation; offline model server; selected model missing; unsupported effort; credential failure; cancellation; unsupported citations; contradiction and unsupported critical-value fixtures. Record requested/actual/unknown routing fields accurately. Do not automatically load, unload, or switch the owner's resident models.

Exit: model-free collection and configured synthesis both work; picker claims match end-to-end evidence. Requirements: R04/R12/R22/R23.

### M5 — selected Wigolo capabilities and document quality

Deliver: measured engine/extractor additions, bounded crawling, tables/schema extraction, changes/diffs, CPU document/OCR workers, and optional stronger document routes justified by evaluation.

Compare candidate modules against the pinned Wagalo baseline using fixed fixtures before replacing existing paths. Propagate true cancellation through imported adapters; retain late-write rules. Preserve provenance for extracted structured values.

Tests: frozen discovery/reading/OCR corpus and independent holdout, noisy/scanned/table fixtures, schema failures, download limits, worker crashes, watched source changes, and missed-observation intervals.

Exit: report per-capability improvement or unique coverage without claiming an unmeasured overall winner. Requirements: R03/R16/R17/R18/R21/R23.

### M6 — container backend and personal platform completion

Deliver: adapted Crawlee Cloud service/worker integration, pinned builds, runtime capabilities, container run identity mapping, persistent storage and queue operations, webhook/schedule dispatch ownership, and API compatibility matrix.

Retain the platform's supporting services through an explicit deployment profile. Use generated deployment credentials and scoped mounts/binds. Import console components only after they operate against Siftwing's contracts. Document supported official SDK operations and Actor runtimes; do not imply compatibility with every hosted marketplace Actor.

Tests: repeat the Actor gate for the container backend; build failure; unavailable worker; reconnection/reconciliation; leases/retries; persistent storage; resource limits; representative supported official Actors. Add Python Actor support only with separate fixtures and declared capability.

Exit: P1 platform workflows pass and native/container distinctions are documented. Requirements: R06/R07/R19/R20, expanded R09/R10/R11/R13.

### M7 — Windows packaging and release qualification

Packaging/doctor work begins in M0; this milestone qualifies distribution.

Deliver: install/update/rollback/uninstall; isolated dependencies/data; connection setup; doctor diagnostics; API/MCP reference; clean-checkout instructions; release artifacts and hashes; third-party inventory; compatibility and test reports.

Tests: clean supported Windows environment, upgrade migration, rollback policy, offline evidence, restart/service lifecycle, missing model/runtime dependencies, preserved existing AI environments, API/MCP platform parity, and frozen research-quality gates.

Exit: the P0 checklist passes and remaining P1/P2 work is explicitly listed. Publish only claims supported by the release report. No phase name or version number alone establishes completeness.

## 7. Test strategy and evidence

Use unit tests for genuinely consequential pure behavior: state transitions, schema validation, pagination/cursor boundaries, retry/lease logic, evidence hashes, and scheduling policy. Use integration tests for storage/migrations/service adapters, and process-level tests for lifecycle. Reserve a small console end-to-end suite for the actual user workflow.

Keep network fixtures deterministic for lifecycle; live web tests are separately labeled and cannot establish historical recall. Keep synthesis fixtures deterministic for contract checking and use annotated evaluation for semantic support. Provider-dependent live tests are conditional and report skipped/unavailable honestly.

Each milestone report records tested commit, environment, commands, results, failures/skips, capability scope, and relevant artifacts. CI passing is one evidence tier; observed Windows operation and actual provider calls are separate tiers. Do not include secrets, personal source material, or private endpoint details in public evidence.

## 8. Dependency order and release scope

Critical path: **M0 → M1 → M2 → M3 → M4 → P0 portions of M5 → M7 release qualification**. M5's CPU document/OCR baseline and P0 quality checks are required before the usable release; its additional engines, advanced extraction, and watches are P1 extensions. M6 extends the container/platform branch after shared contracts and the first gate stabilize. M7 checks the accumulated product; it is not a substitute for milestone verification.

An early developer preview may expose M1/M2 capabilities with clearly declared limits. The first usable research release requires all P0 acceptance criteria; P1 platform completion follows the PRD. No dates are promised from source inventories. After M2, estimate remaining work from actual import complexity, native dependency issues, and failed/passed contracts.

Before claiming “working personal Apify installation,” require the real Actor gate and the documented platform subset. Before claiming “Siftwing research product,” require the evidence, document, model-optional, and interface gates as well.

## 9. First implementation work packet

The first coding task should contain exactly this scope:

1. Initialize the reviewed fresh public repository and documentation/attribution baseline.
2. Define Actor, Task, job/event, storage result, and capability schemas plus migrations.
3. Build service/console/CLI/MCP connectivity around those schemas.
4. Implement one supervised native Node SDK Actor and persistent dataset/key-value results.
5. Add abort/timeout/restart, saved-Task schedule, webhook outbox, and a narrow provenance import.
6. Run and report the complete first engineering gate on Windows.

Do not begin with every Wigolo engine, an elaborate model router, a redesigned research interface, or wholesale repository merges. Those do not retire the primary execution/persistence risk. The first reviewable outcome is a small real platform slice and its evidence report.
