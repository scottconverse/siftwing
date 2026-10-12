import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Platform } from '../packages/platform/index.mjs';
import { createHttpService } from '../apps/server.mjs';

test('real acquired Actor source becomes retained evidence and resolves after offline service restart', async () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'siftwing-integration-'));
  const bytes = Buffer.from('<html><body><p>A retained primary source for the integration gate.</p></body></html>');
  const source = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end(bytes); });
  await new Promise(resolve => source.listen(0, '127.0.0.1', resolve));
  const sourceUrl = `http://127.0.0.1:${source.address().port}/source`;
  const token = 'integration-token-at-least-thirty-two-characters';
  let platform = new Platform({ dataDir, actorRoot: resolve('fixtures/actors') });
  let service = await createHttpService({ platform, token });
  const call = async (name, args = {}) => {
    const response = await fetch(`${service.url}/v1/tools/${name}`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(args) });
    assert.equal(response.status, 200, await response.clone().text());
    return (await response.json()).data;
  };
  try {
    const actor = await call('actor_create', { name: 'source-collector', entrypoint: 'collector.mjs' });
    const started = await call('actor_run', { actorId: actor.id, input: { url: sourceUrl }, timeoutSecs: 15 });
    let run;
    for (let attempt = 0; attempt < 200; attempt++) {
      run = await call('run_get', { runId: started.id });
      if (!['READY', 'RUNNING'].includes(run.status)) break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.equal(run.status, 'SUCCEEDED', platform.getLogs(run.id));
    assert.equal(run.evidenceIds?.length, 1, 'acquired source must create a retained evidence reference');
    const id = run.evidenceIds[0];
    assert.deepEqual(platform.evidenceStore.readBytes(id), bytes);
    const first = await call('evidence_page', { evidenceId: id, size: 10 });
    assert.equal(first.sourceUrl, sourceUrl);
    assert.equal(first.sourceCompleteness, 'full');
    assert.ok(first.cursor);
    await new Promise(resolve => source.close(resolve));
    await service.close(); await platform.close();
    platform = new Platform({ dataDir, actorRoot: resolve('fixtures/actors') });
    service = await createHttpService({ platform, token });
    const next = await call('evidence_cursor', { cursor: first.cursor });
    assert.equal(next.evidenceId, id);
    assert.equal(next.start, 10);
    assert.deepEqual(platform.evidenceStore.readBytes(id), bytes);
    assert.equal((await call('run_get', { runId: run.id })).evidenceIds[0], id);
  } finally {
    await service.close(); await platform.close();
    if (source.listening) await new Promise(resolve => source.close(resolve));
    rmSync(dataDir, { recursive: true });
  }
});
