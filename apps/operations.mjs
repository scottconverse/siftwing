// Platform operation names adapt Crawlee Cloud Actor/run/storage route concepts.
// MCP envelopes adapt Wagalo mcp.ts and Wigolo server/search-response.ts.
import packageInfo from '../package.json' with { type: 'json' };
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
].map(([name, description, inputSchema]) => ({ name, description, inputSchema }));

export async function executeOperation(platform, name, args = {}) {
  const tool = TOOLS.find(t => t.name === name);
  if (!tool) throw Object.assign(new Error('Unknown operation'), { statusCode: 404 });
  if (!args || typeof args !== 'object' || Array.isArray(args)) throw Object.assign(new Error('Arguments must be an object'), { statusCode: 400 });
  for (const field of Object.keys(args)) if (!(field in tool.inputSchema.properties)) throw Object.assign(new Error(`Unknown argument: ${field}`), { statusCode: 400 });
  for (const field of tool.inputSchema.required) if (!(field in args)) throw Object.assign(new Error(`Missing argument: ${field}`), { statusCode: 400 });
  for (const [key, value] of Object.entries(args)) {
    const rule = tool.inputSchema.properties[key];
    if (rule.type === 'object' && (!value || typeof value !== 'object' || Array.isArray(value))) throw Object.assign(new Error(`${key} must be an object`), { statusCode: 400 });
    if (rule.type === 'string' && (typeof value !== 'string' || !value.length || (rule.pattern && !new RegExp(rule.pattern).test(value)))) throw Object.assign(new Error(`Invalid ${key}`), { statusCode: 400 });
    if (rule.type === 'number' && (!Number.isFinite(value) || value < rule.minimum)) throw Object.assign(new Error(`Invalid ${key}`), { statusCode: 400 });
    if (rule.type === 'boolean' && typeof value !== 'boolean') throw Object.assign(new Error(`Invalid ${key}`), { statusCode: 400 });
    if (rule.type === 'array' && (!Array.isArray(value) || value.some(v => typeof v !== 'string'))) throw Object.assign(new Error(`Invalid ${key}`), { statusCode: 400 });
  }
  switch (name) {
    case 'actors_list': return platform.listActors();
    case 'actor_create': return platform.createActor(args);
    case 'tasks_list': return platform.listTasks();
    case 'task_create': return platform.createTask(args);
    case 'actor_run': return platform.runActor(args.actorId, { input: args.input, timeoutSecs: args.timeoutSecs });
    case 'task_run': return platform.runTask(args.taskId, { input: args.input, timeoutSecs: args.timeoutSecs });
    case 'runs_list': return platform.listRuns();
    case 'run_get': return platform.getRun(args.runId);
    case 'run_abort': return platform.abortRun(args.runId);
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
  }
}
