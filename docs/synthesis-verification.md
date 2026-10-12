# Cited synthesis foundation

The library contract and shared durable jobs are implemented and fixture-verified. Protocol tests used local HTTP and real MCP SDK connections; no external provider, model or OCR call ran. Semantic answer correctness remains a separate acceptance gate. The service never upgrades lexical candidate support to semantic verification.

## Reuse and contract

Inspected pinned Wagalo `synthesis.ts`/tests and Wigolo `synthesis-local.ts`, `synthesize.ts` and `citation-graph.ts` before implementing. Imported Wagalo's actual `validateClaims` verbatim and Wigolo's entire citation graph with only its type-import extension adjusted; copied its actual adjacent type. Source/target hashes, exact commits and license records are in `packages/synthesis/source-origins.json`. Wagalo's untrusted-source instruction and Wigolo's source budgeting are adapted in the service. Excluded direct environment-selected HTTP dispatch, automatic sampling/fallback selection and graph confidence-as-truth behavior.

`createSynthesisService({research,evidenceStore,broker,documentJobs?,documents?})` exposes `synthesize({researchRunId,routeId,documentRunIds?,maxSources?,maxCharsPerSource?,maxPromptChars?,maxTokens?,timeoutMs?},{signal?})` and `close()`. It resolves an existing SUCCEEDED research packet and retained evidence. Every supplied passage is checked against the exact source ID, UTF-16 offsets and source text before dispatch. An existing explicit frozen route is required. The service calls `broker.generate` once and never creates a route, selects a provider/model, loads/unloads a model, uses a direct endpoint, mutates model/global settings or retries through a fallback. Selecting a hosted route would use the broker's configured provider on a future explicit invocation; this verification dispatched no real route.

The model receives instructions separately from a JSON envelope labelled untrusted evidence. This is a source-separation/prompt rule, not proof of resistance to prompt injection. Model output must be bounded JSON containing only 1–30 claims, each with known evidence IDs and exact supplied passage IDs. Claim text is capped at 3,000 characters; citation arrays are bounded. Generated answer text is separate from original sources and includes validated source-ID markers. The answer may still be false, misleading or semantically unsupported despite valid references.

Limits: at most eight sources, default 4,000 characters per source, fixed 20,000 source characters total, default 30,000 total prompt characters (explicit 100–100,000), default 1,800 output tokens (maximum 8,192), default 60-second broker timeout (maximum 300 seconds). Whole passages exceeding source limits are omitted with original IDs/offsets and explicit reasons; the service does not silently rewrite passage boundaries. Response text is capped at 200,000 characters before JSON parsing. Character bounds are not verified tokenizer/context-fit guarantees. Provider timeout/physical operation cleanup are delegated to the shared broker; synthesis awaits its actual promise settlement and does not release through a racing timeout promise.

Returned fields include answer, enriched claim citations, selected sources/omissions, access gaps, requirements and contradictions, prompt SHA-256, route, actual invocation receipt and receipt ID. Requested route/model must match the successful broker receipt. Provider-reported unknown actual fields remain null. A malformed response or bad citation returns FAILED with no answer/claims while retaining the invocation receipt link. Existing access gaps, retained contradictions, incomplete packets, partial sources, omissions or unmet requirements prevent a COMPLETE cited draft. `outcomeScope:"cited_draft"` distinguishes draft coverage from fact verification; `semanticSupportVerified:false` applies throughout. Wigolo marker/Jaccard results are labelled lexical candidate support or unmatched, without its original high/medium/low confidence becoming a semantic score.

Cancellation and repeated service close await active broker settlement. The service does not close a shared broker or scheduler. Durable runs reuse the shared Platform rather than a second job database, as verified below.

## Behavioral RED checkpoints

Initial stub had no model behavior. An early cancellation test waited forever for that stub's nonexistent broker-start event; stopped only verified owned test PID 63492 and child 53812, then corrected the fixture to assert early completion rather than hang. That run was not accepted as a completed RED. A negative assertion was strengthened to require the correct rejection code rather than merely accepting any failure.

Corrected command: `node --test tests/synthesis.test.mjs`. Tests 6/pass 0/fail 6/cancelled 0/skipped 0/todo 0; duration 186.2582 ms. All failures were behavioral assertions before service logic.

| Test | Test ms | Actual | Expected | Source assertion |
|---|---:|---|---|---|
| Exact cited retained passages and receipt | 1.5381 | false | true | tests/synthesis.test.mjs:7:228 |
| Unknown source/passage citation receipt link | 0.3455 | undefined | I1 | tests/synthesis.test.mjs:9:458 |
| Unfinished packet rejection | 0.272 | NOT_IMPLEMENTED | RESEARCH_NOT_COMPLETE | tests/synthesis.test.mjs:11:403 |
| Prompt bound | 0.199 | NOT_IMPLEMENTED | PROMPT_BUDGET | tests/synthesis.test.mjs:13:269 |
| Malformed response receipt link | 0.2339 | undefined | I1 | tests/synthesis.test.mjs:15:519 |
| Cancellation settlement | 0.3175 | true | false | tests/synthesis.test.mjs:17:576 |

