# Bounded model claim assessment

This is a separate, explicit assessment of a retained cited draft. It does not alter that draft, approve an OCR review, choose a model, fetch sources, or certify truth. `createSupportAssessmentJobs` in `packages/synthesis/support-jobs.ts` uses the existing Platform run store and broker invocation lifecycle. Root-owned HTTP/MCP/CLI wiring exposes `support_create`, `support_get`, `support_list`, `support_result`, `support_cancel`, and `support_export`.

Creation requires an existing successful synthesis run, an explicit frozen judge route, and a declared reviewed scope containing evidence IDs and passage IDs from that draft. `claimIndexes` optionally selects 1–12 exact zero-based claim indexes; drafts with more than 12 claims require an explicit subset. The scope label describes the operator's selection; it is not evidence of comprehensive discovery. Whole passage text must fit the explicit prompt budget, otherwise creation fails instead of silently truncating.

Each snapshot binds immutable claim hashes, retained source byte/text hashes, exact passage offsets, page image and canonical document hashes, and current OCR review receipts where applicable. Baseline and stronger OCR spans use their existing distinct review APIs. The same bindings are checked again after the single broker call; changed source bytes, claim content or revoked reviews withhold the response. No repairs, retries, automatic model fallback or additional source work occurs.

The response must independently judge support, entity identity, date, conditional wording, attribution and contradictions, and return one of `supported`, `contradicted`, `not-found-in-reviewed-sources`, or `ungrounded`. Quoted references must exactly match selected reviewed passages, with relative offsets bound to the immutable source snapshot. Missing, malformed, foreign or mismatched references withhold the whole assessment. `not-found-in-reviewed-sources` applies only to the explicitly selected passages, not the web or all retained documents.

Every successful job has execution status `SUCCEEDED` and general outcome `PARTIAL`, with `assessmentCoverage: selected-claims-complete`, `modelJudgement: true`, `semanticSupportVerified: false`, and `qualityGatePassed: false`. Mechanical quote matching and Wigolo lexical candidate scores remain separately labelled heuristics. They do not supply semantic proof. The original draft's status and any unassessed claim indexes remain visible. Cancellation/deadline signal the existing broker and await its settlement; no stronger claim about physical remote inference termination is introduced here.

## Reuse and unavoidable new glue

The Wagalo `validateClaims` implementation is imported unchanged from the existing attributed vendor file. The Wigolo citation-graph implementation is reused as a separately labelled lexical candidate graph. Actual upstream Wagalo synthesis and Wigolo local-synthesis sources were inspected first; neither implements the N13 independent semantic judgement protocol. New glue supplies that bounded response contract, immutable scope binding and withheld-output policy. Existing Siftwing synthesis/document lifecycle and current review validation are adapted, rather than adding another queue or evidence store. Exact upstream pins and hashes are in `packages/synthesis/support-source-origins.json` and the existing synthesis source manifest.

## Verification

Only tiny local fixtures were used in this slice. No live model, provider, OCR, acquisition, configuration change, install or download was performed.

- Baseline: `node --test tests/synthesis.test.mjs`: 15 passed, 0 failed, 0 skipped; 167.3722 ms. Log: `work/support-baseline.txt`.
- Behavioral RED: the new explicit assessment fixture failed against the unimplemented contract with `NOT_IMPLEMENTED`, rather than an import failure; 1 failed, 206.0904 ms. Log: `work/support-RED.txt`.
- The first normal-sandbox GREEN attempt encountered Windows `EPERM` on the temporary result rename. A bounded native run of the same fixture passed: 1 passed, 0 failed, 0 skipped; 247.3136 ms. This distinguishes the sandbox filesystem failure from the fixture's behavior.
- Final focused GREEN: `node --test tests/support-assessment.test.mjs tests/synthesis.test.mjs`: 16 passed, 0 failed, 0 cancelled, 0 skipped; 208.2627 ms. Log: `work/support-final-GREEN.txt`. The assessment fixture covers conditional wording versus completed purchase, honest mechanical/model labels, retained source hash binding, immutable original draft, and whole-response withholding of a foreign model reference with one call per explicitly created job. Result-storage handling follows the existing synthesis lifecycle. Both new TypeScript files pass `node --check`.

Fixture output demonstrates contract enforcement, not semantic quality across real records. Parent-owned actual retained-records qualification is separate and must be reported as a bounded model judgement against its selected reviewed pages. No global N13 quality gate or completion claim follows from this fixture.
