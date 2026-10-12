# Retained stronger OCR qualification evidence

`createStrongerQualificationStore({platform,context?})` reuses the existing Platform entity collection rather than a second database. Its `record(metadata, receiptBytes)` explicitly imports a bounded JSON receipt into an append-only `ocrQualification` record with byte count and SHA256; `read({engine,transport,modelId})` returns the latest exact-match projection and `list()` returns sanitized historical projections. Nothing imports old logs automatically, probes dependencies, executes OCR, selects a route or changes resource settings.

Metadata uses exported `strongerQualificationRequestSchema`: exact engine, transport and model ID; optional/nullable `attemptedAt`; and `context` containing nullable opaque `boxId`, nullable `environmentHash`, plus the measured resource envelope (`maxRssBytes`, `minAvailableBytes`, `timeoutMs`). Unknown original identity and timestamp remain null. A supplied current context only yields `current-context-match` if both identities are known and every context field matches. Changed or unknown machine, environment or envelope yields `historical-only`. This records operator-declared scope; it does not authenticate machine identity or model identity.

The existing native receipt status `native-attempt-resource-blocked` is accepted only with false execution/output flags, an integer exit code and measured peak RSS exceeding its declared cap. Any supplied resource counters must match the recorded envelope. The resulting `RESOURCE_BLOCKED` explains the failed memory budget and leaves required completion memory unknown. Other supported historical statuses are `native-package-missing`, `attempt-failed`, and `completed` with corresponding execution/output flags. These map to `PACKAGE_MISSING`, `ATTEMPT_FAILED`, and `COMPLETED_OBSERVED`. None proves current execution or OCR accuracy. Missing exact-model history is `NOT_ATTEMPTED`; broken retained hashes/schema are `RECEIPT_INVALID`.

Public projections expose bounded counters, receipt hashes and fixed reason strings, without raw JSON, logs, local paths or arbitrary diagnostic text. Raw receipt bytes remain server-side Platform data. Only trusted qualification producers should submit receipts; this ledger is historical operator evidence, not a signed hardware attestation. Even a matching successful historical result has `currentExecutorQualified:false`, `executionVerified:false`, `selected:false`, `modelIdentityVerified:false`, and unknown `unavailableOnThisBox:null`.

The stronger adapter accepts an optional `qualifications` store. Its readiness includes this separate projection while preserving `native-executor-not-qualified` and existing HTTP/license gates. Parent-owned server, doctor, status/MC and console wiring should use the same store/list projection, without rewriting historical failure as current unavailability. Box B remains deferred; no Box B result is inferred.

One focused fixture uses the real Platform and existing stronger adapter. It covers exact-model history, raw-hash validation, measured budget failure, sanitized output, changed/unknown context, unknown timestamp, and unchanged native executor gate. No OCR/model/network/probe occurred.

Command: `node --test tests/stronger-qualification.test.mjs`.

- Initial RED: unimplemented historical read boundary, 0 passes/1 failure/0 skips, 256.2472 ms.
- Initial implementation GREEN: 1 pass/0 failures/0 skips, 283.5382 ms.
- Unknown-identity extension initially corrupted an older fixture record instead of the latest selected one; assertion failed at 284.4922 ms. The fixture now corrupts the selected latest receipt.
- Final GREEN: 1 pass/0 failures/0 skips, 262.2825 ms.
- Syntax checks for both qualification store and stronger adapter passed.

The actual 2026-10-12 Paddle attempt is documented separately in `native-paddle-qualification.md`. It was inspected here as source evidence, never automatically imported, repeated, or promoted to a qualified executor.
