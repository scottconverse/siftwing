# Retained OCR review gate

The latest end-to-end gate used actual public PDF acquisition, CPU OCR, retained images, an explicit agent visual comparison of one exact paragraph, and one real OAuth gateway generation through the default authenticated HTTP service. It produced a page-linked PARTIAL cited draft. It did not certify full-page OCR or semantic claim support. Historical fixture evidence and the original whole-page limitation are distinguished below.

The existing document service had no review mechanism: every OCR passage remained ineligible regardless of confidence. This slice adds explicit, separate review receipts using the existing Platform SQLite entities and existing document/page accessors. It does not modify the worker, canonical document JSON, original PDF, page image, OCR text, job output, warnings or confidence. Existing Wagalo-derived worker channel markers and UTF-16 offset reconstruction are reused. No new dependency or framework was introduced.

`createDocuments({platform,...})` exposes `reviewOcr(documentId,args)`, `getOcrReview(documentId,{page,start,end})`, `getOcrReviews(documentId,parentPosition)` and `pageImage(documentId,page)`. Review args require page, exact contained OCR span start/end, `textHash` of the entire canonical document text, original PDF bytes hash, page image hash, decision (`verified-exact`, `uncertain`, `rejected`), reviewer, reviewerKind (`human`, `agent`), method `visual-comparison` and criticalValuesChecked. Verified-exact requires criticalValuesChecked true and at most 12,000 span characters; notes are optional and capped at 2,000 characters. Reviewer identity/kind and visual comparison are caller attestations, not independently authenticated reviewer identity or proof that a comparison actually occurred. No real review was fabricated in the fixture implementation verification; the separate actual agent comparison is described below.

Every submission receives a new UUID/sequence in entity kind `documentReview`. Latest overlapping decision controls admission: any newer overlapping review supersedes an older verified span. Thus uncertainty or rejection revokes an overlapping prior attestation, while a new verified subset can supersede an older uncertain whole page without erasing that uncertainty. Hashes are checked again on read against current original evidence bytes, retained original.pdf, retained page image bytes, canonical document text, full parent OCR channel and reconstructed channel offsets. Receipts retain parentStart/parentEnd, exact selected-text SHA-256, native OCR-cell metadata hash and intersecting cell indexes/offsets/boxes/confidence where their joined strings match the retained OCR channel. Cell confidence is never approval. The associated actual durable document run must be SUCCEEDED and retain matching document/evidence/hash identifiers. New receipts do not overwrite old ones through this API. Generic underlying storage is mutable and this is not a signed immutable audit log.

Synthesis derives only current verified nonoverlapping OCR spans from the exact retained canonical string. Citations carry the review receipt alongside original parent page/channel/text offsets/image hash. Unreviewed ranges are explicit OCR_UNREVIEWED_RANGE omissions; a wholly unreviewed OCR passage remains OCR_FACTS_UNVERIFIED. Existing uncertain/failed/skipped page omissions, document outcomes, research discovery gaps and source completeness still drive PARTIAL. An attestation does not silently repair an OCR value or resolve original warnings. All output retains semanticSupportVerified false: visual correspondence is distinct from semantic claim support under N12/N13/N16. This gate requires deliberate visual comparison of every name, date, amount, vote and table cell within the selected span; if any selected value is wrong or uncertain, record rejected/uncertain and withhold that span.

`createDocumentJobs` exposes review(runId,args), reviewGet(runId,position), pageImage(runId,page), binding to the successful durable job. Authenticated shared API wiring belongs to the transport slice. Image export validates an exact retained page filename, PNG signature, original/image hashes and a 16 MB stat bound before reading the image. It returns base64, contentType, pageImageHash/sha256, originalBytesHash and whole-document textHash. Hash equality does not verify rendered quality or OCR correctness.

Files read before edits: original spec N12–N17, documents worker/service/jobs, synthesis service and existing focused tests/helper. Changed only document service/jobs, synthesis service, the new review regression and these verification notes. No actual OCR, provider/model generation, installation, credentials, global configuration, commit or push ran in this slice. Parent's separately executed real OCR proof is not this fixture proof.

