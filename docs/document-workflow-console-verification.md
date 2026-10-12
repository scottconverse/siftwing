# PDF and cited-draft console workflow

This slice turns the already implemented APIs into explicit product controls: selected retained PDF evidence → bounded CPU document job → progress/result/page review → selected completed document jobs plus an explicit research run and frozen route → cited draft inspection. It reuses the existing console `call`/`action`/DOM and document/research/model APIs; no new framework, dependency, job controller, provider selection or inference adapter was added.

Read the current document console, console markup, synthesis contract and adjacent picker/transport tests before edits. Baseline used only the existing related lightweight suites. Owned edits are `apps/document-console.js`, `apps/console.html`, the existing `tests/model-console.test.mjs` single functional case and this report. Root subsequently requested exact subspan OCR review; `apps/operations.mjs` additionally changes review wording and adds an explicit 12,000-character/4M-canonical-offset range guard. Core subspan review, overlap revocation and synthesis eligibility remain evidence_reuse-owned. Existing source-backed service provenance remains unchanged; these edits are interface glue.

## Explicit workflow

The PDF panel accepts a retained evidence ID, page budget 1–500 and CPU deadline 1–600 seconds. A button copies selected evidence without creating a job. Start explicitly calls document_create; list/inspect/cancel reuse existing APIs. Inspection displays execution/outcome/progress plus the complete result, all-page ledger and receipt; completed inspection prefills the review run ID. Failed and partial jobs preserve their errors/gaps. No automatic acquisition, OCR, retry or model load runs on page open.

The cited-draft panel accepts a completed research run and retained frozen route. A button copies the operator's current explicit selections where available; it does not choose a default. Up to four explicitly selected completed document jobs may be attached; their originals must belong to the research packet, enforced server-side. Start explicitly calls synthesis_create with bounded requested tokens/deadline. List/inspect/cancel expose execution, PARTIAL/error state, answer, omissions, citations, document page/channel/offset provenance and the full retained model invocation receipt. Semantic support remains unverified. Unreviewed OCR stays withheld. No automatic generation, provider fallback, loading or route creation is introduced.

## Exact OCR range refinement

Parent actual visual review found whole-passage approval too coarse; the console now retains full OCR context beside the page image and offers absolute start/end selection within the canonical OCR parent. It displays the exact selected slice without normalization/repair. Only nonempty contained integer ranges ≤12,000 characters and canonical end ≤4M are accepted; core additionally validates original/image/fulltext hashes and OCR channel. Changing range resets critical-value acknowledgement. Verified-exact attests every critical value only in that selected range. Default decision remains uncertain; unreviewed ranges and newer overlapping uncertain/rejected decisions are withheld by core.

## Verification scope

One functional case reuses the existing VM browser/API fixture, without adding a new harness or cases matrix. It checks that script initialization sends no requests, explicit bounded document start sends the existing API contract, PARTIAL ledger is visible, synthesis uses selected completed document IDs and the supplied retained route, omissions/answer remain visible, and exact OCR range selection displays the canonical substring while resetting critical acknowledgement. Actual OCR, provider generation, visual comparison and rendered browser behavior are parent-owned and not claimed by these tests.

Baseline `node --test tests/model-console.test.mjs tests/document-transports.test.mjs`: 25 tests passed before edits. Functional RED failed on `Explicit document start dispatches the existing API`, because controls had no workflow implementation. Initial/final workflow GREEN passed 26. The same case then reproduced missing range display (`'' !== 'OCR'`) before the selected-range refinement; affected GREEN remained 26. Exact output is appended below. No skipped cases or warnings in these test runs.

`node --check apps/document-console.js` exited 0. `git diff --check` was previously clean for these files. No commit/push, service configuration/restart, actual OCR/model run, install or download performed by this child. The first attempted PowerShell test-file edit had quoting syntax error (`Unexpected token 'documentReviewPage=' in expression or statement`), executed no mutation, and was corrected using a literal here-string; it is not counted as test evidence.

Security: existing authenticated operations and bounded schemas are reused. Text/receipt rendering uses textContent; no unsafe HTML, prompt shell interpolation, auth-directory access or secret content introduced. IDs and numeric limits are checked before expensive actions, then validated authoritatively by shared services. Read-only error/receipt failures display explicit messages. No new dependency. Initial, empty, running, partial, failed and completed states have product copy; actual desktop/mobile/browser-console check remains parent-owned after freeze.


### Baseline

Command: node --test tests/model-console.test.mjs tests/document-transports.test.mjs

Full log: work/document-workflow-baseline.txt

ℹ tests 25
ℹ suites 0
ℹ pass 25
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1139.2077


### Functional RED

Command: node --test tests/model-console.test.mjs

Full log: work/document-workflow-red.txt

✖ document console starts only explicit bounded jobs and synthesis uses selected completed documents and retained route (2.2171ms)
ℹ tests 21
ℹ suites 0
ℹ pass 20
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 142.4141

✖ failing tests:

test at tests\model-console.test.mjs:102:1
✖ document console starts only explicit bounded jobs and synthesis uses selected completed documents and retained route (2.2171ms)
  AssertionError [ERR_ASSERTION]: Explicit document start dispatches the existing API
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/model-console.test.mjs:103:1170)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }


### Initial GREEN

Command: node --test tests/model-console.test.mjs tests/document-transports.test.mjs

Full log: work/document-workflow-green.txt

ℹ tests 26
ℹ suites 0
ℹ pass 26
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1149.46


### Workflow confirmed GREEN

Command: node --test tests/model-console.test.mjs tests/document-transports.test.mjs

Full log: work/document-workflow-final-green.txt

ℹ tests 26
ℹ suites 0
ℹ pass 26
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1042.6765


### Range RED

Command: node --test tests/model-console.test.mjs

Full log: work/document-span-red.txt

✖ document console starts only explicit bounded jobs and synthesis uses selected completed documents and retained route (2.3191ms)
ℹ tests 21
ℹ suites 0
ℹ pass 20
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 130.3576

✖ failing tests:

test at tests\model-console.test.mjs:102:1
✖ document console starts only explicit bounded jobs and synthesis uses selected completed documents and retained route (2.3191ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  '' !== 'OCR'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/model-console.test.mjs:103:2756)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: '',
    expected: 'OCR',
    operator: 'strictEqual',
    diff: 'simple'
  }


### Range GREEN

Command: node --test tests/model-console.test.mjs tests/document-transports.test.mjs

Full log: work/document-span-green.txt

ℹ tests 26
ℹ suites 0
ℹ pass 26
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1120.5206
