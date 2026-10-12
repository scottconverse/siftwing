# Research core verification

The engine imports Wagalo's bounded `deepResearch` implementation from `specialty.ts`, requirement assessment, full-document passage ranking, planning, source registry and durable ledger. `packages/research/source-origins.json` records exact source commits/hashes and adaptations. It does not import synthesis, model picker, browser challenge solving, PDF/OCR workers or the upstream web framework. Discovery engines and HTML extraction are supplied by the separately imported Wigolo/Wagalo discovery service.

New glue injects the existing Platform entity store, discovery service and evidence store. Research uses the same `kind=run` entity collection with `kind: research` in each body, not a second job database. Platform Actor recovery skips research records, whose driver resumes their durable ledger. Actor abort delegates to research cancellation where appropriate.

## Product contract

Factory: `createResearchService({platform,discovery,evidenceStore})` from `packages/research/index.ts`. Methods: `create`, `get`, `result`, `export`, `pause`, `resume`, `cancel`, `close`. Create dispatches asynchronously and returns a retained shared run. Pause/cancel/close await cancellation of currently owned operations. The discovery service receives the actual AbortSignal and writes source bytes/text before excerpts; research loads complete retained text for passage selection.

Execution state and collection outcome are separate. COMPLETE means every declared collection requirement has candidate evidence and required search/fetch operations did not have recorded failures or partial sources. Requirement support is lexical candidate matching, not semantic truth verification. Packets always state `semanticSupportVerified: false` and `outcomeScope: evidence_collection`. PARTIAL exposes missing requirements, source gaps, incomplete acquisition or degraded discovery. FAILED means no successfully acquired source evidence. Search snippets are never represented as acquired source bytes.

Seed URLs become known-source candidates alongside actual discovery responses, including failed discovery. A seed hit cannot erase failed engine receipts or produce COMPLETE in that situation. Public source network validation remains in discovery. Packets/export retain source URLs, hashes, retrieval times, completeness, passage offsets, engine receipts, budget counts, checkpoint attempts and document edges.

The total active deadline is reduced durably on orderly pause/shutdown; resume does not reset it. An unexpected process interruption retains the start timestamp and conservatively counts elapsed wall time including downtime against the remaining budget. Expired recovered work dispatches no new search. This favors bounded work over giving unmeasurable crash time back to the budget.

## Demonstrated upstream defects and fixes

- Whitespace trimming shifted passage offsets away from quoted retained text: corrected start/end and tested exact slicing.
- Broad legal-word detection treated a laptop case question as legal research: generic default, explicit legal planner mode.
- Zero reserved fetch allowance still acquired its first candidate: added pre-dispatch allowance check.
- Resume assessed only newly fetched pages: hydrate prior evidence before assessment.
- Missing evidence IDs could mark a requirement satisfied: retained acquired-source lookup required.
- Duplicate failed queries were physically dispatched without consuming unique-query budgets: detect duplicate query before dispatch and stop with explicit saturation reason.
- Candidate matches on partial sources could produce COMPLETE: preserve source/engine gaps in independent collection outcome.

These were each observed as assertion failures before their fixes; full outputs follow. No private runtime data was imported. Deterministic fixtures validate the research core. The parent integration run separately owns live provider, HTTP/MCP and console evidence; this report does not claim those were independently exercised here.

## Baseline

Parent's fresh full baseline command: `npm test`.
Complete baseline output: `outputs/Siftwing-M3-baseline.txt` in the task workspace. No inherited failures.

```text
ℹ tests 23
ℹ suites 0
ℹ pass 23
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 21391.1072
```

## Security and limits

Seed URL/requirement inputs are bounded and reject malformed or credential-bearing URLs. Actual network/DNS/redirect/robots policy belongs to discovery and is not bypassed by seeds. New code introduces no eval, rendering or packages; routes/auth remain shared transport responsibilities. Research does not execute instructions found in source text. Disk state remains mutable by the signed-in owner; hash integrity detects inconsistent content but is not a malicious-owner authenticity guarantee. Generic planning is active in the public service; the imported explicit legal planner is not currently a separately advertised platform capability. Binary/PDF/OCR documents and semantic claim checking are not included in this slice.

No commit or push performed by this subagent. Shared source/manifest/release checks remain the root agent's responsibility.

## Timing fixture adjustment during widened verification