Each error was `AssertionError [ERR_ASSERTION]`, generatedMessage true, code ERR_ASSERTION, operator strictEqual, diff simple. The first stack was:

```text
at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/synthesis.test.mjs:7:228)
at async Test.run (node:internal/test_runner/test:1409:7)
at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)
```

Each remaining stack contained its assertion location from the table, `Test.run` at 1409:7 and `Test.processPendingSubtests` at 974:7. Error text was “Expected values to be strictly equal,” with actual/expected values above. No import-error or missing-module failure was counted as RED.

After implementation, the injected-source assertion failed because its fixture passage stopped before the alleged injection text. Changed the declared fixture passage to include the whole actual retained source, preserving the injection assertion; no production behavior changed. Fresh GREEN: tests 6/pass 6/fail 0/cancelled 0/skipped 0/todo 0, duration 204.8467 ms. Additional existing-behavior fixtures tested omissions, wrong route receipts and repeated close; nine tests passed.

A final requested-model receipt assertion demonstrated another defect. Command `node --test --test-name-pattern='receipt requested model' tests/synthesis.test.mjs`: tests 1/pass 0/fail 1, duration 196.4955 ms, test 3.7149 ms, true !== false at tests/synthesis.test.mjs:25:384. Added requested-model equality to the existing receipt check. The complete untruncated failure output is `packages/synthesis/verification-receipt-red.txt`.

## Contract GREEN

Command: `node --test tests/synthesis.test.mjs`; complete output is `packages/synthesis/verification-green.txt`.

```text
✔ synthesis binds cited claims to exact retained passages and actual receipt without semantic certification (3.5748ms)
✔ unknown evidence or passage citations fail closed and preserve the invocation receipt (0.6162ms)
✔ retained passage corruption and unfinished research reject before model dispatch (0.224ms)
✔ prompt and output budgets reject or explicitly mark omissions instead of silently losing coverage (0.2447ms)
✔ malformed model JSON and uncited claims fail without fallback dispatch or source mutation (1.0234ms)
✔ cancellation waits for broker settlement and returns its receipt without a late answer (3.1483ms)
✔ source budgeting preserves exact passages and records omitted coverage as PARTIAL (0.4406ms)
✔ wrong route receipt fails closed while retaining provider-reported unknown attributes (0.2468ms)
✔ concurrent synthesis close callers wait for broker settlement without closing shared broker (0.8994ms)
✔ receipt requested model must match the explicit frozen route (0.415ms)
ℹ tests 10
ℹ suites 0
ℹ pass 10
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 211.7191
```

The broker fixture supplies synthetic model text and requested/actual receipts; null actual attributes remain null. Cancellation tests prove the synthesis wrapper waits for the broker promise and emits no late answer, not that a real remote provider stopped server-side computation. No real semantic correctness, prompt-injection resistance, tokenizer fit, provider dispatch or billing behavior is established by these tests. These remain distinct acceptance work.

## Shared durable jobs and transports

`createSynthesisJobs` adapts the existing document job lifecycle: shared Platform SQLite run rows, per-run INPUT.json and atomically renamed OUTPUT.json, detached execution, explicit cancellation, a bounded deadline and idempotent close settlement. It creates no second database. Run execution status (SUCCEEDED, FAILED, ABORTED or TIMED-OUT) is separate from the cited draft outcome (COMPLETE, PARTIAL or FAILED). Receipt IDs persist in output and run history. An output-storage failure still settles cancellation, writes RESULT_STORAGE_FAILED in run metadata and preserves the invocation link; an unavailable result is reported explicitly.

Six canonical operations share HTTP, CLI and MCP dispatch: synthesis_create, synthesis_get, synthesis_list, synthesis_cancel, synthesis_result and synthesis_export. MCP advertises their siftwing_ names. Strict create arguments require an existing completed researchRunId and explicit existing routeId, with the bounded options described above. The shared run_abort operation dispatches synthesis cancellation. JSON and Markdown exports retain execution/draft outcomes, false semantic-verification status, receipt links and exact cited evidence offsets. Hosted routes can incur provider charges when explicitly invoked; fixtures dispatched no real route.

On reopen, an interrupted RUNNING synthesis job becomes FAILED/INTERRUPTED without replay. A draft output retained immediately before a supervisor interruption is exposed only as unconfirmedDraft, with top-level answer null, claims empty and status FAILED. Repeated job/server close callers wait for the actual active fixture promise before shared storage closes. Injected service ownership and previous Platform handles are restored; externally supplied raw synthesis services are not closed by the server.

Behavioral transport RED before integration: three assertion failures, zero passes, duration 1007.4614 ms; complete output is packages/synthesis/verification-jobs-red.txt. Native reopen RED demonstrated an unconfirmed successful draft incorrectly exposed as an answer: two passes and one failure, duration 281.1761 ms; complete output is packages/synthesis/verification-recovery-red.txt. An initial sandbox run also reported temporary-file rename EPERM; those infrastructure failures were not counted as behavior evidence. Native rerun preserved the actual reopen assertion before its fix.

