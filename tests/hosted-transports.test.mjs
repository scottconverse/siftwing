import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Platform } from '../packages/platform/index.mjs';
import { createModelBroker } from '../packages/broker/index.ts';
import { createHttpService } from '../apps/server.mjs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const token = 'hosted-transport-fixture-token-long-enough';
const origins = { openai: 'https://api.openai.com', anthropic: 'https://api.anthropic.com', gemini: 'https://generativelanguage.googleapis.com' };
async function setup(t) {
  const dataDir = mkdtempSync(join(tmpdir(), 'siftwing-hosted-transport-'));
  const platform = new Platform({ dataDir });
  const calls = [];
  const broker = createModelBroker({ platform, secretResolver: async ref => ref === 'FIXTURE_REF' ? 'non-live-fixture-key' : undefined, hardwareProbe: async () => { throw Error('Hosted operations must not probe local hardware'); }, fetchImpl: async (url, options = {}) => {
    const parsed = new URL(url), family = Object.keys(origins).find(key => origins[key] === parsed.origin);
    assert.ok(family, 'Only native provider origins reach the fixture');
    calls.push({ family, path: parsed.pathname, body: options.body ? JSON.parse(options.body) : null });
    const catalog = !options.body;
    const payload = family === 'openai' ? catalog ? { data: [{ id: 'selected' }] } : { id: 'openai-response', model: 'selected-runtime', choices: [{ finish_reason: 'stop', message: { content: 'Fixture answer' } }], usage: { prompt_tokens: 10, completion_tokens: 3 } }
      : family === 'anthropic' ? catalog ? { data: [{ id: 'selected', display_name: 'Native fixture', capabilities: { effort: { supported: true, xhigh: { supported: true } } } }], has_more: false } : { id: 'anthropic-response', model: 'selected-runtime', content: [{ type: 'text', text: 'Fixture answer' }], stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 3 } }
      : catalog ? { models: [{ name: 'models/selected', supportedGenerationMethods: ['generateContent'], inputTokenLimit: 4096 }] } : { modelVersion: 'selected-runtime', responseId: 'gemini-response', candidates: [{ content: { parts: [{ text: 'Fixture answer' }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 3 } };
    return Response.json(payload);
  } });
  const service = await createHttpService({ platform, token, broker });
  t.after(async () => { await service.close(); await broker.close(); await platform.close(); rmSync(dataDir, { recursive: true }); });
  const op = async (name, args = {}) => {
    const response = await fetch(`${service.url}/v1/tools/${name}`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(args) });
    return { status: response.status, body: await response.json() };
  };
  return { platform, service, calls, op };
}

test('HTTP native hosted catalogs freeze exact routes and retain remote invocation receipts for all three providers', async t => {
  const { op, platform, calls } = await setup(t);
  for (const family of Object.keys(origins)) {
    const added = await op('model_connection_create', { family, endpoint: origins[family], label: 'Fixture only', secretRef: 'FIXTURE_REF', queueResourceId: 'remote-fixture' });
    assert.equal(added.status, 200, JSON.stringify(added.body));
    const connectionId = added.body.data.id;
    const inventory = (await op('model_inventory', { connectionId })).body.data;
    assert.equal(inventory.kind, 'hosted');
    assert.equal(inventory.models[0].loaded, null);
    assert.deepEqual(inventory.models[0].instances, []);
    assert.equal(inventory.readiness.generationVerified, false);
    const selected = await op('model_route_create', { connectionId, modelId: inventory.models[0].id, ...(family === 'anthropic' ? { effort: 'xhigh' } : {}) });
    assert.equal(selected.status, 200, JSON.stringify(selected.body));
    assert.equal(selected.body.data.instanceId, null);
    assert.equal(selected.body.data.contextLength, null);
    assert.equal(selected.body.data.residencyGuarantee, 'not-applicable');
    const result = await op('model_generate', { routeId: selected.body.data.id, prompt: 'Fixture prompt', maxTokens: 8, timeoutMs: 2000 });
    assert.equal(result.status, 200, JSON.stringify(result.body));
    assert.equal(result.body.data.text, 'Fixture answer');
    const receipt = result.body.data.receipt;
    assert.equal(receipt.status, 'SUCCEEDED');
    assert.equal(receipt.actual.modelId, 'selected-runtime');
    assert.equal(receipt.actual.contextLength, null);
    assert.equal(receipt.hardware, null);
    assert.equal(receipt.providerExecution.locality, 'remote');
    assert.equal(receipt.providerExecution.gpuPathVerified, false);
    assert.equal(platform.get('modelInvocation', receipt.id).status, 'SUCCEEDED');
    assert.equal((await op('model_receipt_get', { receiptId: receipt.id })).body.data.usage.inputTokens, 10);
  }
  assert.equal((await op('model_receipts_list')).body.data.length, 3);
  assert.equal(calls.filter(call => call.body).length, 3);
  assert.deepEqual(calls.filter(call => call.body).map(call => call.path), ['/v1/chat/completions', '/v1/messages', '/v1beta/models/selected:generateContent']);
  assert.ok(calls.filter(call => call.body).every(call => !Object.hasOwn(call.body, 'tools')));
});

test('real MCP exposes shared hosted registration and executes native Anthropic catalog effort and generation', async t => {
  const { service } = await setup(t);
  const client = new Client({ name: 'hosted-fixture', version: '1' });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${service.url}/mcp/stateless`), { requestInit: { headers: { authorization: `Bearer ${token}` } } }));
  t.after(() => client.close());
  const tools = (await client.listTools()).tools;
  const registration = tools.find(tool => tool.name === 'siftwing_model_connection_create');
  assert.deepEqual(registration.inputSchema.properties.family.enum, ['ollama', 'lmstudio', 'openai', 'anthropic', 'gemini', 'openai-compatible', 'claude-cli', 'codex-cli', 'gemini-cli']);
  assert.equal(registration.inputSchema.properties.queueResourceId.maxLength, 100);
  const call = async (name, args) => { const result = await client.callTool({ name: `siftwing_${name}`, arguments: args }); assert.equal(result.isError, false, JSON.stringify(result)); return result.structuredContent.data; };
  const connection = await call('model_connection_create', { family: 'anthropic', endpoint: origins.anthropic, label: 'Fixture MCP', secretRef: 'FIXTURE_REF' });
  const inventory = await call('model_inventory', { connectionId: connection.id });
  assert.deepEqual(inventory.models[0].effort.values, ['xhigh']);
  const route = await call('model_route_create', { connectionId: connection.id, modelId: 'selected', effort: 'xhigh' });
  const result = await call('model_generate', { routeId: route.id, prompt: 'Fixture', maxTokens: 8, timeoutMs: 2000 });
  assert.equal((await call('model_receipt_get', { receiptId: result.receipt.id })).status, 'SUCCEEDED');
  const invalid = await client.callTool({ name: 'siftwing_model_generate', arguments: { routeId: route.id, prompt: 'Fixture', maxTokens: 0, timeoutMs: 2000 } });
  assert.equal(invalid.isError, true);
});

test('HTTP rejects unofficial origins, forged options and hosted residency actions before dispatch', async t => {
  const { op, calls } = await setup(t);
  const base = { family: 'openai', endpoint: origins.openai, label: 'Fixture', secretRef: 'FIXTURE_REF' };
  for (const patch of [{ endpoint: 'https://example.com' }, { endpoint: `${origins.openai}/v1` }, { secretRef: undefined }, { gpuId: 'local-gpu' }]) {
    const result = await op('model_connection_create', { ...base, ...patch });
    assert.equal(result.status, 400);
  }
  for (const patch of [{ family: 'unknown' }, { queueResourceId: '' }, { queueResourceId: 'x'.repeat(101) }, { supportedValues: ['xhigh'] }]) {
    assert.equal((await op('model_connection_create', { ...base, ...patch })).body.code, 'INVALID_ARGUMENTS');
  }
  assert.deepEqual(calls, []);
  const added = await op('model_connection_create', base);
  assert.equal(added.status, 200, JSON.stringify(added.body));
  const connection = added.body.data;
  for (const [name, args] of [['model_load_preflight', { modelId: 'selected' }], ['model_load', { modelId: 'selected' }], ['model_unload', { instanceId: 'selected' }]]) {
    const result = await op(name, { connectionId: connection.id, ...args });
    assert.equal(result.body.code, 'RESIDENCY_NOT_APPLICABLE', JSON.stringify(result));
  }
  assert.deepEqual(calls, []);
  assert.equal((await op('model_route_create', { connectionId: connection.id, modelId: 'selected', instanceId: 'forged' })).body.code, 'RESIDENCY_NOT_APPLICABLE');
  assert.equal((await op('model_route_create', { connectionId: connection.id, modelId: 'selected', effort: 'xhigh' })).body.code, 'UNSUPPORTED_EFFORT');
  const before = calls.length;
  assert.equal((await op('model_generate', { routeId: 'unknown', prompt: 'x', maxTokens: 0, timeoutMs: 1000 })).body.code, 'INVALID_ARGUMENTS');
  assert.equal(calls.length, before);
});

test('missing hosted authentication remains explicit catalog readiness without a provider request', async t => {
  const { op, calls } = await setup(t);
  const connection = await op('model_connection_create', { family: 'gemini', endpoint: origins.gemini, label: 'No fixture auth', secretRef: 'UNSET_REF' });
  assert.equal(connection.status, 200, JSON.stringify(connection.body));
  const inventory = await op('model_inventory', { connectionId: connection.body.data.id });
  assert.equal(inventory.body.data.readiness.status, 'AUTH_UNAVAILABLE');
  assert.equal(inventory.body.data.readiness.generationVerified, false);
  assert.equal((await op('model_route_create', { connectionId: connection.body.data.id, modelId: 'models/selected' })).body.code, 'AUTH_UNAVAILABLE');
  assert.deepEqual(calls, []);
});