The widened research suite ran concurrently with other integration work and expired the 200ms test budget before the pause call. Production correctly rejected pausing a terminal run. The fixture deadline was raised to 3000ms, compatible with the public transport's minimum 1000ms deadline. Its invariants remain: active work reduces the stored budget, resume reaches the same exhausted budget, both underlying operations receive physical cancellation, and retained remaining time reaches zero. No production deadline semantics were changed.

Command: `node --test tests/research-budgets.test.mjs tests/research-lifecycle.test.mjs tests/research-outcomes.test.mjs tests/research-passages.test.mjs tests/research.test.mjs`.

```text
ℹ tests 12
ℹ suites 0
ℹ pass 11
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 5641.9236

✖ failing tests:

test at tests\research-lifecycle.test.mjs:28:1
✖ research active deadline budget persists across pause and resume (1056.5448ms)
  Error: RESEARCH_NOT_RUNNING
      at Object.pause (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/research/index.ts:53:69)
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-lifecycle.test.mjs:32:195)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)
```

## research-red

Command: node --test tests/research.test.mjs

~~~text
✖ research persists shared runs, captures full evidence and exports exact supported passages without synthesis (51.0684ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 360.7125

✖ failing tests:

test at tests\research.test.mjs:11:1
✖ research persists shared runs, captures full evidence and exports exact supported passages without synthesis (51.0684ms)
  AssertionError [ERR_ASSERTION]: research creates a durable shared run
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research.test.mjs:18:10)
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
~~~

## research-passages-red

Command: node --test tests/research-passages.test.mjs

~~~text
✖ research passage offsets match retained source after trimming whitespace (2.1646ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 194.0916

✖ failing tests:

test at tests\research-passages.test.mjs:4:1
✖ research passage offsets match retained source after trimming whitespace (2.1646ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + '   widget battery capacity 80'
  - 'widget battery capacity 80 Wh'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-passages.test.mjs:6:77)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: '   widget battery capacity 80',
    expected: 'widget battery capacity 80 Wh',
    operator: 'strictEqual',
    diff: 'simple'
  }
~~~

## research-generic-red

Command: node --test tests/research-passages.test.mjs

~~~text
✔ research passage offsets match retained source after trimming whitespace (1.7925ms)
✖ research uses generic planning unless legal mode is explicitly requested (5.1372ms)
ℹ tests 2
ℹ suites 0
ℹ pass 1
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 319.1992

✖ failing tests:

test at tests\research-passages.test.mjs:9:1
✖ research uses generic planning unless legal mode is explicitly requested (5.1372ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
    [
  +   'authority',
  +   'enforcement',
  +   'disposition',
  +   'docket'
  -   'evidence'
    ]
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-passages.test.mjs:11:9)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: [ 'authority', 'enforcement', 'disposition', 'docket' ],
    expected: [ 'evidence' ],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }
~~~

## research-budgets-red

Command: node --test tests/research-budgets.test.mjs

~~~text
✖ research collector does not fetch when all remaining fetch budget is reserved for another requirement (101.1632ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 630.7193

✖ failing tests:

test at tests\research-budgets.test.mjs:11:1
✖ research collector does not fetch when all remaining fetch budget is reserved for another requirement (101.1632ms)
  AssertionError [ERR_ASSERTION]: zero fetch allowance must cause no acquisition
  
  1 !== 0
  
      at file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-budgets.test.mjs:18:10
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-budgets.test.mjs:13:6)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 1,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }
~~~

## research-lifecycle-red

Command: node --test tests/research-lifecycle.test.mjs

~~~text
✖ research resumes after shutdown with prior acquired evidence and physical pause/cancel (164.1784ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 699.1862

✖ failing tests:

test at tests\research-lifecycle.test.mjs:11:1
✖ research resumes after shutdown with prior acquired evidence and physical pause/cancel (164.1784ms)
  AssertionError [ERR_ASSERTION]: resume must assess retained pre-shutdown evidence
  + actual - expected
  
  + 'not_established'
  - 'candidate_supported'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-lifecycle.test.mjs:23:10)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'not_established',
    expected: 'candidate_supported',
    operator: 'strictEqual',
    diff: 'simple'
  }
~~~

## research-checkpoints-red

Command: node --test tests/research-lifecycle.test.mjs tests/research-budgets.test.mjs

~~~text
✔ research collector does not fetch when all remaining fetch budget is reserved for another requirement (116.512ms)
✖ research refuses requirement support referencing absent retained evidence (142.2943ms)
✖ research resumes after shutdown with prior acquired evidence and physical pause/cancel (201.679ms)
ℹ tests 3
ℹ suites 0
ℹ pass 1
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1295.3442