The single new regression uses a real Platform store and real document review service over explicitly synthetic retained artifacts. It proves initial exclusion, stale text hash rejection, explicit review admission into cited synthesis, persistence on service reopen, latest rejection revocation without broker dispatch, and unchanged original OCR eligibility/text. An injected broker and research packet isolate the service logic; this is not a real PDF/OCR/model end-to-end acceptance test. Original synthesis/document configuration regressions are preserved.

Limits: at most 32 active verified spans per document and 16 per page, otherwise an explicit DOCUMENT_REVIEW_SPAN_BUDGET error is returned. Verified spans containing more than 128 native cells fail explicitly; uncertain/rejected revocations are not blocked by these active-span limits. Surrogate-splitting or whitespace-only ranges are rejected. Synchronous retained file reads cannot be preempted; original evidence readBytes allocates before its 50 MB check. Review enumeration currently scans existing Platform review entities; review history has no retention policy. Caller attestation and mutable disk/database state are explicit trust boundaries. No automatic OCR correction or independent semantic support gate is claimed. The bounded reviewed-OCR live product proof below covers one paragraph, not general OCR accuracy.

Exact evidence follows; per-test pass lines only are omitted. No warnings were emitted in these runs.

Baseline command: node --test tests/documents-config.test.mjs tests/synthesis-documents.test.mjs tests/synthesis.test.mjs
~~~text
ℹ tests 29
ℹ suites 0
ℹ pass 29
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1063.5748
~~~

RED command: node --test tests/document-review.test.mjs
~~~text
✖ explicit full OCR visual attestation persists admits exact passage and latest rejection revokes without repairing source (29.1242ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 247.4276

✖ failing tests:

test at tests\document-review.test.mjs:12:1
✖ explicit full OCR visual attestation persists admits exact passage and latest rejection revokes without repairing source (29.1242ms)
  AssertionError [ERR_ASSERTION]: a real document service must expose explicit retained review
  + actual - expected
  
  + 'undefined'
  - 'function'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/document-review.test.mjs:22:10)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'undefined',
    expected: 'function',
    operator: 'strictEqual',
    diff: 'simple'
  }
~~~

Final command: node --test tests/document-review.test.mjs tests/documents-config.test.mjs tests/synthesis-documents.test.mjs tests/synthesis.test.mjs
~~~text
ℹ tests 30
ℹ suites 0
ℹ pass 30
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1248.7605
~~~

## Contained-span regression (2026-10-12)

Real visual inspection exposed a defect in the original whole-page gate: CC0 was misread even on the best page, preventing an accurate paragraph from contributing. One new actual-service regression proves selected-span admission after whole-page uncertainty, exact offsets/text hash, explicit unreviewed residual ranges and newer overlapping rejection revocation without another broker call. Existing whole-page persistence/revocation behavior remains tested.

Baseline command: node --test tests/document-review.test.mjs tests/synthesis-documents.test.mjs tests/synthesis.test.mjs
~~~text
ℹ tests 25
ℹ suites 0
ℹ pass 25
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 219.2439
~~~

RED command: node --test tests/document-review.test.mjs
~~~text
✖ exact reviewed OCR subspan survives whole-page uncertainty but newer overlapping rejection revokes it and unreviewed ranges stay omitted (19.0703ms)
ℹ tests 2
ℹ suites 0
ℹ pass 1
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 225.021

✖ failing tests:

test at tests\document-review.test.mjs:35:1
✖ exact reviewed OCR subspan survives whole-page uncertainty but newer overlapping rejection revokes it and unreviewed ranges stay omitted (19.0703ms)
  AssertionError [ERR_ASSERTION]: exact retained contained subspan must be reviewable: REVIEW_SNAPSHOT_MISMATCH
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/document-review.test.mjs:46:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }
~~~

Final command: node --test tests/document-review.test.mjs tests/documents-config.test.mjs tests/synthesis-documents.test.mjs tests/synthesis.test.mjs
~~~text
ℹ tests 31
ℹ suites 0
ℹ pass 31
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 935.7292
~~~

## Actual retained PDF → reviewed OCR span → cited draft

