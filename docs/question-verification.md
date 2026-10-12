# Question-to-cited-answer orchestration

The API-neutral question workflow connects the existing retained-evidence research service, durable document jobs and durable synthesis jobs. It adds orchestration/storage glue, not new discovery, OCR, citation validators, model dispatch or a separate database. Existing documents/jobs.ts and synthesis/jobs.ts lifecycle, shared Platform entities and atomic INPUT/OUTPUT storage patterns were read and adapted. Actual Wagalo research/planner/passages and Wigolo acquisition/citation reuse remain in their existing invoked modules. Original spec N12–N17/N21 and the approved PRD research workflow were read first.

`createQuestionJobs({platform,research,documentJobs,synthesisJobs,evidenceStore,broker})` exposes create/get/list/result/export/cancel/close. Durable run kind is question; transport names are owned by the shared API slice. An existing exact frozen routeId is required before any child work. It never chooses a model, changes a route, loads/unloads models, approves OCR, requests provider tools or falls back/retries generation.

Create args: question (1–10000 characters), routeId, optional requirements (20 entries, 1000 characters each), optional public-protocol seedUrls (30 entries, 4000 characters each, no URL credentials). Budgets: maxSearches default 4 (1–20), maxFetches default 8 (1–30), overall deadlineMs default 180000 (1000–300000), researchDeadlineMs default 60000 (1000–180000), maxDocuments default 2 (0–4), maxPages default 3 (1–50), documentTimeoutSecs default 90 (1–150), maxTokens default 800 (1–8192), synthesisTimeoutMs default 45000 (1–45000). OCR defaults false and is an explicit caller option. A scanned/mixed document with OCR disabled retains an OCR_DISABLED gap. Acquisition's existing network/SSRF/robots rules still apply.

Execution is sequential research → retained PDF extraction within count/page/time bounds → cited synthesis using successful document attachments. Remaining overall time clamps each child budget. All omitted PDFs, failed/partial document jobs and disabled OCR are explicit gaps. Failed document jobs are not silently treated as successful attachments. Gaps force PARTIAL even if the usable synthesis child reports COMPLETE. Ordinary text sources remain usable alongside failed PDFs.

The same input/output envelopes preserve researchRunId, documentRunIds, synthesisRunId, stage progress, original research packet/engine receipts, document summaries, child synthesis output, cited answer, omissions and invocation receipt. If all usable content is unreviewed OCR, synthesis excludes it before broker dispatch; the question returns a PARTIAL evidence brief with answer null and claims empty, preserving the actual failed synthesis child and NO_ELIGIBLE_PASSAGES omissions. It does not claim a cited answer. Other synthesis failures remain FAILED. Semantic support remains false throughout; orchestration does not implement the still-required semantic/entity/date/conditional/attribution/contradiction assessment gate.

Cancel and close abort the parent wait, call the active child's existing cancel method and await that promise before parent settlement. They do not close shared child services or the broker. The physical child may take longer than the declared deadline to settle if an injected/noncooperative operation ignores cancellation; no physical kill or hard wall-clock termination is claimed by the orchestration. Underlying actual OCR and broker services retain their own cancellation mechanisms. Repeated close shares its settlement promise. Cancelled synthesis receipt linkage is recovered from the settled child where available.

Startup helper `quarantineInterruptedQuestionChildren(platform)` MUST run before constructing the auto-recovering research service. It only changes READY/RUNNING children belonging to a question already marked FAILED with Platform's exact interrupted marker. This prevents an interrupted question's orphan research child from automatically acquiring more sources under a dead parent deadline. The question constructor also quarantines interrupted parent state, and no question generation or worker replay occurs. Previous successful-looking output under an unsuccessful run is quarantined with answer null. API/console/server wiring and observed UI verification belong to the transport slice.

Read-before-write covered child services/jobs, evidence contracts, existing research and synthesis lifecycle tests, spec/PRD sections, plus the new module after edits. Inputs use strict Zod schemas; no credential values or additional dependencies were introduced. No unsafe rendering, eval or executable input is added. HTTP authorization remains in existing shared operations/server glue. New source is limited to the question module and one focused test; unrelated shared files were preserved. No live source/provider request, OCR, model load, install, global configuration change, commit or push occurred in this slice.

