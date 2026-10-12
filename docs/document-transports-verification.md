# Retained-source CPU document job transports

Implemented detached document jobs through the existing authenticated HTTP dispatcher, CLI proxy and real SDK MCP adapter. Job rows use the shared Platform SQLite run history; result ledgers use its existing run key/value storage. There is no new job database. This slice connects the existing document worker but does **not** establish new OCR accuracy or runtime proof.

## Public contracts

Canonical HTTP/CLI operations:

* `document_catalog {}` — configured CPU baseline, without model loading.
* `document_create {evidenceId, ocr?, maxPages?, timeoutSecs?}` — detached durable run handle, `kind:"document"`. Only an existing retained PDF original is accepted. No local paths, raw uploads, engine selection or new acquisition path.
* `document_list {}` and `document_get {runId}` — shared history, execution status, outcome, source identity, page progress and errors.
* `document_cancel {runId}` — cancellation followed by worker settlement before returning terminal status.
* `document_result {runId}` — retained output and every-page ledger offline after successful execution; unavailable results produce an explicit error.
* `document_page {runId,page}` — retained page classification/outcome, separate source passages and original evidence identity. Passage offsets address `document_result.text` in JavaScript UTF-16 units; they are not offsets into the concatenated page excerpt.

All are dispatched through `POST /v1/tools/<operation>`, with Bearer authentication, strict input validation and the existing Host/Origin protection. Creation returns HTTP 200 with the durable handle immediately; it does not wait for extraction. Detached work is not cancelled when the creation request disconnects. Existing `runs_list`, `run_get` and `run_abort` use the same history/identity; document `run_abort` awaits document cancellation rather than invoking Actor process handling.

MCP advertises `siftwing_document_create`, `siftwing_document_get`, `siftwing_document_cancel`, `siftwing_document_result`, `siftwing_document_page`, `siftwing_document_list` and `siftwing_document_catalog`. The existing public `siftwing_job_status`/`siftwing_cancel` aliases also operate on document jobs. CLI uses the canonical spelling and the same authenticated server.

The server creates one CPU document worker slot during the current game constraint. It performs no model download/import/load during service creation. The detached timeout and worker timeout remain bounded. Page progress persists in the shared run row. Mechanical execution is `SUCCEEDED` with a distinct content outcome, including `PARTIAL`/`FAILED`; SUCCEEDED does not establish factual support. An output claiming COMPLETE is downgraded when its ledger has missing, duplicate, invalid, failed, uncertain or skipped pages. Embedded/OCR/interpretation remain separate and unreviewed OCR retains its unsupported-fact flag.

Shutdown stops newly owned document jobs and awaits their workers before closing owned document service, evidence or platform storage. Injected raw document services are not closed on the caller's behalf; prior `platform.documents`/`documentJobs` handles are restored. Service close is idempotent. The main server continues to close the HTTP service before Platform DB shutdown. A crashed RUNNING document row follows Platform's interrupted-work failure rule and requires an explicit new job; no implicit document-to-Actor dispatch or automatic inference replay occurs.

## Source reuse

`packages/documents/jobs.ts` is glue over the existing Platform `save/getRun/listRuns` and run storage, reusing the native document boundary rather than adding another worker backend. Platform already adapts Crawlee Cloud Actor/run route concepts. The document worker adapts Wagalo's bounded settlement and rendering limits; existing HTTP/CLI/MCP transport patterns and their attribution remain intact. No broker/research/discovery operation was removed or renamed by this slice.

## RED before implementation

Command: `node --test tests/document-transports.test.mjs`.

The sandbox attempt could not connect to its own temporary loopback server: `connect EACCES 127.0.0.1` on ports 54478, 54480 and 54482; tests 3/pass 0/fail 3/cancelled 0/skipped 0/todo 0, duration 1284.8991 ms. This was infrastructure failure, not behavioral RED. Retried the same command through authorized native execution before implementing operations.

Native behavioral RED: tests 3/pass 0/fail 3/cancelled 0/skipped 0/todo 0, duration 907.3723 ms. Full assertion errors:

