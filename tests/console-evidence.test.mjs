import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

test('opening a matched retained source requests its original passage offset', async () => {
  const elements = new Map();
  const requests = [];
  const source = 'Document preface. '.repeat(2000) + 'The juniper vote was recorded here.';
  const element = id => {
    if (!elements.has(id)) elements.set(id, { value: id === 'token' ? 'test-only' : '', dataset: {}, addEventListener(event, handler) { this.handler = handler; }, click() { this.handler?.({ preventDefault() {} }); }, scrollIntoView() {}, textContent: '', disabled: false });
    return elements.get(id);
  };
  const context = { document: { getElementById: element }, setInterval() {}, setTimeout,
    fetch: async (url, options) => {
      const args = JSON.parse(options.body); requests.push({ url, args });
      const start = args.offset ?? 0;
      return { ok: true, json: async () => ({ data: { evidenceId: args.evidenceId, start, end: start + 2000, text: source.slice(start, start + 2000) } }) };
    },
  };
  const scripts = readFileSync('apps/console.js', 'utf8') + '\n' + readFileSync('apps/research-console.js', 'utf8');
  runInNewContext(scripts, context);
  await runInNewContext(`inspectEvidence('Eretained', ${source.indexOf('juniper') - 10})`, context);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(requests[0].args.offset, source.indexOf('juniper') - 10, 'matched passage inspection must not reset to document prefix');
  assert.match(element('evidenceOutput').textContent, /juniper/);
});
