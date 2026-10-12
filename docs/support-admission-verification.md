# Offline assessed-answer admission

`createSupportAdmission(options).read({synthesisRunId,assessmentRunIds})` in `packages/synthesis/support-admission.ts` produces a useful answer projection from an existing cited draft and 1–8 explicitly chosen unique retained assessment run IDs. Parent-owned transport wiring exposes the single `support_answer` operation. This is a pure read: no provider, queue, source acquisition, OCR, correction, model selection, or new durable job is involved.

The default policy is **exactly one current supported selected judgement per claim**. A claim must have an unchanged immutable claim hash, a successful matching retained assessment and receipt, an exact current reviewed-source scope, and `supported` with every critical dimension `consistent` or `not-applicable` (support itself must be `consistent`). Answer citations come only from the judgement's mechanically validated reviewed references. Original claim text is preserved verbatim; no rewrite makes a rejected claim acceptable.

All repeated selected judgements for the same claim withhold that claim, even if both say supported. Conflicting verdicts add an explicit conflict reason. The projection never chooses the latest or most favorable judgement implicitly. Contradicted, not-found-in-reviewed-sources, ungrounded and unassessed claims remain in the withholding ledger. Any invalid/stale selected assessment withholds all candidates, rather than disappearing and allowing a favorable assessment to win. A caller's explicit selection is not evidence that other retained contradictions have been resolved; original draft contradictions, requirements, access gaps and omissions remain visible.

Every read reuses the existing `retainedSupportPassage` validation against actual raw source bytes, exact text and offsets, canonical document ledger, page image hashes and current OCR review receipts. It recomputes the complete scope hash and matches the retained job/output claim hashes and all bound quote references. Revocation, mismatch, malformed dimensions or missing receipts produce `ASSESSMENT_STALE_OR_INVALID`. Reading a supported assessment does not change the original draft or its reviews.

The result always says `PARTIAL`, `modelJudgement:true`, `semanticSupportVerified:false`, `certifiedTruth:false`, `qualityGatePassed:false` and `coverage.globalComplete:false`. Included claims are **model-assessed supported candidates**, not certified facts. If all claims are withheld, `answer:null` is intentional and remains a successful projection with visible reasons. `not-found-in-reviewed-sources` is restricted to the selected scope, not all records or the web.

## Source reuse

The module imports the actual unchanged Wagalo `validateClaims` vendor implementation and the existing source snapshot validator from the previous semantic assessment slice. That validator adapts the existing synthesis/document/stronger-review checks. The durable assessment lifecycle and broker receipts are consumed unchanged. Existing Wigolo lexical candidates are not used as admission evidence. No upstream inspected component supplies this offline N13/N14 admission policy, so the projection and conservative combination rule are new glue. Source pins and hashes remain in `packages/synthesis/support-source-origins.json` and `source-origins.json`; no vendor source was modified.

## Focused verification

One substantive contract case uses real Platform, evidence storage and assessment lifecycle with two tiny injected judgement responses. It checks a current supported conditional claim appears, an explicit conflicting second judgement withholds it, changed source bytes invalidate the retained assessment, original draft omissions remain visible, and all offline reads leave the broker call count unchanged.

- RED: `node --test tests/support-admission.test.mjs`: 1 failed, 0 passed, 0 skipped; 205.6672 ms; `NOT_IMPLEMENTED` at the offline admission operation. Log: `work/support-admission-RED.txt`.
- GREEN: the same command: 1 passed, 0 failed, 0 cancelled, 0 skipped; 223.1586 ms. Log: `work/support-admission-GREEN.txt`.

No live provider/model call, OCR, network request, optional dependency, configuration mutation or broad suite ran. Parent-owned actual projection of the retained Council Proceedings assessment is a separate runtime check; it must preserve its not-found and unassessed verdicts rather than repair them to obtain an answer.
