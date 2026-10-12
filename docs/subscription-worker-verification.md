# Subscription CLI worker foundation verification

This report records the earlier worker-only slice. Subsequent shared broker integration is documented in `subscription-broker-verification.md`; statements below about broker integration remaining future work describe that earlier checkpoint.

This slice adds `packages/subscriptions/worker.ts` and `index.ts`, fixture tests, and source provenance. It does not register routes in the shared broker, apps or UI. Real Claude/Codex/Gemini generation, login, auth probes, configuration edits, package downloads, paid calls and model/OCR loads were not performed.

## Source-first adaptation

Before writing, read the actual existing `packages/documents/document-worker.ts`, its full Wagalo original `src/lib/wagalo/document-worker.ts`, document service/source origins, Wigolo text contract, current package metadata and assessment. The worker adapts the actual previously verified Wagalo-derived document process lifecycle: spawn, settlement guard, pending error, timeout/abort cleanup and close-event settlement. Python argv becomes explicit CLI argv/stdin; JSONL qualification is new glue. Existing behavior was not replaced with an unrelated process framework. Exact pinned source and intermediate hashes are in `packages/subscriptions/source-origins.json`. No dependency was added.

## API and qualification

`createClaudeSubscriptionAdapter({executable,cwd,qualifiedEfforts?,worker?})` exposes `readiness()`, `generate({modelId,prompt,effort?,timeoutMs?,maxOutputBytes?},{signal?})`, and `close()`. The injectable worker is a trusted internal seam for fixtures; it is not a public shared-operation argument. Caller supplies an explicit executable and isolated work directory. Shared broker integration and durable receipt persistence remain future work; this component returns an invocation envelope but does not create a separate job store.

`buildClaudeArgs` uses direct spawn with `shell:false`, an actual empty argv element after `--tools`, strict empty MCP JSON, all-tools deny, restricted settings, disabled slash commands/Chrome, no session persistence and JSONL/verbose output. Exact model aliases such as `sonnet` are rejected. It never uses `--bare`, permission bypass, resume or fallback flags. API-key/auth-token and third-party provider environment defaults are removed from the child environment; CLI-owned sign-in remains in its native location. Managed policy/auth helper behavior is not verified here and cannot earn a subscription billing claim. Claude billing/auth remain unknown/unverified in receipts.

Optional effort is denied unless the trusted factory has qualified that exact model/value. CLI help's generic enumeration does not become universal model support. Runtime actual effort/context/instance remain null; only native reported model and usage values are retained. Current readiness remains `RUNTIME_QUALIFICATION_REQUIRED` even when the executable exists. Codex/Gemini existing executable readiness yields `TOOLS_NOT_PROVEN_DISABLED`; absent executable yields `EXECUTABLE_NOT_FOUND`. There is no working Codex/Gemini generation adapter hidden behind these gates.

Every Claude invocation requires native `system/init` with `tools: []`, followed by a successful non-error result with nonempty text. Nonempty/missing tools, tool-use/tool-result/user/hook-system events, unsupported event envelopes, duplicate init/result, malformed JSON, missing result and provider error outcomes fail. An empty roster is a necessary runtime gate, not a proof that an untested managed CLI configuration can never inject capabilities. No real account or installed Claude execution was qualified by these fixtures.

The low-level worker caps stdin, stdout and stderr, decodes split UTF8 safely, and returns fixed messages/code/byte counts rather than raw stderr or caller abort reasons. Output overflow and parser/tool rejection terminate owned work. Cancellation/deadline/close wait for the worker's physical close and Windows tree termination callback; POSIX uses a detached process group. Fixture tests verify both parent and descendant are dead after deadline returns. Windows execution was verified; POSIX behavior is source-backed and untested on this machine. Parent/host crash orphan containment is not provided by this component and remains a separate platform concern.

## Falsification and security

Tests exercise prompt metacharacters as exact stdin text, a real empty tools argument in spawned argv, native reported model/usage, nonempty roster, attempted Bash tool event, malformed output, missing init/result, provider partial/error outcome, stdout/stderr overflow, stderr secret text, missing executable, input overflow, pre-abort, live caller cancellation, close cancellation, exact-model alias rejection, forged request fields and unqualified effort. Tiny Node fixture processes are the only launched workers. Raw native events are excluded from receipts.

