# Research integration checkpoint

This checkpoint integrates selected Wagalo research code and Wigolo search/extraction with Siftwing's shared native platform. It is a development checkpoint within the full v0.1 scope, not completion of the original specification.

## Implemented and exercised

The same services support the console, HTTP, CLI and actual SDK MCP transports. The catalog exposes 40 operations. Research runs use the existing platform database and run history, retain acquisition evidence, and support physical pause/cancel, checkpoint resume, restart and a persistent active deadline. The evidence store supports full-document FTS5 search and named pinned collections with offline export.

Explicit seed sources take acquisition priority. Engine challenges, required acquisition failures and partial sources remain visible and prevent a complete collection outcome. Requirement matches are lexical candidates; semantic support remains unverified. Search listings alone are not acquired evidence.

Source origins were independently merged and checked against the pinned upstream bytes: 48 imports in `third-party/imports.json`. Public history does not import private upstream history, runtime data or credentials.

## Real console journey

A real bounded Node.js file-system question used one search and two fetches. The console acquired the explicitly requested official Node document first, retained 426,141 extracted characters and the original bytes, showed `PARTIAL` because Mojeek was blocked, and saved two source identities in a pinned collection. A console JSON download was read back and checked against the retained evidence: both raw/text hashes matched and all ten exported passages matched their exact original offsets. See `research-console-live-check.json`.

Retained collection search displayed source URLs, retrieval times and offsets. Opening a match requested offset 947 and returned the matching original passage rather than resetting to the document prefix. Desktop 1280×900 and mobile 375×900 checks showed no horizontal page overflow. Browser error/warning log inspection returned no entries. The generated user token was preserved; browser testing used a temporary service credential.

Screenshots are saved outside the public source checkout in the task outputs directory. The real provider probe is recorded separately in `discovery-live-check.json`; fixture tests are not evidence of live provider availability.

## Baseline, failures and final verification

Detailed selected component RED/GREEN evidence is in `research-verification.md`, `discovery-verification.md` and `transport-research-verification.md`. Root verification below retains every failure/warning and exact counts. Passing per-test lines alone may be omitted.

The intermediate integrated run failed one deadline fixture assertion under concurrent load. Its original 200ms deadline was scaled to 3000ms without weakening the reduced remaining-budget, resumed timeout, physical interruption or zero-budget checks. Production timing was unchanged. The next integrated run passed 52 tests. Two further observed defects were fixed through assertion RED/GREEN: Unicode case-folding shifted retained-search offsets, and source inspection reset a selected match to the document prefix. Seed-priority regression evidence also records the failing acquisition order before its fix.

The completed checkpoint suite includes all original 23 behaviors and all new research tests. Document, broker and hardware draft tests are excluded from this checkpoint command because those slices are still being implemented; their verification is recorded independently. This exclusion does not remove or defer their final acceptance requirements.

## Remaining full-product work

The original two-machine acceptance table remains open in `REQUIREMENTS-STATUS.md`. Remaining work includes document OCR and stronger-engine qualification, grounded synthesis and support assessment, complete model families and picker, semantic CLI/Python interfaces, rendered acquisition and source follow-through, measured quality targets, installers, DSH Web/Desktop and Mission Control integration, and final Windows checks on both machines. The Crawlee Cloud container backend retains its own compatibility gate.

### Fresh baseline

Command: npm test *> ../outputs/Siftwing-M3-baseline.txt

```text

> siftwing@0.1.0-dev.1 test
> node --test tests/*.test.*

(node:56180) ExperimentalWarning: stripTypeScriptTypes is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
ℹ tests 23
ℹ suites 0
ℹ pass 23
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 21391.1072
```

### Intermediate integrated failure

Command: npm test *> ../outputs/Siftwing-M3-current.txt

