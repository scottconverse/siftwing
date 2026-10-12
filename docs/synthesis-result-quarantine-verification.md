# Synthesis result quarantine

The shared durable job status now controls whether a retained successful output may appear as an answer. A failed, aborted, timed-out or still-running run can contain an output written before the final status commit. That output is returned only as `unconfirmedDraft`, with `ok: false`, `status: FAILED`, no answer and no claims. Its receipt link and existing job error remain available. Markdown export omits the quarantined draft.

This extends the existing interrupted-recovery safeguard; it adds no second storage or generation path. The fixture seeds actual SQLite run rows and retained files. It does not simulate an actual process death during generation or prove provider shutdown. All checks are tiny fixtures; no model or OCR runs occurred.

## Baseline

Exact command: `node --test --test-concurrency=1 tests/synthesis-jobs.test.mjs`

Restricted execution first failed to retain two fixture outputs:

```text
ℹ tests 4
ℹ suites 0
ℹ pass 2
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 344.8121

✖ failing tests:

test at tests\synthesis-jobs.test.mjs:5:1
✖ failed cited responses retain invocation receipt and failure output through shared platform reopen (34.7719ms)
  Error: SYNTHESIS_RESULT_NOT_AVAILABLE
      at Object.result (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/synthesis/jobs.ts:11:140)
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/synthesis-jobs.test.mjs:5:733)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)

test at tests\synthesis-jobs.test.mjs:6:1
✖ repeated synthesis job close awaits actual fixture settlement and blocks new jobs (26.6388ms)
  Error: SYNTHESIS_RESULT_NOT_AVAILABLE
      at Object.result (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/synthesis/jobs.ts:11:140)
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/synthesis-jobs.test.mjs:6:889)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)
```

The identical command, unchanged source and tests, passed with unrestricted execution. This is an execution-mode baseline, not a code fix:

```text
ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 295.8442
```

## Assertion RED

Exact command: `node --test --test-concurrency=1 tests/synthesis-jobs.test.mjs` (unrestricted execution).

```text
ℹ tests 5
ℹ suites 0
ℹ pass 4
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 332.7185

✖ failing tests:

test at tests\synthesis-jobs.test.mjs:11:1
✖ non-successful synthesis run quarantines successful output left before final status persistence (12.4262ms)
  AssertionError [ERR_ASSERTION]: FAILED

  true !== false

      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/synthesis-jobs.test.mjs:18:47)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: true,
    expected: false,
    operator: 'strictEqual',
    diff: 'simple'
  }
```

## GREEN and adjacent transports

Exact command: `node --test --test-concurrency=1 tests/synthesis-jobs.test.mjs tests/synthesis-transports.test.mjs` (unrestricted execution).

```text
ℹ tests 8
ℹ suites 0
ℹ pass 8
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1581.3314
```

No warnings were emitted in these runs. No existing tests were weakened. Semantic support, real generation and the original two-machine acceptance rows remain open.
