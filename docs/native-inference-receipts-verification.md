# Native CPU inference receipts — 2026-10-12

The owned Python document worker now records each invocation of the native ONNX Runtime `InferenceSession.run` method. This is measured inference work, not the elapsed time of the whole document conversion. The current Docling/RapidOCR baseline uses this boundary for OCR detection, classification and recognition. The later extension below also records loaded layout model forward and TableFormer predict calls, and exposes failed-job journal receipts. **N17 remains incomplete:** alternate ONNX entry points, other Torch models, stronger engines and hard-restart receipt association remain open. `modelCallsComplete` and `modelCallCoverage.complete` remain false and enumerate those gaps.

## Reuse and inspected sources

Existing Wagalo worker settlement/cancellation, rendering bounds, immutable evidence and document jobs remain in use. Inspected the pinned Wagalo `bin/document-worker.mjs` and `src/lib/wagalo/document-worker.ts`, Wigolo `src/extraction/v1/extract-provider.ts`, and Crawlee Cloud package tree before adding this glue. Wagalo uses Tesseract calls rather than this required native Python backend; Wigolo PDF parsing flattens embedded text; Crawlee Cloud has no specialized OCR inference tracing. None supplies a reusable ONNX receipt hook. This change adds no tracing framework or dependency, and does not copy native third-party implementation blocks.

Actual installed source inspection (isolated extracted Python, RapidOCR 3.10.0 / ONNX Runtime 1.31.0 / Docling 2.137.0 / docling-ibm-models 4.0.3):

| Source | SHA256 |
| --- | --- |
| `rapidocr/inference_engine/onnxruntime/main.py` | `743b23a6c42d29e7aaf276ffcf40f3f5abb60458e6966007dca21306f01cd1ab` |
| `onnxruntime/capi/onnxruntime_inference_collection.py` | `caa5b378e0c8d02654d912d3e6cfcee18a71a62037568c350aea00a70d2c9ec3` |
| `docling/models/inference_engines/object_detection/transformers_engine.py` | `45657f55af202359d0fa662aa0cdba618cf32c9888cc215596f921bc12e71708` |
| `docling/models/stages/table_structure/table_structure_model.py` | `184a68adba5b7230713e1d58fdfba38f7e5bf6e4b7a2a50866efe9bf9942cf86` |
| `docling_ibm_models/tableformer/data_management/tf_predictor.py` | `79bf93b305c5107eaaae32cdff898756faa3f15877b3371f50c52115984bce80` |

RapidOCR's native `OrtInferSession.__call__` invokes `self.session.run`. The ONNX Python session retains its actual constructor path in `_model_path` and exposes `get_providers`. The worker patches only that class inside its owned subprocess, before model construction, and restores the methods after conversion. It does not modify the Python installation or other applications.

## Receipt contract and bounds

Each call carries its sequence ID, exact operation, requested constructor artifact and native loaded artifact (basename, SHA256, bytes), backend, exposed session providers, CPU device only when the sole provider is `CPUExecutionProvider`, UTC start/finish timestamps, measured monotonic elapsed milliseconds, execution status and sanitized error type/code. Artifact files are hashed before and after session construction; changed/unknown identities stay null with a coverage gap. The hashes identify constructor-loaded bytes, not an in-memory weights attestation.

Enabled providers are labelled as session providers, not proof of individual graph-node placement. Effort, native per-call limits, token usage and cache hits are null because this boundary does not expose them. No input/output tensors or raw native exception messages enter receipts. A classifier batch is one actual native call; it is not expanded into guessed per-image calls. The native method's result and exception propagate unchanged.

The worker permits at most 2,048 recorded calls; a further invocation fails **before** native dispatch with `RECEIPT_LIMIT`, preserving partial document outcomes rather than silently dropping receipts. Start and settlement events append to `model-calls.jsonl` in the existing retained document directory. Supervisor abort, timeout and memory-pressure termination remain unchanged: hard termination can leave a started event with no settled event. This accurately means interrupted/unknown completion. The later projection extension exposes these journals through failed-job metadata; hard-restart association remains open. Journal durability is ordinary closed-file persistence, not cryptographic signing or an fsync guarantee.

