# Owned physical hard-page fixtures

`fixtures/quality/owned-hard-pages-v1` adds an actual six-page PDF, its six rendered page PNGs, the input raster assets, authored `content.json`, reproducible `generate.py` and a hash/geometry/provenance `manifest.json`. Existing frozen `hard-page-gold-v1` and retained-v1 through retained-v5 corpora are unchanged.

| Page | Physical content | Required channel/relationship |
|---|---|---|
| 1 | Embedded text with name, date, amount, vote and a conditional purchase | Embedded text; condition must remain attached to purchase |
| 2 | Image-only text with a pending application | Raster/OCR channel; pending must not become approved |
| 3 | Embedded heading plus separate scanned attachment | Preserve both channels and reference IDs; do not duplicate heading or drop scanned critical values |
| 4 | Image-only text rotated90 degrees clockwise, deterministic seed42 light noise and blur | Correct reading orientation; retain name/date/money/vote and audit condition without repairing values silently |
| 5 | Embedded two-column independent cases | Heading, complete left column, complete right column; do not mix case values/outcomes |
| 6 | Four-by-four table and printed static form | All16 cells with row/column headers, requested versus approved amounts, label/value pairing, checkbox selection and payment condition |

All names, amounts, dates, votes and case identifiers are deliberately fictional. This is owned synthetic ground truth, **not Longmont evidence, civic gold or an independent holdout**. Authored expected content was saved before generating the PDF and before any execution/scoring/tuning against it. The generating agent then viewed all six actual page images and compared their visible text and layout against the authored content. That inspection is not independent human adjudication. The set is not retroactively described as pre-tuning gold for the already existing product implementation.

The PDF has both embedded-only, image-only and mixed pages. The manifest specifies exact expected channel separation, page reading order, PDF-point boxes (top-left origin), and all table cell/header relationships. PNGs are rendered at144dpi, 1224×1584; multiply point coordinates by2 for their pixel boxes. Form values and checkbox state are static printed content; this fixture does not qualify interactive AcroForm trees. Ground-truth strings preserve exact case, punctuation and decimals. OCR output is never used to invent these expectations or silently revise the authored numbers.

Generation reuses the existing `packages/documents/generate_corpus.py` ReportLab/Pillow approach and the already isolated document Python's rendering library. The upstream local generator hash is recorded; no model artifacts were loaded and no packages were installed or changed. Run from the repository with:

```powershell
& work/documents-venv/Scripts/python.exe fixtures/quality/owned-hard-pages-v1/generate.py
```

The default raster font is the existing Windows Arial file; an explicit font path can be supplied as the first argument on another machine. Font/runtime differences can alter regenerated hashes. Recorded hashes pin the delivered assets. Generation uses ReportLab invariant metadata and deterministic noise. Regeneration deliberately resets the manifest's visual-inspection status to PENDING; inspect newly generated images before restoring a review attestation.

The delivered asset total is approximately0.79MB. The manifest pins the PDF, all source raster/page images, generation source and expected content by SHA-256. It includes the generating-agent visual review and its limitations, without claiming extraction success or metrics. No OCR, model, network request, test run, scoring, benchmark or tuning occurred in this slice. These files provide usable owned documents for later explicit qualification; Section9 still requires independent representative evidence, adjudication, per-box execution and measured quality gates.

## Subsequent native baseline observation — 2026-10-12

One actual shared-service CPU OCR job processed this frozen six-page PDF through the existing packaged baseline Python/assets. The frozen manifest's no-execution flags describe its authoring time; it was not rewritten after this run. Job c5afa791-d713-400a-a4fb-c7b0d0115a39 finished SUCCEEDED with document outcome COMPLETE, six ledger entries and seven passages. Owned process81678 exited0 after cleanup. No archive build, asset download, network acquisition, text-model generation or retry occurred.

Native document receipt duration54,172ms; peak worker RSS1,549,250,560bytes. Original PDF and all six retained page-image hashes matched. One deterministic authored-content readback found39/39 exact critical strings on their expected embedded/OCR channels, including the rotated/noisy page and both channels on the mixed page. Page5 preserves exact left/right text and left-before-right ordering. All page warning lists are empty. Twenty-one native inference-call receipts exist; instrumentation coverage is explicitly incomplete.

Page6 contains the sixteen table-cell strings in authored row-major line order, followed by the printed form labels/values and exact checkbox text. The runner's one-space contiguous row/pair checks are false because each item is newline-separated. Root inspected the retained page ledger and passage: the text sequence is preserved, but this embedded channel exposes no structured table/header geometry or form-field associations. Do not promote string/order preservation into structured association or interactive-form qualification.

