import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { Platform } from '../packages/platform/index.mjs';
import { createHttpService } from '../apps/server.mjs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createEvidenceStore } from '../packages/evidence/index.ts';
import { createDiscovery } from '../packages/discovery/service.ts';
import { createResearchService } from '../packages/research/index.ts';
const token = 'research-transport-test-token-long-enough';

async function setup(t) {
  const dataDir = mkdtempSync(join(tmpdir(), 'siftwing-research-transport-'));
  const platform = new Platform({ dataDir, actorRoot: resolve('fixtures/actors') });
  const calls = [];
  const discovery = {
    search: async args => { calls.push(['search', args]); return { snapshotId: 'Sretained', query: args.query, results: [], engineOutcomes: [], coverage: { returned: 0 } }; },
    fetch: async args => { calls.push(['fetch', args]); return { evidenceId: 'Eretained', sourceUrl: args.url, text: 'retained body' }; },
    extract: async args => { calls.push(['extract', args]); return { evidenceId: args.evidenceId, mode: args.mode, data: { title: 'Document' } }; },
    close() {},
  };
  const research = {
    create: args => platform.save('run', { id: randomUUID(), kind: 'research', status: 'RUNNING', question: args.question, evidenceIds: [] }),
    get: id => platform.getRun(id),
    list: () => platform.listRuns().filter(run => run.kind === 'research'),
    result: id => ({ runId: id, outcome: 'PARTIAL', evidenceIds: [], requirements: [{ label: 'Unresolved requirement', status: 'unresolved' }] }),
    export: (id, format) => ({ format, body: format === 'json' ? JSON.stringify({ runId: id }) : `# Research ${id}` }),
    pause: async id => platform.save('run', { ...platform.getRun(id), status: 'PAUSED' }),
    resume: async id => platform.save('run', { ...platform.getRun(id), status: 'RUNNING' }),
    cancel: async id => { calls.push(['cancel', id]); return platform.save('run', { ...platform.getRun(id), status: 'ABORTED' }); },
    close() {},
  };
  const service = await createHttpService({ platform, token, discovery, research });
  t.after(async () => { await service.close(); await platform.close(); rmSync(dataDir, { recursive: true }); });
  async function op(name, args = {}) {
    const response = await fetch(`${service.url}/v1/tools/${name}`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(args) });
    return { status: response.status, body: await response.json() };
  }
  return { platform, service, op, calls, discovery };
}

test('HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds', async t => {
  const { op, calls } = await setup(t);
  const search = await op('web_search', { query: 'source', maxResults: 5, category: 'general' });
  assert.equal(search.status, 200, JSON.stringify(search.body)); assert.equal(search.body.data.snapshotId, 'Sretained');
  assert.equal((await op('web_fetch', { url: 'https://example.com/source' })).body.data.evidenceId, 'Eretained');
  assert.equal((await op('document_extract', { evidenceId: 'Eretained', mode: 'metadata' })).body.data.data.title, 'Document');
  const before = calls.length;
  for (const args of [{ query: 'source', category: 'invalid' }, { query: 'source', maxResults: 1.5 }, { query: 'source', maxResults: 10000 }, { query: 'source', arbitrary: true }]) assert.equal((await op('web_search', args)).status, 400);
  assert.equal(calls.length, before, 'Invalid inputs never reach discovery');
});

