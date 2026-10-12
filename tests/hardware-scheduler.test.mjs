import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInferenceScheduler } from '../packages/hardware/index.ts';
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
test('one physical GPU serializes different models and connections', async () => {
  const queue = createInferenceScheduler(); let active = 0; let peak = 0;
  const worker = async () => { active++; peak = Math.max(peak, active); await delay(20); active--; return 'ok'; };
  const results = await Promise.all([queue.run({modelId:'a'}, worker), queue.run({modelId:'b'}, worker)]);
  assert.equal(peak, 1); assert.equal(results[1].receipt.status, 'SUCCEEDED'); assert.ok(results[1].receipt.waitMs >= 10);
  await queue.close();
});
test('pending cancellation prevents work and active cancellation holds the GPU until the worker settles', async () => {
  const queue = createInferenceScheduler(); let release; const held = new Promise(resolve => { release = resolve; });
  const active = new AbortController(); const pending = new AbortController(); let pendingStarted = false; let thirdStarted = false;
  const first = queue.run({modelId:'a',signal:active.signal}, async () => { await held; return 1; });
  const second = queue.run({modelId:'b',signal:pending.signal}, async () => { pendingStarted = true; });
  const firstError = first.catch(error => error); const secondError = second.catch(error => error);
  pending.abort(); active.abort();
  const third = queue.run({modelId:'c'}, async () => { thirdStarted = true; return 3; });
  await delay(15); assert.equal(thirdStarted, false); assert.equal(pendingStarted, false);
  release(); assert.equal((await firstError).receipt.status, 'ABORTED'); assert.equal((await secondError).receipt.status, 'ABORTED');
  assert.equal((await third).result, 3); await queue.close();
});
test('timeouts forward cancellation and retain receipts; explicit independent devices may run concurrently', async () => {
  const queue = createInferenceScheduler();
  const timeout = await queue.run({modelId:'a',timeoutMs:5}, async ({signal}) => { await new Promise(resolve => signal.addEventListener('abort', resolve, {once:true})); }).catch(error => error);
  assert.equal(timeout.receipt.status, 'TIMED-OUT');
  let active = 0; let peak = 0;
  await Promise.all(['gpu-a','gpu-b'].map(gpuId => queue.run({gpuId,modelId:'x'}, async () => { active++; peak=Math.max(peak,active); await delay(10); active--; })));
  assert.equal(peak, 2); await queue.close();
});