The final storage regression removed only the fixture run's temporary output directory after broker start. Cancellation unexpectedly rejected with ENOENT instead of settling: one test, zero passes, one failure, duration 261.138 ms. Complete failure output is packages/synthesis/verification-storage-red.txt. The fix retains the returned receipt before attempting output persistence and records storage failure in the shared run row when the failure output is also unwritable.

Final command: `node --test tests/synthesis.test.mjs tests/synthesis-jobs.test.mjs tests/synthesis-transports.test.mjs`. Native fixture-only verification passed **17 tests, 0 failures, 0 cancelled, 0 skipped**, duration **1362.143 ms**. Complete output is packages/synthesis/verification-storage-green.txt. Tests covered actual local HTTP, real SDK MCP, CLI export, strict inputs, failed response persistence, cancellation settlement, deadlines, repeated close, interrupted reopen and unavailable-result storage failure. No running service on port 3705 was restarted, and no model, OCR, optional weights or global configuration was changed.

Source-origin target hashes use UTF-8 LF-normalized Git content; original source hashes retain raw upstream bytes. The manifest declares both bases explicitly. Native provider cancellation, semantic answer accuracy, injection robustness and real tokenizer context fit remain unverified.


## Contradiction status regression fix

Source audit found that retained contradictions were copied to output but omitted from the completeness predicate. With research outcome COMPLETE, full evidence, candidate-supported requirements, no access gaps and no omissions, a packet with an unresolved conflicting amount incorrectly returned a COMPLETE cited draft. Original requirement N14 explicitly requires unresolved contradictions to keep outcome PARTIAL or FAILED.

The added fixture demonstrates COMPLETE !== PARTIAL before the fix. The minimal change adds retained contradiction count to the existing incompleteness predicate. The current research contract has no independently verified resolution state; none was invented. Any retained contradiction prevents COMPLETE. Original contradictions, invocation receipt and false semantic-verification status remain unchanged; this does not certify the generated claim or resolve a disagreement through model wording.

Only packages/synthesis/service.ts, tests/synthesis.test.mjs and this document were changed. All three were read before editing. No apps, broker, jobs, origin manifest, global configuration, credentials, models, OCR, commit or push were touched. Existing primary-source validators/graph remain reused unchanged. Fixture-only sequential baseline passed10, assertion RED failed1 for the correct reason, final focused synthesis gate passed11 with no failures or skips. Exact commands and complete output follow.

Full semantic acceptance remains open: N13 and section9/A4.1–A4.3 require critical claims, amounts, entities, dates, conditional language, attribution and agenda-versus-action distinctions to be checked against retained evidence separately from citation identity. A valid passage reference alone still cannot establish those facts. Page-ledger provenance, date/cache propagation and malformed metadata bounding concerns from the source audit were reported to the parent separately; they were not changed in this narrowly authorized fix. Cancellation/interrupted output paths were source-audited, with no broad suites or live execution added.

Commands (exact):

- `node --test tests/synthesis.test.mjs *> ../outputs/Siftwing-synthesis-contradiction-baseline.txt`
- `node --test --test-name-pattern='retained contradictions' tests/synthesis.test.mjs *> ../outputs/Siftwing-synthesis-contradiction-red.txt`
- `node --test tests/synthesis.test.mjs *> ../outputs/Siftwing-synthesis-contradiction-green.txt`

### Contradiction baseline

```text
✔ synthesis binds cited claims to exact retained passages and actual receipt without semantic certification (4.0651ms)
✔ unknown evidence or passage citations fail closed and preserve the invocation receipt (0.7432ms)
✔ retained passage corruption and unfinished research reject before model dispatch (0.2888ms)
✔ prompt and output budgets reject or explicitly mark omissions instead of silently losing coverage (0.2973ms)
✔ malformed model JSON and uncited claims fail without fallback dispatch or source mutation (1.0701ms)
✔ cancellation waits for broker settlement and returns its receipt without a late answer (3.7556ms)
✔ source budgeting preserves exact passages and records omitted coverage as PARTIAL (0.4225ms)
✔ wrong route receipt fails closed while retaining provider-reported unknown attributes (0.3589ms)
✔ concurrent synthesis close callers wait for broker settlement without closing shared broker (0.9659ms)
✔ receipt requested model must match the explicit frozen route (0.4279ms)
ℹ tests 10
ℹ suites 0
ℹ pass 10
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 226.6425

```

### Contradiction red

```text
✖ retained contradictions prevent COMPLETE cited draft even when collection requirements are met (5.2924ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 219.6399

✖ failing tests:

test at tests\synthesis.test.mjs:30:1
✖ retained contradictions prevent COMPLETE cited draft even when collection requirements are met (5.2924ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + 'COMPLETE'
  - 'PARTIAL'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/synthesis.test.mjs:30:422)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'COMPLETE',
    expected: 'PARTIAL',
    operator: 'strictEqual',
    diff: 'simple'
  }

```

### Contradiction green

