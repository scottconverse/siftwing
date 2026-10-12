# Document worker verification

The native Windows one-page Docling/RapidOCR ONNX CPU run passed. The document milestone is **partial**, not a completed OCR acceptance gate. The four-page mixed corpus, rotation/table/critical-value corpus, standalone image input, stronger adapters and full internal model-call receipts remain unverified or unimplemented.

## Implementation and contracts

`packages/documents/service.ts` exports `createDocuments({dataDir,evidenceStore,pythonPath?,artifactsPath?,cpuWorkers?,onProgress?})`. Public operations are `process({evidenceId,ocr?,maxPages?,timeoutSecs?},{signal?,runId?})`, `get(documentId)`, `readPageImage(documentId,page)`, `catalog()` and `close()`. Source bytes must already be retained evidence; callers cannot supply arbitrary executable or local document paths. Inputs are strict; currently only PDF original bytes are supported. Outputs retain original evidence ID/hash, document identity, each page's classification/outcome/image hash, embedded and OCR channels, OCR cell boxes/confidence, exact UTF-16 passage offsets, table data/provenance and a raw Docling JSON file. Interpretation stays null. Unreviewed OCR passages are marked ineligible for supported-fact use; embedded eligibility is a source-channel flag, not a truth certification.

Wagalo's bounded worker settlement/cancellation pattern and rendering bounds were adapted first. The required Python backend addresses a demonstrated gap in all three inspected source projects. Exact source/target hashes and commits are in `packages/documents/source-origins.json`; inspected alternatives and official sources are in `docs/OCR-SOURCE-ASSESSMENT.md`.

The worker pool defaults to half logical cores. Manual verification overrides it to one CPU worker, with one numerical/inference thread. Every run checks at least 16 GiB available physical memory, then watches a 4 GiB worker RSS limit and the reserve. Offline artifact paths prevent runtime model downloads. A cancelled worker slot is released after actual process-tree closure. The worker monitors its supervisor PID and creation time; a forced supervisor-death test remains open. Internal model calls are explicitly `null` with `modelCallsComplete:false`, rather than claiming an empty invocation list. Catalog path-existence flags are configuration observations, not dependency/model integrity checks.

## Isolated provisioning

Used installed Python 3.12.10 in ignored `work/documents-venv`. No global Python, TextFlowKit ROCm, GPU driver or model-picker changes occurred.

```powershell
uv venv work/documents-venv --python 'C:/Users/scott/AppData/Local/Programs/Python/Python312/python.exe' --no-python-downloads
uv pip install --python work/documents-venv/Scripts/python.exe 'docling[rapidocr]==2.137.0' 'rapidocr==3.10.0' 'onnxruntime==1.31.0' 'pypdf==6.20.0' 'pillow==12.3.0' 'reportlab==5.0.1'
$env:HF_HOME = Join-Path (Get-Location) 'work/documents-artifacts/huggingface'
& work/documents-venv/Scripts/docling-tools.exe models download layout tableformer rapidocr --rapidocr-backend-lang onnxruntime:en -o work/documents-artifacts/models
```

Native installation completed with 110 resolved packages; exact freeze is `packages/documents/requirements-lock.txt`. Artifact provisioning completed with 50 files totaling 732,979,561 bytes; hashes/revisions are recorded in `packages/documents/artifacts-manifest.json`. This includes layout and TableFormer assets as well as English RapidOCR ONNX files. The dependency download included a 118.4 MiB CPU Torch package. These are setup downloads, not successful model-load claims. No Paddle/Chandra optional packages or weights were installed or loaded, and no optional weight license was accepted.

The sandboxed uv cache probe returned AccessDenied; the same authorized install through native execution succeeded. This did not establish a Windows user-permission limitation. Provisioning is reproducible through the isolated interpreter and lock rather than a global pip install.

## Behavioral RED/GREEN evidence

Counts below refer only to the named tests executed, never to excluded heavy tests. No assertions were weakened. The initial exploratory resource-policy prototype was discarded before recording the RED stub and restoring the implementation; it was not test-first from its first exploratory edit.

### Retained-source contract

Command: `node --test tests/documents.test.mjs` at the initial single-test checkpoint.

RED: tests 1, pass 0, fail 1, cancelled 0, skipped 0, todo 0; duration 258.677 ms. Test duration 49.2512 ms.

```text
AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
+ actual - expected
+ 'undefined'
- 'function'
    at TestContext.<anonymous> (tests/documents.test.mjs:11:13)
    at Test.run (node:internal/test_runner/test:1409:7)
    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)
generatedMessage: true; code: ERR_ASSERTION; actual: 'undefined'; expected: 'function'; operator: strictEqual; diff: simple
```

GREEN: tests 1, pass 1, fail 0, cancelled 0, skipped 0, todo 0; duration 378.7286 ms. This proved the API/source requirement, not inference.

### Mixed PDF behavior remains RED / deferred

Command: `node --test --test-name-pattern='real generated' tests/documents.test.mjs`.

