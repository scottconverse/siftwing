import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Platform } from '../packages/platform/index.mjs';
import { createModelBroker } from '../packages/broker/index.ts';
import { createHttpService } from '../apps/server.mjs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
const token = 'model-transport-fixture-token-long-enough';

async function setup(t) {
  const dataDir = mkdtempSync(join(tmpdir(), 'siftwing-model-transport-'));
  const platform = new Platform({ dataDir, actorRoot: resolve('fixtures/actors') });
  const calls = [];
  const broker = createModelBroker({ platform, hardwareProbe: async () => ({ logicalCores: 4, availableRamBytes: 2 ** 30, availableVirtualBytes: 2 ** 30, gpus: [] }), fetchImpl: async (url, options = {}) => {
    const path = new URL(url).pathname;
    calls.push({ path, body: options.body ? JSON.parse(options.body) : null });
    const payload = path === '/api/v1/models' ? { models: [{ type: 'llm', key: 'fixture-model', size_bytes: 2 ** 30, loaded_instances: [{ id: 'fixture-instance', config: { context_length: 4096 } }], capabilities: { reasoning: { allowed_options: ['off', 'xhigh'], default: 'off' } } }] } : { model_instance_id: 'fixture-instance', output: [{ type: 'message', content: 'Fixture answer' }], stats: { input_tokens: 3, total_output_tokens: 2 } };
    return new Response(JSON.stringify(payload), { headers: { 'content-type': 'application/json' } });
  } });
  const service = await createHttpService({ platform, token, broker, hardwareProbe: async () => ({ logicalCores: 8, gpus: [{ id: 'fixture-amd', name: 'Radeon 8060S', vendor: 'amd', usableMemoryBytes: 64 * 2 ** 30, freeMemoryBytes: null }] }) });
  t.after(async () => { await service.close(); await broker.close(); await platform.close(); rmSync(dataDir, { recursive: true }); });
  async function op(name, args = {}, credential = token) {
    const response = await fetch(`${service.url}/v1/tools/${name}`, { method: 'POST', headers: { authorization: `Bearer ${credential}`, 'content-type': 'application/json' }, body: JSON.stringify(args) });
    return { status: response.status, body: await response.json() };
  }
  return { platform, broker, service, calls, op };
}

test('authenticated HTTP model operations retain exact routes and measured invocation receipts', async t => {
  const { op, calls, platform } = await setup(t);
  const added = await op('model_connection_create', { family: 'lmstudio', endpoint: 'http://127.0.0.1:1234', label: 'Fixture only' });
  assert.equal(added.status, 200, JSON.stringify(added.body));
  const connectionId = added.body.data.id;
  assert.equal((await op('model_connections_list')).body.data[0].id, connectionId);
  const inventory = await op('model_inventory', { connectionId });
  assert.equal(inventory.body.data.models[0].instances[0].contextLength, 4096);
  const selected = await op('model_route_create', { connectionId, modelId: 'fixture-model', instanceId: 'fixture-instance', effort: 'xhigh' });
  assert.equal(selected.status, 200, JSON.stringify(selected.body));
  const generated = await op('model_generate', { routeId: selected.body.data.id, prompt: 'Fixture prompt', maxTokens: 16, timeoutMs: 1000 });
  assert.equal(generated.status, 200, JSON.stringify(generated.body));
  assert.equal(generated.body.data.text, 'Fixture answer');
  assert.equal(generated.body.data.receipt.actual.instanceId, 'fixture-instance');
  assert.equal(generated.body.data.receipt.actual.effort, null);
  assert.equal(platform.get('modelInvocation', generated.body.data.receipt.id).status, 'SUCCEEDED');
  assert.equal((await op('model_receipt_get', { receiptId: generated.body.data.receipt.id })).body.data.usage.inputTokens, 3);
  assert.equal((await op('model_receipts_list')).body.data.length, 1);
  assert.ok(calls.every(call => !/\/(load|unload)$/.test(call.path)));
});

test('model transport rejects unauthenticated/invalid calls and exposes memory admission denial before load', async t => {
  const { op, calls } = await setup(t);
  assert.equal((await op('model_connections_list', {}, 'wrong')).status, 401);
  const invalid = await op('model_connection_create', { family: 'made-up', endpoint: 'http://127.0.0.1:1234', label: 'Bad' });
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.code, 'INVALID_ARGUMENTS');
  const connection = await op('model_connection_create', { family: 'lmstudio', endpoint: 'http://127.0.0.1:1234', label: 'Fixture' });
  assert.equal(connection.status, 200, JSON.stringify(connection.body));
  const denied = await op('model_load', { connectionId: connection.body.data.id, modelId: 'fixture-model', runtimeOverheadBytes: 2 ** 30, kvCacheBytes: 2 ** 30 });
  assert.equal(denied.status, 400);
  assert.equal(denied.body.code, 'MODEL_LOAD_ADMISSION_DENIED');
  assert.equal(denied.body.admission.allowed, false);
  assert.ok(calls.every(call => !call.path.endsWith('/load')));
  const before = calls.length;
  assert.equal((await op('model_generate', { routeId: 'unknown', prompt: 'x', maxTokens: 0, timeoutMs: 1000 })).body.code, 'INVALID_ARGUMENTS');
  assert.equal(calls.length, before);
});

test('real MCP advertises and executes the same model catalog without residency mutations', async t => {
  const { service, calls } = await setup(t);
  const client = new Client({ name: 'model-transport-fixture', version: '1' });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${service.url}/mcp/stateless`), { requestInit: { headers: { authorization: `Bearer ${token}` } } }));
  t.after(() => client.close());
  assert.ok((await client.listTools()).tools.some(tool => tool.name === 'siftwing_model_inventory'));
  const result = await client.callTool({ name: 'model_connection_create', arguments: { family: 'ollama', endpoint: 'http://127.0.0.1:11434', label: 'Explicit fixture connection' } });
  assert.equal(result.isError, false);
  const connections = await client.callTool({ name: 'model_connections_list', arguments: {} });
  assert.equal(connections.structuredContent.data[0].family, 'ollama');
  assert.deepEqual(calls, []);
});

test('hardware doctor separates detected capacity from an explicit profile override without changing hardware', async t => {
  const { op, calls } = await setup(t);
  const detected = await op('hardware_doctor');
  assert.equal(detected.status, 200, JSON.stringify(detected.body));
  assert.equal(detected.body.data.detectedProfile, 'generic');
  assert.equal(detected.body.data.gpuPathVerified, false);
  assert.equal(detected.body.data.observation.gpus[0].freeMemoryBytes, null);
  const overridden = await op('hardware_doctor', { overrides: { profile: 'strix-halo-128', cpuOcrWorkers: 1 } });
  assert.equal(overridden.body.data.detectedProfile, 'generic');
  assert.equal(overridden.body.data.effectiveProfile, 'strix-halo-128');
  assert.equal(overridden.body.data.observation.gpus[0].usableMemoryBytes, 64 * 2 ** 30);
  assert.equal(overridden.body.data.limits.cpuOcrWorkers, 1);
  assert.equal((await op('hardware_doctor', { overrides: { profile: 'made-up' } })).body.code, 'INVALID_ARGUMENTS');
  assert.deepEqual(calls, []);
});

test('model picker script is served with the console without exposing credentials or starting a model request', async t => {
  const { service, calls } = await setup(t);
  const response = await fetch(`${service.url}/model-console.js`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /javascript/);
  assert.ok(!(await response.text()).includes(token));
  assert.deepEqual(calls, []);
});
