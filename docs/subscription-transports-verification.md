# Subscription connection transports

The shared operation schema accepts distinct `claude-cli`, `codex-cli` and `gemini-cli` families with explicit `executablePath`, `label` and optional `queueResourceId`. CLI registration rejects endpoint, API secret and GPU fields; API/server registration still requires an endpoint and rejects an executable. HTTP, CLI and MCP use the same validator. Registration does not execute a provider, discover installations, probe authentication or load a model.

These checks use the actual authenticated HTTP service, MCP SDK and canonical CLI entrypoint with an inert broker test double. They verify validation and exact argument delivery; they do not verify subscription generation. Real broker/worker fixtures and live signed-in qualification are separate gates. The console picker does not yet expose CLI selection.

Claude CLI has no verified native token-limit flag: the shared operation describes `maxTokens` as requested but unenforced for that route, with separate bounded output bytes and deadline. Codex and Gemini CLI generation remain capability-gated. File presence and manual exact-model choice cannot prove model access, sign-in or subscription billing.

## Baseline

Exact command: `node --test --test-concurrency=1 tests/hosted-transports.test.mjs` (unrestricted local execution).

```text
ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1107.4909
```

## Initial assertion RED

Exact command: `node --test --test-concurrency=1 tests/subscription-transports.test.mjs` (unrestricted local execution).

```text
ℹ tests 3
ℹ suites 0
ℹ pass 0
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1421.072

✖ failing tests:

test at tests\subscription-transports.test.mjs:23:1
✖ HTTP accepts explicit subscription executable registration and rejects API fields before the broker boundary (420.3724ms)
  AssertionError [ERR_ASSERTION]: {"error":"data must have required property 'endpoint', data must NOT have additional properties, data/family must be equal to one of the allowed values","code":"INVALID_ARGUMENTS"}

  400 !== 200

      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/subscription-transports.test.mjs:25:170)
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

test at tests\subscription-transports.test.mjs:34:1
✖ real MCP advertises distinct CLI families and sends the exact executable registration through the shared schema (109.5406ms)
  AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:

    assert.ok(registration.inputSchema.properties.family.enum.includes(family))

      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/subscription-transports.test.mjs:38:41)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at tests\subscription-transports.test.mjs:44:1
✖ CLI canonical model registration preserves the explicit CLI family and executable without discovery (455.512ms)
  AssertionError [ERR_ASSERTION]: data must have required property 'endpoint', data must NOT have additional properties, data/family must be equal to one of the allowed values


  1 !== 0

      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/subscription-transports.test.mjs:47:76)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 1,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }
```

After the schema change, the first combined run passed four existing hosted tests but failed three new fixtures (2298.686 ms): their test double used `createConnection`, while the existing shared operation calls `addConnection`. Only the new fixture method name was corrected. That fixture error is not an implementation RED/GREEN claim. Its full tool output is retained in the task history; it was not suppressed or counted as passing.

## GREEN

Exact command: `node --test --test-concurrency=1 tests/subscription-transports.test.mjs tests/hosted-transports.test.mjs` (unrestricted local execution).

```text
ℹ tests 7
ℹ suites 0
ℹ pass 7
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2170.0215
```

No warnings were emitted. The existing hosted enum expectation was expanded to reflect the intentional public interface addition; all existing hosted behavior assertions remain intact. No real AI CLI, model, OCR, paid API, sign-in or global configuration was invoked.

## Real broker and owned worker parity

After the broker slice froze, an additional integration test uses the actual shared broker, bounded worker and persistent SQLite receipts. Each of HTTP, MCP and canonical CLI generation invokes a tiny owned Node script, requiring its empty tool roster and terminal text result. The test verifies all three durable receipts, exact requested ID versus reported runtime ID, unknown effort, physical settlement and an unenforced token request. It performs no real subscription generation or external network request.

Exact command: `node --test --test-concurrency=1 tests/subscription-transports.test.mjs tests/hosted-transports.test.mjs` (unrestricted local execution).

```text
✔ HTTP native hosted catalogs freeze exact routes and retain remote invocation receipts for all three providers (296.1498ms)
✔ real MCP exposes shared hosted registration and executes native Anthropic catalog effort and generation (72.8378ms)
✔ HTTP rejects unofficial origins, forged options and hosted residency actions before dispatch (48.9935ms)
✔ missing hosted authentication remains explicit catalog readiness without a provider request (31.9655ms)
✔ HTTP accepts explicit subscription executable registration and rejects API fields before the broker boundary (286.2447ms)
✔ real MCP advertises distinct CLI families and sends the exact executable registration through the shared schema (77.9127ms)
✔ CLI canonical model registration preserves the explicit CLI family and executable without discovery (364.3747ms)
✔ HTTP MCP and CLI use the real broker and bounded owned worker with durable subscription receipts (931.2789ms)
ℹ tests 8
ℹ suites 0
ℹ pass 8
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 3117.766
```
