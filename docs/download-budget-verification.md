# Explicit attachment download budget

The acquisition default remains **2,000,000 bytes**. Callers may explicitly supply `maxDownloadBytes`, an integer from **1 through 20,000,000 bytes**, to ordinary `discovery.fetch`, native `discovery.recordsDownload`, research creation and Ask creation. Research stores the chosen cap in its existing Platform run row; old runs without the field use the unchanged default. Ask stores it in INPUT and forwards it to research.

This is admission per acquired response, not an aggregate run-byte budget or a larger excerpt size. Existing search/fetch counts, deadlines, cancellation, pinned public DNS/redirect guards and robots checks still apply. Native records catalogue/search JSON keeps its independent 2,000,000-byte bound. `extract({url})` continues its existing default; this slice does not add a new argument to that operation.

The actual Wagalo `fetchBytes` and `readLimitedBytes` implementation remains the bounded network reader. No reader, security policy, collector or alternate acquisition path was introduced. Returned acquisition receipts include `maxDownloadBytes` (effective cap for this admission) and `retainedBytes` (hash-verified original size), alongside HTTP status and robots-check status. A cached admission can therefore have a different cap from its original download without pretending another network download happened. Research retains these receipts in `sourceAcquisitions` and exposes them on result sources; native download snapshots retain their original search/document identity and acquisition receipt. Research result budget exposes the saved cap.

Fresh-cache reuse checks hash-verified original bytes against the current cap. HTTP 304 reuse checks the same retained original before updating validation metadata. Either path throws `BODY_LIMIT` when its retained original is larger than the current admission limit. Rejected network bodies produce no partial original or PDF passage. PDF originals remain text-empty, partial evidence requiring document extraction; increasing this cap does not verify a PDF page or make search metadata a fact.

## Focused proof, 2026-10-12

Command: `node --test tests/download-budget.test.mjs`. The single integrated fixture uses the real Discovery, EvidenceStore, ResearchService and Platform SQLite/storage implementations with a guarded injected HTTP transport. Its PDF is a 3,000,000-byte fixture, not a successfully retrieved Longmont document and not an OCR input.

RED: **1 test, 0 passed, 1 failed, 0 skipped**, duration **714.9719 ms**. The unchanged default first produced `BODY_LIMIT`; the explicit budget then failed because the existing strict acquisition schema rejected `maxDownloadBytes` as an unrecognized key. Complete output: `../outputs/Siftwing-download-budget-red.txt`.

GREEN: **1 test, 1 passed, 0 failed, 0 skipped**, duration **747.2278 ms**. Complete output: `../outputs/Siftwing-download-budget-green.txt`. Assertions cover:

- Default refusal followed by explicit 3MB retention with exact bytes and cap/count receipt.
- Smaller fresh-cache admission refused without dispatch; smaller conditional 304 admission refused without changing retained validation status.
- A value above 20MB rejected before transport dispatch and before research run creation.
- Ordinary seeded research and catalogue-selected native records research both forward the saved 3MB limit; native PDF remains passage-empty and PARTIAL, with one fetch and retained native download provenance.
- Terminal research receipt rehydration performs no dispatch.
- PAUSED research survives physical Platform database close/reopen and resumes offline against the 3MB cached original using its persisted cap, with no transport dispatch.
- Ask strict request schema accepts the explicit field, preserves the 2MB default and rejects a value above the ceiling. Its existing research-create forwarding was inspected in source; this fixture does not claim a full Ask/UI workflow.

Touched discovery/research target hashes and the questions target hash were refreshed using canonical LF bytes. Existing third-party source blocks and immutable historical live-run receipts remain unchanged. The parent wired shared `web_fetch`, `public_records_download`, `research_create`, `ask_create` schema bounds and console arguments; that wiring is source state, not an observed positive UI workflow in this check.

## Live gate remains open

The earlier actual corrected native research run `R270fc3a5-2e63-4687-b1e3-fb0e1cd62648` returned `BODY_LIMIT` under the unchanged 2MB default. Its receipt and [verification](automatic-records-corrected-native-verification.md) remain intact. No live request, OCR, model call or retry occurred during this implementation. The new fixture demonstrates explicit budget behavior; only a later authorized native acquisition with a chosen larger cap can qualify retrieval of that actual document. Its complete size and page facts remain unknown here.
