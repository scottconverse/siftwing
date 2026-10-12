# Retained OCR review interface verification

This report records the initial whole-passage interface checkpoint. The subsequent product workflow and exact contained OCR-range refinement supersede that restriction; see `document-workflow-console-verification.md`. Operation names and original/image/fulltext hash linkage remain the same. Reviews now attest only the selected range, with unreviewed text withheld.

Read original spec N12/N16 and section 5, current document worker/service/jobs, synthesis job contract, shared operations/server/CLI and console before implementation. N12 binds quotations to passages/offsets/page; N16 separates OCR and withholds uncertain critical values. The reviewed core design records an explicit whole-passage visual attestation bound to original PDF, page image and full canonical text hashes. Neither transport nor console can replace document IDs, rewrite OCR, infer confidence or verify semantic support.

This child owns `apps/operations.mjs`, the narrow document factory/static route changes in `apps/server.mjs`, one review section in `apps/console.html`, `apps/document-console.js`, one added case in `tests/document-transports.test.mjs` and this report. Core review/hash/image/synthesis eligibility work is owned by evidence_reuse. Existing selected project-backed services and console `action`/`call`/DOM patterns are reused; no framework, dependency, job store or harness was added. No actual OCR/model call, install/download, service restart, commit or push occurred.

## Shared contract

All bearer-authenticated HTTP/CLI/MCP adapters share these canonical operations; MCP advertises their existing `siftwing_` prefixes automatically:

- `document_page_image({runId,page})`: completed job maps to its retained document; core validates original and image hashes and returns bounded PNG base64 with `pageImageHash`, `originalBytesHash`, full canonical `textHash` and contentType. No caller-selected file path.
- `document_review({runId,page,start,end,textHash,pageImageHash,originalBytesHash,decision,reviewer,reviewerKind,method,criticalValuesChecked,notes?})`: decision is verified-exact/uncertain/rejected; reviewerKind human/agent is caller-declared, method visual-comparison. verified-exact requires criticalValuesChecked=true. Core requires the whole OCR passage and all fresh hash links; uncertain/rejected revokes previous eligibility. Server rejects extra replacement documentId and malformed fields.
- `document_review_get({runId,page,start,end})`: latest currently bound review receipt. No verification is created by readback.

Server `createDocuments` now receives the existing Platform for durable append-only core receipts. Completed run linkage is checked in core jobs before dispatch. Existing server factory ownership/restoration and prior document operations are preserved.

## Console

The small review section accepts a completed run/page, explicitly reads retained page and image, renders PNG beside canonical OCR text and selects whole OCR passages. Reviewer identity/kind, decision and optional notes are explicit. Default decision is uncertain; verified-exact additionally requires acknowledgement that every name, date, money amount, vote and table cell was visually compared. UI never guesses an attestation, edits OCR or automatically generates a new answer. Changing run/page invalidates cached review state; late inspection responses cannot restore old state.

Image CSP is narrowly `img-src 'self' data:`. Core admits PNG magic and a 16 MiB bound; client additionally checks explicit PNG contentType, bounded base64 and hash formats. DOM textContent renders all untrusted text/receipts. Source/page outcome and semanticSupportVerified=false remain unchanged. Actual browser layout, image rendering and human/agent visual comparison are parent-owned; this transport suite is not evidence that a real page was reviewed.

## Relevant verification and limitations

The new single regression uses the existing lightweight document transport fixture. It exercises real HTTP/MCP adapters and shared job linkage, required critical-value declaration, caller kind, rejection of replacement documentId and image dispatch. Core hash and eligibility behavior is independently tested by its owning agent; the small dispatch fixture does not pretend to run OCR or mechanically verify transcription. CLI uses the unchanged generic operation catalog/dispatch, already exercised by existing document tests; no separate live review CLI subprocess is claimed.

Initial sandbox baseline connections failed EACCES to owned loopback ports; this is an execution environment error, not a pre-existing code regression. Retried the same four lightweight fixtures unsandboxed and established GREEN before edits. Behavioral RED then failed 404 versus 200 for the missing operation. First post-edit attempt failed 400 because the fixture omitted the original source hash now required by the real job linkage guard; the fixture was corrected to return the actual retained evidence hash, without weakening that guard. Final affected suite passed all five cases. Full errors, warnings and verbatim summaries are appended below; only PASS spam is omitted.

`node --check apps/document-console.js` exited 0 with no output. No dependencies were added. Existing authentication is reused; no credential values or OAuth files read/logged; no unsafe HTML/eval or shell interpolation introduced. Native browser and actual OCR review evidence remain separate parent verification. Branch main; no child commit/push.

