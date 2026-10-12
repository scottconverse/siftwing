// Platform operation names adapt Crawlee Cloud Actor/run/storage route concepts.
// MCP envelopes adapt Wagalo mcp.ts and Wigolo server/search-response.ts.
import packageInfo from '../package.json' with { type: 'json' };
import Ajv from 'ajv';
export const VERSION = packageInfo.version;
const object = (properties = {}, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
const str = { type: 'string', minLength: 1 };
const id = { ...str, pattern: '^[A-Za-z0-9_-]+$' };
const anyObject = { type: 'object' };
export const TOOLS = [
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
  ['web_fetch', 'Acquire a public source and retain original bytes before excerpting. Local/private network targets are excluded.', object({ url: str, forceRefresh: { type: 'boolean' }, maxChars: { type: 'integer', minimum: 1, maximum: 100000 } }, ['url'])],
  ['document_extract', 'Extract deterministic text, metadata, tables or JSON-LD from retained evidence. Does not run an AI model.', object({ evidenceId: id, url: str, mode: { type: 'string', enum: ['text', 'metadata', 'tables', 'jsonld'] }, forceRefresh: { type: 'boolean' }, maxChars: { type: 'integer', minimum: 1, maximum: 100000 } })],
  ['research_create', 'Start bounded source research as a durable run. Returns an evidence packet, without AI synthesis.', object({ question: str, requirements: { type: 'array', items: str, maxItems: 20 }, seedUrls: { type: 'array', items: str, maxItems: 30 }, maxSearches: { type: 'integer', minimum: 1, maximum: 20 }, maxFetches: { type: 'integer', minimum: 1, maximum: 30 }, deadlineMs: { type: 'integer', minimum: 1000, maximum: 180000 } }, ['question'])],
  ['research_list', 'List durable research runs in the shared run history.', object()],
  ['research_get', 'Inspect durable research progress, budgets, errors and outcome.', object({ runId: id }, ['runId'])],
  ['research_pause', 'Pause research and await cancellation of current work, retaining its checkpoint.', object({ runId: id }, ['runId'])],
  ['research_resume', 'Resume paused or interrupted research from its retained checkpoint.', object({ runId: id }, ['runId'])],
  ['research_result', 'Read a retained research packet. Candidate support is heuristic, not semantic fact verification.', object({ runId: id }, ['runId'])],
  ['research_export', 'Export the retained research packet offline as JSON or Markdown.', object({ runId: id, format: { type: 'string', enum: ['json', 'markdown'] } }, ['runId'])],
  ['evidence_list', 'List retained source evidence metadata.', object()],
  ['evidence_search', 'Search full retained source text offline, optionally within a named collection.', object({ query: { ...str, maxLength: 500 }, limit: { type: 'integer', minimum: 1, maximum: 50 }, collectionId: id }, ['query'])],
  ['collection_create', 'Create a named evidence collection. Pinning retains membership; it does not verify its sources.', object({ name: { ...str, maxLength: 200 }, evidenceIds: { type: 'array', items: id, maxItems: 500, uniqueItems: true }, pinned: { type: 'boolean' } }, ['name'])],
  ['collection_get', 'Inspect a retained named source collection.', object({ collectionId: id }, ['collectionId'])],
  ['collection_list', 'List retained named collections.', object()],
  ['collection_add', 'Add existing evidence identities to a named collection.', object({ collectionId: id, evidenceIds: { type: 'array', items: id, minItems: 1, maxItems: 500, uniqueItems: true } }, ['collectionId', 'evidenceIds'])],
  ['collection_pin', 'Set a named collection pin state.', object({ collectionId: id, pinned: { type: 'boolean' } }, ['collectionId', 'pinned'])],
  ['collection_export', 'Export a named collection with retained source text and provenance, without network access.', object({ collectionId: id, format: { type: 'string', enum: ['json', 'markdown'] } }, ['collectionId'])],
  ['model_connection_create', 'Register an explicit model server origin and optional environment secret reference. Performs no model load.', object({ family: { type: 'string', enum: ['ollama', 'lmstudio'] }, endpoint: str, label: { ...str, maxLength: 200 }, secretRef: { ...str, pattern: '^[A-Za-z0-9_]{1,100}$' }, gpuId: { ...str, maxLength: 100 } }, ['family', 'endpoint', 'label'])],
  ['model_connections_list', 'List explicitly registered model connections. Does not discover or modify other app settings.', object()],
  ['model_inventory', 'Read native downloaded models, actual loaded instances, contexts and advertised effort values. Performs no load.', object({ connectionId: id }, ['connectionId'])],
  ['model_route_create', 'Freeze an exact resident model instance, actual context and advertised reasoning value. Atomic residency is unsupported by these providers.', object({ connectionId: id, modelId: str, instanceId: str, effort: { anyOf: [{ type: 'string' }, { type: 'boolean' }] }, requireResidency: { type: 'string', enum: ['atomic', 'preflight-only'] } }, ['connectionId', 'modelId'])],
  ['model_route_get', 'Read an immutable retained model route.', object({ routeId: id }, ['routeId'])],
  ['model_generate', 'Generate through an explicitly frozen resident route and retain an invocation receipt. No automatic load, unload, swap or fallback.', object({ routeId: id, prompt: { type: 'string', minLength: 1, maxLength: 200000 }, maxTokens: { type: 'integer', minimum: 1, maximum: 8192 }, timeoutMs: { type: 'integer', minimum: 1, maximum: 300000 }, evidenceIds: { type: 'array', items: id, maxItems: 1000 } }, ['routeId', 'prompt', 'maxTokens', 'timeoutMs'])],
  ['model_load_preflight', 'Read fresh memory/residency telemetry and evaluate explicit load estimates without loading a model. Unknown capacity or estimates deny admission.', object({ connectionId: id, modelId: str, contextLength: { type: 'integer', minimum: 1, maximum: 2000000 }, timeoutMs: { type: 'integer', minimum: 1, maximum: 300000 }, runtimeOverheadBytes: { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER }, kvCacheBytes: { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER } }, ['connectionId', 'modelId'])],
  ['model_load', 'Explicitly load the operator-selected model only after fresh memory/residency admission. Never unloads or swaps another model.', object({ connectionId: id, modelId: str, contextLength: { type: 'integer', minimum: 1, maximum: 2000000 }, timeoutMs: { type: 'integer', minimum: 1, maximum: 300000 }, runtimeOverheadBytes: { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER }, kvCacheBytes: { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER } }, ['connectionId', 'modelId'])],
  ['model_unload', 'Explicitly unload the named resident instance at the caller request.', object({ connectionId: id, instanceId: str, timeoutMs: { type: 'integer', minimum: 1, maximum: 300000 } }, ['connectionId', 'instanceId'])],
  ['model_receipt_get', 'Read a durable invocation receipt; unreported actual model attributes remain unknown.', object({ receiptId: id }, ['receiptId'])],
  ['model_receipts_list', 'List retained model invocation receipts.', object()],
  ['hardware_doctor', 'Read current hardware telemetry and distinguish detected from explicitly overridden policy. Does not change hardware, load models or verify a GPU path.', object({ overrides: object({ profile: { type: 'string', enum: ['generic', 'strix-halo-128', 'nvidia-16gb'] }, residentOcr: { type: 'boolean' }, cpuOcrWorkers: { type: 'integer', minimum: 1 }, contextTokens: { type: 'integer', minimum: 1, maximum: 131072 }, modelClass: { ...str, maxLength: 200 }, strongerEngine: { type: 'string', enum: ['none', 'paddle', 'chandra'] } }) })],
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
  switch (name) {
    case 'actors_list': return platform.listActors();
    case 'actor_create': return platform.createActor(args);
    case 'tasks_list': return platform.listTasks();
    case 'task_create': return platform.createTask(args);
    case 'actor_run': return platform.runActor(args.actorId, { input: args.input, timeoutSecs: args.timeoutSecs });
    case 'task_run': return platform.runTask(args.taskId, { input: args.input, timeoutSecs: args.timeoutSecs });
    case 'runs_list': return platform.listRuns();
    case 'run_get': return platform.getRun(args.runId);
    case 'run_abort': return platform.getRun(args.runId).kind === 'research' ? platform.research.cancel(args.runId) : platform.abortRun(args.runId);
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
    case 'document_extract': return platform.discovery.extract(args, { signal });
    case 'research_create': return platform.research.create(args);
    case 'research_list': return platform.research.list ? platform.research.list() : platform.listRuns().filter(run => run.kind === 'research');
    case 'research_get': return platform.research.get(args.runId);
    case 'research_pause': return platform.research.pause(args.runId);
    case 'research_resume': return platform.research.resume(args.runId);
    case 'research_result': return platform.research.result(args.runId);
    case 'research_export': return platform.research.export(args.runId, args.format ?? 'json');
    case 'evidence_list': return platform.evidenceStore.list();
    case 'evidence_search': return platform.evidenceStore.search(args.query, { limit: args.limit, collectionId: args.collectionId });
    case 'collection_create': return platform.evidenceStore.createCollection(args);
    case 'collection_get': return platform.evidenceStore.getCollection(args.collectionId);
    case 'collection_list': return platform.evidenceStore.listCollections();
    case 'collection_add': return platform.evidenceStore.addToCollection(args.collectionId, args.evidenceIds);
    case 'collection_pin': return platform.evidenceStore.pinCollection(args.collectionId, args.pinned);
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
  }
}
