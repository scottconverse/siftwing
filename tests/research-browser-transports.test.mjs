import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {Platform} from '../packages/platform/index.mjs';
import {createHttpService} from '../apps/server.mjs';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';

test('shared research browser plan retains DOM provenance and shutdown waits physical source settlement', async () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'siftwing-research-browser-boundary-'));
  const platform = new Platform({dataDir, actorRoot: resolve('fixtures/actors')});
  const token = 'owned-research-browser-fixture-token';
  let mode = 'capture', entered, release, settled = false, calls = 0;
  const renderer = {readiness: () => ({status: 'FIXTURE'}), async render(input, {signal, runId}) {
    calls++;
    if (mode === 'wait') { entered(); await new Promise(r => {release = r;}); settled = true; signal.throwIfAborted(); }
    const evidence = platform.evidenceStore, bytes = Buffer.from('<html>original</html>');
    const original = evidence.acquire({sourceUrl: input.url, bytes, text: '', runId, completeness: 'partial'});
    const dom = evidence.acquire({sourceUrl: input.url, bytes: Buffer.from('<html>hydrated budget</html>'), text: 'Hydrated budget finding.', runId, completeness: 'partial'});
    return {ok: true, artifact: 'rendered-dom', evidenceId: dom.id, originalResponses: [{evidenceId: original.id, bytesHash: original.bytesHash, bytes: bytes.length}], requests: {intercepted: 1, totalResponseBytes: bytes.length}};
  }};
  const discovery = {async search() {return {ok: true, items: []};}, async fetch() {throw Error('Unexpected static acquisition');}};
  const service = await createHttpService({platform, token, discovery, browserRenderer: renderer});
  const client = new Client({name: 'research-browser-boundary-fixture', version: '1'});
  const call = async (name, args = {}) => {
    const response = await fetch(service.url + '/v1/tools/' + name, {method: 'POST', headers: {authorization: 'Bearer ' + token, 'content-type': 'application/json'}, body: JSON.stringify(args)});
    return {status: response.status, body: await response.json()};
  };
  try {
    await client.connect(new StreamableHTTPClientTransport(new URL(service.url + '/mcp/stream'), {requestInit: {headers: {authorization: 'Bearer ' + token}}}));
    const tools = (await client.listTools()).tools;
    for (const name of ['siftwing_research', 'siftwing_ask']) assert.ok(tools.find(t => t.name === name).inputSchema.properties.browser.properties.urls);
    for (const browser of [{urls: ['http://127.0.0.1/']}, {urls: ['https://fixture.example/'], executablePath: 'arbitrary.exe'}]) assert.equal((await call('research_create', {question: 'budget', browser})).status, 400);
    assert.equal(calls, 0);
    const created = (await call('research_create', {question: 'budget', maxSearches: 1, maxFetches: 1, browser: {urls: ['https://fixture.example/']}})).body.data;
    for (let i = 0; i < 100 && ['READY', 'RUNNING'].includes(platform.research.get(created.id).status); i++) await new Promise(r => setTimeout(r, 5));
    const result = await client.callTool({name: 'siftwing_research_result', arguments: {runId: created.id}});
    const packet = result.structuredContent.data;
    assert.equal(packet.executionStatus, 'SUCCEEDED'); assert.equal(packet.outcome, 'PARTIAL');
    assert.equal(packet.sources[0].browserProvenance.artifact, 'rendered-dom');
    assert.equal(packet.browser.actualKnownResponseBytes, 21); assert.equal(packet.browser.chargedResponseBytes, 21);
    assert.equal(platform.evidenceStore.get(packet.sources[0].browserProvenance.originalResponses[0].evidenceId).text, '');
    const html = await (await fetch(service.url)).text();
    for (const prefix of ['ask', 'research']) for (const suffix of ['Urls', 'Requests', 'Bytes', 'ResponseBytes', 'Deadline']) assert.ok(html.includes(`id="${prefix}Browser${suffix}"`));
    mode = 'wait'; const waiting = new Promise(r => {entered = r;});
    await call('research_create', {question: 'budget', maxSearches: 1, maxFetches: 1, browser: {urls: ['https://fixture.example/wait']}}); await waiting;
    await client.close(); let closed = false; const closing = service.close().then(() => {closed = true;});
    await new Promise(r => setTimeout(r, 10)); assert.equal(closed, false); assert.equal(settled, false);
    release(); await closing; assert.equal(settled, true); assert.equal(calls, 2);
  } finally {release?.(); await client.close(); await service.close(); await platform.close(); rmSync(dataDir, {recursive: true});}
});
