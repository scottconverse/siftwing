# Retained scanned PDF to cited draft

Measured on 2026-10-12 on this Windows machine. This closes a small live integration check, not the original local-model or two-machine acceptance requirements.

The actual default Siftwing service retained the public three-page scanned sample PDF from https://github.com/tinytoolkit-org/pdf-sample-files, ran one bounded CPU document job, and retained its page images and OCR. Visual comparison found incorrect license identifiers and garbled lines. Whole-page reviews recorded uncertainty and withheld generation.

Review now supports exact contained ranges. An agent visually compared the first paragraph on page 1, canonical offsets [69,242), against its retained image. The same database was reopened, that review recorded through the actual HTTP API, and one generation invoked through the existing approved OAuth gateway. Acquisition, research and OCR were not repeated. No provider matrix, new harness, model load or fallback was used.

Synthesis 827bf651-981e-49bd-b86f-667ee7a4903e succeeded with outcome PARTIAL. Invocation e3aa0c56-3aef-4281-8c63-9f532e20a3e8 requested codex-oauth-gpt-6.1-sol and reported gpt-6.1-sol. The receipt reports 2638 input tokens, 182 output tokens and 15739 ms. Both citations resolve to the admitted page-1 range, original PDF hash, document hash, image hash and review receipt. Native OCR cell offsets and boxes remain attached.

The answer quotes the verified sample paragraph and explicitly withholds a complete inventory of headings or other pages. The rest of page 1 and pages 2 and 3 remain omissions. Semantic support remains unverified. This is a caller-attested transcription review, not automated factual certification.

The parent inspected the actual retained document, original page image, exact range and answer through the updated console on a fresh isolated service. The UI showed SUCCEEDED execution with PARTIAL outcome and the same cited text. No new OCR, review submission or generation occurred during this inspection. Browser warning/error logs were empty. The screenshot and full live receipt remain in the parent task's outputs directory, outside the public source tree. The isolated service was stopped afterwards; shared services were preserved.

Detailed evidence: document-review-verification.md and document-workflow-console-verification.md. Local receipts: Siftwing-real-PDF-cited-draft.png and Siftwing-pdf-gateway-real-2026-10-12T06-54-28.839Z-resume.json.

Remaining work includes the source quality corpus, stronger OCR qualification, resident local-model generation, complete packaged Windows runtime assets, clean-machine bootstrap, DSH/Mission Control integration and original two-machine acceptance. The installer refuses an incomplete release manifest before installation; see windows-installer-verification.md.