Immutable private receipt: ../outputs/Siftwing-owned-hard-pages-native-2026-10-12T20-12-30.227Z.json; SHA25694a839ec8280569215a5558b370c34507bee55972315c36c54882580c960693e. This is synthetic exact-string/channel evidence only. OCR remains unreviewed for supported facts; full-page CER/WER, representative civic evidence, independent adjudication/holdout, model coexistence, final packaged quality and Box B remain open.

## Full text measurement of that retained run

The existing quality command now accepts `--document-receipt <file> --receipt-sha256 <expected-hash> --output <new-file>`. It reads the completed native output and linked originals/images; no OCR is rerun. Input pins, six ordered nonduplicate page entries and exact source-channel/passage offsets are checked before measurement. The existing targets remain CER<=5% and WER<=10%.

Normalization was declared before numerical execution: literal character edits use NFC Unicode code points; normalized CER collapses whitespace and trims boundaries; WER uses whitespace tokens. Case, punctuation, numbers and conditions remain unchanged. Per-page/channel edit counts and reference denominators are retained; empty-reference rates are null. OCR-only metrics are separate from all-page extraction.

| Scope | Character error | Word error |
|---|---:|---:|
| All six pages |128/1430 =8.951%|21/201 =10.448%|
| Three OCR reference pages |128/501 =25.549%|21/65 =32.308%|
| Rotated/noisy page4 |128/166 =77.108%|21/23 =91.304%|

Pages1,2,3,5,6 have zero whitespace-normalized CER/WER. Literal aggregate character edits are133/1434. All39 critical strings remain present, but page4's OCR emits the vote, date, record and heading in reverse line order, with a missing space in the heading. Its native warning list was empty. String presence alone therefore overstated quality; the baseline OCR milestone remains open for this demonstrated systematic reading-order defect.

The initial immutable measurement ../outputs/Siftwing-owned-hard-pages-quality-2026-10-12.json has SHA25620927bd4b86902b0237794aa23ed44b7a5c96c888f6068aa7fcb03491e43b83e. Its new order field incorrectly checked only embedded text and reused first occurrences of repeated table values. One bounded reporting correction now checks sequential nonoverlapping expected strings in both channels and returns null for empty expected channels. Corrected receipt ../outputs/Siftwing-owned-hard-pages-quality-correction1-2026-10-12.json, SHA2565ee9fca17e8e8b0206d7034b2999dae0fc5e2b71a05e16da536144a63540ec28. CER/WER, original targets, native output and timing/RSS are unchanged. Order passes for each expected channel except page4 OCR; table/form text order passes while structured geometry/header associations remain unverified. No new native OCR, model, network or build followed either measurement.

## OCR reading-order integration boundary, 2026-10-12

The current worker preserves `ocrRawCells` and records the native-body ordering permutation separately in `ocrReadingOrder`. Horizontal cells are reordered only when their text maps uniquely without overlap to native body items. Tall cells lack a qualified direction after the installed Docling adapter collapses quadrilaterals to axis-aligned boxes; they retain their original text/boxes and receive `OCR_READING_ORDER_ORIENTATION_UNQUALIFIED`. This is a truthful failure boundary, not the required rotated-page repair.

One native shared-service run of the frozen six-page fixture completed SUCCEEDED/PARTIAL: run161ab417-78b9-42e7-b2a5-57d576bcf75e, receipt ../outputs/Siftwing-owned-hard-pages-native-2026-10-12T20-30-39.625Z.json, SHA256480d5d46fd4a1c494db93579c2cd51a9175dc109101d73a93c9f038e76dc52d6. Native elapsed34,156ms; peak RSS1,512,361,984bytes. The rotated page is now uncertain; other pages remain extracted. Every raw cell, OCR text and retained page-image hash matches the prior run; original PDF identity and all39 critical strings remain intact. Consequently, prior CER/WER failure still applies without another metric run. OCR remains ineligible for supported facts until reviewed. No full acceptance row closes.

## Direction metadata capture candidate

The current draft adds a pinned Docling2.137.0/RapidOCR3.10.0 adapter that retains quadrilaterals, classifier labels/confidences and exact page/crop identity from the existing inference. A focused fixture passes both90-degree directions,180degree text, filtering, duplicate identities and JSON persistence. Initial native import and JSON-scalar failures were corrected in two bounded attempts; that approach is now stopped.