Inputs crossing the boundary are strict Zod requests plus bounded direct executable/argv/input validation. No route/endpoints or authentication policies changed. No unsafe rendering/eval/deserialization was introduced: JSON parse is used on bounded event data. Fixture script code is owned test setup; untrusted generation prompts never become executable shell text. No secrets are configured or logged, and errors do not echo prompt/stderr/abort reasons. No new dependencies. UI validation is not applicable. Failure receipts include physical worker settlement/byte counts for lifecycle errors; terminal protocol validation errors currently return fixed codes after worker close. Full durable receipts will be owned by broker integration.

## Evidence

The initial attempted baseline filename `tests/hardware.test.mjs` did not exist, so no test baseline was claimed from that invocation. The actual baseline below runs the relevant existing shared queue cancellation suite. Test-only stubs made new behaviors fail by assertions, not import/syntax errors. Baseline, complete meaningful RED, first GREEN and final GREEN logs follow. All tests ran on Node24/native Windows; tree-termination fixture checks used execution escalation, not provider calls. No test warning or failure is omitted.

### Baseline

Command: `node --test tests/hardware-scheduler.test.mjs`

```text
✔ one physical GPU serializes different models and connections (59.7338ms)
✔ pending cancellation prevents work and active cancellation holds the GPU until the worker settles (30.5513ms)
✔ timeouts forward cancellation and retain receipts; explicit independent devices may run concurrently (31.1753ms)
ℹ tests 3
ℹ suites 0
ℹ pass 3
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 300.7508
```


### Meaningful RED

Command: `node --test tests/subscription-worker.test.mjs`

```text
✖ Claude argv preserves actual empty tool arguments and exact model without bare/auth fallback (1.1135ms)
✖ Claude fake native stream qualifies empty roster and retains only reported model and usage (3.0982ms)
✖ subscription readiness distinguishes missing executables from unsupported tools (0.256ms)
✖ native nonempty roster and tool-use events reject and terminate work (2.2204ms)
✖ malformed, partial and provider error responses never qualify as success (2.7748ms)
✖ bounded stdout and stderr errors keep raw diagnostics and source text out of errors (1.9354ms)
✖ deadline settles only after actual parent and descendant process termination (2.0782ms)
✖ caller cancellation waits for physical worker settlement and pre-abort launches nothing (1006.9874ms)
✖ worker rejects missing executable and stdin overflow without leaking prompt (0.7623ms)
ℹ tests 9
ℹ suites 0
ℹ pass 0
ℹ fail 9
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1203.9825

✖ failing tests:

test at tests\subscription-worker.test.mjs:31:1
✖ Claude argv preserves actual empty tool arguments and exact model without bare/auth fallback (1.1135ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  undefined !== ''
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/subscription-worker.test.mjs:33:9)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: '',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\subscription-worker.test.mjs:35:1
✖ Claude fake native stream qualifies empty roster and retains only reported model and usage (3.0982ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + ''
  - 'Fixture answer'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/subscription-worker.test.mjs:37:9)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: '',
    expected: 'Fixture answer',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\subscription-worker.test.mjs:39:1
✖ subscription readiness distinguishes missing executables from unsupported tools (0.256ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + 'UNQUALIFIED'
  - 'EXECUTABLE_NOT_FOUND'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/subscription-worker.test.mjs:40:9)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'UNQUALIFIED',
    expected: 'EXECUTABLE_NOT_FOUND',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\subscription-worker.test.mjs:42:1
✖ native nonempty roster and tool-use events reject and terminate work (2.2204ms)
  AssertionError [ERR_ASSERTION]: Missing expected rejection.
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/subscription-worker.test.mjs:43:70)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    operator: 'rejects',
    diff: 'simple'
  }

test at tests\subscription-worker.test.mjs:45:1
✖ malformed, partial and provider error responses never qualify as success (2.7748ms)
  AssertionError [ERR_ASSERTION]: Missing expected rejection.
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/subscription-worker.test.mjs:46:85)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    operator: 'rejects',
    diff: 'simple'
  }

test at tests\subscription-worker.test.mjs:48:1
✖ bounded stdout and stderr errors keep raw diagnostics and source text out of errors (1.9354ms)
  AssertionError [ERR_ASSERTION]: Missing expected rejection.
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/subscription-worker.test.mjs:49:74)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    operator: 'rejects',
    diff: 'simple'
  }

test at tests\subscription-worker.test.mjs:52:1
✖ deadline settles only after actual parent and descendant process termination (2.0782ms)
  AssertionError [ERR_ASSERTION]: Missing expected rejection.
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/subscription-worker.test.mjs:53:45)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    operator: 'rejects',
    diff: 'simple'
  }

test at tests\subscription-worker.test.mjs:56:1
✖ caller cancellation waits for physical worker settlement and pre-abort launches nothing (1006.9874ms)
  AssertionError [ERR_ASSERTION]: Worker must launch before cancellation
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/subscription-worker.test.mjs:58:129)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at tests\subscription-worker.test.mjs:62:1
✖ worker rejects missing executable and stdin overflow without leaking prompt (0.7623ms)
  AssertionError [ERR_ASSERTION]: Missing expected rejection.
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/subscription-worker.test.mjs:63:2)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    operator: 'rejects',
    diff: 'simple'
  }
```