No page-to-inference mapping is claimed: the native batch boundary has no verified page locator. Original source/document/page provenance still lives in the unchanged document ledger and passage data. OCR uncertainty and explicit review eligibility are unchanged.

## Focused test evidence

Complete outputs, including all errors and warnings, are retained outside the public repository in `../outputs/Siftwing-native-receipts-*.txt`.

Baseline command:

```powershell
node --test tests/documents-config.test.mjs *> ../outputs/Siftwing-native-receipts-baseline.txt
```

```text
ℹ tests 5
ℹ suites 0
ℹ pass 5
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 887.3986
```

Assertion RED command:

```powershell
node --test tests/documents-receipts.test.mjs *> ../outputs/Siftwing-native-receipts-red.txt
```

```text
AssertionError: worker must expose native per-inference receipts
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 199.6916
```

The first restricted GREEN execution could not write its embedded-Python fixture file under the sandbox temporary directory (`PermissionError: [Errno 13] Permission denied`) and cleanup also reported `PermissionError: [WinError 5] Access is denied`. Its full trace is preserved in `Siftwing-native-receipts-green.txt`: 6 tests, 5 pass, 1 fail, zero cancelled/skipped/todo, 938.4055ms. This is separate from the logic assertion RED. The identical command executed natively:

```powershell
node --test tests/documents-receipts.test.mjs tests/documents-config.test.mjs *> ../outputs/Siftwing-native-receipts-green-native.txt
```

```text
ℹ tests 6
ℹ suites 0
ℹ pass 6
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 628.824
```

The new meaningful fixture invokes two native-session protocol calls (one successful, one throwing), verifies result/exception preservation, exact artifact hashes, provider/timing fields, null unknowns, sanitized errors, absence of input secrets, four start/settlement journal entries, restoration of the original hook, and denial of a third over-budget call. It uses a synthetic session and model file, not an OCR engine. Existing lifecycle/config tests still pass. No broad OCR suite was rerun.

## One actual retained-PDF verification

Exact native command:

```powershell
& 'work/windows-package/launch-20261012-1/node/node-v24.21.0-win-x64/node.exe' work/native-receipts-ocr-qualify.mjs
```

Ignored runner reuses the previous real qualification recipe and the already retained three-page image-only PDF; no acquisition, search, gateway generation, model download or GPU work. Fresh measured free memory was 24.38 GiB with the existing 16 GiB reserve and 4 GiB worker RSS cap. All 50 extracted asset files passed their frozen manifest hashes. This uses the **current checkout controller and instrumented worker**, selecting extracted independent Node/Python/assets; it is not a clean installed-application workflow.

Actual run `eeed8e49-84fa-470d-9068-3a4db3b6bf28`, document `Dac55bdca-7b1e-451d-b7c8-c7422f00fbee`: `SUCCEEDED` / `PARTIAL`, conversion error null, worker elapsed 19,032ms. Source `E6bfd0bd8-25b8-4989-a43f-19bb727af776`, original PDF SHA256 `d32a62e246778d856c85b03bfc6c91c36c9a071756b733f78daf46b4253de634`. Worker raw-byte SHA256 `76ef9f4d059edbe63dfcd0e906bacdc9c895673d34956e90583cbebbc1f6b5dd`.

30 actual successful ONNX calls produced 60 journal events:

| Actual artifact | Native calls | SHA256 |
| --- | ---: | --- |
| `PP-OCRv6_det_small.onnx` | 6 | `090f04abcd9d9a7498bc4ebf677e4cb9bdce1fe4197ddb7e529f1ef44e1ff94f` |
| `ch_ppocr_mobile_v2.0_cls_mobile.onnx` | 12 | `e47acedf663230f8863ff1ab0e64dd2d82b838fceb5957146dab185a89d6215c` |
| `PP-OCRv6_rec_small.onnx` | 12 | `6f327246b50388f3c176ae304bd95767ea6dc0c9ae92153ef8cbe210b3c14884` |