Actual source: https://raw.githubusercontent.com/tinytoolkit-org/pdf-sample-files/master/out/sample-scanned.pdf. Ignored runner work/pdf-gateway-real-flow.mjs used the default createHttpService factory with no injected research, discovery, broker, documents or synthesis. All operations used authenticated HTTP against an isolated ephemeral port/data directory. Native execution was used because the earlier localhost socket probe had measured restricted EACCES. Shared Siftwing port 4310 and the gateway were not restarted.

Research R411de7ef-3a3f-453e-8c32-e8ad628bfe17 retained actual PDF evidence E6bfd0bd8-25b8-4989-a43f-19bb727af776. Original bytes SHA-256 d32a62e246778d856c85b03bfc6c91c36c9a071756b733f78daf46b4253de634; acquisition text stays empty, completeness partial, rather than pretending raw PDF bytes are passages. Research SUCCEEDED/PARTIAL preserved real discovery gaps. One document job 027eea2c-356e-4a12-801f-12104811efbc produced document D6598e313-62ef-4f5a-a84c-d0acf8e6d679, three retained image-only pages, actual CPU OCR elapsed 17922 ms, PARTIAL. No embedded text or AI interpretation was substituted for OCR.

The parent agent viewed all three retained page images and compared actual OCR. Page 1 misread CC0 as CCo/CCO and the footer separator; pages 2/3 also had garbled or omitted lines. Three actual HTTP review receipts recorded uncertain, reviewerKind agent, criticalValuesChecked false. The first run correctly made zero generation requests and ended NO_VISUALLY_VERIFIED_OCR. Those records were not deleted or changed.

After contained-span implementation, the parent agent visually compared page 1's first paragraph and supplied its exact [69,242) UTF-16 selection. Ignored work/pdf-gateway-resume.mjs reopened the SAME retained dataset with the default HTTP factory, performed no acquisition, search or OCR again, and submitted the actual review through document_review. Receipt e36d3c09-cc08-417e-a738-68875339394e records that selected range only, reviewerKind agent, excludes licensing/footer, retains parent [17,1228), document text hash 1f54a1a9bc906856a06a20fc776011e8c471ab623862c8f2719976dc8e80da38, selected text hash 50b3217134be9442f0bd62b689c04911ad9d215f407d5baeba6adb4ce0e9db2c and image hash 2f4f5e854eebd90e543b3eee206b98f6e4f49bd8af1673123b08affa11bb7c00. Native cell indexes 2/3, their text offsets, page coordinate boxes and reported confidence are retained; confidence was not the approval criterion.

ONE generation used frozen alias codex-oauth-gpt-6.1-sol, maxTokens 800, timeout 45000 ms, no effort, fallback or retry. Actual synthesis 827bf651-981e-49bd-b86f-667ee7a4903e SUCCEEDED/PARTIAL; invocation e3aa0c56-3aef-4281-8c63-9f532e20a3e8 SUCCEEDED reported gpt-6.1-sol, with instance/context/actual effort unknown. The answer quotes the exact selected paragraph as a machine-generated placeholder sample and explicitly says remaining headings and pages cannot be determined from supplied verified evidence. Both citations mechanically match retained document page 1 OCR offsets [69,242), whole-document hash, original PDF hash, page image hash and the actual review ID. This validates linkage; semanticSupportVerified stays false.

Residual page 1 ranges [17,69) and [242,1228) are OCR_UNREVIEWED_RANGE omissions; pages 2/3 remain OCR_FACTS_UNVERIFIED with DOCUMENT_PAGE_UNCERTAIN omissions. Original source/document/research PARTIAL state is retained. Both isolated HTTP services were closed, the previous secret environment value restored, and no key was printed or persisted.

Private full reports and observed PNGs are outside the public repo: ../outputs/Siftwing-pdf-gateway-real-2026-10-12T06-54-28.839Z.json, its -resume.json, and ../outputs/Siftwing-pdf-review-2026-10-12T06-54-28.839Z/. These describe measured runs, not fixtures. Broader OCR accuracy, semantic support/entity/date/attribution/contradiction checking, full-document requirements and authenticated reviewer identity remain unproved.