### Initial GREEN

Command: `node --test tests/subscription-worker.test.mjs`

```text
✔ Claude argv preserves actual empty tool arguments and exact model without bare/auth fallback (1.6829ms)
✔ Claude fake native stream qualifies empty roster and retains only reported model and usage (182.897ms)
✔ subscription readiness distinguishes missing executables from unsupported tools (0.6549ms)
✔ native nonempty roster and tool-use events reject and terminate work (2033.8331ms)
✔ malformed, partial and provider error responses never qualify as success (1668.7368ms)
✔ bounded stdout and stderr errors keep raw diagnostics and source text out of errors (1027.996ms)
✔ deadline settles only after actual parent and descendant process termination (1213.0361ms)
✔ caller cancellation waits for physical worker settlement and pre-abort launches nothing (748.465ms)
✔ worker rejects missing executable and stdin overflow without leaking prompt (2.0405ms)
ℹ tests 9
ℹ suites 0
ℹ pass 9
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 7073.3978
```


### Final GREEN

Command: `node --test tests/subscription-worker.test.mjs tests/hardware-scheduler.test.mjs`

```text
✔ one physical GPU serializes different models and connections (63.7626ms)
✔ pending cancellation prevents work and active cancellation holds the GPU until the worker settles (30.4729ms)
✔ timeouts forward cancellation and retain receipts; explicit independent devices may run concurrently (30.5081ms)
✔ Claude argv preserves actual empty tool arguments and exact model without bare/auth fallback (1.177ms)
✔ Claude fake native stream qualifies empty roster and retains only reported model and usage (199.5667ms)
✔ subscription readiness distinguishes missing executables from unsupported tools (0.4907ms)
✔ native nonempty roster and tool-use events reject and terminate work (1929.3624ms)
✔ malformed, partial and provider error responses never qualify as success (2617.807ms)
✔ bounded stdout and stderr errors keep raw diagnostics and source text out of errors (1724.4293ms)
✔ deadline settles only after actual parent and descendant process termination (1228.3993ms)
✔ caller cancellation waits for physical worker settlement and pre-abort launches nothing (916.5953ms)
✔ worker rejects missing executable and stdin overflow without leaking prompt (2.8253ms)
✔ unqualified effort, model aliases and forged request options fail before launching a worker (2.1927ms)
✔ adapter close cancels active work and waits for physical exit (765.7747ms)
ℹ tests 14
ℹ suites 0
ℹ pass 14
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 9682.2215
```

No commit or push by this agent. Component and fixture tests frozen for parent review; live provider qualification, durable broker integration and Codex/Gemini adapters remain unimplemented.
