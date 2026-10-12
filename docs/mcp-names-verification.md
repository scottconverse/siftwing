# MCP tool-name verification

## Outcome and scope

MCP now advertises the Siftwing namespace using the exact five verbs from original spec section7 (Interfaces, packaging, integrations). Both stdio and Streamable HTTP use one shared naming catalog and resolver. HTTP, CLI, Python and canonical executeOperation schemas stay unchanged.

| Advertised MCP name | Shared canonical operation |
| --- | --- |
| siftwing_search | web_search |
| siftwing_extract | document_extract |
| siftwing_research | research_create |
| siftwing_job_status | run_get |
| siftwing_cancel | run_abort |

Other existing operations advertise siftwing_ followed by the canonical name, for example siftwing_actors_list, siftwing_web_fetch, siftwing_research_result and siftwing_model_inventory. Each canonical operation is advertised once with its existing description/input schema. Raw canonical names remain accepted for backward-compatible calls but are not duplicated in tools/list. Unknown names, including double-prefix names, return normal MCP tool errors. There is no additional unadvertised prefixed-canonical alias for the five semantic verbs: clients use the advertised name or the legacy raw canonical name.

Spec section7's DSH paragraph says native integrations should use the same names and permit exactly the siftwing namespace when using MCP. This slice fixes MCP naming only. It does not install/register DSH Web/Desktop native adapters or prove a DSH model-visible catalog; those remain separate integration work. Existing HTTP authentication, stdio bearer proxy, shared argument validation, errors, signals, budgets and execution stay in place.

## Reuse and implementation

Read full apps/mcp-adapter.mjs and apps/mcp.mjs before editing, original spec interface/DSH paragraphs, affected existing transport tests and their model catalog assertions. The existing actual Wagalo MCP SDK/server adaptation remains intact. New glue is the five-name alias table, prefixed metadata projection and whitelist resolver in mcp-adapter.mjs, reused by stdio. Stdio still forwards authenticated canonical HTTP and creates no second platform owner. No server, canonical operation, dependency or unrelated interface edited. Other agents' operations additions are automatically included when modules load.

Directly affected test changes: only tools/list name assertions were updated in transports, research-transports and model-transports. Existing raw dispatch and result assertions remain, explicitly checking compatibility. Existing direct-fetch cancellation test now exercises the advertised prefixed name. No test weakened or deleted. New tests use the real MCP SDK (not hand-written JSON-RPC) over HTTP and stdio.

Checkpoint before slice: parent committed/pushed44350f8. Child did not commit/push. New tests and naming edits are local for parent review/checkpoint. Source attribution remains Wagalo header/THIRD_PARTY_NOTICES and primary-tool-backed shared services; no additional upstream project code copied for this small namespace map.

## Baseline and TDD evidence

Before changes, command:
```powershell
node --test --test-name-pattern='real MCP|MCP cancellation' tests/transports.test.mjs tests/research-transports.test.mjs *> work/mcp-names-baseline.txt
```

New RED command:
```powershell
node --test tests/mcp-names.test.mjs *> work/mcp-names-red.txt
```

Both new tests failed on assertions: catalog lacked the required names and prefixed stdio call returned isError=true. No import/parser failure counted as RED. Implemented shared map then GREEN2. Supplemental falsification tests added after initial naming logic verify actual fixture cancellation through both transports, all five verbs, invalid args, unknown/double-prefix names, HTTP and stdio credential failures and unchanged canonical HTTP catalog. They are supplemental runtime regressions, not individually claimed RED cycles.

Initial GREEN command: node --test tests/mcp-names.test.mjs *> work/mcp-names-green.txt
Expanded command: node --test tests/mcp-names.test.mjs *> work/mcp-names-expanded-green.txt
Final affected interface regression:
```powershell
node --test --test-name-pattern='real MCP|real stdio|MCP cancellation|prefixed direct|documented extract' tests/mcp-names.test.mjs tests/transports.test.mjs tests/research-transports.test.mjs tests/model-transports.test.mjs *> work/mcp-names-final-green.txt
```

Syntax: node --check apps/mcp-adapter.mjs and node --check apps/mcp.mjs both exit0/no output. git diff --check for changed adapter/test paths exit0/no output. No warnings in captured baseline/RED/GREEN output.

## Falsification and boundaries

Real SDK catalogs are identical between HTTP and stdio and contain exactly one namespaced item per canonical tool. Raw search and advertised search both reach the same fixture function. Invalid category/limits and unknown names produce isError=true without dispatching fixture search. Wrong stdio bearer token produces a tool error; wrong HTTP bearer token rejects initialization. Unauthenticated canonical HTTP catalog returns401. Canonical authenticated HTTP catalog still contains web_search and not siftwing_search.

Prefixed direct-search cancellation aborts the actual fixture worker signal through both HTTP and stdio; no claim based only on the caller dropping its response. Documented extract uses a named fixture extractor. Documented research creates a real durable shared research run with fixture discovery, and status/cancel dispatch through that run. The cancel alias respects existing terminal-run behavior; tests do not falsely assert an already-finished run becomes ABORTED. Existing canonical CLI/shared actor metadata calls remain green without executing Actors.