✖ failing tests:

test at tests\research-budgets.test.mjs:21:1
✖ research refuses requirement support referencing absent retained evidence (142.2943ms)
  AssertionError [ERR_ASSERTION]: Missing expected exception.
      at file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-budgets.test.mjs:23:156
      at AsyncLocalStorage.run (node:internal/async_local_storage/async_context_frame:65:14)
      at withResearchStore (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/research/store.ts:3:69)
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-budgets.test.mjs:23:6)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: /INVALID_RESEARCH_EVIDENCE/,
    operator: 'throws',
    diff: 'simple'
  }

test at tests\research-lifecycle.test.mjs:11:1
✖ research resumes after shutdown with prior acquired evidence and physical pause/cancel (201.679ms)
  AssertionError [ERR_ASSERTION]: query attempts must be durably checkpointed
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-lifecycle.test.mjs:19:10)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }
~~~

## research-outcomes-red

Command: node --test tests/research-outcomes.test.mjs

~~~text
✖ seed source evidence is retained but failed discovery prevents COMPLETE and preserves engine receipts (104.5074ms)
✖ partial source matching all requirements remains PARTIAL (118.2608ms)
ℹ tests 2
ℹ suites 0
ℹ pass 0
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 832.7733

✖ failing tests:

test at tests\research-outcomes.test.mjs:4:1
✖ seed source evidence is retained but failed discovery prevents COMPLETE and preserves engine receipts (104.5074ms)
  AssertionError [ERR_ASSERTION]: seed URLs must actually be acquired
  
  0 !== 1
  
      at file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-outcomes.test.mjs:4:776
      at async fixture (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-outcomes.test.mjs:2:336)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 0,
    expected: 1,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\research-outcomes.test.mjs:5:1
✖ partial source matching all requirements remains PARTIAL (118.2608ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + 'COMPLETE'
  - 'PARTIAL'
  
      at file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-outcomes.test.mjs:5:677
      at async fixture (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-outcomes.test.mjs:2:336)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'COMPLETE',
    expected: 'PARTIAL',
    operator: 'strictEqual',
    diff: 'simple'
  }
~~~

## research-deadline-red

Command: node --test tests/research-lifecycle.test.mjs

~~~text
✔ research resumes after shutdown with prior acquired evidence and physical pause/cancel (281.0969ms)
✖ research active deadline budget persists across pause and resume (183.7893ms)
ℹ tests 2
ℹ suites 0
ℹ pass 1
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1341.0696

✖ failing tests:

test at tests\research-lifecycle.test.mjs:28:1
✖ research active deadline budget persists across pause and resume (183.7893ms)
  AssertionError [ERR_ASSERTION]: pause retains a reduced active-time budget
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-lifecycle.test.mjs:32:259)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }
~~~

## research-restart-deadline-red

Command: node --test tests/research-budgets.test.mjs

~~~text
✔ research collector does not fetch when all remaining fetch budget is reserved for another requirement (68.4599ms)
✖ unexpected restart conservatively expires elapsed deadline without new network work (1056.4644ms)
✔ research refuses requirement support referencing absent retained evidence (47.7496ms)
ℹ tests 3
ℹ suites 0
ℹ pass 2
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1543.9923

✖ failing tests:

test at tests\research-budgets.test.mjs:22:1
✖ unexpected restart conservatively expires elapsed deadline without new network work (1056.4644ms)
  AssertionError [ERR_ASSERTION]: expired work must not dispatch a new search
  
  339 !== 0
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-budgets.test.mjs:27:52)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 339,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }
~~~

## research-duplicate-budget-red

Command: node --test tests/research-outcomes.test.mjs

~~~text
✔ seed source evidence is retained but failed discovery prevents COMPLETE and preserves engine receipts (212.4617ms)
✔ partial source matching all requirements remains PARTIAL (140.4553ms)
✖ repeated failing discovery does not evade the physical search-call budget (1101.678ms)
ℹ tests 3
ℹ suites 0
ℹ pass 2
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2200.4663

✖ failing tests:

test at tests\research-outcomes.test.mjs:6:1
✖ repeated failing discovery does not evade the physical search-call budget (1101.678ms)
  AssertionError [ERR_ASSERTION]: physical searches 210 exceeded configured budget
      at file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-outcomes.test.mjs:8:317
      at async fixture (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-outcomes.test.mjs:2:336)
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-outcomes.test.mjs:8:2)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }
~~~

