import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { Platform } from '../packages/platform/index.mjs';
import { createHttpService } from '../apps/server.mjs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const token = 'test-token-with-at-least-thirty-two-characters';
async function setup(t) {
  const dataDir = mkdtempSync(join(tmpdir(), 'siftwing-transports-'));
  const platform = new Platform({ dataDir, actorRoot: resolve('fixtures/actors') });
  const service = await createHttpService({ platform, token });
  t.after(async () => { await service.close(); await platform.close(); rmSync(dataDir, { recursive: true }); });
  const request = async (path, args, extraHeaders = {}) => {
    const response = await fetch(`${service.url}${path}`, { method: args === undefined ? 'GET' : 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...extraHeaders }, ...(args === undefined ? {} : { body: JSON.stringify(args) }) });
    return { status: response.status, body: await response.json() };
  };
  return { platform, service, dataDir, request };
}
async function terminal(platform, runId) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) { const run = platform.getRun(runId); if (!['READY', 'RUNNING'].includes(run.status)) return run; await new Promise(resolve => setTimeout(resolve, 50)); }
  throw new Error('Run did not reach terminal state');
}

test('HTTP enforces auth/origin, validates arguments and exposes console without secrets', async t => {
  const { service, request } = await setup(t);
  assert.equal((await fetch(`${service.url}/v1/actors`)).status, 401);
  assert.equal((await request('/v1/actors', undefined, { origin: 'http://attacker.invalid' })).status, 403);
  assert.equal((await request('/v1/tools/actor_create', { name: 'Missing entrypoint' })).status, 400);
  assert.equal((await request('/v1/tools/actors_list', { arbitrary: 'argument' })).status, 400);
  assert.equal((await request('/v1/tools/no_such_tool', {})).status, 404);
  const html = await (await fetch(service.url)).text();
  assert.match(html, /Actor input/); assert.match(html, /Schedules/); assert.match(html, /Abort selected run/); assert.ok(!html.includes(token));
});

test('HTTP Actor execution returns persistent dataset and abort controls same run', async t => {
  const { platform, request } = await setup(t);
  const created = await request('/v1/actors', { name: 'Collector', entrypoint: 'collector.mjs' });
  assert.equal(created.status, 200);
  const actor = created.body.data;
  const started = await request(`/v1/actors/${actor.id}/runs`, { input: { text: 'transport evidence' }, timeoutSecs: 15 });
  assert.equal(started.status, 202);
  const run = await terminal(platform, started.body.data.id); assert.equal(run.status, 'SUCCEEDED', platform.getLogs(run.id));
  const result = await request(`/v1/runs/${run.id}/dataset`); assert.equal(result.status, 200); assert.ok(JSON.stringify(result.body.data).includes('transport evidence'));
  const slow = await request(`/v1/actors/${actor.id}/runs`, { input: { delayMs: 10000 }, timeoutSecs: 15 });
  const aborted = await request(`/v1/runs/${slow.body.data.id}/abort`, {}); assert.equal(aborted.status, 200);
  assert.equal((await terminal(platform, slow.body.data.id)).status, 'ABORTED');
});

test('real MCP SDK initialization, tools/list, calls and errors over Streamable HTTP', async t => {
  const { service } = await setup(t);
  const client = new Client({ name: 'siftwing-verification', version: '1' });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${service.url}/mcp/stream`), { requestInit: { headers: { authorization: `Bearer ${token}` } } }));
  t.after(() => client.close());
  const list = await client.listTools(); assert.ok(list.tools.some(tool => tool.name === 'siftwing_actor_run')); assert.ok(list.tools.some(tool => tool.name === 'siftwing_schedule_create'));
  const call = await client.callTool({ name: 'actors_list', arguments: {} }); assert.equal(call.isError, false); assert.deepEqual(call.structuredContent.data, []);
  const invalid = await client.callTool({ name: 'actor_run', arguments: {} }); assert.equal(invalid.isError, true);
});

test('HTTP evidence import preserves raw bytes and signed offline pagination', async t => {
  const { platform, request } = await setup(t);
  const imported = await request('/v1/tools/evidence_import', { sourceUrl: 'https://example.com/source', text: 'first passage second passage', bytesBase64: Buffer.from('<p>first passage second passage</p>').toString('base64'), completeness: 'full' });
  assert.equal(imported.status, 200);
  const evidenceId = imported.body.data.id;
  assert.equal(platform.evidenceStore.readBytes(evidenceId).toString(), '<p>first passage second passage</p>');
  const page = await request('/v1/tools/evidence_page', { evidenceId, size: 5 });
  assert.equal(page.body.data.text, 'first'); assert.equal(page.body.data.sourceCompleteness, 'full'); assert.equal(page.body.data.hasMore, true);
  const next = await request('/v1/tools/evidence_cursor', { cursor: page.body.data.cursor });
  assert.equal(next.body.data.start, 5); assert.equal(next.body.data.text, ' pass');
  const tampered = await request('/v1/tools/evidence_cursor', { cursor: page.body.data.cursor + 'x' }); assert.equal(tampered.status, 400);
});

test('HTTP Actor fetch imports actual source bytes into retained evidence automatically', async t => {
  const { platform, request } = await setup(t);
  const raw = 'A real local source response for the Actor evidence gate.';
  const source = createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/plain' }); res.end(raw); });
  await new Promise(resolve => source.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => source.close(resolve)));
  const url = `http://127.0.0.1:${source.address().port}/document`;
  const actor = (await request('/v1/actors', { name: 'evidence-collector', entrypoint: 'collector.mjs' })).body.data;
  const started = (await request(`/v1/actors/${actor.id}/runs`, { input: { url }, timeoutSecs: 15 })).body.data;
  const run = await terminal(platform, started.id); assert.equal(run.status, 'SUCCEEDED', platform.getLogs(run.id));
  assert.equal(run.evidenceIds.length, 1);
  const page = await request('/v1/tools/evidence_page', { evidenceId: run.evidenceIds[0] });
  assert.equal(page.body.data.text, raw); assert.equal(page.body.data.sourceUrl, url);
  assert.equal(platform.evidenceStore.readBytes(run.evidenceIds[0]).toString(), raw);
});

test('real MCP SDK stdio proxy and CLI access the same authenticated platform', async t => {
  const { service, dataDir, platform } = await setup(t);
  const actor = platform.createActor({ name: 'shared-actor', entrypoint: 'collector.mjs' });
  const env = { ...process.env, SIFTWING_URL: service.url, SIFTWING_TOKEN: token, SIFTWING_DATA_DIR: dataDir };
  const client = new Client({ name: 'siftwing-stdio-verification', version: '1' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: ['apps/mcp.mjs'], cwd: process.cwd(), env, stderr: 'pipe' }));
  t.after(() => client.close());
  const call = await client.callTool({ name: 'actors_list', arguments: {} }); assert.equal(call.structuredContent.data[0].id, actor.id);
  const child = spawn(process.execPath, ['apps/cli.mjs', 'actors_list'], { env });
  let output = '', errors = ''; child.stdout.on('data', value => output += value); child.stderr.on('data', value => errors += value);
  const code = await new Promise(resolve => child.on('exit', resolve)); assert.equal(code, 0, errors); assert.equal(JSON.parse(output).data[0].id, actor.id);
});
