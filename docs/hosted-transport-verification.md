# Hosted provider shared transport verification

The shared operation registry now accepts `openai`, `anthropic`, and `gemini` alongside existing local providers. Optional `queueResourceId` is a bounded hosted logical lane name; local connections continue to use their physical `gpuId`. Registration retains secret reference names, never secret values. The existing broker enforces official hosted origins, requires a hosted secret reference, and rejects local GPU identity or residency operations on hosted connections.

Only MODEL rows in `apps/operations.mjs` were changed in this slice. HTTP, CLI, Python generic calls, HTTP MCP and stdio MCP already consume that shared registry and dispatch to the existing broker. No provider implementation, new framework, duplicate transport, model loading, OCR, local hardware probe, external request, real credential or service restart was introduced. The earlier Wagalo-backed operation/Ajv validation and MCP SDK adapter are reused unchanged; native hosted provider implementations and their Wigolo source provenance remain owned by the broker agent (`packages/broker/source-origins.json`). This is schema/description glue over those implementations.

Descriptions now distinguish local downloaded/resident inventory from hosted native catalogs and auth readiness, local actual resident context from hosted unknown runtime context, and remote API execution from local GPU proof. Hosted calls may incur separate API charges. Catalog presence alone does not establish generation access. Hosted model routes reject instance/residency selectors, and local preflight/load/unload operations explicitly reject hosted providers.

`tests/hosted-transports.test.mjs` exercises a real loopback HTTP service and the real MCP SDK against fixture-only native provider responses. All three hosted families register, inspect native catalogs, freeze exact native catalog IDs, generate through native paths and retain durable receipts. Gemini keeps its `models/selected` resource ID in the route. Anthropic effort comes only from explicit native catalog capability values. Invocation receipts retain reported runtime model IDs, native usage, null unreported context, remote execution metadata and no local hardware proof. Fixture dispatch checks native generation paths and absence of provider tools. Official-origin, bounded queue field, forged caller capability, missing authentication, unsupported effort, hosted residency and invalid generation checks reject appropriately. The real MCP fixture also tests prefixed operations and invalid argument errors.

This verifies transport and broker integration with fixtures. It does not verify any account's live API credentials, model entitlement, billing, live provider generation, native UI picker hosted flow, or GPU execution. The model console remains a separate local-provider UI slice until explicitly extended. No hosted secrets were configured on the user's machine.

## Test evidence

Commands run with Node24 on native Windows. Loopback commands used execution escalation because ordinary sandbox loopback has previously produced EACCES. All tests are tiny fixtures and start no OCR/model work. Captured test logs below are exact and contain no runtime warnings. A later read-only Git diff emitted existing CRLF-to-LF notices, outside these test logs.

Baseline command: `node --test tests/model-transports.test.mjs`

```text
✔ authenticated HTTP model operations retain exact routes and measured invocation receipts (434.3824ms)
✔ model transport rejects unauthenticated/invalid calls and exposes memory admission denial before load (82.5689ms)
✔ real MCP advertises and executes the same model catalog without residency mutations (116.2661ms)
✔ hardware doctor separates detected capacity from an explicit profile override without changing hardware (61.0653ms)
✔ model picker script is served with the console without exposing credentials or starting a model request (60.0806ms)
ℹ tests 5
ℹ suites 0
ℹ pass 5
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1621.9438
```

RED command: `node --test tests/hosted-transports.test.mjs`

The meaningful failures precede operation schema changes: supported hosted connections return HTTP400 instead of200, and the real MCP catalog lacks the three supported hosted family values. Each final RED failure is an assertion failure; no missing import/type/syntax error qualifies as RED.

