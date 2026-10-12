# CLI executable path bound — 2026-10-12

The shared HTTP/MCP/CLI schema now matches the existing broker's 2000-character executable-path limit. Oversized paths fail validation before reaching the broker. This prevents the public schema from advertising a bound the backend rejects. No provider, model, OCR or global setting ran.

## Baseline

Exact command: `node --test --test-concurrency=1 tests/subscription-transports.test.mjs` (unrestricted local execution).

```text
✔ HTTP accepts explicit subscription executable registration and rejects API fields before the broker boundary (283.881ms)
✔ real MCP advertises distinct CLI families and sends the exact executable registration through the shared schema (73.4584ms)
✔ CLI canonical model registration preserves the explicit CLI family and executable without discovery (361.72ms)
✔ HTTP MCP and CLI use the real broker and bounded owned worker with durable subscription receipts (1021.9737ms)
ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2270.9876
```

## Behavioral RED

Exact command: `node --test --test-concurrency=1 tests/subscription-transports.test.mjs` (unrestricted local execution).

```text
✖ HTTP accepts explicit subscription executable registration and rejects API fields before the broker boundary (258.8304ms)
✔ real MCP advertises distinct CLI families and sends the exact executable registration through the shared schema (68.0482ms)
✔ CLI canonical model registration preserves the explicit CLI family and executable without discovery (355.348ms)
✔ HTTP MCP and CLI use the real broker and bounded owned worker with durable subscription receipts (1062.4627ms)
ℹ tests 4
ℹ suites 0
ℹ pass 3
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2256.7705

✖ failing tests:

test at tests\subscription-transports.test.mjs:25:1
✖ HTTP accepts explicit subscription executable registration and rejects API fields before the broker boundary (258.8304ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  200 !== 400
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/subscription-transports.test.mjs:30:222)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 200,
    expected: 400,
    operator: 'strictEqual',
    diff: 'simple'
  }
```

## GREEN and adjacent hosted transports

Exact command: `node --test --test-concurrency=1 tests/subscription-transports.test.mjs tests/hosted-transports.test.mjs` (unrestricted local execution).

```text
✔ HTTP native hosted catalogs freeze exact routes and retain remote invocation receipts for all three providers (359.2525ms)
✔ real MCP exposes shared hosted registration and executes native Anthropic catalog effort and generation (92.8027ms)
✔ HTTP rejects unofficial origins, forged options and hosted residency actions before dispatch (55.0036ms)
✔ missing hosted authentication remains explicit catalog readiness without a provider request (37.6555ms)
✔ HTTP accepts explicit subscription executable registration and rejects API fields before the broker boundary (308.7944ms)
✔ real MCP advertises distinct CLI families and sends the exact executable registration through the shared schema (70.096ms)
✔ CLI canonical model registration preserves the explicit CLI family and executable without discovery (400.6802ms)
✔ HTTP MCP and CLI use the real broker and bounded owned worker with durable subscription receipts (968.1063ms)
ℹ tests 8
ℹ suites 0
ℹ pass 8
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 3531.7646
```