```text
HTTP detached documents use shared run history and retain partial all-page ledger offline (352.2307ms)
AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
404 !== 200
    at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/document-transports.test.mjs:17:230)
    at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
    at async Test.run (node:internal/test_runner/test:1409:7)
    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)
generatedMessage: true; code: ERR_ASSERTION; actual: 404; expected: 200; operator: strictEqual; diff: simple

MCP document jobs cancel physical fixture work before terminal status and CLI shares retained ledger (63.9934ms)
AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:
  assert.ok(listed.tools.some(tool=>tool.name==='siftwing_document_create'||tool.name==='document_create'))
    at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/document-transports.test.mjs:19:464)
    at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
    at async Test.run (node:internal/test_runner/test:1409:7)
    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)
generatedMessage: true; code: ERR_ASSERTION; actual: false; expected: true; operator: ==; diff: simple

service close awaits document cancellation and restores injected service ownership (33.7137ms)
AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
404 !== 200
    at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/document-transports.test.mjs:21:251)
    at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
    at async Test.run (node:internal/test_runner/test:1409:7)
    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)
generatedMessage: true; code: ERR_ASSERTION; actual: 404; expected: 200; operator: strictEqual; diff: simple
```

Initial GREEN after implementation: tests 3/pass 3/fail 0/cancelled 0/skipped 0/todo 0; duration 1889.154 ms. Later assertions tightened real MCP calls to the exact advertised prefixed names, added actual offline page reads through CLI/MCP and reopened storage.

The reopen test initially had an incorrect fixture teardown order: its original temporary-directory cleanup ran before the reopened service closed. Three preceding tests passed; the fourth failed and left the test event loop open. Verified and terminated only owned test PID 22620 and child 37252. Corrected the fixture's `finally` order without changing any product assertion. Fresh test execution then completed exit 0 with tests 4/pass 4/fail 0/cancelled 0/skipped 0/todo 0, duration 2389.7155 ms. That teardown failure was not claimed as a product RED or successful run.

## Existing transport regression

Command: `node --test tests/document-transports.test.mjs tests/transports.test.mjs` through native execution. No Docling/OCR inference ran; document operations used an injected fixture service.

```text
✔ HTTP detached documents use shared run history and retain partial all-page ledger offline (793.9704ms)
✔ MCP document jobs cancel physical fixture work before terminal status and CLI shares retained ledger (884.9456ms)
✔ service close awaits document cancellation and restores injected service ownership (127.8506ms)
✔ retained document ledger survives service and shared platform reopen without acquisition or OCR (94.3569ms)
✔ HTTP enforces auth/origin, validates arguments and exposes console without secrets (804.8769ms)
✔ HTTP Actor execution returns persistent dataset and abort controls same run (2546.0682ms)
✔ real MCP SDK initialization, tools/list, calls and errors over Streamable HTTP (139.7106ms)
✔ HTTP evidence import preserves raw bytes and signed offline pagination (98.1026ms)
✔ HTTP Actor fetch imports actual source bytes into retained evidence automatically (1238.864ms)
✔ real MCP SDK stdio proxy and CLI access the same authenticated platform (1348.2554ms)
ℹ tests 10
ℹ suites 0
ℹ pass 10
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 7027.5924
```

## Exact advertised MCP verification

Command: `node --test tests/document-transports.test.mjs tests/mcp-names.test.mjs` through native execution.

```text
✔ HTTP detached documents use shared run history and retain partial all-page ledger offline (703.6671ms)
✔ MCP document jobs cancel physical fixture work before terminal status and CLI shares retained ledger (843.9584ms)
✔ service close awaits document cancellation and restores injected service ownership (152.712ms)
✔ retained document ledger survives service and shared platform reopen without acquisition or OCR (120.4146ms)
✔ real MCP HTTP catalog advertises documented Siftwing names once and shares dispatch with canonical legacy calls (419.0929ms)
✔ prefixed direct search cancellation reaches actual fixture work through HTTP and stdio (1169.5093ms)
✔ documented extract/research/status/cancel verbs dispatch their shared operations without native work (138.3115ms)
✔ real stdio and HTTP catalogs match and stdio dispatches prefixed and raw tools through authenticated canonical HTTP (1973.2296ms)
ℹ tests 8
ℹ suites 0
ℹ pass 8
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 4704.021
```