The first unavailable-worker exception was infrastructure feedback and was not accepted as behavioral RED. The corrected assertion checkpoint was RED: tests 1, pass 0, fail 1, cancelled 0, skipped 0, todo 0; duration 728.5181 ms, test 501.453 ms.

```text
AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
+ actual - expected
+ 'FAILED'
- 'PARTIAL'
    at TestContext.<anonymous> (tests/documents.test.mjs:18:410)
    at Test.run (node:internal/test_runner/test:1409:7)
    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)
generatedMessage: true; code: ERR_ASSERTION; actual: 'FAILED'; expected: 'PARTIAL'; operator: strictEqual; diff: simple
```

The implementation now supplies the real baseline and a pure all-page ledger test passes, but the actual four-page assertion has **not** been rerun to GREEN. The game memory constraint defers that run. No skip or synthetic OCR result replaces this gate.

### Physical-memory reserve

Command: `node --test --test-name-pattern='physical memory reserve' tests/documents.test.mjs`.

RED: tests 1, pass 0, fail 1, cancelled 0, skipped 0, todo 0; duration 265.0185 ms, test 1.4863 ms.

```text
AssertionError [ERR_ASSERTION]: Missing expected exception.
    at TestContext.<anonymous> (tests/documents.test.mjs:13:9)
    at Test.runInAsyncScope (node:async_hooks:227:14)
    at Test.run (node:internal/test_runner/test:1402:25)
    at Test.start (node:internal/test_runner/test:1262:17)
    at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17)
generatedMessage: false; code: ERR_ASSERTION; actual: undefined; expected: /memory/i; operator: throws; diff: simple
```

GREEN command: `node --test --test-name-pattern='physical memory reserve|document service requires' tests/documents.test.mjs`. Tests 2, pass 2, fail 0, cancelled 0, skipped 0, todo 0; duration 526.1708 ms. Test durations 5.2611 and 61.801 ms.

### All-page ledger and Unicode passage offsets

Command: `node --test --test-name-pattern='source fixture ledger' tests/documents.test.mjs`.

The Python fixture supplies declared synthetic text/scanned/mixed/blank/skipped entries and uncertain OCR. It exercises finalization without loading Docling, OCR or numerical models. It does not prove mixed-page OCR acquisition.

RED: tests 1, pass 0, fail 1, cancelled 0, skipped 0, todo 0; duration 752.0753 ms, test 389.8886 ms.

```text
AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
+ actual - expected
+ undefined
- 'PARTIAL'
    at TestContext.<anonymous> (tests/documents.test.mjs:19:318)
    at Test.runInAsyncScope (node:async_hooks:227:14)
    at Test.run (node:internal/test_runner/test:1402:25)
    at Test.start (node:internal/test_runner/test:1262:17)
    at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17)
generatedMessage: true; code: ERR_ASSERTION; actual: undefined; expected: 'PARTIAL'; operator: strictEqual; diff: simple
```

GREEN: tests 1, pass 1, fail 0, cancelled 0, skipped 0, todo 0; duration 507.1679 ms, test 242.3711 ms. Assertions retain every page, uncertainty, failed/explicitly skipped outcomes, no interpretation, unsupported OCR fact flag and exact JS slices across an emoji.

## Native one-page inference: failed hypotheses and measured result

Command for every attempt: `node --test --test-name-pattern='one scanned PDF page' tests/documents.test.mjs` using the isolated interpreter. The generated one-page PDF contains a raster image of two known lines; no embedded text. Its assertion requires actual OCR text, empty embedded channel, CPU/ONNX receipt and OCR cell confidence/boxes.

Two attempts exhausted the 150-second deadline. Both failed with this complete error stack:

```text
DOMException [TimeoutError]: The operation was aborted due to timeout
    at new DOMException (node:internal/per_context/domexception:76:18)
    at Timeout._onTimeout (node:internal/abort_controller:210:9)
    at listOnTimeout (node:internal/timers:685:17)
    at process.processTimers (node:internal/timers:618:7)
```

The first timeout had tests 1/pass 0/fail 1, duration 151192.0191 ms, test 150846.3245 ms. The second had tests 1/pass 0/fail 1, duration 152276.329 ms, test 151922.6739 ms. Cancelled/skipped/todo were 0 in both.

Subsequent diagnostic attempts were deliberately terminated after startup stalled; their WORKER_EXIT failures are not successful timeout/OCR results. Test/total durations in ms were 88167.7957/88424.3919, 112560.0977/112892.8332, 58945.6146/59165.6595 and 41231.0844/41628.5645. Each executed one failing test, no passes/skips/cancellations/todos. Diagnostic native tracebacks showed NumPy extension initialization and a separate blocking stdin guardian; one attempt also showed a background psutil import. OpenBLAS thread caps alone, NumPy import-order changes, and moving psutil initialization to the main thread were **failed hypotheses**, not fixes proven by those runs.

The final configuration replaced the blocking stdin reader with PID/creation-time supervisor monitoring. This was followed by the measured real inference success below. There was no isolated causal A/B test of the native lock. Diagnostic traceback timers are now opt-in through `SIFTWING_DOCUMENT_DEBUG=1`.

