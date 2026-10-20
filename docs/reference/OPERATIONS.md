# Operation reference

Generated from `apps/operations.mjs` for Siftwing 0.1.0-dev.30. Do not edit by hand; run `npm run docs:operations`.

Every operation is the same in every interface:

- **HTTP:** `POST /v1/tools/<name>` with a JSON object body and `Authorization: Bearer <token>`.
- **MCP:** a tool with the same name and input schema.
- **CLI:** `npm run cli -- <name> '<JSON arguments>'`.
- **Python SDK:** `Client.call("<name>", {...})`.

109 operations in 13 groups.

- [Questions (Ask)](#questions-ask) (6)
- [Research](#research) (8)
- [Sources and evidence](#sources-and-evidence) (9)
- [Collections](#collections) (7)
- [Public records](#public-records) (4)
- [PDF documents and OCR](#pdf-documents-and-ocr) (22)
- [Cited drafts](#cited-drafts) (6)
- [Claim checks](#claim-checks) (7)
- [Browser jobs](#browser-jobs) (6)
- [Answer models](#answer-models) (12)
- [Actors, tasks and runs](#actors-tasks-and-runs) (12)
- [Schedules and webhooks](#schedules-and-webhooks) (6)
- [Diagnostics and upkeep](#diagnostics-and-upkeep) (4)

## Questions (Ask)

### `ask_create`

Start a bounded question-to-evidence-and-cited-answer workflow through an explicit frozen route. Ordinary Ask performs one bounded model support assessment through that same frozen route before admitting claims; assessment failures leave no unassessed answer. With collectionId, search retained text and eligible PDF page passages locally using bundled XERJ and the approved gateway, without web acquisition. Human OCR review is optional; eligible baseline OCR is labelled machine-read, not human-reviewed, while uncertain text and source gaps remain visible. No automatic model selection, loading, fallback or review.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `browser` | object | no |  |
| `maxDownloadBytes` | integer | no | default 2000000, min 1, max 20000000 |
| `question` | string | yes | max length 10000 |
| `routeId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `collectionId` | string | no | pattern `^[A-Za-z0-9_-]+$` |
| `requirements` | array of string | no | max items 20 |
| `seedUrls` | array of string | no | max items 30 |
| `maxSearches` | integer | no | min 1, max 20 |
| `maxFetches` | integer | no | min 1, max 30 |
| `deadlineMs` | integer | no | min 1000, max 300000 |
| `researchDeadlineMs` | integer | no | min 1000, max 180000 |
| `maxDocuments` | integer | no | min 0, max 4 |
| `maxPages` | integer | no | min 1, max 50 |
| `ocr` | boolean | no | default false |
| `documentTimeoutSecs` | integer | no | min 1, max 150 |
| `maxTokens` | integer | no | min 1, max 32768 |
| `synthesisTimeoutMs` | integer | no | min 1, max 45000 |

### `ask_list`

List retained integrated question jobs.

No arguments.

### `ask_get`

Inspect integrated workflow stage, child runs and gaps.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `ask_cancel`

Cancel integrated work and await physical child settlement.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `ask_result`

Read the retained cited answer or partial evidence brief with source omissions and receipts.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `ask_export`

Export the retained integrated result without generation.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `format` | `"json"` \\| `"markdown"` | no |  |

## Research

### `research_create`

Start bounded source research as a durable run. Returns an evidence packet, without AI synthesis.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `browser` | object | no |  |
| `maxDownloadBytes` | integer | no | default 2000000, min 1, max 20000000 |
| `question` | string | yes |  |
| `requirements` | array of string | no | max items 20 |
| `seedUrls` | array of string | no | max items 30 |
| `maxSearches` | integer | no | min 1, max 20 |
| `maxFetches` | integer | no | min 1, max 30 |
| `deadlineMs` | integer | no | min 1000, max 180000 |

### `research_list`

List durable research runs in the shared run history.

No arguments.

### `research_get`

Inspect durable research progress, budgets, errors and outcome.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `research_cancel`

Cancel research and retain a terminal CANCELLED result.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `research_pause`

Pause research and await cancellation of current work, retaining its checkpoint.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `research_resume`

Resume paused or interrupted research from its retained checkpoint.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `research_result`

Read a retained research packet. Candidate support is heuristic, not semantic fact verification.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `research_export`

Export the retained research packet offline as JSON or Markdown.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `format` | `"json"` \\| `"markdown"` | no |  |

## Sources and evidence

### `evidence_import`

Retain caller-supplied raw source bytes and extracted text. This does not verify factual support or establish independent retrieval.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `sourceUrl` | string | yes |  |
| `finalUrl` | string | no |  |
| `title` | string | no |  |
| `contentType` | string | no |  |
| `text` | string | yes |  |
| `bytesBase64` | string | yes |  |
| `runId` | string | no | pattern `^[A-Za-z0-9_-]+$` |
| `completeness` | string | no |  |
| `retrievedAt` | string | no |  |

### `evidence_get`

Read a retained evidence snapshot and provenance.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `evidenceId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `evidence_page`

Read an offline retained evidence passage window.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `evidenceId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `offset` | number | no | min 0 |
| `size` | number | no | min 1 |

### `evidence_cursor`

Continue reading an offline evidence snapshot using its signed cursor.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `cursor` | string | yes |  |

### `web_search`

Discover source listings with engine coverage. Search snippets are not acquired source evidence.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `query` | string | no |  |
| `category` | `"general"` \\| `"entity"` | no |  |
| `maxResults` | integer | no | min 1, max 50 |
| `engines` | array of `"duckduckgo"` \\| `"mojeek"` \\| `"wikipedia"` | no | min items 1, max items 3 |
| `cursor` | string | no |  |
| `forceRefresh` | boolean | no |  |

### `web_fetch`

Acquire a public source and retain original bytes before excerpting. Local/private network targets are excluded.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `maxDownloadBytes` | integer | no | default 2000000, min 1, max 20000000 |
| `url` | string | yes |  |
| `forceRefresh` | boolean | no |  |
| `maxChars` | integer | no | min 1, max 100000 |

### `document_extract`

Extract deterministic text, metadata, tables, JSON-LD or caller-schema fields. Schema fields require local validation and exact retained-text support. An explicit routeId permits model completion of missing fields with at most one repair; provider usage may apply. No automatic route, loading or fallback.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `evidenceId` | string | no | pattern `^[A-Za-z0-9_-]+$` |
| `url` | string | no |  |
| `mode` | `"text"` \\| `"metadata"` \\| `"tables"` \\| `"jsonld"` \\| `"schema"` | no |  |
| `schema` | object | no |  |
| `routeId` | string | no | pattern `^[A-Za-z0-9_-]+$` |
| `maxTokens` | integer | no | min 1, max 8192 |
| `timeoutMs` | integer | no | min 1, max 150000 |
| `maxPromptChars` | integer | no | min 100, max 100000 |
| `maxSourceChars` | integer | no | min 1, max 12000 |
| `maxRepairs` | integer | no | min 0, max 1 |
| `forceRefresh` | boolean | no |  |
| `maxChars` | integer | no | min 1, max 100000 |

### `evidence_list`

List retained source evidence metadata.

No arguments.

### `evidence_search`

Search full retained source and completed PDF page text offline, optionally within a named collection. PDF hits include document, page and text-layer or OCR provenance.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `query` | string | yes | max length 500 |
| `limit` | integer | no | min 1, max 50 |
| `collectionId` | string | no | pattern `^[A-Za-z0-9_-]+$` |

## Collections

### `collection_create`

Create a named evidence collection. Pinning retains membership; it does not verify its sources.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `name` | string | yes | max length 200 |
| `evidenceIds` | array of string | no | max items 500 |
| `pinned` | boolean | no |  |

### `collection_get`

Inspect a retained named source collection.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `collectionId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `collection_list`

List retained named collections.

No arguments.

### `collection_add`

Add existing evidence identities to a named collection.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `collectionId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `evidenceIds` | array of string | yes | min items 1, max items 500 |

### `collection_pin`

Set a named collection pin state.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `collectionId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `pinned` | boolean | yes |  |

### `collection_pin_source`

Pin one source within a retained collection.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `collectionId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `evidenceId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `pinned` | boolean | yes |  |

### `collection_export`

Export a named collection with retained source text and provenance, without network access.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `collectionId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `format` | `"json"` \\| `"markdown"` | no |  |

## Public records

### `public_records_catalog`

Read the verified Longmont public records configuration and native document-type catalog. Robots and source guards apply; not general discovery.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `forceRefresh` | boolean | no |  |

### `public_records_search`

Run one bounded native Longmont fulltext query using a catalog-confirmed document type. Retain response bytes and request provenance; hits are not document facts.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `query` | string | yes | max length 2000 |
| `docTypeId` | integer | yes | min -1, max 1000000 |
| `fromDate` | string | no | pattern `^\d{4}-\d{2}-\d{2}$` |
| `toDate` | string | no | pattern `^\d{4}-\d{2}-\d{2}$` |
| `maxResults` | integer | no | min 1, max 50 |

### `public_records_get`

Read a retained native Longmont records search or selected-download provenance offline with cache age, source evidence and explicit truncation/access outcome.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `snapshotId` | string | yes | pattern `^[0-9a-f-]{36}$` |

### `public_records_download`

Acquire only a native document ID selected from a retained public records search. Preserve original bytes; no OCR or page/date inference.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `maxDownloadBytes` | integer | no | default 2000000, min 1, max 20000000 |
| `snapshotId` | string | yes | pattern `^[0-9a-f-]{36}$` |
| `documentId` | string | yes | pattern `^\d{1,32}$` |
| `forceRefresh` | boolean | no |  |

## PDF documents and OCR

### `document_catalog`

Inspect CPU PDF/OCR baseline configuration without loading models. Stronger engines use separate explicitly configured unverified routes.

No arguments.

### `stronger_route_create`

Retain an explicit stronger OCR HTTP route. Paddle requires its full layout pipeline; Chandra requires an operator-retained acceptance reference. Registration performs no request, load or acceptance.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `engine` | `"paddle"` \\| `"chandra"` | yes |  |
| `transport` | string | yes |  |
| `endpoint` | string | yes | max length 2000 |
| `modelId` | string | yes | max length 300 |
| `resourceKey` | string | yes | max length 100 |
| `secretRef` | string | no | pattern `^[A-Za-z0-9_]{1,100}$` |
| `licenseAcceptanceRef` | string | no | max length 500 |

### `stronger_route_list`

List retained stronger OCR route configurations and unverified readiness; performs no probe or model load.

No arguments.

### `ocr_qualification_record`

Retain an explicitly supplied historical engine attempt receipt. Does not probe, install, load, select or qualify an executor. Unknown machine identity and attempt time stay unknown; raw receipt is excluded from health/list output.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `engine` | `"paddle"` \\| `"chandra"` | yes |  |
| `transport` | `"native"` \\| `"http"` | yes |  |
| `modelId` | string | yes | max length 300 |
| `context` | object | yes |  |
| `attemptedAt` | string \\| null | no | max length 100 |
| `receiptBase64` | string | yes | max length 900000, pattern `^[A-Za-z0-9+/]+={0,2}$` |

### `ocr_qualification_list`

Read sanitized retained historical OCR attempts without probing hardware or running OCR. A recorded failure is not current unavailability or readiness.

No arguments.

### `ocr_qualification_read`

Read latest historical receipt for the exact engine, transport and declared model. Current executor qualification remains separate.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `engine` | `"paddle"` \\| `"chandra"` | yes |  |
| `transport` | `"native"` \\| `"http"` | yes |  |
| `modelId` | string | yes | max length 300 |

### `document_stronger_create`

Start separate unreviewed stronger OCR on 1–4 explicitly selected pages of a completed baseline document through an exact retained route. Does not replace baseline OCR or reviews; stronger facts remain withheld.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `documentRunId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `routeId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `pages` | array of integer | yes | min items 1, max items 4 |
| `timeoutMs` | integer | no | min 1, max 150000 |
| `maxTokens` | integer | no | min 1, max 8192 |
| `maxResponseBytes` | integer | no | min 1, max 2000000 |

### `document_stronger_get`

Inspect durable stronger OCR progress, errors and selected source/route identities.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `document_stronger_list`

List separate stronger OCR enhancement jobs.

No arguments.

### `document_stronger_result`

Read retained unreviewed stronger OCR variants and native receipts, never certified facts.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `document_stronger_cancel`

Cancel stronger OCR and await local request settlement. Remote GPU cancellation remains unverified.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `document_stronger_review`

Append an explicit visual attestation for an exact stronger OCR span bound to variant text, native response, route, original PDF and page image hashes. verified-exact requires critical values checked; later overlapping decisions revoke prior eligibility. Caller identity and semantic support remain unverified.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `page` | integer | yes | min 1, max 500 |
| `start` | integer | yes | min 0, max 4000000 |
| `end` | integer | yes | min 1, max 4000000 |
| `textHash` | string | yes | pattern `^[a-f0-9]{64}$` |
| `nativeResponseHash` | string | yes | pattern `^[a-f0-9]{64}$` |
| `routeHash` | string | yes | pattern `^[a-f0-9]{64}$` |
| `pageImageHash` | string | yes | pattern `^[a-f0-9]{64}$` |
| `originalBytesHash` | string | yes | pattern `^[a-f0-9]{64}$` |
| `decision` | `"verified-exact"` \\| `"uncertain"` \\| `"rejected"` | yes |  |
| `reviewer` | string | yes | max length 200 |
| `reviewerKind` | `"human"` \\| `"agent"` | yes |  |
| `method` | any | yes |  |
| `criticalValuesChecked` | boolean | yes |  |
| `notes` | string | no | max length 2000 |

### `document_stronger_review_get`

Read the latest overlapping hash-bound stronger OCR review. Does not establish current fact support or reviewer identity.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `page` | integer | yes | min 1, max 500 |
| `start` | integer | yes | min 0, max 4000000 |
| `end` | integer | yes | min 1, max 4000000 |

### `document_create`

Start a detached CPU PDF/OCR job from existing retained original evidence. No local path, upload or URL download input.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `evidenceId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `ocr` | boolean | no |  |
| `maxPages` | integer | no | min 1, max 500 |
| `timeoutSecs` | number | no | min 1, max 600 |

### `document_list`

List durable document jobs in the shared run history.

No arguments.

### `document_get`

Read document job status, page progress and errors.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `document_cancel`

Cancel document work and await physical worker termination before returning terminal status.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `document_result`

Read retained document results and all-page ledger offline. OCR text is unreviewed source evidence.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `document_page`

Read a retained page ledger and exact source passages offline, preserving separate embedded/OCR channels.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `page` | integer | yes | min 1, max 500 |

### `document_page_image`

Read a hash-validated retained PNG for a completed document job; no OCR or interpretation performed.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `page` | integer | yes | min 1, max 500 |

### `document_review`

Record an explicit visual comparison of one exact bounded range within an OCR passage against its retained image. verified-exact requires every critical value checked. Reviewer kind is a caller assertion, not identity proof; semantic support stays unverified.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `page` | integer | yes | min 1, max 500 |
| `start` | integer | yes | min 0 |
| `end` | integer | yes | min 1 |
| `textHash` | string | yes | pattern `^[a-f0-9]{64}$` |
| `pageImageHash` | string | yes | pattern `^[a-f0-9]{64}$` |
| `originalBytesHash` | string | yes | pattern `^[a-f0-9]{64}$` |
| `decision` | `"verified-exact"` \\| `"uncertain"` \\| `"rejected"` | yes |  |
| `reviewer` | string | yes | max length 200 |
| `reviewerKind` | `"human"` \\| `"agent"` | yes |  |
| `method` | any | yes |  |
| `criticalValuesChecked` | boolean | yes |  |
| `notes` | string | no | max length 2000 |

### `document_review_get`

Read the latest hash-bound review for one exact OCR range. uncertain or rejected revokes prior eligibility.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `page` | integer | yes | min 1, max 500 |
| `start` | integer | yes | min 0 |
| `end` | integer | yes | min 1 |

## Cited drafts

### `synthesis_create`

Start a cited draft from retained research through an explicit frozen route. Settled research deadlines may supply retained passages with explicit incomplete-acquisition gaps; cancelled or unfinished runs cannot. Calls may attach 1–4 distinct completed document jobs bound to the research originals. Unverified OCR facts are withheld; page linkage does not prove accuracy. No automatic route, load or fallback. Hosted routes may incur charges. Without a route and document attachments, the default is the approved Codex OAuth gateway with M4.1 sentence, quote and admission rules.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `researchRunId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `routeId` | string | no | pattern `^[A-Za-z0-9_-]+$` |
| `documentRunIds` | array of string | no | min items 1, max items 4 |
| `enhancementRunIds` | array of string | no | min items 1, max items 4 |
| `maxSources` | integer | no | min 1, max 8 |
| `maxCharsPerSource` | integer | no | min 100, max 12000 |
| `maxPromptChars` | integer | no | min 100, max 100000 |
| `maxTokens` | integer | no | min 1, max 32768 |
| `timeoutMs` | integer | no | min 1, max 300000 |

### `synthesis_list`

List durable cited synthesis jobs in the shared run history.

No arguments.

### `synthesis_get`

Inspect synthesis execution, draft outcome and invocation receipt link.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `synthesis_cancel`

Cancel synthesis immediately with terminal CANCELLED status; late generation cannot replace its result.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `synthesis_result`

Read retained cited draft, source passages and unknown actual model attributes offline. Semantic support remains unverified.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `synthesis_export`

Export retained cited draft offline as JSON or Markdown, with receipt and explicit verification limits.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `format` | `"json"` \\| `"markdown"` | no |  |

## Claim checks

### `support_create`

Assess selected retained cited claims against an explicit reviewed passage scope through a frozen model route. One bounded model judgement; no automatic route, source fetch, OCR or certified truth. Hosted routes may incur charges.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `synthesisRunId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `routeId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `reviewedScope` | object | yes |  |
| `claimIndexes` | array of integer | no | min items 1, max items 12 |
| `maxTokens` | integer | no | min 1, max 32768 |
| `timeoutMs` | integer | no | min 1, max 150000 |
| `maxPromptChars` | integer | no | min 100, max 100000 |

### `support_list`

List retained semantic assessment jobs; model judgements are separate from reference validation.

No arguments.

### `support_get`

Inspect a semantic assessment job and its declared reviewed scope.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `support_result`

Read a retained model assessment with exact claim/passage hashes and invocation receipt. No global coverage or certified-truth claim.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `support_cancel`

Cancel a semantic assessment and await local invocation settlement.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `support_export`

Export a retained assessment offline with its reviewed scope and model-judgement limits.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `format` | `"json"` \\| `"markdown"` | no |  |

### `support_answer`

Read supported candidate claims from selected retained assessments offline. Revalidate current evidence and reviews, withhold unsupported, unassessed, conflicting or stale claims. Always PARTIAL; no new model call or certified truth.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `synthesisRunId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `assessmentRunIds` | array of string | yes | min items 1, max items 8 |

## Browser jobs

### `browser_catalog`

Inspect server-owned renderer configuration without launching a browser.

No arguments.

### `browser_create`

Start a bounded owned browser render through guarded public HTTP. Retain original responses separately from the PARTIAL rendered DOM.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `url` | string | yes | max length 8000 |
| `timeoutMs` | integer | no | min 1000, max 60000 |
| `maxRequests` | integer | no | min 1, max 100 |
| `maxTotalBytes` | integer | no | min 1, max 20000000 |
| `maxResponseBytes` | integer | no | min 1, max 2000000 |

### `browser_get`

Inspect a durable browser render job.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `browser_list`

List durable browser render jobs.

No arguments.

### `browser_result`

Read separate original responses and PARTIAL DOM evidence from a successful owned render.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `browser_cancel`

Cancel the owned browser job and await worker and guarded-request settlement.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

## Answer models

### `model_connection_create`

Register an explicit local server, authenticated OpenAI-compatible gateway, official hosted API origin or subscription CLI executable. Gateway client keys use a server secretRef; upstream capabilities and billing are unknown. CLI registration requires executablePath and rejects endpoint, secretRef and gpuId; registration never executes a CLI or verifies sign-in. Hosted APIs may incur provider charges.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `family` | `"ollama"` \\| `"lmstudio"` \\| `"openai"` \\| `"anthropic"` \\| `"gemini"` \\| `"openai-compatible"` \\| `"claude-cli"` \\| `"codex-cli"` \\| `"gemini-cli"` | yes |  |
| `endpoint` | string | no |  |
| `executablePath` | string | no | max length 2000 |
| `cliEntryPath` | string | no | max length 2000 |
| `label` | string | yes | max length 200 |
| `secretRef` | string | no | pattern `^[A-Za-z0-9_]{1,100}$` |
| `gpuId` | string | no | max length 100 |
| `queueResourceId` | string | no | max length 100 |

### `model_connections_list`

List explicitly registered model connections. Does not discover or modify other app settings.

No arguments.

### `model_inventory`

Read native local models or hosted catalogs. Subscription CLIs receive file-only readiness with no model catalog, sign-in probe or execution. Catalogs and file presence do not prove generation access; performs no load.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `connectionId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `model_route_create`

Freeze an exact local instance, native hosted model or manually selected subscription CLI model. CLI models have no verified catalog; effort requires separate exact-model qualification. Hosted and CLI residency selectors are rejected; atomic local residency is unsupported.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `connectionId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `modelId` | string | yes |  |
| `instanceId` | string | no |  |
| `effort` | one of several shapes | no |  |
| `requireResidency` | `"atomic"` \\| `"preflight-only"` | no |  |

### `model_route_get`

Read an immutable retained model route.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `routeId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `model_generate`

Generate through an explicit frozen route and retain a durable receipt. Hosted APIs may incur charges. Claude CLI requires a runtime empty-tool roster; its maxTokens request is recorded but not provider-enforced, while output bytes and deadline are bounded. Codex/Gemini CLI generation remains gated. No automatic load, unload, swap or fallback.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `routeId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `prompt` | string | yes | max length 200000 |
| `maxTokens` | integer | yes | min 1, max 32768 |
| `timeoutMs` | integer | yes | min 1, max 300000 |
| `evidenceIds` | array of string | no | max items 1000 |

### `model_load_preflight`

Local model servers only: read fresh memory/residency telemetry and evaluate explicit load estimates without loading a model. Unknown capacity or estimates deny admission; hosted APIs reject this operation.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `connectionId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `modelId` | string | yes |  |
| `contextLength` | integer | no | min 1, max 2000000 |
| `timeoutMs` | integer | no | min 1, max 300000 |
| `runtimeOverheadBytes` | integer | no | min 0, max 9007199254740991 |
| `kvCacheBytes` | integer | no | min 0, max 9007199254740991 |

### `model_load`

Local model servers only: explicitly load the operator-selected model after fresh memory/residency admission. Never unloads or swaps another model; hosted APIs reject this operation.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `connectionId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `modelId` | string | yes |  |
| `contextLength` | integer | no | min 1, max 2000000 |
| `timeoutMs` | integer | no | min 1, max 300000 |
| `runtimeOverheadBytes` | integer | no | min 0, max 9007199254740991 |
| `kvCacheBytes` | integer | no | min 0, max 9007199254740991 |

### `model_unload`

Local model servers only: explicitly unload the named resident instance at the caller request. Hosted APIs reject this operation.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `connectionId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `instanceId` | string | yes |  |
| `timeoutMs` | integer | no | min 1, max 300000 |

### `model_receipt_get`

Read a durable invocation receipt; unreported actual model attributes remain unknown.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `receiptId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `model_receipts_list`

List retained model invocation receipts.

No arguments.

### `hardware_doctor`

Read current hardware telemetry and distinguish detected from explicitly overridden policy. Does not change hardware, load models or verify a GPU path.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `overrides` | object | no |  |

## Actors, tasks and runs

### `actors_list`

List registered native Actors.

No arguments.

### `actor_create`

Register a trusted native Actor entrypoint beneath the configured Actor root. Executes local code.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `name` | string | yes |  |
| `entrypoint` | string | yes |  |
| `defaultRunOptions` | object | no |  |

### `tasks_list`

List saved Actor Tasks.

No arguments.

### `task_create`

Save reusable Actor input.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `name` | string | yes |  |
| `actorId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `input` | object | no |  |
| `timeoutSecs` | number | no | min 0.05 |

### `actor_run`

Start an Actor and return its durable run record.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `actorId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `input` | object | no |  |
| `timeoutSecs` | number | no | min 0.05 |

### `task_run`

Start a saved Task.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `taskId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `input` | object | no |  |
| `timeoutSecs` | number | no | min 0.05 |

### `runs_list`

List durable runs.

No arguments.

### `run_get`

Inspect a run.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `run_abort`

Abort running Actor work.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `dataset_get`

Read persistent run dataset items.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `records_get`

Read persistent run key/value records.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

### `logs_get`

Read retained run logs.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `runId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |

## Schedules and webhooks

### `schedules_list`

List saved schedules.

No arguments.

### `schedule_create`

Create a cron schedule for a saved Task.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `name` | string | yes |  |
| `taskId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `cronExpression` | string | yes |  |
| `timezone` | string | no |  |
| `isEnabled` | boolean | no |  |

### `schedule_update`

Enable, disable or edit a schedule.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `scheduleId` | string | yes | pattern `^[A-Za-z0-9_-]+$` |
| `patch` | object | yes |  |

### `webhooks_list`

List webhook registrations.

No arguments.

### `webhook_create`

Create an explicit outbound webhook registration.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `actorId` | string | no | pattern `^[A-Za-z0-9_-]+$` |
| `requestUrl` | string | yes |  |
| `eventTypes` | array of string | no |  |
| `isEnabled` | boolean | no |  |
| `payloadTemplate` | string | no |  |

### `webhook_deliveries`

Inspect webhook attempts and failures.

No arguments.

## Diagnostics and upkeep

### `config_read`

Read sanitized startup configuration and policy preferences. Does not read raw TOML, mutate settings, select or load a model. Restart is required to apply file edits.

No arguments.

### `status_read`

Read a sanitized persisted-job status projection without probing hardware, searching or running models.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `limit` | integer | no | min 1, max 200 |

### `cache_cleanup`

Clear disposable discovery caches; retained evidence and collections are preserved.

No arguments.

### `doctor`

Inspect combined runtime, hardware policy, document configuration and historical engine outcomes. Does not run searches, provider inventory, generation or OCR. Historical outcomes do not prove current health.

| Argument | Type | Required | Limits |
|---|---|---|---|
| `hardwareOverrides` | object | no |  |
| `timeoutMs` | integer | no | min 1, max 10000 |
