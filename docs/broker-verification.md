# Model broker verification

Latest integrated broker result: 44 tests passed, 0 failed; hosted integration proof is in hosted-adapters-verification.md. The original local lifecycle gate below had 20 tests; final exact evidence at the end. Live resident generation remains unverified and deferred during the operator's game.

Date: 2026-10-11 local / 2026-10-12 UTC. Scope: shared broker generation contract and native Ollama/LM Studio adapters. Fixture behavior and live service inventory are separate evidence. No commit or push by this agent.

## Source reuse and files read

Read the original Siftwing v1.1 model sections N7–N11/N17, model broker requirements and Appendix E; current PRD R12/R15/R22/R23; platform persistence; hardware queue/profile/preflight implementations; Wagalo synthesis.ts and http.ts; Wigolo run.ts, text-adapters.ts, custom-backend.ts, local-tier.ts, ollama-probe.ts and synthesis-local.ts. Read TownReporter local-models.ts as a gap candidate: its v0 metadata, name-derived thinking and automatic default selection do not supply the exact native instance/context contract needed here, so no TownReporter code was imported. Read all new broker/test files before final verification.

Actual source reuse is recorded in packages/broker/source-origins.json: Wigolo's selected explicit local HTTP invocation and nonempty response validation block is adapted in text-adapter.ts; Wagalo's actual bounded byte reader is imported directly from the existing Wagalo HTTP vendor module. Upstream automatic picking, default model fallback, environment routing and retries were intentionally excluded because they conflict with the declared route. New code provides native protocol mapping, explicit registry, immutable route, durable receipts, memory admission and lifecycle glue. No new dependency.

## Contract

createModelBroker({platform, fetchImpl?, secretResolver?, scheduler?, hardwareProbe?}) uses the existing platform entities table: modelConnection, modelRoute and modelInvocation. Production callers share one inference scheduler with OCR. Test injection is factory-level, not an HTTP argument.

- addConnection({family:'ollama'|'lmstudio', endpoint:serverOrigin, label, secretRef?, gpuId?}); listConnections(). Registration is the explicit model-endpoint allowlist, separate from public-source SSRF rules. Redirects are rejected and embedded credentials, query strings or endpoint paths are refused. Billing remains unknown; loopback locality is observed from the configured origin, not a model-name guess.
- inventory(connectionId,{signal?}) retains downloaded entries and each exact resident instance, actual loaded context, maximum model context separately, available native effort metadata and unknowns. An empty successful residency list means loaded:false. Unknown metadata is not inferred from a model name.
- freezeRoute({connectionId,modelId,instanceId?,effort?:string|boolean,requireResidency?:'atomic'|'preflight-only'},{signal?}) returns an immutable durable route. Multiple loaded instances require an exact selection. Unknown actual loaded context or a nonresident model prevents selection. Native effort names/booleans map exactly to reasoning (LM Studio) or think (Ollama), with no invented equivalence.
- generate({routeId,prompt,maxTokens,timeoutMs,evidenceIds?},{signal?}) returns {text,receipt}. Resolves the stored route ID, rechecks exact instance/digest/config/context inside the hardware queue, then sends a bounded text-only request. Limits: prompt 200000 characters, output budget 1–8192 tokens, deadline 1–300000 ms including queue/preflight, every provider body at most 1000000 bytes. No model selection fallback, load, unload, context override, tool definitions, image or MCP integration is sent. Native LM Studio storage is disabled. Unexpected tool calls, malformed/empty/incomplete text, wrong actual route and detected just-in-time load are failures.
- getRoute/getReceipt/listReceipts expose persistent records. Receipt requested values and provider-reported actual fields are separate. Missing usage, actual effort and actual context stay null. LM Studio native responses report actual instance identity; they do not report a separate model key, so actual.modelId stays null. Raw prompt, token and provider error body are absent from receipts. Broker close aborts and physically awaits its own generation, explicit load/unload and standalone admission operations; subsequent generation/load/unload/admission rejects. An injected scheduler remains caller-owned and unrelated caller work is preserved.
- preflightLoad({connectionId,modelId,contextLength?,runtimeOverheadBytes?,kvCacheBytes?,timeoutMs?},{signal?}) is read-only. Explicit load(same args) reruns admission inside the queue immediately before the native load. unload({connectionId,instanceId,timeoutMs?}) is explicit, never invoked by generation/recovery. Admission requires measured available physical/virtual memory, model file-size lower bound, explicit estimated runtime/KV allocation, at least 8 GiB reserve, known GPU capacity/free memory and residency policy. Unknown or insufficient values deny without calling the load endpoint. Remote load is denied until worker-local memory observation is available. Multiple exact resident instances exceeding policy produce an inspectable conflict receipt. Transports must authorize exposure of these residency operations.