test('HTTP research controls share durable runs and return honest partial packets', async t => {
  const { platform, op, calls } = await setup(t);
  const created = await op('research_create', { question: 'What happened?', requirements: ['Source-backed disposition'], maxSearches: 2, maxFetches: 3, deadlineMs: 10000 });
  assert.equal(created.status, 200, JSON.stringify(created.body)); const id = created.body.data.id;
  assert.equal(platform.getRun(id).kind, 'research');
  assert.equal((await op('research_get', { runId: id })).body.data.id, id);
  assert.equal((await op('research_pause', { runId: id })).body.data.status, 'PAUSED');
  assert.equal((await op('research_resume', { runId: id })).body.data.status, 'RUNNING');
  assert.equal((await op('research_result', { runId: id })).body.data.outcome, 'PARTIAL');
  assert.match((await op('research_export', { runId: id, format: 'markdown' })).body.data.body, /^# Research/);
  assert.equal((await op('run_abort', { runId: id })).body.data.status, 'ABORTED'); assert.ok(calls.some(([name]) => name === 'cancel'));
});

test('real MCP exposes discovery/research and sends invalid inputs as tool errors', async t => {
  const { service } = await setup(t);
  const client = new Client({ name: 'siftwing-research-transport', version: '1' });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${service.url}/mcp/stream`), { requestInit: { headers: { authorization: `Bearer ${token}` } } }));
  t.after(() => client.close());
  const list = await client.listTools(); assert.ok(list.tools.some(tool => tool.name === 'siftwing_research'));
  assert.ok(list.tools.some(tool => tool.name === 'siftwing_extract'));
  const call = await client.callTool({ name: 'web_search', arguments: { query: 'sources' } }); assert.equal(call.isError, false); assert.equal(call.structuredContent.data.query, 'sources');
  const bad = await client.callTool({ name: 'web_search', arguments: { query: 'sources', category: 'invalid' } }); assert.equal(bad.isError, true);
});

test('named collections retain searchable evidence and export it offline across the same HTTP contract', async t => {
  const { op } = await setup(t);
  const acquired = await op('evidence_import', { sourceUrl: 'https://example.com/retained', text: 'The retained source has a distinctive marker.', bytesBase64: Buffer.from('The retained source has a distinctive marker.').toString('base64'), completeness: 'full' });
  const evidenceId = acquired.body.data.id;
  const created = await op('collection_create', { name: 'My source collection', evidenceIds: [evidenceId], pinned: true });
  assert.equal(created.status, 200, JSON.stringify(created.body)); const collectionId = created.body.data.id;
  assert.equal((await op('collection_get', { collectionId })).body.data.name, 'My source collection');
  const search = await op('evidence_search', { query: 'distinctive', collectionId, limit: 5 }); assert.equal(search.status, 200); assert.ok(JSON.stringify(search.body.data).includes(evidenceId));
  const exported = await op('collection_export', { collectionId, format: 'markdown' }); assert.equal(exported.status, 200); assert.match(exported.body.data, /distinctive marker/);
  assert.equal((await op('collection_pin', { collectionId, pinned: false })).body.data.pinned, false);
  assert.equal((await op('evidence_search', { query: 'x', limit: 0 })).status, 400);
});

test('MCP cancellation aborts direct discovery work rather than merely dropping the caller response', async t => {
  const { discovery, service } = await setup(t);
  let acquired = false, cancelled = false;
  discovery.fetch = async (args, { signal } = {}) => { acquired = true; await new Promise((resolve, reject) => signal?.addEventListener('abort', () => { cancelled = true; reject(signal.reason); }, { once: true })); };
  const client = new Client({ name: 'siftwing-research-cancel', version: '1' });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${service.url}/mcp/stream`), { requestInit: { headers: { authorization: `Bearer ${token}` } } }));
  t.after(() => client.close());
  const controller = new AbortController();
  const pending = client.callTool({ name: 'siftwing_web_fetch', arguments: { url: 'https://example.com/slow' } }, undefined, { signal: controller.signal });
  const rejected = assert.rejects(pending);
  for (let n = 0; n < 100 && !acquired; n++) await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(acquired, true); controller.abort(new Error('Cancel direct fetch')); await rejected;
  for (let n = 0; n < 100 && !cancelled; n++) await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(cancelled, true, 'MCP cancellation must reach the actual acquisition signal');
});