```text
✖ HTTP native hosted catalogs freeze exact routes and retain remote invocation receipts for all three providers (480.3235ms)
✖ real MCP exposes shared hosted registration and executes native Anthropic catalog effort and generation (159.1705ms)
✖ HTTP rejects unofficial origins, forged options and hosted residency actions before dispatch (97.5861ms)
✖ missing hosted authentication remains explicit catalog readiness without a provider request (68.3586ms)
ℹ tests 4
ℹ suites 0
ℹ pass 0
ℹ fail 4
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1795.2078

✖ failing tests:

test at tests\hosted-transports.test.mjs:37:1
✖ HTTP native hosted catalogs freeze exact routes and retain remote invocation receipts for all three providers (480.3235ms)
  AssertionError [ERR_ASSERTION]: {"error":"data must NOT have additional properties, data/family must be equal to one of the allowed values","code":"INVALID_ARGUMENTS"}
  
  400 !== 200
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/hosted-transports.test.mjs:41:12)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 400,
    expected: 200,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\hosted-transports.test.mjs:70:1
✖ real MCP exposes shared hosted registration and executes native Anthropic catalog effort and generation (159.1705ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
    [
      'ollama',
      'lmstudio',
  -   'openai',
  -   'anthropic',
  -   'gemini'
    ]
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/hosted-transports.test.mjs:77:10)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: [ 'ollama', 'lmstudio' ],
    expected: [ 'ollama', 'lmstudio', 'openai', 'anthropic', 'gemini' ],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at tests\hosted-transports.test.mjs:88:1
✖ HTTP rejects unofficial origins, forged options and hosted residency actions before dispatch (97.5861ms)
  AssertionError [ERR_ASSERTION]: {"error":"data/family must be equal to one of the allowed values","code":"INVALID_ARGUMENTS"}
  
  400 !== 200
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/hosted-transports.test.mjs:100:10)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 400,
    expected: 200,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\hosted-transports.test.mjs:114:1
✖ missing hosted authentication remains explicit catalog readiness without a provider request (68.3586ms)
  AssertionError [ERR_ASSERTION]: {"error":"data/family must be equal to one of the allowed values","code":"INVALID_ARGUMENTS"}
  
  400 !== 200
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/hosted-transports.test.mjs:117:10)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 400,
    expected: 200,
    operator: 'strictEqual',
    diff: 'simple'
  }
```

Initial GREEN command: `node --test tests/hosted-transports.test.mjs`

```text
✔ HTTP native hosted catalogs freeze exact routes and retain remote invocation receipts for all three providers (489.4892ms)
✔ real MCP exposes shared hosted registration and executes native Anthropic catalog effort and generation (170.2887ms)
✔ HTTP rejects unofficial origins, forged options and hosted residency actions before dispatch (89.8167ms)
✔ missing hosted authentication remains explicit catalog readiness without a provider request (60.8938ms)
ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1730.2222
```

Final GREEN adds native-path/no-tools and MCP invalid argument checks, and preserves existing local transport and MCP naming/cancellation coverage. Command: `node --test tests/hosted-transports.test.mjs tests/model-transports.test.mjs tests/mcp-names.test.mjs`

```text
✔ HTTP native hosted catalogs freeze exact routes and retain remote invocation receipts for all three providers (592.9176ms)
✔ real MCP exposes shared hosted registration and executes native Anthropic catalog effort and generation (169.1793ms)
✔ HTTP rejects unofficial origins, forged options and hosted residency actions before dispatch (97.5805ms)
✔ missing hosted authentication remains explicit catalog readiness without a provider request (66.0851ms)
✔ real MCP HTTP catalog advertises documented Siftwing names once and shares dispatch with canonical legacy calls (431.3336ms)
✔ prefixed direct search cancellation reaches actual fixture work through HTTP and stdio (949.6183ms)
✔ documented extract/research/status/cancel verbs dispatch their shared operations without native work (107.7144ms)
✔ real stdio and HTTP catalogs match and stdio dispatches prefixed and raw tools through authenticated canonical HTTP (1650.4013ms)
✔ authenticated HTTP model operations retain exact routes and measured invocation receipts (488.1484ms)
✔ model transport rejects unauthenticated/invalid calls and exposes memory admission denial before load (86.1651ms)
✔ real MCP advertises and executes the same model catalog without residency mutations (138.4536ms)
✔ hardware doctor separates detected capacity from an explicit profile override without changing hardware (65.1987ms)
✔ model picker script is served with the console without exposing credentials or starting a model request (52.0473ms)
ℹ tests 13
ℹ suites 0
ℹ pass 13
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 4098.7524
```

No commit or push performed by this agent. Shared operation rows and tests are frozen for parent integration. Document/server rows belong to the document agent and were preserved.