```text
✔ synthesis binds cited claims to exact retained passages and actual receipt without semantic certification (3.4262ms)
✔ unknown evidence or passage citations fail closed and preserve the invocation receipt (0.5668ms)
✔ retained passage corruption and unfinished research reject before model dispatch (0.2324ms)
✔ prompt and output budgets reject or explicitly mark omissions instead of silently losing coverage (0.2442ms)
✔ malformed model JSON and uncited claims fail without fallback dispatch or source mutation (0.9389ms)
✔ cancellation waits for broker settlement and returns its receipt without a late answer (4.1844ms)
✔ source budgeting preserves exact passages and records omitted coverage as PARTIAL (0.6733ms)
✔ wrong route receipt fails closed while retaining provider-reported unknown attributes (0.4831ms)
✔ concurrent synthesis close callers wait for broker settlement without closing shared broker (1.0514ms)
✔ receipt requested model must match the explicit frozen route (0.355ms)
✔ retained contradictions prevent COMPLETE cited draft even when collection requirements are met (0.3299ms)
ℹ tests 11
ℹ suites 0
ℹ pass 11
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 264.2275

```

## Retrieval dates, unverified pages and metadata bounds

Selected retained sources and every claim citation now carry the evidence record's actual retrievedAt value unchanged; absence stays null. Packet-derived page numbers cannot establish document provenance: selected sources/citations expose page null and pageVerification false even when a packet supplies -1, 999 or an arbitrary string. No publication date, event date or cache fact is inferred. Linking actual document page ledgers into research/synthesis remains a product integration gap; this change explicitly withholds page proof rather than fabricating it.

Before prompt JSON serialization, accessGaps, contradictions and requirements must be arrays of plain metadata objects. Collection count bounds follow the current shared research operation: at most30 access gaps (maxFetches30),20 requirements and20 contradiction records (one result per requirement). Existing research fields are retained without truncation or a new semantic schema: access gaps url/code; requirements id/label/status/evidenceIds/value/note; contradiction requirement/values/evidenceIds. Resource validation permits bounded extra JSON fields but does not validate their factual meaning. Each string is limited to10000characters, combined metadata strings/keys to50000, traversal to5000nodes/depth4, nested arrays to1000elements and objects to50keys. These are explicit synthesis resource limits, not claimed upstream extraction limits. Missing optional collections remain empty; null/nonarrays, unsupported values, cycles/depth excess and oversized inputs fail INVALID_PACKET_METADATA before broker dispatch. Failure output includes only successfully validated access gaps, so rejected malformed/oversized metadata is not echoed. Final escaped prompt length is still checked against maxPromptChars.

Source-first read current research result access gaps, requirement types, operation count bounds and reused Wagalo-derived contradiction collector before adding structural glue. Primary Wagalo claim validation and Wigolo citation graph are unchanged. Only service.ts, tests/synthesis.test.mjs and this document were modified by this agent; parent separately owns jobs.ts. No apps/broker/origin manifest/global configuration/credentials/model/OCR changes or commit/push occurred.

Baseline synthesis11GREEN; date/metadata assertionRED2; separate page assertionRED1 (actual999 versus expectednull). First GREEN14. Supplemental current-contract preservation/missing-date test was GREEN on first run, not additional claimedRED. Final focused gate GREEN15 with no failures/cancellations/skips; exact outputs follow. Fixture tests do not certify semantic claim support, verified document pages, real generation or provider cancellation.

Exact commands:

- `node --test tests/synthesis.test.mjs *> ../outputs/Siftwing-synthesis-metadata-baseline.txt`
- `node --test --test-name-pattern='retrieval timestamp|metadata nonarrays' tests/synthesis.test.mjs *> ../outputs/Siftwing-synthesis-metadata-red.txt`
- `node --test --test-name-pattern='unverified page value' tests/synthesis.test.mjs *> ../outputs/Siftwing-synthesis-page-red.txt`
- `node --test tests/synthesis.test.mjs *> ../outputs/Siftwing-synthesis-metadata-green.txt`
- `node --test tests/synthesis.test.mjs *> ../outputs/Siftwing-synthesis-metadata-final.txt`

### Synthesis metadata-baseline

```text
✔ synthesis binds cited claims to exact retained passages and actual receipt without semantic certification (4.2226ms)
✔ unknown evidence or passage citations fail closed and preserve the invocation receipt (0.9596ms)
✔ retained passage corruption and unfinished research reject before model dispatch (0.3607ms)
✔ prompt and output budgets reject or explicitly mark omissions instead of silently losing coverage (0.3372ms)
✔ malformed model JSON and uncited claims fail without fallback dispatch or source mutation (1.2344ms)
✔ cancellation waits for broker settlement and returns its receipt without a late answer (4.3594ms)
✔ source budgeting preserves exact passages and records omitted coverage as PARTIAL (0.4904ms)
✔ wrong route receipt fails closed while retaining provider-reported unknown attributes (0.274ms)
✔ concurrent synthesis close callers wait for broker settlement without closing shared broker (0.8786ms)
✔ receipt requested model must match the explicit frozen route (0.3425ms)
✔ retained contradictions prevent COMPLETE cited draft even when collection requirements are met (0.2732ms)
ℹ tests 11
ℹ suites 0
ℹ pass 11
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 281.2049

```

### Synthesis metadata-red