Every requested/actual constructor artifact hash matched, and every session exposed only `CPUExecutionProvider`. Measured timings may be zero for sub-resolution short calls; no token counts are estimated. Full OCR text and native cells exactly match the previous packaged runtime job. All three retained PNG hashes also match. Page 1 remains extracted; pages 2 and 3 remain uncertain with `OCR_UNCERTAIN_VERIFY_CRITICAL_VALUES`. No new review or semantic verification was performed.

Full actual receipts remain outside the public repository at `../outputs/Siftwing-native-receipts-ocr-2026-10-12T15-50-33.157Z.json`, with its ignored data directory containing the actual journal and canonical artifacts. The process exited 0 and services closed. No commit/push, dependency change or global config mutation. Runtime catalog verification flags remain unchanged. The extension below adds selected Torch hooks and failed-job projection. Stronger-engine/alternate-model coverage, hard-restart association and packaged/clean-machine qualification remain open; this bounded result does not close N17.

## Torch and interrupted-journal extension

The current worker wraps the **loaded layout model's `forward`**, reached by the inspected Transformers engine's `predict_batch`, and the **loaded TableFormer model's `predict`**, reached by `TFPredictor.predict`. It does not time aggregate preprocessing, postprocessing, the whole predictor, Torch layers, or conversion. TableFormer paths using supplied evaluation predictions bypass model inference and produce no inference receipt.

Layout identity comes from the actual native resolved monolithic weights folder and the loaded model config's `_name_or_path`, with before/after SHA256 agreement required. Table identity comes from the exact path passed to native `safetensors.torch.load_model`, also hashed before/after. Unknown/mismatched identity remains null. Torch architecture/class names are stored as `nativeModelType`, with `actualModel:null`; a native architecture is not an exact model ID. Table config's requested type is labelled `requestedModelType`, not promoted to an exact model ID. Exact retained weights hashes supply artifact identity. Table inference's native `max_steps` and beam-size parameters are recorded as limits when exposed; token usage remains null.

All hooks are confined to the owned process and restored after conversion. The shared 2,048-call bound covers ONNX and Torch together. CPU durations are measured synchronously; GPU asynchronous timing is not qualified. Scope is `native-onnx-run-and-selected-torch-models`, complete false. Alternate ONNX entrypoints and other Torch models remain explicitly uncovered. This adds no new framework or dependency.

`inference-journal.ts` reads only the fixed retained journal filename after physical child settlement, bounded to 8 MB / 4,096 events / 2,048 calls. Strict schema validation rejects arbitrary fields, oversized metadata, invalid sequences and changed call identities. A partial trailing JSON write becomes a `JOURNAL_TRUNCATED` coverage gap; malformed complete events become `JOURNAL_INVALID` with no raw content echoed. Settled calls retain their measured data. Started calls with no settlement become `INTERRUPTED` / `NATIVE_SETTLEMENT_NOT_OBSERVED`, with finish and elapsed null. This does not claim the native operation itself returned a cancellation exception.

The document service's failure catch retains this receipt alongside the original evidence hash/run identity. The existing document job failure catch copies it only after matching document/evidence/original-bytes/run IDs, exposing it through the existing authenticated `document_get` HTTP/MCP operation. Failure result/page quarantine is unchanged. Hard process-restart association remains incomplete: a crash before the run received its document ID does not yet locate and attach its journal automatically. No replay occurs.

Native baseline command `node --test tests/documents-receipts.test.mjs tests/documents-config.test.mjs *> ../outputs/Siftwing-torch-receipts-baseline.txt`:

```text
ℹ tests 6
ℹ suites 0
ℹ pass 6
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 715.5139
```

Meaningful assertion RED outputs (full failures retained in the named files):