Final native runaad9c301-706b-4018-82de-6b6e50c0253a persisted SUCCEEDED/PARTIAL,31,969ms and1,538,404,352bytes peakRSS. Receipt ../outputs/Siftwing-owned-hard-pages-native-2026-10-12T20-39-44.508Z.json SHA2566bb137b3abb1beb6fd9ccbf2bf1192ce530507fd8c01eb08f947adc8967e0a56. All raw text/confidence/boxes, original images/PDF and39 critical strings match the prior run. Actual direction metadata is captured, but small slants fail the candidate's one-pixel orthogonality guard. Pages2/3 now also remain uncertain; page4 ordering is still unchanged and wrong. This is a known incomplete candidate, not a qualified repair. Prior CER/WER failure remains applicable; no new metric, build or full suite was run. Next work requires normalization using measured slanted geometry rather than another tolerance tweak. The last packaged application predates this adapter.

## Measured affine repair verified

A subsequent coherent geometry approach derives a shared invertible text frame from the measured quadrilateral edges and native crop/classifier transformations. It does not relax the rejected pixel tolerance. Convexity, finite coordinates, fixed45degree axis coherence, direction consistency and identity remain guarded. The original raw cells/boxes/images are retained, with the ordering permutation and shared basis recorded separately.

One focused fixture and one SHA-bound retained replay passed without corrections, followed by one actual native job547b2f20-47e8-4ea0-b1f4-e050bb1c6d3b, SUCCEEDED/COMPLETE. All six pages extracted without warnings, including scanned/mixed pages2/3. Page4 raw permutation[3,2,1,0] restores heading/record/date/vote. All39 critical strings, raw text/confidence/boxes, original PDF and six page images match prior output. Native31,360ms, peakRSS1,580,179,456bytes. Receipt ../outputs/Siftwing-owned-hard-pages-native-2026-10-12T20-46-55.859Z.json SHA2563b7dbaa20b9e2fa36f3716132afab415279b334b66fe817ea0c57ecfd183cf31. Only the existing inference is used;21 recorded calls, instrumentation still incomplete.

One offline measurement of this saved result preserved original gold, normalization and5%/10% targets:

| Scope | Character error | Word error |
|---|---:|---:|
| All six pages |1/1430 =0.06993%|2/201 =0.99502%|
| Three OCR reference pages |1/501 =0.19960%|2/65 =3.07692%|
| Rotated/noisy page4 |1/166 =0.60241%|2/23 =8.69565%|

Numeric targets are met for this synthetic set. The heading still lacks a space: OWNEDSYNTHETIC instead of OWNED SYNTHETIC. Therefore the exact authored-line matcher honestly remainsfalse even though the raw-cell permutation restores the observed line sequence; remaining record/date/vote positions are ascending. No text/gold correction was made. Measurement ../outputs/Siftwing-owned-hard-pages-quality-affine-2026-10-12.json SHA256be7e3b57e18f207eaccd89cc880c86d403e28ec40ff82001f5e8548a486a07f0. Full qualityGatePassed/acceptance remainfalse: independent civic gold/holdout, table geometry/headers, supported facts, resident model/coexistence, final artifact and Box B remain unqualified. This closes only the demonstrated synthetic rotated-order defect for the current source/runtime. No additional native run, build or full suite followed.

## Retained native table relationships measured

The worker and shared document_result already preserve native Docling table data/provenance. The existing receipt measurement now checks that structure against the frozen authored manifest, rather than only finding cell strings. No extraction worker or API was changed and no OCR rerun was performed.

One actual saved-result measurement confirms the main page6 table's16 cells, unique4x4 layout, exact row/column offsets/unitspans, native grid consistency, TOPLEFT cell boxes within authored grid regions and page/table provenance. Column-header associations and row-index label relationships pass. Native row_header flags are allfalse, so semantic row-header classification remains unverified; this is not hidden by the row-index association result.

The second native5x2 table is the printed form:9/10 literal strings and10/10 whitespace-normalized strings preserved, all10 boxes inside page/table provenance. Strict authored text-region containment passes3/10 because the other rightedges differ by approximately1e-13; the stricter printed-form aggregate remainsfalse. Selected-decision spacing is separately exposed. No interactive/fillable field or checkbox interpretation is verified. Both native tables are accounted and no additional table is silently dropped.

Report ../outputs/Siftwing-owned-hard-pages-quality-tables-2026-10-12.json SHA25670942cd696df85917d66d2cf5085b5e7b8f5d822f6d8211647236d64d7043866. Text-error summaries and original targets exactly match the previous affine report. Native/PDF/image/content pins unchanged. One meaningful regression fixture rejects perfect strings with swapped columns and invalid geometry, missing/duplicate cells/candidates, wrongpage, incorrect spans/header/origin. No gold/target/tolerance change, extra OCR/model/network call, archive build or full suite. Full quality/acceptance remainfalse; this verifies preserved main-table relationships for one synthetic native fixture, not independent civic/table generalization or semantic fact support.
