// Platform operation names adapt Crawlee Cloud Actor/run/storage route concepts.
// MCP envelopes adapt Wagalo mcp.ts and Wigolo server/search-response.ts.
import packageInfo from '../package.json' with { type: 'json' };
import Ajv from 'ajv';
import { createStatusProjection } from '../packages/diagnostics/status.mjs';
import { createDiagnostics } from '../packages/diagnostics/index.mjs';
export const VERSION = packageInfo.version;
export function withDocumentPromptBudget(args){
 if(args.documentRunIds?.length&&args.maxPromptChars===undefined)return {...args,maxPromptChars:100000};
 return args;
}

export function interleaveEvidenceResults(web,pdf,limit){
 const results=[];let a=0,b=0;
 while(results.length<limit&&(a<web.length||b<pdf.length)){
  if(a<web.length)results.push(web[a++]);
  if(results.length<limit&&b<pdf.length)results.push(pdf[b++]);
 }
 return results;
}
const object = (properties = {}, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
const str = { type: 'string', minLength: 1 };
const id = { ...str, pattern: '^[A-Za-z0-9_-]+$' };
const anyObject = { type: 'object' };
const downloadBytes = { type: 'integer', minimum: 1, maximum: 20000000, default: 2000000 };
const browserResearch = object({ urls: { type: 'array', items: { ...str, maxLength: 8000 }, minItems: 1, maxItems: 4, uniqueItems: true }, maxRequests: { type: 'integer', minimum: 1, maximum: 100, default: 40 }, maxTotalBytes: { type: 'integer', minimum: 1, maximum: 20000000, default: 10000000 }, maxResponseBytes: { type: 'integer', minimum: 1, maximum: 2000000, default: 2000000 }, timeoutMs: { type: 'integer', minimum: 1000, maximum: 60000, default: 20000 } }, ['urls']);
const ocrQualificationIdentity = { engine: { type: 'string', enum: ['paddle', 'chandra'] }, transport: { type: 'string', enum: ['native', 'http'] }, modelId: { ...str, maxLength: 300 } };
const ocrQualificationContext = object({ boxId: { type: ['string', 'null'], pattern: '^[A-Za-z0-9_-]{1,100}$' }, environmentHash: { type: ['string', 'null'], pattern: '^[a-f0-9]{64}$' }, resourceEnvelope: object({ maxRssBytes: { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER }, minAvailableBytes: { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER }, timeoutMs: { type: 'integer', minimum: 1, maximum: 3600000 } }, ['maxRssBytes', 'minAvailableBytes', 'timeoutMs']) }, ['boxId', 'environmentHash', 'resourceEnvelope']);
const cliFamilies = ['claude-cli', 'codex-cli', 'gemini-cli'];
const connectionSchema = {
  ...object({ family: { type: 'string', enum: ['ollama', 'lmstudio', 'openai', 'anthropic', 'gemini', 'openai-compatible', ...cliFamilies] }, endpoint: str, executablePath: { ...str, maxLength: 2000 }, cliEntryPath: { ...str, maxLength: 2000 }, label: { ...str, maxLength: 200 }, secretRef: { ...str, pattern: '^[A-Za-z0-9_]{1,100}$' }, gpuId: { ...str, maxLength: 100 }, queueResourceId: { ...str, maxLength: 100 } }, ['family', 'label']),
  allOf: [{
    if: { properties: { family: { enum: cliFamilies } }, required: ['family'] },
    then: { required: ['executablePath'], not: { anyOf: [{ required: ['endpoint'] }, { required: ['secretRef'] }, { required: ['gpuId'] }] } },
    else: { required: ['endpoint'], not: { required: ['executablePath'] } },
  }, {
    if: { required: ['cliEntryPath'] },
    then: { properties: { family: { const: 'gemini-cli' } } },
  }, {
    if: { properties: { family: { const: 'openai-compatible' } }, required: ['family'] },
    then: { required: ['secretRef'], not: { required: ['gpuId'] } },
  }],
};
const hardwareOverrides = object({ profile: { type: 'string', enum: ['generic', 'strix-halo-128', 'nvidia-16gb'] }, residentOcr: { type: 'boolean' }, cpuOcrWorkers: { type: 'integer', minimum: 1 }, contextTokens: { type: 'integer', minimum: 1, maximum: 131072 }, modelClass: { ...str, maxLength: 200 }, strongerEngine: { type: 'string', enum: ['none', 'paddle', 'chandra'] } });
export const TOOLS = [
  ['config_read', 'Read sanitized startup configuration and policy preferences. Does not read raw TOML, mutate settings, select or load a model. Restart is required to apply file edits.', object()],
  ['actors_list', 'List registered native Actors.', object()],
  ['actor_create', 'Register a trusted native Actor entrypoint beneath the configured Actor root. Executes local code.', object({ name: str, entrypoint: str, defaultRunOptions: object({ timeoutSecs: { type: 'integer', minimum: 1, maximum: 86400 } }) }, ['name', 'entrypoint'])],
  ['tasks_list', 'List saved Actor Tasks.', object()],
  ['task_create', 'Save reusable Actor input.', object({ name: str, actorId: id, input: anyObject, timeoutSecs: { type: 'number', minimum: 0.05 } }, ['name', 'actorId'])],
  ['actor_run', 'Start an Actor and return its durable run record.', object({ actorId: id, input: anyObject, timeoutSecs: { type: 'number', minimum: 0.05 } }, ['actorId'])],
  ['task_run', 'Start a saved Task.', object({ taskId: id, input: anyObject, timeoutSecs: { type: 'number', minimum: 0.05 } }, ['taskId'])],
  ['runs_list', 'List durable runs.', object()],
  ['run_get', 'Inspect a run.', object({ runId: id }, ['runId'])],
  ['run_abort', 'Abort running Actor work.', object({ runId: id }, ['runId'])],
  ['dataset_get', 'Read persistent run dataset items.', object({ runId: id }, ['runId'])],
  ['records_get', 'Read persistent run key/value records.', object({ runId: id }, ['runId'])],
  ['logs_get', 'Read retained run logs.', object({ runId: id }, ['runId'])],
  ['schedules_list', 'List saved schedules.', object()],
  ['schedule_create', 'Create a cron schedule for a saved Task.', object({ name: str, taskId: id, cronExpression: str, timezone: str, isEnabled: { type: 'boolean' } }, ['name', 'taskId', 'cronExpression'])],
  ['schedule_update', 'Enable, disable or edit a schedule.', object({ scheduleId: id, patch: anyObject }, ['scheduleId', 'patch'])],
  ['webhooks_list', 'List webhook registrations.', object()],
  ['webhook_create', 'Create an explicit outbound webhook registration.', object({ actorId: id, requestUrl: str, eventTypes: { type: 'array', items: str }, isEnabled: { type: 'boolean' }, payloadTemplate: str }, ['requestUrl'])],
  ['webhook_deliveries', 'Inspect webhook attempts and failures.', object()],
  ['evidence_import', 'Retain caller-supplied raw source bytes and extracted text. This does not verify factual support or establish independent retrieval.', object({ sourceUrl: str, finalUrl: str, title: str, contentType: str, text: { type: 'string' }, bytesBase64: str, runId: id, completeness: str, retrievedAt: str }, ['sourceUrl', 'text', 'bytesBase64'])],
  ['evidence_get', 'Read a retained evidence snapshot and provenance.', object({ evidenceId: id }, ['evidenceId'])],
  ['evidence_page', 'Read an offline retained evidence passage window.', object({ evidenceId: id, offset: { type: 'number', minimum: 0 }, size: { type: 'number', minimum: 1 } }, ['evidenceId'])],
  ['evidence_cursor', 'Continue reading an offline evidence snapshot using its signed cursor.', object({ cursor: str }, ['cursor'])],
  ['web_search', 'Discover source listings with engine coverage. Search snippets are not acquired source evidence.', object({ query: str, category: { type: 'string', enum: ['general', 'entity'] }, maxResults: { type: 'integer', minimum: 1, maximum: 50 }, engines: { type: 'array', items: { type: 'string', enum: ['duckduckgo', 'mojeek', 'wikipedia'] }, minItems: 1, maxItems: 3, uniqueItems: true }, cursor: str, forceRefresh: { type: 'boolean' } }, [])],
  ['web_fetch', 'Acquire a public source and retain original bytes before excerpting. Local/private network targets are excluded.', object({ maxDownloadBytes: downloadBytes, url: str, forceRefresh: { type: 'boolean' }, maxChars: { type: 'integer', minimum: 1, maximum: 100000 } }, ['url'])],
  ['browser_catalog', 'Inspect server-owned renderer configuration without launching a browser.', object()],
  ['browser_create', 'Start a bounded owned browser render through guarded public HTTP. Retain original responses separately from the PARTIAL rendered DOM.', object({ url: { ...str, maxLength: 8000 }, timeoutMs: { type: 'integer', minimum: 1000, maximum: 60000 }, maxRequests: { type: 'integer', minimum: 1, maximum: 100 }, maxTotalBytes: { type: 'integer', minimum: 1, maximum: 20000000 }, maxResponseBytes: { type: 'integer', minimum: 1, maximum: 2000000 } }, ['url'])],
  ['browser_get', 'Inspect a durable browser render job.', object({ runId: id }, ['runId'])],
  ['browser_list', 'List durable browser render jobs.', object()],
  ['browser_result', 'Read separate original responses and PARTIAL DOM evidence from a successful owned render.', object({ runId: id }, ['runId'])],
  ['browser_cancel', 'Cancel the owned browser job and await worker and guarded-request settlement.', object({ runId: id }, ['runId'])],
  ['public_records_catalog', 'Read the verified Longmont public records configuration and native document-type catalog. Robots and source guards apply; not general discovery.', object({ forceRefresh: { type: 'boolean' } })],
  ['public_records_search', 'Run one bounded native Longmont fulltext query using a catalog-confirmed document type. Retain response bytes and request provenance; hits are not document facts.', object({ query: { ...str, maxLength: 2000 }, docTypeId: { type: 'integer', minimum: -1, maximum: 1000000 }, fromDate: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' }, toDate: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' }, maxResults: { type: 'integer', minimum: 1, maximum: 50 } }, ['query', 'docTypeId'])],
  ['public_records_get', 'Read a retained native Longmont records search or selected-download provenance offline with cache age, source evidence and explicit truncation/access outcome.', object({ snapshotId: { ...id, pattern: '^[0-9a-f-]{36}$' } }, ['snapshotId'])],
  ['public_records_download', 'Acquire only a native document ID selected from a retained public records search. Preserve original bytes; no OCR or page/date inference.', object({ maxDownloadBytes: downloadBytes, snapshotId: { ...id, pattern: '^[0-9a-f-]{36}$' }, documentId: { type: 'string', pattern: '^\\d{1,32}$' }, forceRefresh: { type: 'boolean' } }, ['snapshotId', 'documentId'])],
  ['document_extract', 'Extract deterministic text, metadata, tables, JSON-LD or caller-schema fields. Schema fields require local validation and exact retained-text support. An explicit routeId permits model completion of missing fields with at most one repair; provider usage may apply. No automatic route, loading or fallback.', object({ evidenceId: id, url: str, mode: { type: 'string', enum: ['text', 'metadata', 'tables', 'jsonld', 'schema'] }, schema: { type: 'object' }, routeId: id, maxTokens: { type: 'integer', minimum: 1, maximum: 8192 }, timeoutMs: { type: 'integer', minimum: 1, maximum: 150000 }, maxPromptChars: { type: 'integer', minimum: 100, maximum: 100000 }, maxSourceChars: { type: 'integer', minimum: 1, maximum: 12000 }, maxRepairs: { type: 'integer', minimum: 0, maximum: 1 }, forceRefresh: { type: 'boolean' }, maxChars: { type: 'integer', minimum: 1, maximum: 100000 } })],
  ['document_catalog', 'Inspect CPU PDF/OCR baseline configuration without loading models. Stronger engines use separate explicitly configured unverified routes.', object()],
  ['stronger_route_create', 'Retain an explicit stronger OCR HTTP route. Paddle requires its full layout pipeline; Chandra requires an operator-retained acceptance reference. Registration performs no request, load or acceptance.', object({ engine: { type: 'string', enum: ['paddle', 'chandra'] }, transport: { type: 'string', const: 'http' }, endpoint: { ...str, maxLength: 2000 }, modelId: { ...str, maxLength: 300 }, resourceKey: { ...str, maxLength: 100 }, secretRef: { ...str, pattern: '^[A-Za-z0-9_]{1,100}$' }, licenseAcceptanceRef: { ...str, maxLength: 500 } }, ['engine', 'transport', 'endpoint', 'modelId', 'resourceKey'])],
  ['stronger_route_list', 'List retained stronger OCR route configurations and unverified readiness; performs no probe or model load.', object()],
  ['ocr_qualification_record', 'Retain an explicitly supplied historical engine attempt receipt. Does not probe, install, load, select or qualify an executor. Unknown machine identity and attempt time stay unknown; raw receipt is excluded from health/list output.', object({ ...ocrQualificationIdentity, context: ocrQualificationContext, attemptedAt: { type: ['string', 'null'], maxLength: 100 }, receiptBase64: { ...str, maxLength: 900000, pattern: '^[A-Za-z0-9+/]+={0,2}$' } }, ['engine', 'transport', 'modelId', 'context', 'receiptBase64'])],
  ['ocr_qualification_list', 'Read sanitized retained historical OCR attempts without probing hardware or running OCR. A recorded failure is not current unavailability or readiness.', object()],
  ['ocr_qualification_read', 'Read latest historical receipt for the exact engine, transport and declared model. Current executor qualification remains separate.', object(ocrQualificationIdentity, ['engine', 'transport', 'modelId'])],
  ['document_stronger_create', 'Start separate unreviewed stronger OCR on 1–4 explicitly selected pages of a completed baseline document through an exact retained route. Does not replace baseline OCR or reviews; stronger facts remain withheld.', object({ documentRunId: id, routeId: id, pages: { type: 'array', items: { type: 'integer', minimum: 1, maximum: 500 }, minItems: 1, maxItems: 4, uniqueItems: true }, timeoutMs: { type: 'integer', minimum: 1, maximum: 150000 }, maxTokens: { type: 'integer', minimum: 1, maximum: 8192 }, maxResponseBytes: { type: 'integer', minimum: 1, maximum: 2000000 } }, ['documentRunId', 'routeId', 'pages'])],
  ['document_stronger_get', 'Inspect durable stronger OCR progress, errors and selected source/route identities.', object({ runId: id }, ['runId'])],
  ['document_stronger_list', 'List separate stronger OCR enhancement jobs.', object()],
  ['document_stronger_result', 'Read retained unreviewed stronger OCR variants and native receipts, never certified facts.', object({ runId: id }, ['runId'])],
  ['document_stronger_cancel', 'Cancel stronger OCR and await local request settlement. Remote GPU cancellation remains unverified.', object({ runId: id }, ['runId'])],
  ['document_stronger_review', 'Append an explicit visual attestation for an exact stronger OCR span bound to variant text, native response, route, original PDF and page image hashes. verified-exact requires critical values checked; later overlapping decisions revoke prior eligibility. Caller identity and semantic support remain unverified.', { ...object({ runId: id, page: { type: 'integer', minimum: 1, maximum: 500 }, start: { type: 'integer', minimum: 0, maximum: 4000000 }, end: { type: 'integer', minimum: 1, maximum: 4000000 }, textHash: { ...str, pattern: '^[a-f0-9]{64}$' }, nativeResponseHash: { ...str, pattern: '^[a-f0-9]{64}$' }, routeHash: { ...str, pattern: '^[a-f0-9]{64}$' }, pageImageHash: { ...str, pattern: '^[a-f0-9]{64}$' }, originalBytesHash: { ...str, pattern: '^[a-f0-9]{64}$' }, decision: { type: 'string', enum: ['verified-exact', 'uncertain', 'rejected'] }, reviewer: { ...str, maxLength: 200 }, reviewerKind: { type: 'string', enum: ['human', 'agent'] }, method: { const: 'visual-comparison' }, criticalValuesChecked: { type: 'boolean' }, notes: { type: 'string', maxLength: 2000 } }, ['runId', 'page', 'start', 'end', 'textHash', 'nativeResponseHash', 'routeHash', 'pageImageHash', 'originalBytesHash', 'decision', 'reviewer', 'reviewerKind', 'method', 'criticalValuesChecked']), allOf: [{ if: { properties: { decision: { const: 'verified-exact' } }, required: ['decision'] }, then: { properties: { criticalValuesChecked: { const: true } } } }] }],
  ['document_stronger_review_get', 'Read the latest overlapping hash-bound stronger OCR review. Does not establish current fact support or reviewer identity.', object({ runId: id, page: { type: 'integer', minimum: 1, maximum: 500 }, start: { type: 'integer', minimum: 0, maximum: 4000000 }, end: { type: 'integer', minimum: 1, maximum: 4000000 } }, ['runId', 'page', 'start', 'end'])],
  ['document_create', 'Start a detached CPU PDF/OCR job from existing retained original evidence. No local path, upload or URL download input.', object({ evidenceId: id, ocr: { type: 'boolean' }, maxPages: { type: 'integer', minimum: 1, maximum: 500 }, timeoutSecs: { type: 'number', minimum: 1, maximum: 600 } }, ['evidenceId'])],
  ['document_list', 'List durable document jobs in the shared run history.', object()],
  ['document_get', 'Read document job status, page progress and errors.', object({ runId: id }, ['runId'])],
  ['document_cancel', 'Cancel document work and await physical worker termination before returning terminal status.', object({ runId: id }, ['runId'])],
  ['document_result', 'Read retained document results and all-page ledger offline. OCR text is unreviewed source evidence.', object({ runId: id }, ['runId'])],
  ['document_page', 'Read a retained page ledger and exact source passages offline, preserving separate embedded/OCR channels.', object({ runId: id, page: { type: 'integer', minimum: 1, maximum: 500 } }, ['runId', 'page'])],
  ['document_page_image', 'Read a hash-validated retained PNG for a completed document job; no OCR or interpretation performed.', object({ runId: id, page: { type: 'integer', minimum: 1, maximum: 500 } }, ['runId', 'page'])],
  ['document_review', 'Record an explicit visual comparison of one exact bounded range within an OCR passage against its retained image. verified-exact requires every critical value checked. Reviewer kind is a caller assertion, not identity proof; semantic support stays unverified.', { ...object({ runId: id, page: { type: 'integer', minimum: 1, maximum: 500 }, start: { type: 'integer', minimum: 0 }, end: { type: 'integer', minimum: 1 }, textHash: { ...str, pattern: '^[a-f0-9]{64}$' }, pageImageHash: { ...str, pattern: '^[a-f0-9]{64}$' }, originalBytesHash: { ...str, pattern: '^[a-f0-9]{64}$' }, decision: { type: 'string', enum: ['verified-exact', 'uncertain', 'rejected'] }, reviewer: { ...str, maxLength: 200 }, reviewerKind: { type: 'string', enum: ['human', 'agent'] }, method: { const: 'visual-comparison' }, criticalValuesChecked: { type: 'boolean' }, notes: { type: 'string', maxLength: 2000 } }, ['runId', 'page', 'start', 'end', 'textHash', 'pageImageHash', 'originalBytesHash', 'decision', 'reviewer', 'reviewerKind', 'method', 'criticalValuesChecked']), allOf: [{ if: { properties: { decision: { const: 'verified-exact' } }, required: ['decision'] }, then: { properties: { criticalValuesChecked: { const: true } } } }] }],
  ['document_review_get', 'Read the latest hash-bound review for one exact OCR range. uncertain or rejected revokes prior eligibility.', object({ runId: id, page: { type: 'integer', minimum: 1, maximum: 500 }, start: { type: 'integer', minimum: 0 }, end: { type: 'integer', minimum: 1 } }, ['runId', 'page', 'start', 'end'])],
  ['synthesis_create', 'Start a cited draft from retained research through an explicit frozen route. Settled research deadlines may supply retained passages with explicit incomplete-acquisition gaps; cancelled or unfinished runs cannot. Calls may attach 1–4 distinct completed document jobs bound to the research originals. Unverified OCR facts are withheld; page linkage does not prove accuracy. No automatic route, load or fallback. Hosted routes may incur charges. Without a route and document attachments, the default is the approved Codex OAuth gateway with M4.1 sentence, quote and admission rules.', object({ researchRunId: id, routeId: id, documentRunIds: { type: 'array', items: id, minItems: 1, maxItems: 4, uniqueItems: true }, enhancementRunIds: { type: 'array', items: id, minItems: 1, maxItems: 4, uniqueItems: true }, maxSources: { type: 'integer', minimum: 1, maximum: 8 }, maxCharsPerSource: { type: 'integer', minimum: 100, maximum: 12000 }, maxPromptChars: { type: 'integer', minimum: 100, maximum: 100000 }, maxTokens: { type: 'integer', minimum: 1, maximum: 32768 }, timeoutMs: { type: 'integer', minimum: 1, maximum: 300000 } }, ['researchRunId'])],
  ['synthesis_list', 'List durable cited synthesis jobs in the shared run history.', object()],
  ['synthesis_get', 'Inspect synthesis execution, draft outcome and invocation receipt link.', object({ runId: id }, ['runId'])],
  ['synthesis_cancel', 'Cancel synthesis immediately with terminal CANCELLED status; late generation cannot replace its result.', object({ runId: id }, ['runId'])],
  ['synthesis_result', 'Read retained cited draft, source passages and unknown actual model attributes offline. Semantic support remains unverified.', object({ runId: id }, ['runId'])],
  ['synthesis_export', 'Export retained cited draft offline as JSON or Markdown, with receipt and explicit verification limits.', object({ runId: id, format: { type: 'string', enum: ['json', 'markdown'] } }, ['runId'])],
  ['support_create', 'Assess selected retained cited claims against an explicit reviewed passage scope through a frozen model route. One bounded model judgement; no automatic route, source fetch, OCR or certified truth. Hosted routes may incur charges.', object({ synthesisRunId: id, routeId: id, reviewedScope: object({ label: { ...str, maxLength: 1000 }, evidenceIds: { type: 'array', items: id, minItems: 1, maxItems: 8, uniqueItems: true }, passageIds: { type: 'array', items: { ...str, maxLength: 200 }, minItems: 1, maxItems: 64, uniqueItems: true } }, ['label', 'evidenceIds', 'passageIds']), claimIndexes: { type: 'array', items: { type: 'integer', minimum: 0, maximum: 29 }, minItems: 1, maxItems: 12, uniqueItems: true }, maxTokens: { type: 'integer', minimum: 1, maximum: 32768 }, timeoutMs: { type: 'integer', minimum: 1, maximum: 150000 }, maxPromptChars: { type: 'integer', minimum: 100, maximum: 100000 } }, ['synthesisRunId', 'routeId', 'reviewedScope'])],
  ['support_list', 'List retained semantic assessment jobs; model judgements are separate from reference validation.', object()],
  ['support_get', 'Inspect a semantic assessment job and its declared reviewed scope.', object({ runId: id }, ['runId'])],
  ['support_result', 'Read a retained model assessment with exact claim/passage hashes and invocation receipt. No global coverage or certified-truth claim.', object({ runId: id }, ['runId'])],
  ['support_cancel', 'Cancel a semantic assessment and await local invocation settlement.', object({ runId: id }, ['runId'])],
  ['support_export', 'Export a retained assessment offline with its reviewed scope and model-judgement limits.', object({ runId: id, format: { type: 'string', enum: ['json', 'markdown'] } }, ['runId'])],
  ['support_answer', 'Read supported candidate claims from selected retained assessments offline. Revalidate current evidence and reviews, withhold unsupported, unassessed, conflicting or stale claims. Always PARTIAL; no new model call or certified truth.', object({ synthesisRunId: id, assessmentRunIds: { type: 'array', items: id, minItems: 1, maxItems: 8, uniqueItems: true } }, ['synthesisRunId', 'assessmentRunIds'])],
  ['ask_create', 'Start a bounded question-to-evidence-and-cited-answer workflow through an explicit frozen route. Ordinary Ask performs one bounded model support assessment through that same frozen route before admitting claims; assessment failures leave no unassessed answer. With collectionId, search retained text and eligible PDF page passages locally using bundled XERJ and the approved gateway, without web acquisition. Human OCR review is optional; eligible baseline OCR is labelled machine-read, not human-reviewed, while uncertain text and source gaps remain visible. No automatic model selection, loading, fallback or review.', object({ browser: browserResearch, maxDownloadBytes: downloadBytes, question: { ...str, maxLength: 10000 }, routeId: id, collectionId: id, requirements: { type: 'array', items: { ...str, maxLength: 1000 }, maxItems: 20 }, seedUrls: { type: 'array', items: { ...str, maxLength: 4000 }, maxItems: 30 }, maxSearches: { type: 'integer', minimum: 1, maximum: 20 }, maxFetches: { type: 'integer', minimum: 1, maximum: 30 }, deadlineMs: { type: 'integer', minimum: 1000, maximum: 300000 }, researchDeadlineMs: { type: 'integer', minimum: 1000, maximum: 180000 }, maxDocuments: { type: 'integer', minimum: 0, maximum: 4 }, maxPages: { type: 'integer', minimum: 1, maximum: 50 }, ocr: { type: 'boolean', default: false }, documentTimeoutSecs: { type: 'integer', minimum: 1, maximum: 150 }, maxTokens: { type: 'integer', minimum: 1, maximum: 32768 }, synthesisTimeoutMs: { type: 'integer', minimum: 1, maximum: 45000 } }, ['question', 'routeId'])],
  ['ask_list', 'List retained integrated question jobs.', object()],
  ['ask_get', 'Inspect integrated workflow stage, child runs and gaps.', object({ runId: id }, ['runId'])],
  ['ask_cancel', 'Cancel integrated work and await physical child settlement.', object({ runId: id }, ['runId'])],
  ['ask_result', 'Read the retained cited answer or partial evidence brief with source omissions and receipts.', object({ runId: id }, ['runId'])],
  ['ask_export', 'Export the retained integrated result without generation.', object({ runId: id, format: { type: 'string', enum: ['json', 'markdown'] } }, ['runId'])],
  ['status_read', 'Read a sanitized persisted-job status projection without probing hardware, searching or running models.', object({ limit: { type: 'integer', minimum: 1, maximum: 200 } })],
  ['research_create', 'Start bounded source research as a durable run. Returns an evidence packet, without AI synthesis.', object({ browser: browserResearch, maxDownloadBytes: downloadBytes, question: str, requirements: { type: 'array', items: str, maxItems: 20 }, seedUrls: { type: 'array', items: str, maxItems: 30 }, maxSearches: { type: 'integer', minimum: 1, maximum: 20 }, maxFetches: { type: 'integer', minimum: 1, maximum: 30 }, deadlineMs: { type: 'integer', minimum: 1000, maximum: 180000 } }, ['question'])],
  ['research_list', 'List durable research runs in the shared run history.', object()],
  ['research_get', 'Inspect durable research progress, budgets, errors and outcome.', object({ runId: id }, ['runId'])],
  ['research_cancel', 'Cancel research and retain a terminal CANCELLED result.', object({ runId: id }, ['runId'])],
  ['research_pause', 'Pause research and await cancellation of current work, retaining its checkpoint.', object({ runId: id }, ['runId'])],
  ['research_resume', 'Resume paused or interrupted research from its retained checkpoint.', object({ runId: id }, ['runId'])],
  ['research_result', 'Read a retained research packet. Candidate support is heuristic, not semantic fact verification.', object({ runId: id }, ['runId'])],
  ['research_export', 'Export the retained research packet offline as JSON or Markdown.', object({ runId: id, format: { type: 'string', enum: ['json', 'markdown'] } }, ['runId'])],
  ['evidence_list', 'List retained source evidence metadata.', object()],
  ['evidence_search', 'Search full retained source and completed PDF page text offline, optionally within a named collection. PDF hits include document, page and text-layer or OCR provenance.', object({ query: { ...str, maxLength: 500 }, limit: { type: 'integer', minimum: 1, maximum: 50 }, collectionId: id }, ['query'])],
  ['collection_create', 'Create a named evidence collection. Pinning retains membership; it does not verify its sources.', object({ name: { ...str, maxLength: 200 }, evidenceIds: { type: 'array', items: id, maxItems: 500, uniqueItems: true }, pinned: { type: 'boolean' } }, ['name'])],
  ['collection_get', 'Inspect a retained named source collection.', object({ collectionId: id }, ['collectionId'])],
  ['collection_list', 'List retained named collections.', object()],
  ['collection_add', 'Add existing evidence identities to a named collection.', object({ collectionId: id, evidenceIds: { type: 'array', items: id, minItems: 1, maxItems: 500, uniqueItems: true } }, ['collectionId', 'evidenceIds'])],
  ['collection_pin', 'Set a named collection pin state.', object({ collectionId: id, pinned: { type: 'boolean' } }, ['collectionId', 'pinned'])],
  ['collection_pin_source', 'Pin one source within a retained collection.', object({ collectionId: id, evidenceId: id, pinned: { type: 'boolean' } }, ['collectionId','evidenceId','pinned'])],
  ['cache_cleanup', 'Clear disposable discovery caches; retained evidence and collections are preserved.', object()],
  ['collection_export', 'Export a named collection with retained source text and provenance, without network access.', object({ collectionId: id, format: { type: 'string', enum: ['json', 'markdown'] } }, ['collectionId'])],
  ['model_connection_create', 'Register an explicit local server, authenticated OpenAI-compatible gateway, official hosted API origin or subscription CLI executable. Gateway client keys use a server secretRef; upstream capabilities and billing are unknown. CLI registration requires executablePath and rejects endpoint, secretRef and gpuId; registration never executes a CLI or verifies sign-in. Hosted APIs may incur provider charges.', connectionSchema],
  ['model_connections_list', 'List explicitly registered model connections. Does not discover or modify other app settings.', object()],
  ['model_inventory', 'Read native local models or hosted catalogs. Subscription CLIs receive file-only readiness with no model catalog, sign-in probe or execution. Catalogs and file presence do not prove generation access; performs no load.', object({ connectionId: id }, ['connectionId'])],
  ['model_route_create', 'Freeze an exact local instance, native hosted model or manually selected subscription CLI model. CLI models have no verified catalog; effort requires separate exact-model qualification. Hosted and CLI residency selectors are rejected; atomic local residency is unsupported.', object({ connectionId: id, modelId: str, instanceId: str, effort: { anyOf: [{ type: 'string' }, { type: 'boolean' }] }, requireResidency: { type: 'string', enum: ['atomic', 'preflight-only'] } }, ['connectionId', 'modelId'])],
  ['model_route_get', 'Read an immutable retained model route.', object({ routeId: id }, ['routeId'])],
  ['model_generate', 'Generate through an explicit frozen route and retain a durable receipt. Hosted APIs may incur charges. Claude CLI requires a runtime empty-tool roster; its maxTokens request is recorded but not provider-enforced, while output bytes and deadline are bounded. Codex/Gemini CLI generation remains gated. No automatic load, unload, swap or fallback.', object({ routeId: id, prompt: { type: 'string', minLength: 1, maxLength: 200000 }, maxTokens: { type: 'integer', minimum: 1, maximum: 32768 }, timeoutMs: { type: 'integer', minimum: 1, maximum: 300000 }, evidenceIds: { type: 'array', items: id, maxItems: 1000 } }, ['routeId', 'prompt', 'maxTokens', 'timeoutMs'])],
  ['model_load_preflight', 'Local model servers only: read fresh memory/residency telemetry and evaluate explicit load estimates without loading a model. Unknown capacity or estimates deny admission; hosted APIs reject this operation.', object({ connectionId: id, modelId: str, contextLength: { type: 'integer', minimum: 1, maximum: 2000000 }, timeoutMs: { type: 'integer', minimum: 1, maximum: 300000 }, runtimeOverheadBytes: { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER }, kvCacheBytes: { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER } }, ['connectionId', 'modelId'])],
  ['model_load', 'Local model servers only: explicitly load the operator-selected model after fresh memory/residency admission. Never unloads or swaps another model; hosted APIs reject this operation.', object({ connectionId: id, modelId: str, contextLength: { type: 'integer', minimum: 1, maximum: 2000000 }, timeoutMs: { type: 'integer', minimum: 1, maximum: 300000 }, runtimeOverheadBytes: { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER }, kvCacheBytes: { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER } }, ['connectionId', 'modelId'])],
  ['model_unload', 'Local model servers only: explicitly unload the named resident instance at the caller request. Hosted APIs reject this operation.', object({ connectionId: id, instanceId: str, timeoutMs: { type: 'integer', minimum: 1, maximum: 300000 } }, ['connectionId', 'instanceId'])],
  ['model_receipt_get', 'Read a durable invocation receipt; unreported actual model attributes remain unknown.', object({ receiptId: id }, ['receiptId'])],
  ['model_receipts_list', 'List retained model invocation receipts.', object()],
  ['hardware_doctor', 'Read current hardware telemetry and distinguish detected from explicitly overridden policy. Does not change hardware, load models or verify a GPU path.', object({ overrides: hardwareOverrides })],
  ['doctor', 'Inspect combined runtime, hardware policy, document configuration and historical engine outcomes. Does not run searches, provider inventory, generation or OCR. Historical outcomes do not prove current health.', object({ hardwareOverrides, timeoutMs: { type: 'integer', minimum: 1, maximum: 10000 } })],
].map(([name, description, inputSchema]) => ({ name, description, inputSchema }));

