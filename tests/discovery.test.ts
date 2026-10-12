import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fuseSearchResults } from '../packages/discovery/index.ts';
test('discovery uses Wigolo reciprocal rank fusion and deduplicates per engine', () => {
  const result = fuseSearchResults([
    { engine: 'alpha', results: [{ url: 'https://a.org', title: 'A' }, { url: 'https://b.org', title: 'B' }, { url: 'https://a.org', title: 'dup' }] },
    { engine: 'beta', results: [{ url: 'https://b.org', title: 'B' }] },
  ]);
  assert.equal(result.length, 2, 'fusion retains two unique search results');
  assert.equal(result[0].url, 'https://b.org');
  assert.deepEqual(result[0].engines, ['alpha', 'beta']);
  assert.equal(result[0].relevanceScore, 1 / 62 + 1 / 61);
});