One focused test uses real Platform/evidence/research/document-jobs/synthesis-service/synthesis-jobs, with explicitly synthetic discovery/worker/broker boundaries. It verifies actual child links and PDF page citations, unreviewed OCR withholding without another broker call, physical cancellation settlement before parent ABORTED, and orphan child quarantine. It is an integrated fixture proof, not a measured real question product run. Existing child-job regressions are included. Failure during child cancellation when the underlying service itself cannot settle, large disk allocations in evidence readBytes, authenticated reviewer identity and broad end-to-end answer quality remain limitations.

The first unchanged baseline under restricted execution had two SYNTHESIS_RESULT_NOT_AVAILABLE failures; identical native execution passed all 14. The difference was isolated before new question code, and those restricted failures are retained below rather than called a question regression. Meaningful RED assertions were premature immediate success instead of executing children, and an orphan child remaining RUNNING instead of being quarantined. Exact command outputs follow; only per-test PASS lines are omitted.

Restricted baseline command: node --test tests/documents-config.test.mjs tests/synthesis-jobs.test.mjs tests/research-outcomes.test.mjs
~~~text
✖ failed cited responses retain invocation receipt and failure output through shared platform reopen (43.3376ms)
✖ repeated synthesis job close awaits actual fixture settlement and blocks new jobs (23.6921ms)
ℹ tests 14
ℹ suites 0
ℹ pass 12
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 977.6778

✖ failing tests:

test at tests\synthesis-jobs.test.mjs:5:1
✖ failed cited responses retain invocation receipt and failure output through shared platform reopen (43.3376ms)
  Error: SYNTHESIS_RESULT_NOT_AVAILABLE
      at Object.result (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/synthesis/jobs.ts:11:140)
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/synthesis-jobs.test.mjs:5:733)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)

test at tests\synthesis-jobs.test.mjs:6:1
✖ repeated synthesis job close awaits actual fixture settlement and blocks new jobs (23.6921ms)
  Error: SYNTHESIS_RESULT_NOT_AVAILABLE
      at Object.result (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/synthesis/jobs.ts:11:140)
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/synthesis-jobs.test.mjs:6:889)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)
~~~

Identical native baseline command:
~~~text
ℹ tests 14
ℹ suites 0
ℹ pass 14
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 652.143
~~~

Question RED command: node --test tests/questions.test.mjs (native)
~~~text
✖ one question links retained PDF extraction and cited synthesis, withholds unreviewed OCR, and cancellation awaits its actual child settlement (23.4918ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 204.0379

✖ failing tests:

test at tests\questions.test.mjs:15:1
✖ one question links retained PDF extraction and cited synthesis, withholds unreviewed OCR, and cancellation awaits its actual child settlement (23.4918ms)
  AssertionError [ERR_ASSERTION]: question must execute the existing child services instead of claiming immediate success
  + actual - expected
  
  + 'SUCCEEDED'
  - 'RUNNING'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/questions.test.mjs:29:39)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'SUCCEEDED',
    expected: 'RUNNING',
    operator: 'strictEqual',
    diff: 'simple'
  }
~~~

Recovery RED command: node --test tests/questions.test.mjs (native)
~~~text
✖ one question links retained PDF extraction and cited synthesis, withholds unreviewed OCR, and cancellation awaits its actual child settlement (800.1963ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 992.7511

✖ failing tests:

test at tests\questions.test.mjs:15:1
✖ one question links retained PDF extraction and cited synthesis, withholds unreviewed OCR, and cancellation awaits its actual child settlement (800.1963ms)
  AssertionError [ERR_ASSERTION]: orphan research must not automatically replay after parent interruption
  + actual - expected
  
  + 'RUNNING'
  - 'FAILED'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/questions.test.mjs:34:58)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'RUNNING',
    expected: 'FAILED',
    operator: 'strictEqual',
    diff: 'simple'
  }
~~~

Final command: node --test tests/questions.test.mjs tests/documents-config.test.mjs tests/synthesis-jobs.test.mjs tests/research-outcomes.test.mjs (native)
~~~text
ℹ tests 15
ℹ suites 0
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1030.0853
~~~