// Adapted from Wagalo mcp.ts:437-438 and executeTool:1107-1110.
const validator = new Ajv({ strict: false, allErrors: true });
const validators = new Map(TOOLS.map(tool => [tool.name, validator.compile(tool.inputSchema)]));

export async function executeOperation(platform, name, args = {}, { signal } = {}) {
  const tool = TOOLS.find(t => t.name === name);
  if (!tool) throw Object.assign(new Error('Unknown operation'), { statusCode: 404 });
  const validate = validators.get(name);
  if (!validate(args)) throw Object.assign(new Error(validator.errorsText(validate.errors)), { statusCode: 400, code: 'INVALID_ARGUMENTS' });
  if (name === 'web_search' && !args.query && !args.cursor) throw Object.assign(new Error('query or cursor required'), { statusCode: 400 });
  if (name === 'document_extract' && !args.url && !args.evidenceId) throw Object.assign(new Error('url or evidenceId required'), { statusCode: 400 });
  if (['document_review', 'document_review_get'].includes(name) && (args.end <= args.start || args.end - args.start > 12000 || args.start > 4000000 || args.end > 4000000)) throw Object.assign(new Error('Review requires a nonempty exact OCR range of at most 12000 characters within canonical offsets'), { statusCode: 400 });
  switch (name) {
    case 'actors_list': return platform.listActors();
    case 'actor_create': return platform.createActor(args);
    case 'tasks_list': return platform.listTasks();
    case 'task_create': return platform.createTask(args);
    case 'actor_run': return platform.runActor(args.actorId, { input: args.input, timeoutSecs: args.timeoutSecs });
    case 'task_run': return platform.runTask(args.taskId, { input: args.input, timeoutSecs: args.timeoutSecs });
    case 'runs_list': return platform.listRuns();
    case 'run_get': return platform.getRun(args.runId);
    case 'run_abort': { const kind = platform.getRun(args.runId).kind; return kind === 'browser' ? platform.browserJobs.cancel(args.runId) : kind === 'claim-assessment' ? platform.supportJobs.cancel(args.runId) : kind === 'document-enhancement' ? platform.enhancementJobs.cancel(args.runId) : kind === 'question' ? platform.questionJobs.cancel(args.runId) : kind === 'research' ? platform.research.cancel(args.runId) : kind === 'document' ? platform.documentJobs.cancel(args.runId) : kind === 'synthesis' ? platform.synthesisJobs.cancel(args.runId) : platform.abortRun(args.runId); }
    case 'dataset_get': return platform.getDataset(args.runId);
    case 'records_get': return platform.getRecords(args.runId);
    case 'logs_get': return platform.getLogs(args.runId);
    case 'schedules_list': return platform.listSchedules();
    case 'schedule_create': return platform.createSchedule(args);
    case 'schedule_update': {
      for (const key of Object.keys(args.patch)) if (!['name', 'cronExpression', 'timezone', 'isEnabled'].includes(key)) throw Object.assign(new Error(`Unknown schedule patch field: ${key}`), { statusCode: 400 });
      if ('isEnabled' in args.patch && typeof args.patch.isEnabled !== 'boolean') throw Object.assign(new Error('isEnabled must be boolean'), { statusCode: 400 });
      for (const key of ['name', 'cronExpression', 'timezone']) if (key in args.patch && (typeof args.patch[key] !== 'string' || !args.patch[key].trim())) throw Object.assign(new Error(`Invalid ${key}`), { statusCode: 400 });
      return platform.updateSchedule(args.scheduleId, args.patch);
    }
    case 'webhooks_list': return platform.listWebhooks();
    case 'webhook_create': return platform.createWebhook({ eventTypes: ['ACTOR.RUN.SUCCEEDED', 'ACTOR.RUN.FAILED', 'ACTOR.RUN.ABORTED', 'ACTOR.RUN.TIMED_OUT'], ...args });
    case 'webhook_deliveries': return platform.getWebhookDeliveries();
    case 'evidence_import': {
      if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(args.bytesBase64)) throw Object.assign(new Error('bytesBase64 must be canonical base64'), { statusCode: 400 });
      if (args.runId) platform.getRun(args.runId);
      const { bytesBase64, ...record } = args;
      return platform.evidenceStore.acquire({ ...record, bytes: Buffer.from(bytesBase64, 'base64') });
    }
    case 'evidence_get': return platform.evidenceStore.get(args.evidenceId);
    case 'evidence_page': return platform.evidenceStore.page(args.evidenceId, { offset: args.offset, size: args.size });
    case 'evidence_cursor': return platform.evidenceStore.readCursor(args.cursor);
    case 'web_search': return platform.discovery.search(args, { signal });
    case 'web_fetch': return platform.discovery.fetch(args, { signal });
    case 'browser_catalog': return platform.browserRenderer.readiness();
    case 'browser_create': return platform.browserJobs.create(args);
    case 'browser_get': return platform.browserJobs.get(args.runId);
    case 'browser_list': return platform.browserJobs.list();
    case 'browser_result': return platform.browserJobs.result(args.runId);
    case 'browser_cancel': return platform.browserJobs.cancel(args.runId);
    case 'public_records_catalog': return platform.discovery.recordsCatalog(args, { signal });
    case 'public_records_search': return platform.discovery.recordsSearch(args, { signal });
    case 'public_records_get': return platform.discovery.recordsGet(args);
    case 'public_records_download': return platform.discovery.recordsDownload(args, { signal });
    case 'document_extract': return platform.discovery.extract(args, { signal, broker: platform.broker });
    case 'document_catalog': return platform.documentJobs.catalog();
    case 'stronger_route_create': return platform.enhancementJobs.createRoute(args);
    case 'stronger_route_list': return platform.enhancementJobs.listRoutes();
    case 'ocr_qualification_record': {
      const { receiptBase64, ...metadata } = args;
      const bytes = Buffer.from(receiptBase64, 'base64');
      if (bytes.toString('base64') !== receiptBase64) throw new Error('OCR_QUALIFICATION_RECEIPT_INVALID');
      return platform.ocrQualifications.record(metadata, bytes);
    }
    case 'ocr_qualification_list': return platform.ocrQualifications.list();
    case 'ocr_qualification_read': return platform.ocrQualifications.read(args);
    case 'document_stronger_create': return platform.enhancementJobs.create(args);
    case 'document_stronger_get': return platform.enhancementJobs.get(args.runId);
    case 'document_stronger_list': return platform.enhancementJobs.list();
    case 'document_stronger_result': return platform.enhancementJobs.result(args.runId);
    case 'document_stronger_cancel': return platform.enhancementJobs.cancel(args.runId);
    case 'document_stronger_review': { const { runId, ...review } = args; return platform.enhancementJobs.review(runId, review); }
    case 'document_stronger_review_get': { const { runId, ...range } = args; return platform.enhancementJobs.reviewGet(runId, range); }
    case 'document_create': return platform.documentJobs.create(args);
    case 'document_list': return platform.documentJobs.list();
    case 'document_get': return platform.documentJobs.get(args.runId);
    case 'document_cancel': return platform.documentJobs.cancel(args.runId);
    case 'document_result': return platform.documentJobs.result(args.runId);
    case 'document_page': return platform.documentJobs.page(args.runId, args.page);
    case 'document_page_image': return platform.documentJobs.pageImage(args.runId, args.page);
    case 'document_review': { const { runId, ...review } = args; return platform.documentJobs.review(runId, review); }
    case 'document_review_get': { const { runId, ...passage } = args; return platform.documentJobs.reviewGet(runId, passage); }
    case 'synthesis_create': { const {ensureM4Route,isM4Request,m4Failure}=await import('../packages/synthesis/m4.ts');if(!isM4Request(args,platform.broker))return platform.synthesisJobs.create(args);try{return platform.synthesisJobs.create({...withDocumentPromptBudget(args),routeId:await ensureM4Route(platform,args.routeId)});}catch(error){return {ok:false,status:'FAILED',answer:'',claims:[],withheld:[],error:m4Failure(error)};} }
    case 'synthesis_list': return platform.synthesisJobs.list();
    case 'synthesis_get': return platform.synthesisJobs.get(args.runId);
    case 'synthesis_cancel': return platform.synthesisJobs.cancel(args.runId);
    case 'synthesis_result': return platform.synthesisJobs.result(args.runId);
    case 'synthesis_export': return platform.synthesisJobs.export(args.runId, args.format ?? 'json');
    case 'support_create': return platform.supportJobs.create(args);
    case 'support_list': return platform.supportJobs.list();
    case 'support_get': return platform.supportJobs.get(args.runId);
    case 'support_result': return platform.supportJobs.result(args.runId);
    case 'support_cancel': return platform.supportJobs.cancel(args.runId);
    case 'support_export': return platform.supportJobs.export(args.runId, args.format ?? 'json');
    case 'support_answer': return platform.supportAdmission.read(args);
    case 'ask_create': return platform.questionJobs.create(args);
    case 'ask_list': return platform.questionJobs.list();
    case 'ask_get': return platform.questionJobs.get(args.runId);
    case 'ask_cancel': return platform.questionJobs.cancel(args.runId);
    case 'ask_result': return platform.questionJobs.result(args.runId);
    case 'ask_export': return platform.questionJobs.export(args.runId, args.format ?? 'json');
    case 'status_read': return createStatusProjection({ platform }).read(args);
    case 'research_create': return platform.research.create(args);
    case 'research_list': return platform.research.list ? platform.research.list() : platform.listRuns().filter(run => run.kind === 'research');
    case 'research_get': return platform.research.get(args.runId);
    case 'research_cancel': return platform.research.cancel(args.runId);
    case 'research_pause': return platform.research.pause(args.runId);
    case 'research_resume': return platform.research.resume(args.runId);
    case 'research_result': return platform.research.result(args.runId);
    case 'research_export': return platform.research.export(args.runId, args.format ?? 'json');
    case 'evidence_list': return platform.evidenceStore.list();
    case 'evidence_search': { const options={limit:args.limit??10,collectionId:args.collectionId},web=platform.evidenceStore.search(args.query,options),pdf=platform.documentJobs?.search?.(args.query,options)??[];return interleaveEvidenceResults(web,pdf,options.limit); }
    case 'collection_create': return platform.evidenceStore.createCollection(args);
    case 'collection_get': return platform.evidenceStore.getCollection(args.collectionId);
    case 'collection_list': return platform.evidenceStore.listCollections();
    case 'collection_add': return platform.evidenceStore.addToCollection(args.collectionId, args.evidenceIds);
    case 'collection_pin': return platform.evidenceStore.pinCollection(args.collectionId, args.pinned);
    case 'collection_pin_source': return platform.evidenceStore.pinCollectionSource(args.collectionId,args.evidenceId,args.pinned);
    case 'cache_cleanup': return platform.discovery.clearCache();
    case 'collection_export': return platform.evidenceStore.exportCollection(args.collectionId, args.format ?? 'json');
    case 'model_connection_create': return platform.broker.addConnection(args);
    case 'model_connections_list': return platform.broker.listConnections();
    case 'model_inventory': return platform.broker.inventory(args.connectionId, { signal });
    case 'model_route_create': return platform.broker.freezeRoute(args, { signal });
    case 'model_route_get': return platform.broker.getRoute(args.routeId);
    case 'model_generate': return platform.broker.generate(args, { signal });
    case 'model_load_preflight': return platform.broker.preflightLoad(args, { signal });
    case 'model_load': return platform.broker.load(args, { signal });
    case 'model_unload': return platform.broker.unload(args, { signal });
    case 'model_receipt_get': return platform.broker.getReceipt(args.receiptId);
    case 'model_receipts_list': return platform.broker.listReceipts();
    case 'hardware_doctor': return platform.hardwareDoctor(args.overrides ?? {});
    case 'config_read': return structuredClone(platform.runtimeConfiguration ?? { configured: false, scope: 'not-attached' });
    case 'doctor': return createDiagnostics({ platform }).run(args, { signal });
  }
}