The fixture's backend receipt is explicitly `fixture-no-inference`; test text is synthetic. These tests prove actual protocol dispatch, durable ledger handling, cancellation settlement and ownership, not live OCR quality or physical Python cleanup. Physical worker proof remains the separately recorded document-worker tests and earlier one-page run in `docs/documents-verification.md`.

No root-owned service on port 3705 was restarted. No GPU model, optional stronger weight or extra package was loaded/installed, and the four-page corpus remains deferred. Console workflow, cancellation result ledgers from partially completed pages, active crash/restart end-to-end, stronger adapters and complete OCR acceptance remain open.

## Explicit runtime configuration and recovery review

Document Python and model directories can be selected explicitly through `createHttpService({documentPythonPath,documentArtifactsPath})` or these environment variables:

```powershell
# Set only in the environment of a future server launch, from the repository root.
$env:SIFTWING_DOCUMENT_PYTHON = (Resolve-Path './work/documents-venv/Scripts/python.exe').Path
$env:SIFTWING_DOCUMENT_ARTIFACTS = (Resolve-Path './work/documents-artifacts/models').Path
```

This documentation does not restart the existing server. No global setting or automatic filesystem search is used. Each path resolves independently: explicit constructor option, then its environment variable, then the existing repository-relative default. Relative configured paths resolve against the process working directory. Raw document-service injection continues to take precedence over constructing any configured service. The test-only `documentEnv`/factory `env` injection isolates environment cases without changing process globals.

Fresh read-only probes from the repository found `work/documents-venv/Scripts/python.exe` and `work/documents-artifacts/models` present, while the corresponding `../work` paths were absent. Therefore no fallback migration or guessed path correction was made. Any deployment with assets elsewhere should configure those exact paths.

Catalog now exposes `runtime.pythonPath`, `artifactsPath`, `pythonExists`, `artifactsDirectoryExists` and per-path configuration origin. A file named python.exe or an empty artifact directory does not establish usable dependencies or valid model files. `baseline.dependenciesVerified`, `baseline.artifactsVerified` and `runtime.executionVerified` are false for catalog inspection, scoped by `verificationScope:"catalog-only-path-inspection"`. Catalog does not execute Python, load/download models, hash-check artifacts or claim that the configured runtime passed an OCR job. Measured execution remains a separate job receipt.

Focused assertions demonstrated two recovery/lifecycle defects: repeated `documentJobs.close()` returned before the first call settled; interrupted RUNNING document rows became FAILED through Platform recovery but retained `outcome:null`. Repeated calls now await one shared closing promise. The document adapter normalizes that explicit interrupted-work record to outcome FAILED, error INTERRUPTED and interrupted progress, preserving input/evidence identity and requiring an explicit new job. No automatic OCR replay occurs. This is reopen-state verification using a seeded durable RUNNING record, not proof of killing a live OCR supervisor.

### Focused behavioral RED

Command: `node --test tests/documents-config.test.mjs` through native execution. The initial test draft had two missing-property TypeErrors; those were replaced with explicit runtime-presence assertions before accepting the behavioral RED below. No production edit preceded this corrected checkpoint.