```text
✖ synthesis preserves actual retrieval timestamp but cannot publish arbitrary unverified packet pages (3.2542ms)
✖ metadata nonarrays excessive counts and strings fail honestly before broker and are not echoed (0.5141ms)
ℹ tests 2
ℹ suites 0
ℹ pass 0
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 193.6368

✖ failing tests:

test at tests\synthesis.test.mjs:32:1
✖ synthesis preserves actual retrieval timestamp but cannot publish arbitrary unverified packet pages (3.2542ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + undefined
  - '2020-01-02T03:04:05.000Z'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/synthesis.test.mjs:32:374)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: '2020-01-02T03:04:05.000Z',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\synthesis.test.mjs:33:1
✖ metadata nonarrays excessive counts and strings fail honestly before broker and are not echoed (0.5141ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  true !== false
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/synthesis.test.mjs:33:574)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: true,
    expected: false,
    operator: 'strictEqual',
    diff: 'simple'
  }

```

### Synthesis page-red

```text
✖ unverified page value is explicitly excluded from published citations (3.5757ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 204.6556

✖ failing tests:

test at tests\synthesis.test.mjs:34:1
✖ unverified page value is explicitly excluded from published citations (3.5757ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  999 !== null
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/synthesis.test.mjs:34:222)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 999,
    expected: null,
    operator: 'strictEqual',
    diff: 'simple'
  }

```

### Synthesis metadata-green

```text
✔ synthesis binds cited claims to exact retained passages and actual receipt without semantic certification (4.3327ms)
✔ unknown evidence or passage citations fail closed and preserve the invocation receipt (0.7956ms)
✔ retained passage corruption and unfinished research reject before model dispatch (0.3308ms)
✔ prompt and output budgets reject or explicitly mark omissions instead of silently losing coverage (0.6147ms)
✔ malformed model JSON and uncited claims fail without fallback dispatch or source mutation (1.3452ms)
✔ cancellation waits for broker settlement and returns its receipt without a late answer (3.3167ms)
✔ source budgeting preserves exact passages and records omitted coverage as PARTIAL (0.4853ms)
✔ wrong route receipt fails closed while retaining provider-reported unknown attributes (0.2642ms)
✔ concurrent synthesis close callers wait for broker settlement without closing shared broker (0.718ms)
✔ receipt requested model must match the explicit frozen route (0.4258ms)
✔ retained contradictions prevent COMPLETE cited draft even when collection requirements are met (0.2614ms)
✔ synthesis preserves actual retrieval timestamp but cannot publish arbitrary unverified packet pages (0.4944ms)
✔ metadata nonarrays excessive counts and strings fail honestly before broker and are not echoed (0.404ms)
✔ unverified page value is explicitly excluded from published citations (0.2431ms)
ℹ tests 14
ℹ suites 0
ℹ pass 14
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 223.3351

```

### Synthesis metadata-final

```text
✔ synthesis binds cited claims to exact retained passages and actual receipt without semantic certification (3.4968ms)
✔ unknown evidence or passage citations fail closed and preserve the invocation receipt (0.5715ms)
✔ retained passage corruption and unfinished research reject before model dispatch (0.233ms)
✔ prompt and output budgets reject or explicitly mark omissions instead of silently losing coverage (0.2987ms)
✔ malformed model JSON and uncited claims fail without fallback dispatch or source mutation (0.8926ms)
✔ cancellation waits for broker settlement and returns its receipt without a late answer (3.2028ms)
✔ source budgeting preserves exact passages and records omitted coverage as PARTIAL (0.3848ms)
✔ wrong route receipt fails closed while retaining provider-reported unknown attributes (0.2348ms)
✔ concurrent synthesis close callers wait for broker settlement without closing shared broker (0.5846ms)
✔ receipt requested model must match the explicit frozen route (0.2826ms)
✔ retained contradictions prevent COMPLETE cited draft even when collection requirements are met (0.2334ms)
✔ synthesis preserves actual retrieval timestamp but cannot publish arbitrary unverified packet pages (0.3742ms)
✔ metadata nonarrays excessive counts and strings fail honestly before broker and are not echoed (0.3602ms)
✔ unverified page value is explicitly excluded from published citations (0.1925ms)
✔ bounded actual research metadata fields are retained verbatim and missing source dates stay unknown (0.187ms)
ℹ tests 15
ℹ suites 0
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 222.1763

```


## Explicit retained document linkage (intermediate gate)

Synthesis accepts optional documentRunIds containing1–4 unique IDs, each at most200characters. Factory injection adds documentJobs and documents; normal no-attachment flows retain their behavior. Parent owns shared operation schemas/server dependency wiring and durable synthesis jobs. This agent edited only synthesis/service.ts, the new tests/synthesis-documents.test.mjs and isolated tests/helpers/synthesis-documents.mjs fixture helper, and this document. Existing15 synthesis tests were left unchanged.

A supplied document must be a confirmed SUCCEEDED durable document run. Its retained job output must also report SUCCEEDED execution and COMPLETE/PARTIAL content; document/evidence identities and original bytes hashes must match the run, canonical document record and research packet evidenceIDs. Original retained bytes must start as PDF, fit50millionbytes and hash to the recorded original hash. No PDF is acquired or processed by this path.

