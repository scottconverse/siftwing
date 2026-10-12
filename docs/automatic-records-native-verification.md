# Automatic native records research qualification — 2026-10-12

One actual research run through the default `createHttpService` factory demonstrated automatic Longmont catalogue/route selection and the quoted native query. Its selected document acquisition failed. This qualifies the observed routing/search/budget behavior, not automatic PDF acquisition or a cited answer. No retry, fallback grid, code fix, OCR or model generation was performed.

The actual shared-operation schemas were inspected before running. Ignored runner `work/automatic-records-native.mjs` created a new isolated Platform/default HTTP service and submitted exactly one `research_create` request:

```json
{
  "question": "Find Longmont council proceedings mentioning \"budget\"",
  "requirements": ["Council budget proceedings"],
  "maxSearches": 1,
  "maxFetches": 1,
  "deadlineMs": 55000
}
```

Only `research_get`/`research_result` inspected progress and retained results afterward. No manual native search/download operations, fixture transport, provider credentials or injected discovery service were used. The first actual automatic-native qualification is distinct from the earlier manual YMCA route workflow.

## Actual result

Started `2026-10-12T17:31:37.634Z`; collector finished `2026-10-12T17:31:43.961Z`.

- Run `Rf3869d7a-61c9-44ce-a220-6de28aaf0037`.
- Automatic trigger `explicit-records-intent`; query `budget`, source `operator-quoted-term`.
- Catalogue-confirmed native type111, `CCO - Council Proceedings`; no operator-supplied ID.
- Exactly1 native fulltext POST, `SearchText: "budget"`, `DocTypeID:111`, empty keywords, `QueryLimit:1`, dates null. Request JSON SHA256 `4f6ca21e01e5538158ee63e1dbd6c6a8884a6a9b4fd028a9cd18546ab2d298f9`.
- Native snapshot `216b6330-d4cb-4ff8-a1e7-315d08132d51`; HTTP200 JSON, native `Truncated:true`, query outcome PARTIAL.
- Native response evidence `Eaadb1511-132c-4b83-acfd-e528010a34e8`, original-byte SHA256 `275c2013e9b4e5c4bd3d7c9fa6fd61c1a357c7e2474f88ee3507fb5fd75b02ef`.
- One selected candidate: native document2682787, title `2/18/1975 - Regular Session`; distinct from prior YMCA document2630615. The title is native metadata, not an independently verified meeting date.
- The guarded acquisition attempt for `https://records.longmontcolorado.gov/publicaccessnextgen/api/Document/2682787/?ForceDownload=true` failed. Research retained `ERROR:FETCH_FAILED:1` and the corresponding access gap. The generic fetch code did not preserve the underlying HTTP/status/transport cause in its research receipt; the reason remains NOT VERIFIED. No claim is made that the document is unavailable in all access paths.
- Logical budget: searchesUsed1/maxSearches1; fetchesUsed1/maxFetches1; remaining active time49012ms.
- Execution `SUCCEEDED` means the finite collector settled; collection outcome `FAILED` correctly reports no acquired qualifying source. `evidenceIds`, source passages and `run.recordsAcquisitions` are empty. Native JSON evidence is retained as search provenance, not promoted to factual source passages. Semantic support remains false.

Warnings include `FETCH_FAILED`, `RECORDS_RESULTS_TRUNCATED`, and `NATIVE_HITS_NOT_DOCUMENT_FACTS`. No candidate summary was treated as an answer fact. No different PDF original was retained, so original-PDF hash qualification and download-link provenance are still unproved for this actual automatic run.

## Retention and cleanup

Private full receipt: parent outputs `automatic-records-native-2026-10-12T17-31-37.633Z.json`. It includes actual durable run/search/fetch ledgers, packet, native request/response provenance and cleanup state. Isolated retained store: `work/automatic-records-native-2026-10-12T17-31-37.633Z`.

The actual native configuration, document-type catalogue, custom-query catalogue and fulltext JSON originals were rehashed from their retained evidence blobs; all matched their recorded response SHA256 values. This original-byte check is distinct from PDF verification, since the PDF acquisition failed. No raw source bytes were copied into public tracked files.

The owned HTTP service and Platform were both closed in `finally`; cleanup finished `2026-10-12T17:31:43.967Z`, and the native runner returned exit0. No background service was launched or left running. Existing shared services were untouched. Zero OCR/model calls were made; no Python, optional engines, model inventories or weights were invoked.

Next gate remains actual automatic native PDF retention and document/page-linked content qualification. This single failed fetch was preserved rather than replaced by another document or query. Original A2.6 full grounded answer remains OPEN.