```text
✖ explicit document runtime config overrides environment and path presence does not claim verification (5.8587ms)
✖ HTTP service passes explicit document runtime config ahead of environment without starting a worker (442.4011ms)
✖ environment document runtime config resolves explicit paths without discovery (2.6511ms)
✖ repeated document job close calls both await cancellation settlement (15.0969ms)
✖ reopened interrupted document runs retain identity and get explicit failed content outcome without replay (20.2596ms)
ℹ tests 5
ℹ suites 0
ℹ pass 0
ℹ fail 5
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1045.474

AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
+ actual - expected
+ undefined
- false
    at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/documents-config.test.mjs:11:576)
    at Test.runInAsyncScope (node:async_hooks:227:14)
    at Test.run (node:internal/test_runner/test:1402:25)
    at Test.start (node:internal/test_runner/test:1262:17)
    at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17)
generatedMessage: true; code: ERR_ASSERTION; actual: undefined; expected: false; operator: strictEqual; diff: simple

AssertionError [ERR_ASSERTION]: configured runtime paths must be reported
    at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/documents-config.test.mjs:13:684)
    at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
    at async Test.run (node:internal/test_runner/test:1409:7)
    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)
generatedMessage: false; code: ERR_ASSERTION; actual: undefined; expected: true; operator: ==; diff: simple

AssertionError [ERR_ASSERTION]: configured runtime paths must be reported
    at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/documents-config.test.mjs:15:365)
    at Test.runInAsyncScope (node:async_hooks:227:14)
    at Test.run (node:internal/test_runner/test:1402:25)
    at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
    at Test.postRun (node:internal/test_runner/test:1542:19)
    at Test.run (node:internal/test_runner/test:1467:12)
    at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)
generatedMessage: false; code: ERR_ASSERTION; actual: undefined; expected: true; operator: ==; diff: simple

AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
true !== false
    at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/documents-config.test.mjs:17:900)
    at async Test.run (node:internal/test_runner/test:1409:7)
    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)
generatedMessage: true; code: ERR_ASSERTION; actual: true; expected: false; operator: strictEqual; diff: simple

AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
null !== 'FAILED'
    at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/documents-config.test.mjs:19:816)
    at async Test.run (node:internal/test_runner/test:1409:7)
    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)
generatedMessage: true; code: ERR_ASSERTION; actual: null; expected: 'FAILED'; operator: strictEqual; diff: simple
```

### Focused GREEN

Command: `node --test tests/documents-config.test.mjs tests/document-transports.test.mjs` through native execution. All document services/workers in these tests are fixture or catalog-only; no Python or OCR ran.

```text
✔ HTTP detached documents use shared run history and retain partial all-page ledger offline (474.2935ms)
✔ MCP document jobs cancel physical fixture work before terminal status and CLI shares retained ledger (443.6739ms)
✔ service close awaits document cancellation and restores injected service ownership (89.36ms)
✔ retained document ledger survives service and shared platform reopen without acquisition or OCR (50.9923ms)
✔ explicit document runtime config overrides environment and path presence does not claim verification (5.4119ms)
✔ HTTP service passes explicit document runtime config ahead of environment without starting a worker (416.2127ms)
✔ environment document runtime config resolves explicit paths without discovery (2.274ms)
✔ repeated document job close calls both await cancellation settlement (11.1757ms)
✔ reopened interrupted document runs retain identity and get explicit failed content outcome without replay (15.7356ms)
ℹ tests 9
ℹ suites 0
ℹ pass 9
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1645.7187
```

## Stale document output recovery — 2026-10-12

A fixture reproduced the write-output/before-final-status crash window. The existing result method trusted OUTPUT.json even when the shared durable run was FAILED, ABORTED, TIMED-OUT or RUNNING. Reused the synthesis result quarantine pattern: every non-SUCCEEDED document result reports FAILED, clears top-level text/passages/ledger, retains document identity, receipt and warnings, and places original retained output in unconfirmedDraft for explicit diagnostics. Durable run error takes precedence, then retained failure error, then UNCONFIRMED_OUTPUT. Results include executionStatus and jobId. Document page access requires a SUCCEEDED durable run and a non-failed retained result; otherwise DOCUMENT_PAGE_UNCONFIRMED prevents publishing unconfirmed page text or ledger entries. No stored output is rewritten and no worker is replayed.