## Official protocol verification

Official docs accessed 2026-10-12 UTC: [LM Studio native inventory](https://lmstudio.ai/docs/developer/rest/list), [native chat](https://lmstudio.ai/docs/developer/rest/chat), [explicit load](https://lmstudio.ai/docs/developer/rest/load), [explicit unload](https://lmstudio.ai/docs/developer/rest/unload), [Ollama running models](https://docs.ollama.com/api/ps), [chat](https://docs.ollama.com/api/chat), [generate/keep_alive](https://docs.ollama.com/api/generate), [thinking metadata](https://github.com/ollama/ollama/blob/main/docs/capabilities/thinking.mdx). Runtime native advertised effort values are used literally; no setting is inferred from a provider name.

## Live observations and game boundary

MEASURED through the implemented broker at 2026-10-12T04:47:59.459Z: Ollama returned 24 downloaded models and zero resident instances; LM Studio returned 15 downloaded models and zero resident instances. The selected halo/qwen3.8-27b-q6-fast entry reported sizeBytes 23362148727 (~21.76 GiB file), maximum context 262144 and reasoning allowed values off/low/medium/xhigh/on, default xhigh. Loaded context is UNKNOWN because no loaded instance exists. This is not generation proof.

A first sandbox request failed with “An attempt was made to access a socket in a way forbidden by its access permissions”; a read-only escalation succeeded. No service/app configuration was changed. Live inventory used an isolated Siftwing data directory under task outputs and called only inventory endpoints; proof is retained in task outputs/Siftwing-broker-live-inventory.json.

Scott later explicitly authorized loading this exact model, then reported an active game using substantial memory. Root measured available physical memory ~25.4 GiB and virtual memory ~19.7 GiB while the model file alone is ~21.76 GiB; runtime/KV requirements are NOT VERIFIED. Heavy load/generation remains deferred. No model load, unload, chat or generate request was made live in this slice. Existing loaded models remain under operator control. Continued fixture work is lightweight and does not certify real model throughput or GPU execution.

## Known limits and full-spec status

These HTTP protocols provide preflight-only residency, not an atomic “require resident” transaction. An external program can unload between the fresh check and generation; Ollama chat can then auto-load, and LM Studio supports just-in-time loading. Route capabilities and receipts say residencyGuarantee:'preflight-only'. Strict atomic callers receive RESIDENCY_GUARANTEE_UNAVAILABLE rather than silent relaxation. An LM Studio native response reporting model_load_time_seconds is rejected, but that detects a side effect after it happened; it is not prevention. Full N7 is therefore open.

One process/shared scheduler serializes Siftwing's inference/OCR workers and waits for physically unsettled callbacks. It does not govern other applications or prove a provider terminates computation immediately on HTTP abort. GPU execution remains unverified. Detected/effective hardware profiles are available when a caller supplies the hardware receipt to the shared scheduler; unknown observations remain unknown. N8/N11 require live hardware proof and cannot be certified by these fixtures.

Live resident generation, provider-reported effort behavior, meaningful synthesis/citation validation, remote credentialed adapters, official Claude/Codex/Gemini CLI families and full operator UI are outside this verified local-adapter gate. No claim of full R12/R22 or full original model requirements completion. Collection is independent of generation.

## Security and falsification

Explicit inputs are validated with the existing Zod dependency. No new network route/auth policy was added here; root owns authenticated API/MCP exposure. Secret resolution uses a reference and a per-request header; no token is persisted or logged. No eval or unsafe rendering. No dependency was added. Falsification covers empty residency, unknown effort, exact-instance ambiguity, changed/vanished residency, malformed native text, incomplete Ollama output, wrong actual route, tool output, bounded byte failure, HTTP credential/error redaction, whole deadline after noncooperative late output, active close and genuine platform database reopen. Four boundary tests were green on first run because they exercise already implemented defenses; they are reported as falsification, not invented RED evidence.

## Exact verification evidence

Baseline command: node --test tests/discovery.test.ts. There was no broker module or broker test before this slice. Baseline adjacent reused discovery behavior:

```text
ℹ tests 1
ℹ suites 0
ℹ pass 1
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 201.668
```

Every log below preserves the complete counts, failures, errors and warnings. Only successful per-test lines are collapsed. RED exports initially returned null so assertions failed rather than imports. The close RED run also exposed the real scheduler wrapping worker failures in FAILED; broker now unwraps the cause while retaining the hardware receipt. Memory admission first encountered expected schema errors on new estimate arguments and an insufficient fixture; these are shown, then the fixture was corrected to a valid provider load response so a real Missing expected rejection was observed before implementing admission. No failed test was skipped or removed.

### inventory-GREEN

Exact command: node --test tests/broker-inventory.test.mjs *> ../outputs/Siftwing-broker-inventory-GREEN.txt; Get-Content ../outputs/Siftwing-broker-inventory-GREEN.txt -Raw

```text
ℹ tests 2
ℹ suites 0
ℹ pass 2
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 434.9923

```

### close-RED

Exact command: node --test tests/broker-inventory.test.mjs *> ../outputs/Siftwing-broker-close-RED.txt; Get-Content ../outputs/Siftwing-broker-close-RED.txt -Raw

```text
✖ vanished resident route fails without generation or fallback and retains failed receipt (3.2395ms)
✖ native adapter refuses malformed text instead of coercing objects into an answer (1.8615ms)
✖ Ollama adapter refuses incomplete nonstreamed output and sends exact advertised boolean effort (2.1992ms)
✖ broker close cancels its active generation and prevents a late provider answer being successful (2.1979ms)
ℹ tests 10
ℹ suites 0
ℹ pass 6
ℹ fail 4
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 836.9338

✖ failing tests:

test at tests\broker-inventory.test.mjs:33:1
✖ vanished resident route fails without generation or fallback and retains failed receipt (3.2395ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
    Comparison {
  +   code: 'FAILED'
  -   code: 'RESIDENT_CHANGED'
    }
  
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-inventory.test.mjs:35:2)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: Error: Inference worker failed
        at error (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:9:43)
        at Object.generate (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:76:457)
        at async waitForActual (node:assert:646:5)
        at async strict.rejects (node:assert:769:25)
        at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-inventory.test.mjs:35:2)
        at async Test.run (node:internal/test_runner/test:1409:7)
        at async Test.processPendingSubtests (node:internal/test_runner/test:974:7),
    expected: { code: 'RESIDENT_CHANGED' },
    operator: 'rejects',
    diff: 'simple'
  }

test at tests\broker-inventory.test.mjs:37:1
✖ native adapter refuses malformed text instead of coercing objects into an answer (1.8615ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
    Comparison {
  +   code: 'FAILED'
  -   code: 'MODEL_PROTOCOL_ERROR'
    }
  
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-inventory.test.mjs:39:2)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: Error: Inference worker failed
        at error (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:9:43)
        at Object.generate (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:76:457)
        at async waitForActual (node:assert:646:5)
        at async strict.rejects (node:assert:769:25)
        at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-inventory.test.mjs:39:2)
        at async Test.run (node:internal/test_runner/test:1409:7)
        at async Test.processPendingSubtests (node:internal/test_runner/test:974:7),
    expected: { code: 'MODEL_PROTOCOL_ERROR' },
    operator: 'rejects',
    diff: 'simple'
  }

test at tests\broker-inventory.test.mjs:41:1
✖ Ollama adapter refuses incomplete nonstreamed output and sends exact advertised boolean effort (2.1992ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
    Comparison {
  +   code: 'FAILED'
  -   code: 'MODEL_INCOMPLETE_RESPONSE'
    }
  
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-inventory.test.mjs:43:2)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: Error: Inference worker failed
        at error (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:9:43)
        at Object.generate (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:76:457)
        at async waitForActual (node:assert:646:5)
        at async strict.rejects (node:assert:769:25)
        at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-inventory.test.mjs:43:2)
        at async Test.run (node:internal/test_runner/test:1409:7)
        at async Test.processPendingSubtests (node:internal/test_runner/test:974:7),
    expected: { code: 'MODEL_INCOMPLETE_RESPONSE' },
    operator: 'rejects',
    diff: 'simple'
  }

test at tests\broker-inventory.test.mjs:56:1
✖ broker close cancels its active generation and prevents a late provider answer being successful (2.1979ms)
  AssertionError [ERR_ASSERTION]: Missing expected rejection.
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-inventory.test.mjs:59:294)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: { code: 'ABORTED' },
    operator: 'rejects',
    diff: 'simple'
  }

```

### explicit-GREEN

Exact command: node --test tests/broker-inventory.test.mjs *> ../outputs/Siftwing-broker-explicit-GREEN.txt; Get-Content ../outputs/Siftwing-broker-explicit-GREEN.txt -Raw

```text
ℹ tests 9
ℹ suites 0
ℹ pass 9
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 858.2257

```

### instances-RED

Exact command: node --test --test-name-pattern='multiple exact' tests/broker-inventory.test.mjs *> ../outputs/Siftwing-broker-instances-RED.txt; Get-Content ../outputs/Siftwing-broker-instances-RED.txt -Raw

```text
✖ load preflight reports multiple exact resident instances as an explicit residency conflict (12.8036ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 726.2861

✖ failing tests:

test at tests\broker-inventory.test.mjs:60:1
✖ load preflight reports multiple exact resident instances as an explicit residency conflict (12.8036ms)
  AssertionError [ERR_ASSERTION]: conflicting instances yield an inspectable denial receipt
  
  true !== false
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-inventory.test.mjs:63:9)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: true,
    expected: false,
    operator: 'strictEqual',
    diff: 'simple'
  }

```

### routes-GREEN

Exact command: node --test tests/broker-inventory.test.mjs *> ../outputs/Siftwing-broker-routes-GREEN.txt; Get-Content ../outputs/Siftwing-broker-routes-GREEN.txt -Raw

```text
ℹ tests 5
ℹ suites 0
ℹ pass 5
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 409.5264

```

### admission-assertion-RED

Exact command: node --test --test-name-pattern='unknown memory' tests/broker-inventory.test.mjs *> ../outputs/Siftwing-broker-admission-assertion-RED.txt; Get-Content ../outputs/Siftwing-broker-admission-assertion-RED.txt -Raw

```text
✖ explicit load with unknown memory allocation estimates is denied before any residency mutation (12.7839ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 701.7886

✖ failing tests:

test at tests\broker-inventory.test.mjs:57:1
✖ explicit load with unknown memory allocation estimates is denied before any residency mutation (12.7839ms)
  AssertionError [ERR_ASSERTION]: Missing expected rejection.
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-inventory.test.mjs:58:123)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: { code: 'MODEL_LOAD_ADMISSION_DENIED' },
    operator: 'rejects',
    diff: 'simple'
  }

```

### inventory-RED

Exact command: node --test tests/broker-inventory.test.mjs *> ../outputs/Siftwing-broker-inventory-RED.txt; Get-Content ../outputs/Siftwing-broker-inventory-RED.txt -Raw

```text
✖ Ollama inventory separates empty residency from downloaded capacity and preserves unknown effort (1.1131ms)
✖ LM Studio inventory retains every exact loaded instance with its actual context and native effort values (5.0792ms)
ℹ tests 2
ℹ suites 0
ℹ pass 0
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 289.8135

✖ failing tests:

test at tests\broker-inventory.test.mjs:6:1
✖ Ollama inventory separates empty residency from downloaded capacity and preserves unknown effort (1.1131ms)
  AssertionError [ERR_ASSERTION]: explicit connection is durably registered
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-inventory.test.mjs:9:9)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at tests\broker-inventory.test.mjs:13:1
✖ LM Studio inventory retains every exact loaded instance with its actual context and native effort values (5.0792ms)
  AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:
  
    assert.ok(c?.id)
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-inventory.test.mjs:15:103)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

```

### close-GREEN

Exact command: node --test tests/broker-inventory.test.mjs *> ../outputs/Siftwing-broker-close-GREEN.txt; Get-Content ../outputs/Siftwing-broker-close-GREEN.txt -Raw

```text
ℹ tests 10
ℹ suites 0
ℹ pass 10
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 864.7469

```

### response-GREEN

Exact command: node --test tests/broker-inventory.test.mjs *> ../outputs/Siftwing-broker-response-GREEN.txt; Get-Content ../outputs/Siftwing-broker-response-GREEN.txt -Raw

```text
ℹ tests 7
ℹ suites 0
ℹ pass 7
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 581.9098

```

### admission-RED

Exact command: node --test tests/broker-inventory.test.mjs *> ../outputs/Siftwing-broker-admission-RED.txt; Get-Content ../outputs/Siftwing-broker-admission-RED.txt -Raw

```text
✖ explicit LM Studio load/unload calls use documented native endpoints and cannot occur through inventory or freeze (1.4175ms)
✖ explicit Ollama load/unload names exact model and keeps residency mutations out of generation (0.5255ms)
✖ explicit load with unknown memory allocation estimates is denied before any residency mutation (2.1587ms)
ℹ tests 11
ℹ suites 0
ℹ pass 8
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 583.1248

✖ failing tests:

test at tests\broker-inventory.test.mjs:46:1
✖ explicit LM Studio load/unload calls use documented native endpoints and cannot occur through inventory or freeze (1.4175ms)
  Error [ZodError]: [
    {
      "code": "unrecognized_keys",
      "keys": [
        "runtimeOverheadBytes",
        "kvCacheBytes"
      ],
      "path": [],
      "message": "Unrecognized key(s) in object: 'runtimeOverheadBytes', 'kvCacheBytes'"
    }
  ]
      at get error (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/node_modules/zod/v3/types.js:39:31)
      at ZodObject.parse (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/node_modules/zod/v3/types.js:114:22)
      at residencyAction (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:84:53)
      at Object.load (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:96:29)
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-inventory.test.mjs:49:28)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    issues: [ { code: 'unrecognized_keys', keys: [Array], path: [], message: "Unrecognized key(s) in object: 'runtimeOverheadBytes', 'kvCacheBytes'" } ],
    [errors]: [ { code: 'unrecognized_keys', keys: [Array], path: [], message: "Unrecognized key(s) in object: 'runtimeOverheadBytes', 'kvCacheBytes'" } ]
  }

test at tests\broker-inventory.test.mjs:52:1
✖ explicit Ollama load/unload names exact model and keeps residency mutations out of generation (0.5255ms)
  Error [ZodError]: [
    {
      "code": "unrecognized_keys",
      "keys": [
        "runtimeOverheadBytes",
        "kvCacheBytes"
      ],
      "path": [],
      "message": "Unrecognized key(s) in object: 'runtimeOverheadBytes', 'kvCacheBytes'"
    }
  ]
      at get error (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/node_modules/zod/v3/types.js:39:31)
      at ZodObject.parse (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/node_modules/zod/v3/types.js:114:22)
      at residencyAction (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:84:53)
      at Object.load (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:96:29)
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-inventory.test.mjs:54:29)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12) {
    issues: [ { code: 'unrecognized_keys', keys: [Array], path: [], message: "Unrecognized key(s) in object: 'runtimeOverheadBytes', 'kvCacheBytes'" } ],
    [errors]: [ { code: 'unrecognized_keys', keys: [Array], path: [], message: "Unrecognized key(s) in object: 'runtimeOverheadBytes', 'kvCacheBytes'" } ]
  }

test at tests\broker-inventory.test.mjs:57:1
✖ explicit load with unknown memory allocation estimates is denied before any residency mutation (2.1587ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
    Comparison {
  +   code: 'FAILED'
  -   code: 'MODEL_LOAD_ADMISSION_DENIED'
    }
  
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-inventory.test.mjs:58:49)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: Error: Inference worker failed
        at failure (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/hardware/scheduler.ts:5:84)
        at file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/hardware/scheduler.ts:16:37 {
      [cause]: Error: Selected model service did not return a valid bounded JSON response
          at error (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:9:43)
          at request (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:28:221)
          at async file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/hardware/scheduler.ts:13:24
    },
    expected: { code: 'MODEL_LOAD_ADMISSION_DENIED' },
    operator: 'rejects',
    diff: 'simple'
  }

```

### explicit-both-RED

Exact command: node --test tests/broker-inventory.test.mjs *> ../outputs/Siftwing-broker-explicit-both-RED.txt; Get-Content ../outputs/Siftwing-broker-explicit-both-RED.txt -Raw

```text
✖ explicit LM Studio load/unload calls use documented native endpoints and cannot occur through inventory or freeze (1.375ms)
✖ explicit Ollama load/unload names exact model and keeps residency mutations out of generation (0.9631ms)
ℹ tests 9
ℹ suites 0
ℹ pass 7
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 495.7286

✖ failing tests:

test at tests\broker-inventory.test.mjs:45:1
✖ explicit LM Studio load/unload calls use documented native endpoints and cannot occur through inventory or freeze (1.375ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + undefined
  - 'load'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-inventory.test.mjs:48:99)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: 'load',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\broker-inventory.test.mjs:51:1
✖ explicit Ollama load/unload names exact model and keeps residency mutations out of generation (0.9631ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + undefined
  - 'load'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-inventory.test.mjs:53:9)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: 'load',
    operator: 'strictEqual',
    diff: 'simple'
  }

```

### admission-GREEN

Exact command: node --test tests/broker-inventory.test.mjs *> ../outputs/Siftwing-broker-admission-GREEN.txt; Get-Content ../outputs/Siftwing-broker-admission-GREEN.txt -Raw

```text
ℹ tests 11
ℹ suites 0
ℹ pass 11
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 921.136

```

### response-RED

Exact command: node --test tests/broker-inventory.test.mjs *> ../outputs/Siftwing-broker-response-RED.txt; Get-Content ../outputs/Siftwing-broker-response-RED.txt -Raw

```text
✖ native adapter refuses malformed text instead of coercing objects into an answer (2.034ms)
✖ Ollama adapter refuses incomplete nonstreamed output and sends exact advertised boolean effort (2.2474ms)
ℹ tests 7
ℹ suites 0
ℹ pass 5
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 594.4802

✖ failing tests:

test at tests\broker-inventory.test.mjs:37:1
✖ native adapter refuses malformed text instead of coercing objects into an answer (2.034ms)
  AssertionError [ERR_ASSERTION]: Missing expected rejection.
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-inventory.test.mjs:39:2)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: { code: 'MODEL_PROTOCOL_ERROR' },
    operator: 'rejects',
    diff: 'simple'
  }

test at tests\broker-inventory.test.mjs:41:1
✖ Ollama adapter refuses incomplete nonstreamed output and sends exact advertised boolean effort (2.2474ms)
  AssertionError [ERR_ASSERTION]: Missing expected rejection.
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-inventory.test.mjs:43:2)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: { code: 'MODEL_INCOMPLETE_RESPONSE' },
    operator: 'rejects',
    diff: 'simple'
  }

```

### routes-RED

Exact command: node --test tests/broker-inventory.test.mjs *> ../outputs/Siftwing-broker-routes-RED.txt; Get-Content ../outputs/Siftwing-broker-routes-RED.txt -Raw

```text
✖ route freezes exact instance/context/effort and strict atomic mode rejects before inference (0.5376ms)
✖ generation uses exact native instance, bounded text payload and durable measured/unknown receipt (3.3534ms)
✖ vanished resident route fails without generation or fallback and retains failed receipt (0.5149ms)
ℹ tests 5
ℹ suites 0
ℹ pass 2
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 428.5875

✖ failing tests:

test at tests\broker-inventory.test.mjs:22:1
✖ route freezes exact instance/context/effort and strict atomic mode rejects before inference (0.5376ms)
  AssertionError [ERR_ASSERTION]: selected route is durably frozen
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-inventory.test.mjs:24:9)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at tests\broker-inventory.test.mjs:28:1
✖ generation uses exact native instance, bounded text payload and durable measured/unknown receipt (3.3534ms)
  AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:
  
    assert.ok(route?.id)
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-inventory.test.mjs:29:155)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at tests\broker-inventory.test.mjs:33:1
✖ vanished resident route fails without generation or fallback and retains failed receipt (0.5149ms)
  AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:
  
    assert.ok(route?.id)
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-inventory.test.mjs:34:149)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

```

### final

Exact command: node --test tests/broker*.test.mjs *> ../outputs/Siftwing-broker-final.txt; Get-Content ../outputs/Siftwing-broker-final.txt -Raw

```text
ℹ tests 16
ℹ suites 0
ℹ pass 16
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1220.8477

```

## Final route-order falsification and final state

A native inventory may serialize identical config fields in a different key order. JSON-string comparison incorrectly invalidated that unchanged exact route. The assertion below demonstrated the defect before replacing it with Node's structural deep equality; changed values still fail the existing resident-change test. Syntax checks `node --check packages/broker/index.ts` and `node --check packages/broker/text-adapter.ts` exited 0 with no output.

Abrupt process death is not reconciled by this broker slice: a durable RUNNING invocation may remain RUNNING until a later reconciliation implementation. Orderly close is verified; do not interpret SQLite persistence as automatic model-job resume. This is an additional full-spec lifecycle gap.

Exact RED command: node --test --test-name-pattern='config key order' tests/broker-inventory.test.mjs *> ../outputs/Siftwing-broker-config-RED.txt; Get-Content ../outputs/Siftwing-broker-config-RED.txt -Raw

```text
✖ equivalent native instance config key order does not invalidate a frozen route (10.6978ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 638.7181

✖ failing tests:

test at tests\broker-inventory.test.mjs:38:1
✖ equivalent native instance config key order does not invalidate a frozen route (10.6978ms)
  AssertionError [ERR_ASSERTION]: same exact load settings remain usable after key reordering
  + actual - expected
  
  + undefined
  - 'The answer is 42.'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-inventory.test.mjs:40:9)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: 'The answer is 42.',
    operator: 'strictEqual',
    diff: 'simple'
  }

```

Exact final command: node --test tests/broker*.test.mjs *> ../outputs/Siftwing-broker-final2.txt; Get-Content ../outputs/Siftwing-broker-final2.txt -Raw

```text
ℹ tests 17
ℹ suites 0
ℹ pass 17
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 725.149

```



## Residency shutdown boundary follow-up

The confirmed defect was that load/unload bypassed generation operation tracking and could dispatch after close. New assertion tests reproduced three failures before the fix: closed load returned MODEL_ERROR rather than BROKER_CLOSED; an active unload did not receive cancellation; close completed while load's memory probe remained physically unsettled. Exact RED output follows, including the invalid-hardware error reached because the closed guard was absent.

The shared operation tracker now guards explicit load/unload and standalone read-only admission, adds an operation-specific abort signal and awaits settlement. Internal load admission uses the same tracked operation so shutdown cannot admit and subsequently dispatch a mutation. Requests recheck cancellation after credential resolution before fetch dispatch. Close is idempotent. The caller-owned scheduler is neither closed nor used to cancel unrelated work. Generation receipts remain durable; explicit residency admission/load/unload receipts remain ephemeral. Provider-side computation after HTTP cancellation is still not proved stopped. Fixtures only; no live model operation, memory probe or app configuration change was performed.

Baseline exact command: node --test tests/broker*.test.mjs *> ../outputs/Siftwing-broker-lifecycle-baseline.txt

```text
✔ broker persists route and receipt in the existing platform DB across a genuine close/reopen (52.9232ms)
✔ provider body cap and credential-safe HTTP failure retain failed receipts without response or token leakage (58.1636ms)
✔ wrong actual route and unexpected tool output are rejected rather than displayed as text (58.7521ms)
✔ overall deadline aborts a noncooperative late provider and records TIMED-OUT rather than success (107.1845ms)
✔ Ollama inventory separates empty residency from downloaded capacity and preserves unknown effort (12.0977ms)
✔ LM Studio inventory retains every exact loaded instance with its actual context and native effort values (1.7214ms)
✔ route freezes exact instance/context/effort and strict atomic mode rejects before inference (3.032ms)
✔ generation uses exact native instance, bounded text payload and durable measured/unknown receipt (5.562ms)
✔ vanished resident route fails without generation or fallback and retains failed receipt (3.059ms)
✔ equivalent native instance config key order does not invalidate a frozen route (1.6979ms)
✔ native adapter refuses malformed text instead of coercing objects into an answer (1.147ms)
✔ Ollama adapter refuses incomplete nonstreamed output and sends exact advertised boolean effort (2.5411ms)
✔ explicit LM Studio load/unload calls use documented native endpoints and cannot occur through inventory or freeze (3.1642ms)
✔ explicit Ollama load/unload names exact model and keeps residency mutations out of generation (1.6045ms)
✔ explicit load with unknown memory allocation estimates is denied before any residency mutation (1.1537ms)
✔ load preflight reports multiple exact resident instances as an explicit residency conflict (0.5363ms)
✔ broker close cancels its active generation and prevents a late provider answer being successful (2.8749ms)
ℹ tests 17
ℹ suites 0
ℹ pass 17
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1000.3277

```

RED exact command: node --test tests/broker-lifecycle.test.mjs *> ../outputs/Siftwing-broker-lifecycle-red.txt

```text
✖ closed broker rejects load, unload and standalone admission before service calls (13.5701ms)
✖ close aborts and physically awaits active unload without closing caller scheduler or cancelling unrelated work (15.3464ms)
✖ close during queued load admission waits for probe then prevents every mutation (3.0255ms)
ℹ tests 3
ℹ suites 0
ℹ pass 0
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1099.3605

✖ failing tests:

test at tests\broker-lifecycle.test.mjs:10:1
✖ closed broker rejects load, unload and standalone admission before service calls (13.5701ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
    Comparison {
  +   code: 'MODEL_ERROR'
  -   code: 'BROKER_CLOSED'
    }
  
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-lifecycle.test.mjs:12:185)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: Error: Hardware observation requires gpus
        at error (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:10:43)
        at residencyAction (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:100:583)
        at async waitForActual (node:assert:646:5)
        at async strict.rejects (node:assert:769:25)
        at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-lifecycle.test.mjs:12:185)
        at async Test.run (node:internal/test_runner/test:1409:7)
        at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3),
    expected: { code: 'BROKER_CLOSED' },
    operator: 'rejects',
    diff: 'simple'
  }

test at tests\broker-lifecycle.test.mjs:16:1
✖ close aborts and physically awaits active unload without closing caller scheduler or cancelling unrelated work (15.3464ms)
  AssertionError [ERR_ASSERTION]: own residency request receives shutdown cancellation
  
  false !== true
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-lifecycle.test.mjs:23:9)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\broker-lifecycle.test.mjs:27:1
✖ close during queued load admission waits for probe then prevents every mutation (3.0255ms)
  AssertionError [ERR_ASSERTION]: unsettled admission is still broker work
  
  true !== false
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-lifecycle.test.mjs:30:260)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: true,
    expected: false,
    operator: 'strictEqual',
    diff: 'simple'
  }

```

GREEN exact command: node --test tests/broker*.test.mjs *> ../outputs/Siftwing-broker-lifecycle-green.txt

```text
✔ broker persists route and receipt in the existing platform DB across a genuine close/reopen (73.9718ms)
✔ provider body cap and credential-safe HTTP failure retain failed receipts without response or token leakage (75.7594ms)
✔ wrong actual route and unexpected tool output are rejected rather than displayed as text (92.7049ms)
✔ overall deadline aborts a noncooperative late provider and records TIMED-OUT rather than success (120.7039ms)
✔ Ollama inventory separates empty residency from downloaded capacity and preserves unknown effort (17.6203ms)
✔ LM Studio inventory retains every exact loaded instance with its actual context and native effort values (1.7776ms)
✔ route freezes exact instance/context/effort and strict atomic mode rejects before inference (5.2226ms)
✔ generation uses exact native instance, bounded text payload and durable measured/unknown receipt (7.2302ms)
✔ vanished resident route fails without generation or fallback and retains failed receipt (3.1479ms)
✔ equivalent native instance config key order does not invalidate a frozen route (1.7966ms)
✔ native adapter refuses malformed text instead of coercing objects into an answer (1.4668ms)
✔ Ollama adapter refuses incomplete nonstreamed output and sends exact advertised boolean effort (3.4305ms)
✔ explicit LM Studio load/unload calls use documented native endpoints and cannot occur through inventory or freeze (4.6279ms)
✔ explicit Ollama load/unload names exact model and keeps residency mutations out of generation (3.2883ms)
✔ explicit load with unknown memory allocation estimates is denied before any residency mutation (1.643ms)
✔ load preflight reports multiple exact resident instances as an explicit residency conflict (1.3304ms)
✔ broker close cancels its active generation and prevents a late provider answer being successful (4.1651ms)
✔ closed broker rejects load, unload and standalone admission before service calls (7.0694ms)
✔ close aborts and physically awaits active unload without closing caller scheduler or cancelling unrelated work (11.4349ms)
✔ close during queued load admission waits for probe then prevents every mutation (6.3633ms)
ℹ tests 20
ℹ suites 0
ℹ pass 20
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1184.0428

```

Read all changed broker code, the full lifecycle test file and the updated verification sections. node --check packages/broker/index.ts exited 0 without diagnostics. All 17 prior broker tests remain passing alongside the three new lifecycle assertions.
