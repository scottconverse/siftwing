# Document attachment transport verification — 2026-10-12

The shared HTTP, MCP and CLI operation accepts 1–4 distinct completed document job IDs for cited synthesis. The server factory passes its actual document services to synthesis. This transport check verifies forwarding and rejection bounds; it does not establish OCR accuracy or a real attached-document generation workflow.

Exact command for each run: `node --test --test-concurrency=1 tests/synthesis-transports.test.mjs` (native local execution).

## Baseline

```text
✔ HTTP synthesis jobs retain explicit route receipt and cited draft in shared history (451.5236ms)
✔ MCP cancel waits for fixture settlement and CLI exports the same retained failure receipt (541.6899ms)
✔ synthesis deadline and repeated server close persist terminal outcome and preserve injected ownership (181.2048ms)
ℹ tests 3
ℹ suites 0
ℹ pass 3
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1753.4609

```

## Behavioral RED

```text
✔ HTTP synthesis jobs retain explicit route receipt and cited draft in shared history (376.5476ms)
✔ MCP cancel waits for fixture settlement and CLI exports the same retained failure receipt (379.2508ms)
✔ synthesis deadline and repeated server close persist terminal outcome and preserve injected ownership (162.5981ms)
✖ HTTP MCP and CLI preserve bounded explicit document attachments in durable synthesis input (31.3454ms)
ℹ tests 4
ℹ suites 0
ℹ pass 3
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1398.8197

✖ failing tests:

test at tests\synthesis-transports.test.mjs:11:1
✖ HTTP MCP and CLI preserve bounded explicit document attachments in durable synthesis input (31.3454ms)
  AssertionError [ERR_ASSERTION]: {"status":400,"error":"data must NOT have additional properties","code":"INVALID_ARGUMENTS"}
  
  400 !== 200
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/synthesis-transports.test.mjs:14:56)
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

## GREEN

```text
✔ HTTP synthesis jobs retain explicit route receipt and cited draft in shared history (374.9925ms)
✔ MCP cancel waits for fixture settlement and CLI exports the same retained failure receipt (400.3418ms)
✔ synthesis deadline and repeated server close persist terminal outcome and preserve injected ownership (173.7966ms)
✔ HTTP MCP and CLI preserve bounded explicit document attachments in durable synthesis input (414.7121ms)
ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1824.8326

```