Job output text/passages/ledger must agree exactly with documents.get canonical retained data. Every page number/outcome/channel is checked. The code reuses existing worker.finalize_ledger page/channel markers and UTF-16 offset construction, reconstructing full document text and each channel's exact boundaries. It checks both the actual document text slice and that page's embeddedText or ocrText. This catches swapped offsets even when two pages contain identical text, and rejects nonempty channels missing from the passage ledger. These offsets belong to retained document text; they are never presented as offsets into original PDF evidence text.

Accepted embedded passages carry documentRunId/documentId, actual page/channel, documentTextHash, offsetScope retained-document-text, ledgerLocator, coordinateAccuracy and verificationScope retained-ledger-text-offsets. Page verification establishes retained ledger correspondence, not semantic accuracy. Original evidence URLs/retrievedAt and original bytes hash remain attached; source textHash identifies original evidence text and documentTextHash identifies the distinct extracted text. Page images carry their recorded locator/hash/dimensions. Selected image bytes are read through the existing document accessor and hashed; imageHashVerified means byte-hash agreement, not decoded image quality. Missing images remain null with imageHashVerified false. artifactImmutabilityVerified remains false: concordance and current hashes are verified; signed immutable artifact history is not claimed.

All failed, uncertain or skipped page outcomes remain explicit omissions and prevent COMPLETE, even when another embedded page is usable. Partial document outcomes also prevent COMPLETE. Whole passage budgets still apply; budget omissions preserve document IDs/page/channel/offset scope. Duplicate run IDs are rejected; caller-provided documentProvenance inside ordinary research passages is discarded before normal source-text validation, preventing an injected tag from bypassing evidence checks.

Current worker OCR passages are marked eligibleForSupportedFacts false. This intermediate slice therefore excludes unverified OCR from citable synthesis input, preserving OCR_FACTS_UNVERIFIED omissions with page/channel/offsets/document hash. Other ineligible passages are likewise withheld. A pure-OCR document has no eligible passages and fails honestly before model dispatch while retaining omissions and documentCoverage. This IS NOT final OCR support behavior, a redefinition of success around embedded text, or completion of original N16/A4.1. A genuine reviewed/crosschecked OCR passage gate and real pure-OCR end-to-end answer remain required. Semantic support/entity/date/conditional/action verification also remains open.

Bounds: canonical text<=4millionUTF-16characters;<=1000passages and<=500pages per document;<=1000pages across attachments;<=1500combined research/document passages. Selected image verification caps16millionbytes per image,64millionbytes total and64 distinct images. Existing storage accessors read retained files synchronously before post-read size checks; this does not establish bounded peak allocation for malicious oversized disk files, nor preempt a synchronous read. Cancellation is checked between reads and after awaited operations; a deferred noncooperative image-read fixture proves no later model dispatch, while its promise must settle before close completes. No running OCR/model is introduced.

Read complete document jobs/accessors, worker finalized ledger/channel/image/hash output, research packet/evidence contract and existing synthesis tests before changes. Actual existing document worker prefix/offset logic was reused as provenance glue; primary Wagalo claims validation/Wigolo citation graph are unchanged. No new dependency, upstream dump, worker mutation, credential/auth/config change, real document process/model/OCR, commit or push occurred. Fixtures contain synthetic PDF/image bytes and synthetic model responses; they do not prove PDF parsing, actual OCR or inference.

TDD: original15tests baselineGREEN. Four new linkage assertionsRED against unsupported contract; then missing-channel coverage assertionRED demonstrated a silent completion hole; repeated-page-text assertionRED demonstrated a swapped-offset hole. Both were fixed before final freeze. Supplemental failure/skipped scope, duplicate/provenance injection and cancellation fixtures passed on first run and are not separate RED claims. Latest focused synthesis+document-link gate GREEN24, failed0, cancelled0, skipped0, duration329.5978ms. Test-only helper refactoring was reverified. Full outputs and exact commands follow.

Commands:

- `node --test tests/synthesis.test.mjs *> ../outputs/Siftwing-synthesis-doclink-baseline.txt`
- `node --test tests/synthesis-documents.test.mjs *> ../outputs/Siftwing-synthesis-doclink-red.txt`
- `node --test tests/synthesis.test.mjs tests/synthesis-documents.test.mjs *> ../outputs/Siftwing-synthesis-doclink-green.txt`
- `node --test --test-name-pattern='nonempty ledger channel' tests/synthesis-documents.test.mjs *> ../outputs/Siftwing-synthesis-doc-channel-red.txt`
- `node --test --test-name-pattern='identical page text' tests/synthesis-documents.test.mjs *> ../outputs/Siftwing-synthesis-doc-offset-red.txt`
- `node --test tests/synthesis.test.mjs tests/synthesis-documents.test.mjs *> ../outputs/Siftwing-synthesis-doclink-final.txt`

### Synthesis doclink-baseline

