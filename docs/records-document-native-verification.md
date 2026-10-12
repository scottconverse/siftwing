# Retained municipal records PDF: native document workflow — 2026-10-12

One actual document-service job processed the already-retained municipal PDF. Durable execution **SUCCEEDED**; the document outcome is **PARTIAL** because six page OCR outcomes remain uncertain. Every original page has a retained ledger entry, page image and OCR passage. No inference from this output has been admitted as a verified fact.

## Original retained source

- Records document: [Longmont records Document 2630615](https://records.longmontcolorado.gov/publicaccessnextgen/api/Document/2630615/?ForceDownload=true).
- Evidence: `E6c090bb4-1fa4-4e62-a0f7-872c828ae8fe`.
- Original PDF: 962,730 bytes, 14 pages; SHA256 `d12e76cf40a8188144bc5f5685bf68599cbd08227461de81a8ab8852104d9e5f`.
- Existing source receipt: `retrievedAt` 2026-10-12T16:53:49.926Z, source completeness `partial`, empty source text.
- Packaged pypdf inspection returned zero embedded text characters on all 14 pages. Automatic baseline OCR was therefore required; it was not forced through an alternate route.

PDF metadata identifies PFU ScanSnap/PFUPDF and creation/modification timestamps on December 4, 2023. Those are scan metadata, not the meeting date. Read-only inspection of the actual retained page-1 image shows the meeting heading dated **August 22, 2023**, for the City Council regular session and joint meeting with the Longmont Urban Renewal Authority. This is a visual source observation; no registry review record was written by this runner.

## Actual operation and limits

The ignored runner `work/records-native-2026-10-12T16-53-44.424Z/process-retained.mjs` creates the existing `Platform` and default `createHttpService` document jobs against the same evidence/data directory. It verifies original retained bytes, invokes HTTP `document_create`, polls `document_get`, and retains `document_result` plus `document_page` results. There is no second source download or new acquisition, model/gateway dispatch, optional engine load, custom OCR implementation or product-source modification.

Selected runtime is the existing isolated packaged Python 3.12.10 and baseline assets under `work/windows-package/launch-20261012-1`; pypdf, Docling and RapidOCR ONNX CPU are the existing worker. One CPU worker/thread is used. Default automatic behavior (`ocr` omitted) and `maxPages:14` were supplied. Timeout 600 seconds is within the current HTTP and `documentRequestSchema` contract (maximum 600, default 150); no source bounds were increased. Native preflight recorded 23,828,520,960 available bytes, 4 GiB maximum RSS and 16 GiB minimum available reserve.

Command:

```powershell
node work/records-native-2026-10-12T16-53-44.424Z/process-retained.mjs 2>&1 | Tee-Object -FilePath work/records-native-2026-10-12T16-53-44.424Z/document-native.log
```

Owned exec session **40189 completed exit 0**. Terminal output:

```text
{"stage":"progress","status":"RUNNING","progress":{"stage":"extracted","page":14,"totalPages":14,"updatedAt":"2026-10-12T17:06:58.934Z"},"elapsedSecs":96.215}
{"stage":"progress","status":"SUCCEEDED","progress":{"stage":"finished"},"elapsedSecs":98.24}
{"stage":"terminal","runId":"7ee7f634-c423-45c0-b1a1-2e7db7ef9410","status":"SUCCEEDED","outcome":"PARTIAL","documentId":"Db98a4f27-ce02-4f2b-a43a-271485fc1cc3","totalPages":14,"ymcaPages":[5,6,11,12],"elapsedSecs":98.277}
OWNED_SERVICE_AND_WORKERS_PHYSICALLY_CLOSED
```

The worker conversion receipt reports 95,407 ms, no conversion error and no interpretation. All 293 recorded native inference calls are `SUCCEEDED`; `modelCallsComplete:false` remains explicit because coverage is limited to native ONNX `run` and selected Torch models. The receipt retains gaps for other ONNX entry points, other Torch models and unsynchronized GPU timing; this CPU run is not claimed as comprehensive model instrumentation.

The isolated HTTP service used port 54048 and was physically closed in `finally` before Platform database closure. No owned service or worker remains. No forced external cleanup or retry occurred.

## Exact retained page linkage

Job `7ee7f634-c423-45c0-b1a1-2e7db7ef9410`, document `Db98a4f27-ce02-4f2b-a43a-271485fc1cc3`.

All pages are classified `scanned`. Pages 1, 4, 6, 7, 8, 11, 12 and 13 have `extracted` outcomes; pages 2, 3, 5, 9, 10 and 14 are `uncertain`. All 14 have nonempty OCR text and exact UTF-16 passages. There are no skipped pages. The retained `INCOMPLETE_PAGE_LEDGER` warning reflects the product's strict all-pages-extracted condition, not a missing page in this run. Every OCR passage has `eligibleForSupportedFacts:false`; confidence and critical-value review remain required.

| YMCA page | OCR passage start/end | Retained page image SHA256 |
|---:|---|---|
| 5 | 6839 / 8604 | `a9c7cd045e853db580412f59e959bb9b8b11a23398f0d9da3adf003dd147e426` |
| 6 | 8621 / 10477 | `5afa067682bc356448af5b501ffd0e7e306723836523b0ba7e12a6df4ff2a3a3` |
| 11 | 17252 / 19845 | `96a14e04bafa88e071cee30c4adab18e26c675435d356fb07e6aee46a4c4f174` |
| 12 | 19863 / 21390 | `0910dd6f47c6d88f4a15a8ba54a5e480dd9bb61c0939c460bb69e677cafd22b9` |

Page 11 is the substantive funding/partnership discussion and ordinance item; page 12 continues the item and vote. These are pointers for the parent's page-image review and source-linked synthesis, not endorsed OCR-derived claims. In particular, project conditions, tax amounts, dates and vote counts require exact visual review before admission.

Under the retained run directory, `document-job-result.json` is the full canonical output; `document-page-5.json`, `document-page-6.json`, `document-page-11.json` and `document-page-12.json` preserve the actual shared-operation results. `document-native-verification.json` summarizes all page image hashes and outcomes; `page-linked-pointers.json` retains document/evidence identity, full-text hash, exact passage offsets and image hashes. Canonical document files, original PDF, every page PNG and inference journal remain under `documents/Db98a4f27-ce02-4f2b-a43a-271485fc1cc3`.

No product source, registry, configuration/default model, global environment, application bundle, public manifest or release changed. This single real workflow does not establish comprehensive civic document recall, all-PDF quality, semantic correctness, or verified stronger-engine availability.
