# Document acquisition, CPU extraction and explicit review — 2026-10-12

This unpublished slice connects retained PDF acquisition to the document workflow and adds an explicit review gate for OCR passages. It reuses the Wagalo document worker lifecycle, existing document/evidence services, Platform SQLite entities and shared HTTP/MCP/CLI operations. No model, confidence threshold or automatic correction certifies OCR text.

## Delivered behavior

- Source acquisition retains PDF original bytes within the existing bounded fetch policy. Extracted source text stays empty with `DOCUMENT_REQUIRES_EXTRACTION` and partial completeness until the document worker is requested. See [PDF acquisition verification](pdf-acquisition-verification.md).
- The installed CPU Docling/RapidOCR ONNX worker processed the generated four-page text/scanned/mixed/blank corpus with retained images, page outcomes, separate channels and exact passage offsets. Its single existing real check passed in 41703.6389 ms. A deliberately unreadable required page remains failed and keeps the document partial.
- Review receipts are separate append-only Platform entities. Review records declare human or agent identity accurately, visual-comparison method and critical-value checking. The original PDF, page image, text hash and reconstructed full OCR passage bounds must agree with the completed durable document job. No source or worker output is rewritten.
- Synthesis admits OCR only under a current matching `verified-exact` review and includes the attestation in citations. Later uncertain or rejected decisions revoke admission. Page/source/research gaps remain visible and semantic support stays unverified.
- Shared authenticated `document_page_image`, `document_review` and `document_review_get` operations support HTTP, MCP and the generic CLI. The console shows a retained page beside its whole OCR passage and defaults to withholding it. See [core review verification](document-review-verification.md) and [transport verification](document-review-transports-verification.md).

## Observed scope

The current default service factory ran separately on temporary port 4311 with its own ignored data directory. Desktop inspection at 1280 pixels observed the review section, default uncertain decision, unchecked critical-value box and disabled review submission before a page was inspected. The page width was 1265 pixels; no horizontal overflow was observed. Browser warning/error logs were empty. The saved initial-state screenshot is outside the public tree: `../outputs/Siftwing-OCR-review-console.png`. The temporary tab and service were closed; the existing console, gateway and model servers were not changed. This was empty-state inspection, not an actual page review or completed visual workflow.

Focused checks: acquisition 9 passed; core review plus affected document/synthesis regressions 30 passed; review transport plus existing document regressions 5 passed. Counts overlap in scope and are not a full candidate-suite count. The real extraction ran once; no additional OCR or model generation ran for the review implementation. Reports retain exact commands, failures and final counts.

One static check reported 240 public files checked, zero credential-pattern findings and passing syntax checks. Its Node experimental warning and existing Git CRLF normalization warnings remain unchanged. The check preceded the final discovery-panel wording and this report. The source provenance helper verified 13 draft source entries and canonical document/installer target hashes, with 64 imports.

## Remaining product gate

Actual retained page comparison and a real reviewed-OCR-to-cited-answer run remain unverified. This slice does not establish OCR quality targets, semantic critical-claim support, automatic research document orchestration, large PDF retrieval, stronger-engine availability, clean installation or two-machine acceptance. Review is caller attestation, not independent human identity verification or tamper-proof signed evidence. The original requirement ledger remains open.