```text
✔ synthesis binds cited claims to exact retained passages and actual receipt without semantic certification (5.5038ms)
✔ unknown evidence or passage citations fail closed and preserve the invocation receipt (0.6831ms)
✔ retained passage corruption and unfinished research reject before model dispatch (0.2315ms)
✔ prompt and output budgets reject or explicitly mark omissions instead of silently losing coverage (0.3144ms)
✔ malformed model JSON and uncited claims fail without fallback dispatch or source mutation (1.0623ms)
✔ cancellation waits for broker settlement and returns its receipt without a late answer (3.6156ms)
✔ source budgeting preserves exact passages and records omitted coverage as PARTIAL (0.4054ms)
✔ wrong route receipt fails closed while retaining provider-reported unknown attributes (0.2507ms)
✔ concurrent synthesis close callers wait for broker settlement without closing shared broker (0.6116ms)
✔ receipt requested model must match the explicit frozen route (0.281ms)
✔ retained contradictions prevent COMPLETE cited draft even when collection requirements are met (0.2576ms)
✔ synthesis preserves actual retrieval timestamp but cannot publish arbitrary unverified packet pages (0.3897ms)
✔ metadata nonarrays excessive counts and strings fail honestly before broker and are not echoed (0.3613ms)
✔ unverified page value is explicitly excluded from published citations (0.1835ms)
✔ bounded actual research metadata fields are retained verbatim and missing source dates stay unknown (0.2524ms)
ℹ tests 15
ℹ suites 0
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 231.9699

```

### Synthesis doclink-red

```text
✖ retained document embedded passage uses exact document offsets/page/channel instead of PDF evidence text (2.7571ms)
✖ document jobs outside research evidence unconfirmed jobs and changed PDF bytes fail before broker (0.6446ms)
✖ page channel and retained image mutation fail exact document provenance before broker (0.3986ms)
✖ unverified OCR and uncertain required document pages remain explicit omissions without a synthesized answer (0.2923ms)
ℹ tests 4
ℹ suites 0
ℹ pass 0
ℹ fail 4
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 210.8174

✖ failing tests:

test at tests\synthesis-documents.test.mjs:19:1
✖ retained document embedded passage uses exact document offsets/page/channel instead of PDF evidence text (2.7571ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  false !== true
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/synthesis-documents.test.mjs:19:194)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\synthesis-documents.test.mjs:20:1
✖ document jobs outside research evidence unconfirmed jobs and changed PDF bytes fail before broker (0.6446ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + 'SYNTHESIS_FAILED'
  - 'DOCUMENT_LINK_MISMATCH'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/synthesis-documents.test.mjs:20:439)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'SYNTHESIS_FAILED',
    expected: 'DOCUMENT_LINK_MISMATCH',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\synthesis-documents.test.mjs:21:1
✖ page channel and retained image mutation fail exact document provenance before broker (0.3986ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + 'SYNTHESIS_FAILED'
  - 'DOCUMENT_LINK_MISMATCH'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/synthesis-documents.test.mjs:21:450)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'SYNTHESIS_FAILED',
    expected: 'DOCUMENT_LINK_MISMATCH',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\synthesis-documents.test.mjs:22:1
✖ unverified OCR and uncertain required document pages remain explicit omissions without a synthesized answer (0.2923ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + 'SYNTHESIS_FAILED'
  - 'NO_ELIGIBLE_PASSAGES'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/synthesis-documents.test.mjs:22:285)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'SYNTHESIS_FAILED',
    expected: 'NO_ELIGIBLE_PASSAGES',
    operator: 'strictEqual',
    diff: 'simple'
  }

```

### Synthesis doclink-green

```text
✔ retained document embedded passage uses exact document offsets/page/channel instead of PDF evidence text (5.1006ms)
✔ document jobs outside research evidence unconfirmed jobs and changed PDF bytes fail before broker (2.5367ms)
✔ page channel and retained image mutation fail exact document provenance before broker (1.5322ms)
✔ unverified OCR and uncertain required document pages remain explicit omissions without a synthesized answer (0.9082ms)
✔ synthesis binds cited claims to exact retained passages and actual receipt without semantic certification (4.6592ms)
✔ unknown evidence or passage citations fail closed and preserve the invocation receipt (1.0176ms)
✔ retained passage corruption and unfinished research reject before model dispatch (0.3516ms)
✔ prompt and output budgets reject or explicitly mark omissions instead of silently losing coverage (0.3984ms)
✔ malformed model JSON and uncited claims fail without fallback dispatch or source mutation (1.1389ms)
✔ cancellation waits for broker settlement and returns its receipt without a late answer (4.2376ms)
✔ source budgeting preserves exact passages and records omitted coverage as PARTIAL (0.5819ms)
✔ wrong route receipt fails closed while retaining provider-reported unknown attributes (0.3048ms)
✔ concurrent synthesis close callers wait for broker settlement without closing shared broker (0.7233ms)
✔ receipt requested model must match the explicit frozen route (0.33ms)
✔ retained contradictions prevent COMPLETE cited draft even when collection requirements are met (0.3037ms)
✔ synthesis preserves actual retrieval timestamp but cannot publish arbitrary unverified packet pages (0.4176ms)
✔ metadata nonarrays excessive counts and strings fail honestly before broker and are not echoed (0.4065ms)
✔ unverified page value is explicitly excluded from published citations (0.2201ms)
✔ bounded actual research metadata fields are retained verbatim and missing source dates stay unknown (0.2298ms)
ℹ tests 19
ℹ suites 0
ℹ pass 19
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 315.7022

```

### Synthesis doc-channel-red