No live provider, external web search, model load/generation/unload, OCR, native Actor execution, new daemon, package installation or extra dependency in this verification. Affected suite was explicitly filtered to light MCP tests while gaming. Broader suite waits for parent and document agent to freeze their slices. Actual DSH/native host registration and external model-visible catalog remain NOT VERIFIED.

Security checklist: shared whitelist mapping rejects arbitrary endpoint names/path injection; authentication remains unchanged and explicitly tested; no token logged or copied into source; no eval/HTML/deserialization change beyond existing SDK JSON; dependencies unchanged; cancellation extra.signal preserved for real work. No UI changes. Performance adds only a startup metadata projection/map and constant-time advertised-name lookup; legacy canonical whitelist lookup scans the small existing tool catalog.
## mcp-names-baseline

```text
✔ real MCP exposes discovery/research and sends invalid inputs as tool errors (109.3696ms)
✔ MCP cancellation aborts direct discovery work rather than merely dropping the caller response (71.8183ms)
✔ real MCP SDK initialization, tools/list, calls and errors over Streamable HTTP (419.2528ms)
✔ real MCP SDK stdio proxy and CLI access the same authenticated platform (744.1039ms)
ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1722.3321

```

## mcp-names-red

```text
✖ real MCP HTTP catalog advertises documented Siftwing names once and shares dispatch with canonical legacy calls (205.6014ms)
✖ real stdio and HTTP catalogs match and stdio dispatches prefixed and raw tools through authenticated canonical HTTP (502.81ms)
ℹ tests 2
ℹ suites 0
ℹ pass 0
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1148.1121

✖ failing tests:

test at tests\mcp-names.test.mjs:21:1
✖ real MCP HTTP catalog advertises documented Siftwing names once and shares dispatch with canonical legacy calls (205.6014ms)
  AssertionError [ERR_ASSERTION]: ["actors_list","actor_create","tasks_list","task_create","actor_run","task_run","runs_list","run_get","run_abort","dataset_get","records_get","logs_get","schedules_list","schedule_create","schedule_update","webhooks_list","webhook_create","webhook_deliveries","evidence_import","evidence_get","evidence_page","evidence_cursor","web_search","web_fetch","document_extract","research_create","research_list","research_get","research_pause","research_resume","research_result","research_export","evidence_list","evidence_search","collection_create","collection_get","collection_list","collection_add","collection_pin","collection_export","model_connection_create","model_connections_list","model_inventory","model_route_create","model_route_get","model_generate","model_load_preflight","model_load","model_unload","model_receipt_get","model_receipts_list","hardware_doctor"]
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/mcp-names.test.mjs:23:10)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at tests\mcp-names.test.mjs:29:1
✖ real stdio and HTTP catalogs match and stdio dispatches prefixed and raw tools through authenticated canonical HTTP (502.81ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  true !== false
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/mcp-names.test.mjs:31:127)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: true,
    expected: false,
    operator: 'strictEqual',
    diff: 'simple'
  }

```

## mcp-names-green

```text
✔ real MCP HTTP catalog advertises documented Siftwing names once and shares dispatch with canonical legacy calls (185.8486ms)
✔ real stdio and HTTP catalogs match and stdio dispatches prefixed and raw tools through authenticated canonical HTTP (870.7956ms)
ℹ tests 2
ℹ suites 0
ℹ pass 2
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1475.0466

```

## mcp-names-expanded-green

```text
✔ real MCP HTTP catalog advertises documented Siftwing names once and shares dispatch with canonical legacy calls (220.5662ms)
✔ prefixed direct search cancellation reaches actual fixture work through HTTP and stdio (541.9106ms)
✔ documented extract/research/status/cancel verbs dispatch their shared operations without native work (58.7898ms)
✔ real stdio and HTTP catalogs match and stdio dispatches prefixed and raw tools through authenticated canonical HTTP (1070.6564ms)
ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2332.2772

```

## mcp-names-final-green

```text
✔ real MCP HTTP catalog advertises documented Siftwing names once and shares dispatch with canonical legacy calls (567.6273ms)
✔ prefixed direct search cancellation reaches actual fixture work through HTTP and stdio (1119.161ms)
✔ documented extract/research/status/cancel verbs dispatch their shared operations without native work (108.3527ms)
✔ real stdio and HTTP catalogs match and stdio dispatches prefixed and raw tools through authenticated canonical HTTP (1715.9255ms)
✔ real MCP advertises and executes the same model catalog without residency mutations (641.043ms)
✔ real MCP exposes discovery/research and sends invalid inputs as tool errors (248.9938ms)
✔ MCP cancellation aborts direct discovery work rather than merely dropping the caller response (109.9436ms)
✔ real MCP SDK initialization, tools/list, calls and errors over Streamable HTTP (905.8386ms)
✔ real MCP SDK stdio proxy and CLI access the same authenticated platform (1315.4376ms)
ℹ tests 9
ℹ suites 0
ℹ pass 9
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 4404.0794

```