```text
OCR progress import-numpy
OCR progress import-pdf
OCR progress parse-pdf
OCR progress classified
OCR progress import-docling
OCR progress convert-docling
OCR progress extracted
✔ one scanned PDF page runs the actual Docling RapidOCR ONNX CPU baseline within memory limits (56205.6268ms)
ℹ tests 1
ℹ suites 0
ℹ pass 1
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 56526.1542
```

Owned execution handle 67821 completed exit 0. A live watchdog receipt observed 824,352,768 RSS bytes (~786 MiB) and 26,487,123,968 available physical bytes (~24.7 GiB). This observed sample is not a guaranteed full-run peak. Temporary test results were removed by the fixture teardown. The later pure ledger refactor and diagnostic-timer cleanup passed light tests but **have not been rerun with actual OCR** because the larger/heavy execution constraint remains current.

## Latest targeted verification

Before final verification, stronger cleanup assertions exposed two real defects. These were assertion failures, not import or environment errors.

Deadline RED command: `node --test --test-name-pattern='deadline terminates' tests/documents.test.mjs`. Tests 1/pass 0/fail 1/cancelled 0/skipped 0/todo 0, duration 2380.1831 ms, test 2144.4509 ms.

```text
AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
23 !== 'TIMEOUT'
    at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/documents.test.mjs:45:445)
    at async Test.run (node:internal/test_runner/test:1409:7)
    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)
generatedMessage: true; code: ERR_ASSERTION; actual: 23; expected: 'TIMEOUT'; operator: strictEqual; diff: simple
```

AbortSignal's native DOMException carries numeric code 23. The durable public error now normalizes its TimeoutError name to TIMEOUT. Combined light GREEN afterward: tests 5/pass 5/fail 0/cancelled 0/skipped 0/todo 0, duration 5336.7279 ms.

Close/queued cancellation RED command: `node --test --test-name-pattern='service close|abort terminates|deadline terminates|physical memory reserve|document service requires|source fixture ledger' tests/documents.test.mjs`. Tests 6/pass 5/fail 1/cancelled 0/skipped 0/todo 0, duration 9733.1871 ms; failing test 3249.7878 ms.

```text
AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
+ actual - expected
+ 'D405bbc2c-793e-48b7-9c72-9db9a464a02a'
- undefined
    at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/documents.test.mjs:51:735)
    at async Test.run (node:internal/test_runner/test:1409:7)
    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)
generatedMessage: true; code: ERR_ASSERTION; actual: 'D405bbc2c-793e-48b7-9c72-9db9a464a02a'; expected: undefined; operator: strictEqual; diff: simple
```

The active worker's catch mutated the shared AbortController reason with its document ID, leaking that ID into the queued job's error. The worker now throws a separate error with cause and document identity, leaving the shared cancellation reason untouched. The unchanged assertion verifies queued work never receives the active document's identity.

Final GREEN command: `node --test --test-name-pattern='service close|abort terminates|deadline terminates|physical memory reserve|document service requires|source fixture ledger' tests/documents.test.mjs` through native execution.

```text
✔ document worker preserves a physical memory reserve before inference (4.9015ms)
✔ source fixture ledger retains all page outcomes and exact UTF-16 offsets without fabricating OCR (339.3877ms)
✔ document service requires retained original evidence and declares CPU baseline without loading models (37.0066ms)
✔ abort terminates the actual native Python child and persists failed document identity (2242.1567ms)
✔ deadline terminates startup work before models can bypass its budget (2897.0229ms)
✔ service close rejects queued work and settles after active native worker termination (2374.9244ms)
ℹ tests 6
ℹ suites 0
ℹ pass 6
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 8260.5226
```

Abort waits until the actual native worker emits its PID at numerical-import startup, then cancels it. The test verifies that PID is dead after settlement and that the durable document identity records FAILED/CANCELLED. The one-second deadline test kills startup work, persists TIMEOUT and settles within ten seconds. Closing the service rejects both active and queued work, waits for the actual PID to die and preserves independent job identities. These cleanup tests do not run OCR inference. No owned document worker remains active after these checks. Do not run this test file unfiltered while the game constraint holds: two other test names execute real OCR.

## Open acceptance work

* Rerun actual OCR after the last lightweight refactor; then run the four-page mixed text/scanned/image/blank corpus with fresh memory preflight.
* Verify rotation, challenging tables, source coordinates, complete page coverage and duplicate handling on actual documents; source fixtures alone are insufficient.
* Test forced supervisor death explicitly; abort/deadline, active close and queued cancellation are now measured separately.
* Add standalone image inputs, persistent review/critical-value approval, durable job progress and exact internal model invocation receipts; baseline does not yet satisfy all N12–N17 rows.
* Implement and verify optional Paddle/Chandra adapters with shared inference scheduling, per-page image/token limits, documented endpoints and explicit weight opt-in; no optional weights/license acceptance in this slice.