```text
✖ nonempty ledger channel omitted from retained passage ledger cannot silently appear complete (4.8797ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 221.9075

✖ failing tests:

test at tests\synthesis-documents.test.mjs:23:1
✖ nonempty ledger channel omitted from retained passage ledger cannot silently appear complete (4.8797ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  true !== false
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/synthesis-documents.test.mjs:23:317)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: true,
    expected: false,
    operator: 'strictEqual',
    diff: 'simple'
  }

```

### Synthesis doc-offset-red

```text
✖ identical page text cannot hide offsets swapped to another page (5.8906ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 273.9581

✖ failing tests:

test at tests\synthesis-documents.test.mjs:27:1
✖ identical page text cannot hide offsets swapped to another page (5.8906ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  true !== false
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/synthesis-documents.test.mjs:27:709)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: true,
    expected: false,
    operator: 'strictEqual',
    diff: 'simple'
  }

```

### Synthesis doclink-final

```text
✔ retained document embedded passage uses exact document offsets/page/channel instead of PDF evidence text (5.5217ms)
✔ document jobs outside research evidence unconfirmed jobs and changed PDF bytes fail before broker (1.5885ms)
✔ page channel and retained image mutation fail exact document provenance before broker (1.1101ms)
✔ unverified OCR and uncertain required document pages remain explicit omissions without a synthesized answer (0.772ms)
✔ nonempty ledger channel omitted from retained passage ledger cannot silently appear complete (1.304ms)
✔ failed and skipped required pages force PARTIAL even when an embedded page is usable (1.208ms)
✔ duplicate document IDs and forged packet provenance cannot bypass linkage checks (0.7749ms)
✔ cancelled attachment inspection cannot dispatch a model after deferred image read settles (2.6074ms)
✔ identical page text cannot hide offsets swapped to another page (0.6283ms)
✔ synthesis binds cited claims to exact retained passages and actual receipt without semantic certification (3.6575ms)
✔ unknown evidence or passage citations fail closed and preserve the invocation receipt (0.6058ms)
✔ retained passage corruption and unfinished research reject before model dispatch (0.2576ms)
✔ prompt and output budgets reject or explicitly mark omissions instead of silently losing coverage (0.2974ms)
✔ malformed model JSON and uncited claims fail without fallback dispatch or source mutation (1.2346ms)
✔ cancellation waits for broker settlement and returns its receipt without a late answer (4.5054ms)
✔ source budgeting preserves exact passages and records omitted coverage as PARTIAL (0.5854ms)
✔ wrong route receipt fails closed while retaining provider-reported unknown attributes (0.4508ms)
✔ concurrent synthesis close callers wait for broker settlement without closing shared broker (0.8973ms)
✔ receipt requested model must match the explicit frozen route (0.3935ms)
✔ retained contradictions prevent COMPLETE cited draft even when collection requirements are met (0.33ms)
✔ synthesis preserves actual retrieval timestamp but cannot publish arbitrary unverified packet pages (0.5123ms)
✔ metadata nonarrays excessive counts and strings fail honestly before broker and are not echoed (0.6707ms)
✔ unverified page value is explicitly excluded from published citations (0.306ms)
✔ bounded actual research metadata fields are retained verbatim and missing source dates stay unknown (0.3177ms)
ℹ tests 24
ℹ suites 0
ℹ pass 24
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 329.5978

```

## Explicit retained OCR review gate (2026-10-12)

The earlier blanket OCR exclusion is superseded only for exact full passages with a current explicit verified-exact visual attestation bound to original PDF, retained page image, whole document text hash and channel offsets. Confidence alone never admits OCR. Latest uncertain/rejected review revokes admission. Original page uncertainty and source/research gaps remain in outcomes. Citations carry reviewer kind and receipt; semantic support remains false. See document-review-verification.md for the public contract, trust limits and exact 29-test baseline / assertion RED / 30-test final evidence. Real observed page comparison and subsequent real OCR-to-answer product proof remain separate acceptance work.


## Reviewed OCR subspans and actual PDF gate (2026-10-12)

The whole-page review restriction is superseded by exact bounded contained OCR spans. Current verified nonoverlapping spans are derived from the separate hash-bound review ledger; any newer overlapping review supersedes an older approval. Synthesis slices canonical retained document text without repair and exposes unreviewed ranges as omissions. Parent OCR offsets, native cell locators, actual page image/hash and reviewer kind remain in citations. Active limits 16 spans/page, 32/document, 12000 characters/span fail explicitly rather than truncate; uncertainty/rejection records remain possible.

The actual primary-source PDF acquisition → three-page CPU OCR → agent visual comparison → one gateway cited synthesis gate passed for a single exact page-1 paragraph [69,242). Synthesis 827bf651-981e-49bd-b86f-667ee7a4903e SUCCEEDED/PARTIAL, invocation e3aa0c56-3aef-4281-8c63-9f532e20a3e8 requested codex-oauth-gpt-6.1-sol and reported gpt-6.1-sol. All residual ranges/pages stay omitted with original errors. No re-acquisition/OCR/search or generation retry occurred. This is a measured partial workflow, not full OCR or semantic correctness certification. document-review-verification.md records exact fixture RED/GREEN, actual IDs/hashes and private output locations.