`git diff --check -- apps/operations.mjs apps/server.mjs apps/console.html apps/document-console.js tests/document-transports.test.mjs` exited 0 without whitespace errors. Its complete warning was `warning: in the working copy of 'apps/operations.mjs', CRLF will be replaced by LF the next time Git touches it`.


### baseline

Command: node --test tests/document-transports.test.mjs

Full log: work/document-review-baseline.txt

✖ HTTP detached documents use shared run history and retain partial all-page ledger offline (537.984ms)
✖ MCP document jobs cancel physical fixture work before terminal status and CLI shares retained ledger (53.0705ms)
✖ service close awaits document cancellation and restores injected service ownership (48.5248ms)
✖ retained document ledger survives service and shared platform reopen without acquisition or OCR (47.8793ms)
ℹ tests 4
ℹ suites 0
ℹ pass 0
ℹ fail 4
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1132.8143

✖ failing tests:

test at tests\document-transports.test.mjs:17:1
✖ HTTP detached documents use shared run history and retain partial all-page ledger offline (537.984ms)
  [TypeError: fetch failed] {
    [cause]: Error: connect EACCES 127.0.0.1:51753
        at TCPConnectWrap.afterConnect [as oncomplete] (node:net:2021:16) {
      errno: -4092,
      code: 'EACCES',
      syscall: 'connect',
      address: '127.0.0.1',
      port: 51753
    }
  }

test at tests\document-transports.test.mjs:19:1
✖ MCP document jobs cancel physical fixture work before terminal status and CLI shares retained ledger (53.0705ms)
  [TypeError: fetch failed] {
    [cause]: Error: connect EACCES 127.0.0.1:51755
        at TCPConnectWrap.afterConnect [as oncomplete] (node:net:2021:16) {
      errno: -4092,
      code: 'EACCES',
      syscall: 'connect',
      address: '127.0.0.1',
      port: 51755
    }
  }

test at tests\document-transports.test.mjs:21:1
✖ service close awaits document cancellation and restores injected service ownership (48.5248ms)
  [TypeError: fetch failed] {
    [cause]: Error: connect EACCES 127.0.0.1:51757
        at TCPConnectWrap.afterConnect [as oncomplete] (node:net:2021:16) {
      errno: -4092,
      code: 'EACCES',
      syscall: 'connect',
      address: '127.0.0.1',
      port: 51757
    }
  }

test at tests\document-transports.test.mjs:23:1
✖ retained document ledger survives service and shared platform reopen without acquisition or OCR (47.8793ms)
  [TypeError: fetch failed] {
    [cause]: Error: connect EACCES 127.0.0.1:51759
        at TCPConnectWrap.afterConnect [as oncomplete] (node:net:2021:16) {
      errno: -4092,
      code: 'EACCES',
      syscall: 'connect',
      address: '127.0.0.1',
      port: 51759
    }
  }


### baseline-confirmed

Command: node --test tests/document-transports.test.mjs

Full log: work/document-review-baseline-confirmed.txt

ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1414.884


### red

Command: node --test tests/document-transports.test.mjs

Full log: work/document-review-red.txt

✖ review and retained image operations use completed run linkage and explicit attestation across HTTP and MCP (35.0861ms)
ℹ tests 5
ℹ suites 0
ℹ pass 4
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1068.1744

✖ failing tests:

test at tests\document-transports.test.mjs:24:1
✖ review and retained image operations use completed run linkage and explicit attestation across HTTP and MCP (35.0861ms)
  AssertionError [ERR_ASSERTION]: Completed document review is exposed through shared operation
  
  404 !== 200
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/document-transports.test.mjs:27:59)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 404,
    expected: 200,
    operator: 'strictEqual',
    diff: 'simple'
  }


### green

Command: node --test tests/document-transports.test.mjs

Full log: work/document-review-green.txt

✖ review and retained image operations use completed run linkage and explicit attestation across HTTP and MCP (31.1561ms)
ℹ tests 5
ℹ suites 0
ℹ pass 4
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1112.8689

✖ failing tests:

test at tests\document-transports.test.mjs:24:1
✖ review and retained image operations use completed run linkage and explicit attestation across HTTP and MCP (31.1561ms)
  AssertionError [ERR_ASSERTION]: Completed document review is exposed through shared operation
  
  400 !== 200
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/document-transports.test.mjs:27:59)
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


### final-green

Command: node --test tests/document-transports.test.mjs

Full log: work/document-review-final-green.txt

ℹ tests 5
ℹ suites 0
ℹ pass 5
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1173.4213