## research-core-green

Command: node --test tests/research-budgets.test.mjs tests/research-lifecycle.test.mjs tests/research-outcomes.test.mjs tests/research-passages.test.mjs tests/research.test.mjs

~~~text
✔ research collector does not fetch when all remaining fetch budget is reserved for another requirement (562.5983ms)
✔ unexpected restart conservatively expires elapsed deadline without new network work (294.9046ms)
✔ research refuses requirement support referencing absent retained evidence (331.1507ms)
✔ research resumes after shutdown with prior acquired evidence and physical pause/cancel (856.0798ms)
✔ research active deadline budget persists across pause and resume (397.232ms)
✔ seed source evidence is retained but failed discovery prevents COMPLETE and preserves engine receipts (483.2751ms)
✔ partial source matching all requirements remains PARTIAL (227.3417ms)
✔ repeated failing discovery does not evade the physical search-call budget (222.9503ms)
✔ research passage offsets match retained source after trimming whitespace (3.4364ms)
✔ research uses generic planning unless legal mode is explicitly requested (8.4418ms)
✔ research persists shared runs, captures full evidence and exports exact supported passages without synthesis (608.8956ms)
ℹ tests 11
ℹ suites 0
ℹ pass 11
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2944.1482
~~~

## Direct Platform shutdown boundary

Baseline command: node --test tests/research-lifecycle.test.mjs. Baseline passed2 failed0 skipped0. The new active-work test used a real pending research fetch and actual AbortSignal; a database-close observer recorded whether work was still active. Assertion RED observed 1 active request at database close. Platform.close now awaits research.close before native shutdown and SQLite close, and memoizes its closing promise for concurrent/repeated callers. The test verifies physical request interruption before database closure, followed by repeated platform/research closes. HTTP service.close already closes research and remains compatible with this repeated shutdown.

Exact RED/GREEN command: node --test tests/research-lifecycle.test.mjs

### RED

~~~text
✔ research resumes after shutdown with prior acquired evidence and physical pause/cancel (317.0015ms)
✔ research active deadline budget persists across pause and resume (262.5471ms)
✖ direct Platform close physically interrupts active research before closing its shared database (175.8456ms)
ℹ tests 3
ℹ suites 0
ℹ pass 2
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1044.1005

✖ failing tests:

test at tests\research-lifecycle.test.mjs:34:1
✖ direct Platform close physically interrupts active research before closing its shared database (175.8456ms)
  AssertionError [ERR_ASSERTION]: database close must wait for physical research interruption
  
  1 !== 0
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-lifecycle.test.mjs:44:10)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 1,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }
~~~

### GREEN

~~~text
✔ research resumes after shutdown with prior acquired evidence and physical pause/cancel (559.0784ms)
✔ research active deadline budget persists across pause and resume (263.2925ms)
✔ direct Platform close physically interrupts active research before closing its shared database (159.0818ms)
ℹ tests 3
ℹ suites 0
ℹ pass 3
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1358.5552
~~~

## Widened shutdown verification green

Command: node --test tests/research-budgets.test.mjs tests/research-lifecycle.test.mjs tests/research-outcomes.test.mjs tests/research-passages.test.mjs tests/research.test.mjs

~~~text
✔ research collector does not fetch when all remaining fetch budget is reserved for another requirement (925.6237ms)
✔ unexpected restart conservatively expires elapsed deadline without new network work (1091.5946ms)
✔ research refuses requirement support referencing absent retained evidence (674.6707ms)
✔ research resumes after shutdown with prior acquired evidence and physical pause/cancel (2695.4988ms)
✔ research active deadline budget persists across pause and resume (3505.3828ms)
✔ direct Platform close physically interrupts active research before closing its shared database (1740.7577ms)
✔ seed source evidence is retained but failed discovery prevents COMPLETE and preserves engine receipts (2306.3045ms)
✔ partial source matching all requirements remains PARTIAL (1054.2441ms)
✔ repeated failing discovery does not evade the physical search-call budget (1033.4728ms)
✔ research passage offsets match retained source after trimming whitespace (8.6175ms)
✔ research uses generic planning unless legal mode is explicitly requested (9.4484ms)
✔ research persists shared runs, captures full evidence and exports exact supported passages without synthesis (1554.8624ms)
ℹ tests 12
ℹ suites 0
ℹ pass 12
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 9334.8621
~~~