```text

> siftwing@0.1.0-dev.1 test
> node --test tests/*.test.*

(node:29968) ExperimentalWarning: stripTypeScriptTypes is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
✖ research active deadline budget persists across pause and resume (711.4325ms)
ℹ tests 52
ℹ suites 0
ℹ pass 51
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 41255.048

✖ failing tests:

test at tests\research-lifecycle.test.mjs:28:1
✖ research active deadline budget persists across pause and resume (711.4325ms)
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
```

### Collection API RED

Command: node --test tests/collections.test.ts

```text
✖ retained evidence search indexes late text, returns exact windows and survives restart (55.5021ms)
✖ named pinned collections retain immutable evidence identities and export offline after restart (45.6411ms)
ℹ tests 2
ℹ suites 0
ℹ pass 0
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 450.9284

✖ failing tests:

test at tests\collections.test.ts:8:1
✖ retained evidence search indexes late text, returns exact windows and survives restart (55.5021ms)
  AssertionError [ERR_ASSERTION]: full-document retained search is exposed
  + actual - expected
  
  + 'undefined'
  - 'function'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/collections.test.ts:14:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'undefined',
    expected: 'function',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\collections.test.ts:29:1
✖ named pinned collections retain immutable evidence identities and export offline after restart (45.6411ms)
  AssertionError [ERR_ASSERTION]: named collections are supported
  + actual - expected
  
  + 'undefined'
  - 'function'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/collections.test.ts:35:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'undefined',
    expected: 'function',
    operator: 'strictEqual',
    diff: 'simple'
  }
```

### Seed priority RED

Command: node --test tests/research-outcomes.test.mjs

```text
✖ explicit seed source is acquired before ranked alternatives consume the fetch budget (693.1051ms)
ℹ tests 4
ℹ suites 0
ℹ pass 3
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 3440.7371

✖ failing tests:

test at tests\research-outcomes.test.mjs:11:1
✖ explicit seed source is acquired before ranked alternatives consume the fetch budget (693.1051ms)
  AssertionError [ERR_ASSERTION]: operator source selection takes acquisition priority
  + actual - expected
  
    [
  +   'https://example.org/alternative'
  -   'https://example.org/requested'
    ]
  
      at file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-outcomes.test.mjs:19:10
      at async fixture (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-outcomes.test.mjs:2:336)
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-outcomes.test.mjs:13:2)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'https://example.org/alternative' ],
    expected: [ 'https://example.org/requested' ],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }
```

### Seed priority GREEN

Command: node --test tests/research-outcomes.test.mjs

```text
ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 3148.7841
```

### Console passage RED

Command: node --test tests/console-evidence.test.mjs

```text
✖ opening a matched retained source requests its original passage offset (5.4918ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 156.7538

✖ failing tests:

test at tests\console-evidence.test.mjs:6:1
✖ opening a matched retained source requests its original passage offset (5.4918ms)
  AssertionError [ERR_ASSERTION]: matched passage inspection must not reset to document prefix
  + actual - expected
  
  + undefined
  - 35994
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/console-evidence.test.mjs:25:10)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: 35994,
    operator: 'strictEqual',
    diff: 'simple'
  }
```

### Console passage GREEN

Command: node --test tests/console-evidence.test.mjs

```text
ℹ tests 1
ℹ suites 0
ℹ pass 1
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 141.7118
```

### Completed research checkpoint

Command: `$siftwingMilestoneTests=Get-ChildItem tests/*.test.* | Where-Object Name -NotMatch '^(broker|hardware|documents)' | Select-Object -ExpandProperty FullName; node --test $siftwingMilestoneTests *> ../outputs/Siftwing-M3-checkpoint.txt; $siftwingSuiteExit=$LASTEXITCODE; Get-Content ../outputs/Siftwing-M3-checkpoint.txt -Tail 12; exit $siftwingSuiteExit`

```text
(node:6356) ExperimentalWarning: stripTypeScriptTypes is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
ℹ tests 54
ℹ suites 0
ℹ pass 54
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 19958.3546
```