Tests exercise stale COMPLETE and PARTIAL outputs across all four non-success statuses, real Platform reopen of an interrupted run, accurate failed-output metadata, and unchanged exact page retrieval for confirmed success. Existing repeated-close, injected ownership, local HTTP/MCP/CLI and offline ledger checks remain green. The new fixtures invoke no Python/OCR/models/providers. No apps files, main service, global configuration, packages or assets changed.

Both runs used native temporary-file behavior with command:
`node --test tests/document-recovery.test.mjs tests/document-transports.test.mjs tests/documents-config.test.mjs`.

### Behavioral RED (untruncated)

```text
✖ failed cancelled timed-out and running document jobs quarantine stale complete or partial output and pages (13.5927ms)
✖ interrupted document reopen keeps retained draft diagnostic but never returns completed ledger or replays worker (21.437ms)
✖ failed document output retains failure metadata while confirmed successful run exposes exact page (14.2958ms)
✔ HTTP detached documents use shared run history and retain partial all-page ledger offline (413.3295ms)
✔ MCP document jobs cancel physical fixture work before terminal status and CLI shares retained ledger (404.9909ms)
✔ service close awaits document cancellation and restores injected service ownership (76.5106ms)
✔ retained document ledger survives service and shared platform reopen without acquisition or OCR (47.8124ms)
✔ explicit document runtime config overrides environment and path presence does not claim verification (5.3481ms)
✔ HTTP service passes explicit document runtime config ahead of environment without starting a worker (356.4277ms)
✔ environment document runtime config resolves explicit paths without discovery (1.7251ms)
✔ repeated document job close calls both await cancellation settlement (7.8615ms)
✔ reopened interrupted document runs retain identity and get explicit failed content outcome without replay (18.5845ms)
ℹ tests 12
ℹ suites 0
ℹ pass 9
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1534.8108

✖ failing tests:

test at tests\document-recovery.test.mjs:13:1
✖ failed cancelled timed-out and running document jobs quarantine stale complete or partial output and pages (13.5927ms)
  AssertionError [ERR_ASSERTION]: FAILED-COMPLETE
  + actual - expected
  
  + 'COMPLETE'
  - 'FAILED'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/document-recovery.test.mjs:13:569)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'COMPLETE',
    expected: 'FAILED',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\document-recovery.test.mjs:15:1
✖ interrupted document reopen keeps retained draft diagnostic but never returns completed ledger or replays worker (21.437ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + 'COMPLETE'
  - 'FAILED'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/document-recovery.test.mjs:15:474)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'COMPLETE',
    expected: 'FAILED',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\document-recovery.test.mjs:17:1
✖ failed document output retains failure metadata while confirmed successful run exposes exact page (14.2958ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + undefined
  - 'FAILED'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/document-recovery.test.mjs:17:658)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: 'FAILED',
    operator: 'strictEqual',
    diff: 'simple'
  }
```

### Focused GREEN (untruncated)

```text
✔ failed cancelled timed-out and running document jobs quarantine stale complete or partial output and pages (30.7214ms)
✔ interrupted document reopen keeps retained draft diagnostic but never returns completed ledger or replays worker (15.1226ms)
✔ failed document output retains failure metadata while confirmed successful run exposes exact page (13.9544ms)
✔ HTTP detached documents use shared run history and retain partial all-page ledger offline (377.6558ms)
✔ MCP document jobs cancel physical fixture work before terminal status and CLI shares retained ledger (438.373ms)
✔ service close awaits document cancellation and restores injected service ownership (89.4171ms)
✔ retained document ledger survives service and shared platform reopen without acquisition or OCR (62.0283ms)
✔ explicit document runtime config overrides environment and path presence does not claim verification (4.1731ms)
✔ HTTP service passes explicit document runtime config ahead of environment without starting a worker (321.4993ms)
✔ environment document runtime config resolves explicit paths without discovery (1.5717ms)
✔ repeated document job close calls both await cancellation settlement (6.1183ms)
✔ reopened interrupted document runs retain identity and get explicit failed content outcome without replay (13.5172ms)
ℹ tests 12
ℹ suites 0
ℹ pass 12
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1519.1663
```

