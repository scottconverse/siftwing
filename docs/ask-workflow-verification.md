# Integrated Ask workflow transport and console verification

## Scope and source reuse

The approved PRD primary-user flow and original Siftwing specification research loop now have one explicit question entry point. This slice composes the existing research, retained evidence, document jobs, synthesis jobs and frozen model broker route; it does not introduce a second acquisition engine, job database, model picker, citation validator or OCR implementation.

`apps/operations.mjs` keeps the existing Wagalo-derived Ajv validation and canonical dispatch. `apps/mcp-adapter.mjs` keeps the Wagalo Streamable HTTP SDK adapter and shared tool catalog. `apps/cli.mjs` keeps the Wigolo-derived common HTTP/CLI/MCP contract. `apps/document-console.js` reuses the existing action/call, job options, retained-result rendering and research export helpers. The new question orchestration is owned by `packages/questions/jobs.ts`, using existing document/synthesis lifecycle glue and their underlying primary-tool-derived services. This slice adds glue and visible controls, not a fresh implementation of those engines. Existing upstream attributions remain in their source modules and THIRD_PARTY_NOTICES.md.

## Public interface

HTTP canonical tools are `ask_create`, `ask_list`, `ask_get`, `ask_cancel`, `ask_result`, and `ask_export` under authenticated `/v1/tools/<name>`. MCP advertises `siftwing_ask` for creation and `siftwing_ask_list/get/cancel/result/export` for the other operations; canonical raw MCP names remain backward-compatible. CLI `ask` maps to `ask_create`; all canonical operations remain callable directly. `run_abort` also delegates question runs to the integrated cancellation service.

Creation requires `question` and a retained `routeId`. Optional requirements, seed URLs, search/fetch limits, overall/research deadlines, PDF/document/page limits, explicit OCR permission, token request and synthesis deadline map directly to the core contract. OCR defaults to false; there is no implicit review, provider fallback, model choice or loading. A workflow can retain a PARTIAL evidence brief with `answer:null`. Successful execution does not assert semantic support.

The server quarantines interrupted question child runs **before** the research service's recovery constructor. It closes owned integrated question jobs before closing their document, synthesis or research dependencies. Constructor setup performs no search, OCR, inventory or generation. Dependency injection and previous-service ownership are retained.

A separate root-owned read-only status projection is exposed as `status_read` (`limit` optional, 1–200). Its shared dispatch uses `packages/diagnostics/status.mjs`; it does not probe hardware or execute work.

## Console behavior

The Ask and research panel accepts a question, optional requirements/seed URLs, explicit frozen route and bounded budgets. “Use current frozen route” copies only the already selected route. Starting the job does not require copying research or document IDs. OCR is an unchecked opt-in control; disabled OCR and skipped PDF work are disclosed. No controls approve a passage automatically.

The panel lists and inspects durable question jobs, reads stages and child IDs, displays the retained answer or evidence brief, and preserves gaps, omissions, source provenance and model receipts as text. Read-only two-second inspection runs only while the selected job is active and the page is visible; it stops on terminal status, changed selection or inspection failure. Cancellation awaits the core's physical child settlement. JSON/Markdown export reads retained results without new generation.

Important DOM IDs for rendered verification: `askQuestion`, `askRouteId`, `askUseRoute`, `askStart`, `askJobs`, `askJobsRefresh`, `askInspect`, `askCancel`, `askStatus`, `askAnswer`, `askReceipt`, `askJson`, `askMarkdown`, `askOcr`. Detailed manual research/PDF/review/synthesis panels remain available.

## Recorded checks

No actual OCR, model/provider generation, CLI inference, downloads, installs or broad test suite was executed in this slice. Loopback tests ran unsandboxed because this environment otherwise blocks fixture loopback fetches. Only tiny fixtures were used.

Baseline command:

```powershell
node --test tests/document-transports.test.mjs tests/model-console.test.mjs
```

Full output: `work/ask-baseline.txt`. Tests 26; suites 0; pass 26; fail 0; cancelled 0; skipped 0; todo 0; duration 1152.9443 ms.

One new meaningful shared-transport regression was added to the existing document transport fixtures. It exercises actual authenticated HTTP, real MCP SDK list/call and CLI process transport with an explicitly injected question controller fixture, retained PARTIAL result and awaited cancellation. It proves routing and envelope behavior; **it does not prove real research, OCR or synthesis execution**. The core lifecycle fixtures and the parent-owned live workflow provide separate evidence.

RED command:

```powershell
node --test tests/document-transports.test.mjs
```

Full output: `work/ask-red.txt`. Tests 6; suites 0; pass 5; fail 1; cancelled 0; skipped 0; todo 0; duration 1140.7555 ms. Failure was the behavioral assertion “Integrated Ask is shared authenticated operation”: actual HTTP 404 versus expected 200, at `tests/document-transports.test.mjs:33:154`. This was not an import or syntax failure. The log retains the complete assertion stack.

GREEN command:

```powershell
node --test tests/document-transports.test.mjs tests/model-console.test.mjs
```

Full output: `work/ask-green.txt`. Tests 27; suites 0; pass 27; fail 0; cancelled 0; skipped 0; todo 0; duration 1402.5024 ms. No test warnings/errors were reported in GREEN. Existing console fixtures cover prior document/model behavior; this slice's new Ask interface awaits the parent-owned actual rendered workflow inspection rather than claiming fixture transport as UI proof.

`node --check` passed for `apps/document-console.js`, `apps/server.mjs`, and `apps/operations.mjs` with no output. Git diff inspection emitted existing CRLF-to-LF normalization notices for several tracked apps; these are Git working-copy notices, not runtime failures. Python's launcher printed “Failed to find real location of C:\Program Files\Python313\python.exe” while file-edit scripts completed with exit 0 and the resulting files passed parsing/tests.

Files owned in this slice: apps/server.mjs, apps/operations.mjs, apps/mcp-adapter.mjs, apps/cli.mjs, apps/console.html, apps/document-console.js, tests/document-transports.test.mjs, and this report. No service restart, credentials/config mutation, commit or push was performed by this agent. Source is frozen for packaging and parent-owned rendered/live checks.