| Exact command | Expected assertion failure | Complete result |
| --- | --- | --- |
| `node --test tests/documents-receipts.test.mjs *> ../outputs/Siftwing-torch-receipts-red.txt` | `actual Torch model invocation needs receipt boundary` | tests 2, suites 0, pass 1, fail 1, cancelled 0, skipped 0, todo 0, duration_ms 260.4745 |
| `node --test tests/documents-receipts.test.mjs *> ../outputs/Siftwing-journal-receipts-red.txt` | `journal projection must retain interrupted model work` | tests 3, suites 0, pass 2, fail 1, cancelled 0, skipped 0, todo 0, duration_ms 314.2526 |
| `node --test tests/documents-receipts.test.mjs *> ../outputs/Siftwing-journal-job-projection-red.txt` | `existing document_get projection must preserve interruption receipts` | tests 3, suites 0, pass 2, fail 1, cancelled 0, skipped 0, todo 0, duration_ms 335.4847 |
| `node --test tests/documents-receipts.test.mjs *> ../outputs/Siftwing-torch-model-identity-red.txt` | `native architecture is not an exact actual model ID` | tests 3, suites 0, pass 2, fail 1, cancelled 0, skipped 0, todo 0, duration_ms 322.3222 |

Final exact native command:

```powershell
node --test tests/documents-receipts.test.mjs tests/documents-config.test.mjs tests/document-recovery.test.mjs tests/document-review.test.mjs *> ../outputs/Siftwing-torch-journal-receipts-final.txt
```

```text
ℹ tests 13
ℹ suites 0
ℹ pass 13
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 750.1009
```

The same small Torch fixture exercises loaded-method invocation and initializer/native-load attachment glue, normal return, failure, native table limits, restoration, and truthful architecture labels. The journal fixture tests settled plus interrupted/truncated events, no fabricated timing, strict rejection of secret-bearing unknown fields, and actual durable job failure projection. Existing recovery, page quarantine, explicit review and revocation checks pass. Fixtures do not certify physical OCR interruption or native TableFormer predictions.

One actual job was required to verify the pinned layout initialization path. Exact command:

```powershell
& 'work/windows-package/launch-20261012-1/node/node-v24.21.0-win-x64/node.exe' work/torch-receipts-ocr-qualify.mjs
```

Native process exited 0. Same retained three-page PDF, same independent extracted Python/assets, 50 assets verified, fresh measured 22.37 GiB available memory and 16 GiB reserve. Run `818c27dc-e503-4c41-81f7-c88fe38277c2`, document `D3f7ab2e4-de0b-4810-997e-f34e36bb6d99`, `SUCCEEDED` / `PARTIAL`, 20,984ms worker elapsed. **32 native receipts:** 30 ONNX runs and 2 loaded layout forward batches. Both layout calls matched monolithic weights SHA256 `00333a43451945aaf89db8ca9c0a17e75d1537c17db60fdb91aa95f4c7929e0c`, CPU device, usage/effort null. Native loaded config exposed architecture `rt_detr_v2`. The corpus triggered no native TableFormer prediction: its inference hook is fixture-qualified only. Text, OCR cells, image hashes and uncertainty exactly match the earlier execution; no review or semantic approval changed.

Actual immutable report: `../outputs/Siftwing-torch-receipts-ocr-2026-10-12T16-32-58.401Z.json`. Its worker hash is `f7af61e33b2527e5929b1f9fbda3fe1045c7d22c17bfda84fed2612e773178c2`. A subsequent fixture-proven metadata correction separated architecture names from actual model IDs without another OCR run; the historical report remains unchanged and its architecture-labelled `actualModel` field must not be treated as exact model-ID proof. Final worker raw hash is `791ec8863b105de94142ad10e504d933a4d663cf869dc097bb468580d8ebc863`, canonical LF hash `d222f2582bcdd234cd0bc10dd83df6bc10aaf76bf221852f4875cebddfae0855`. No repackage, acquisition, generation, download, installation or global mutation occurred. No further OCR run is needed for this bounded slice, and N17 remains open.