test('real reused discovery/research services expose full retained evidence through HTTP and MCP offline', async t => {
  const dataDir = mkdtempSync(join(tmpdir(), 'siftwing-research-real-'));
  const evidence = createEvidenceStore(dataDir);
  const platform = new Platform({ dataDir, actorRoot: resolve('fixtures/actors') });
  platform.evidenceStore = evidence;
  const url = 'https://source.example/widget';
  const html = `<html><head><title>Widget specification</title><meta name="author" content="Manufacturer"></head><body><article><p>${'General preliminary context. '.repeat(200)}</p><p>The widget battery capacity is 80 Wh.</p></article></body></html>`;
  const listing = `<a class="result-link" href="${url}">Widget battery specification</a><td class="result-snippet">widget battery capacity specification</td>`;
  let requests = 0;
  const discovery = createDiscovery({ dataDir, evidenceStore: evidence, minIntervalMs: 0, testResolveHost: async () => ['8.8.8.8'], testTransport: async target => {
    requests++;
    if (target.pathname === '/robots.txt') return new Response('User-agent: *\nAllow: /');
    if (target.hostname.includes('duckduckgo')) return new Response(listing);
    if (target.hostname.includes('mojeek')) return new Response(`<ul class="results-standard"><li><h2><a class="title" href="${url}">Widget battery specification</a></h2><p class="s">widget battery capacity specification</p></li></ul>`);
    if (target.hostname.includes('wikipedia')) return new Response(JSON.stringify(['widget', [], [], []]));
    return new Response(html, { headers: { 'content-type': 'text/html' } });
  } });
  const research = createResearchService({ platform, discovery, evidenceStore: evidence });
  const service = await createHttpService({ platform, token, discovery, research });
  t.after(async () => { await service.close(); await research.close(); discovery.close(); await platform.close(); evidence.close(); rmSync(dataDir, { recursive: true }); });
  const op = async (name, args = {}) => { const response = await fetch(`${service.url}/v1/tools/${name}`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(args) }); const body = await response.json(); assert.equal(response.status, 200, JSON.stringify(body)); return body.data; };
  const acquired = await op('web_fetch', { url, maxChars: 20 }); assert.equal(acquired.text.length, 20); assert.ok(acquired.fullChars > 20);
  assert.equal(evidence.readBytes(acquired.evidenceId).toString(), html);
  const metadata = await op('document_extract', { evidenceId: acquired.evidenceId, mode: 'metadata' }); assert.equal(metadata.data.author, 'Manufacturer');
  const created = await op('research_create', { question: 'What is the widget battery capacity?', requirements: ['widget battery capacity'], seedUrls: [url], maxSearches: 2, maxFetches: 2, deadlineMs: 10000 });
  let run;
  for (let n = 0; n < 300; n++) { run = await op('research_get', { runId: created.id }); if (!['READY', 'RUNNING'].includes(run.status)) break; await new Promise(resolve => setTimeout(resolve, 10)); }
  assert.equal(run.status, 'SUCCEEDED', run.statusMessage);
  const packet = await op('research_result', { runId: created.id }); assert.equal(packet.semanticSupportVerified, false); assert.ok(packet.evidenceIds.includes(acquired.evidenceId));
  assert.ok(packet.passages.some(passage => passage.text.includes('80 Wh'))); for (const passage of packet.passages) assert.equal(evidence.get(passage.evidenceId).text.slice(passage.start, passage.end), passage.text);
  assert.ok(packet.searchReceipts.length > 0); assert.ok(packet.searchReceipts[0].engineOutcomes.length > 0);
  const client = new Client({ name: 'siftwing-research-real', version: '1' });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${service.url}/mcp/stream`), { requestInit: { headers: { authorization: `Bearer ${token}` } } })); t.after(() => client.close());
  const result = await client.callTool({ name: 'research_result', arguments: { runId: created.id } }); assert.deepEqual(result.structuredContent.data.evidenceIds, packet.evidenceIds);
  const collection = await op('collection_create', { name: 'Retained widget sources', evidenceIds: packet.evidenceIds });
  const before = requests;
  assert.ok((await op('research_export', { runId: created.id, format: 'markdown' })).includes('80 Wh'));
  assert.ok((await op('collection_export', { collectionId: collection.id, format: 'markdown' })).includes('80 Wh'));
  assert.equal(requests, before, 'Retained packet and collection exports make no acquisition requests');
});
