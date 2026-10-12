# Corrected automatic native-records qualification — 2026-10-12

One authorized live qualification after the canonical URL seam correction demonstrated catalogue/route/query selection and a typed download-size failure. The corrected helper resolves the actual collector URL to the selected native snapshot/document identity. The selected download response exceeded the existing byte bound, so original PDF acquisition and page-linked factual support remain unqualified for this document.

No retry, alternate query/document, URL grid, model generation, OCR, limit change or product-code edit followed the result. The earlier failed automatic-run receipt and [its documentation](automatic-records-native-verification.md) remain unchanged; its generic `FETCH_FAILED` cause is still unverified.

## Actual default product workflow

The current shared schemas were inspected before the call. Ignored runner `work/automatic-records-corrected-native.mjs` used a fresh isolated Platform and default `createHttpService` factory, with no injected discovery/evidence services or fixture transport. Exactly one `research_create` call requested:

```json
{
  "question": "Find Longmont council proceedings mentioning \"budget\"",
  "requirements": ["Council budget proceedings"],
  "maxSearches": 1,
  "maxFetches": 1,
  "deadlineMs": 55000
}
```

Progress/result inspection used `research_get` and `research_result`; no manual native search/download operation was invoked. Started `2026-10-12T17:42:04.418Z`; runner completed inspection `2026-10-12T17:42:10.109Z`.

- Run: `R270fc3a5-2e63-4687-b1e3-fb0e1cd62648`.
- Trigger/query: `explicit-records-intent`, `budget`, `operator-quoted-term`.
- Catalogue-confirmed type111 `CCO - Council Proceedings`.
- Exactly1 native fulltext POST: native query limit1, dates null, empty keywords. Snapshot `3aa706b8-f0b7-4d9b-8263-e7a8f2b4bd8d`, native truncation true/PARTIAL.
- Selected native document2682787, title `2/18/1975 - Regular Session`. This is distinct from the earlier YMCA document2630615. Its title remains metadata, not independently verified page/date content.
- The native URL ends `/Document/2682787/?ForceDownload=true`; the actual collector ledger URL ends `/Document/2682787?ForceDownload=true`. Read-only projection of the retained run through the corrected `selectedRecord` returns the exact selected snapshot/document identity. This local projection is retained separately from the actual run ledger in the new receipt.
- Acquisition failed with `ERROR:BODY_LIMIT:1` and access-gap code `BODY_LIMIT`. Existing Wagalo bounded streaming sets this code when response bytes exceed2,000,000. The full response was not retained, and its complete file size/content was not determined. No claim is made that the document is unavailable or that the partial response establishes PDF validity.
- SearchesUsed1/maxSearches1; fetchesUsed1/maxFetches1; remaining active time49697ms. Execution `SUCCEEDED` indicates collector settlement; collection outcome `FAILED` indicates no acquired qualifying source.
- `evidenceIds`, factual passages, download snapshots and `run.recordsAcquisitions` are empty. Semantic support remains false. Native summaries remain discovery candidates.

## Retention, integrity and cleanup

Native search response evidence `E4f8b6f50-1775-46b5-9ecd-5670a97c36e4` contains301 bytes, SHA256 `275c2013e9b4e5c4bd3d7c9fa6fd61c1a357c7e2474f88ee3507fb5fd75b02ef`. Its original bytes and the actual configuration/document-type/custom-query catalogue originals were independently rehashed through the evidence store; all matched recorded SHA256 values. These are search/configuration originals, not a retained PDF.

Private full receipt: parent outputs `automatic-records-corrected-native-2026-10-12T17-42-04.417Z.json`. Retained store: `work/automatic-records-corrected-native-2026-10-12T17-42-04.417Z`. The receipt preserves actual run/search/fetch ledgers, native provenance, original JSON integrity, selection projection and cleanup. No original source bytes were added to tracked public files.

Owned runner PID34996 exited0. Its HTTP service and Platform closed in `finally`, finishing `2026-10-12T17:42:10.115Z`; no background service or active terminal process remained. Existing shared services were untouched. Zero model/OCR/Python/optional-engine calls occurred.

The current fetch adapter returns error code/message, but the collector's failed-fetch ledger retains the code and drops the message/status. This diagnostics seam was reported to the coordinator without modifying product code. The typed size failure is available for this corrected run; deeper response diagnostics and the earlier generic failure cause remain outside this receipt.

Automatic routing/canonical identity behavior is now observed against the real native response. Actual bounded PDF retention and the complete document/page-linked cited-answer gate remain OPEN.
