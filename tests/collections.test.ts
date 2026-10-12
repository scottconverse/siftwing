import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createEvidenceStore } from '../packages/evidence/index.ts';

test('retained evidence search indexes late text, returns exact windows and survives restart', () => {
  const dir = mkdtempSync(join(tmpdir(), 'siftwing-retained-search-'));
  let store: any = createEvidenceStore(dir);
  try {
    const text = 'Introduction. '.repeat(2000) + 'Council approved the juniper attachment on 14 October.';
    const record = store.acquire({ sourceUrl: 'https://example.org/minutes', bytes: Buffer.from(text), text, completeness: 'full' });
    assert.equal(typeof store.search, 'function', 'full-document retained search is exposed');
    const hits = store.search('juniper', { limit: 10 });
    assert.equal(hits.length, 1);
    assert.equal(hits[0].evidenceId, record.id);
    assert.ok(hits[0].start > 20000, 'late passage is not replaced with document prefix');
    assert.equal(hits[0].text, text.slice(hits[0].start, hits[0].end));
    assert.equal(hits[0].retrievedAt, record.retrievedAt);
    store.close(); store = createEvidenceStore(dir);
    assert.equal(store.search('juniper')[0].evidenceId, record.id);
    assert.equal(store.list().length, 1);
    assert.throws(() => store.search('', { limit: 10 }), /INVALID_SEARCH/);
    assert.throws(() => store.search('juniper', { limit: 0 }), /INVALID_SEARCH/);
  } finally { store.close(); rmSync(dir, { recursive: true }); }
});

test('named pinned collections retain immutable evidence identities and export offline after restart', () => {
  const dir = mkdtempSync(join(tmpdir(), 'siftwing-collection-'));
  let store: any = createEvidenceStore(dir);
  try {
    const first = store.acquire({ sourceUrl: 'https://example.org/agenda', bytes: Buffer.from('agenda'), text: 'Proposed vote', completeness: 'full' });
    const second = store.acquire({ sourceUrl: 'https://example.org/minutes', bytes: Buffer.from('minutes'), text: 'Recorded vote', completeness: 'full' });
    assert.equal(typeof store.createCollection, 'function', 'named collections are supported');
    const collection = store.createCollection({ name: 'Council records', evidenceIds: [first.id], pinned: true });
    assert.throws(() => store.addToCollection(collection.id, ['missing']), /EVIDENCE_NOT_FOUND/);
    assert.deepEqual(store.getCollection(collection.id).evidenceIds, [first.id], 'failed updates remain atomic');
    store.addToCollection(collection.id, [second.id, first.id]);
    store.close(); store = createEvidenceStore(dir);
    const retained = store.getCollection(collection.id);
    assert.equal(retained.pinned, true);
    assert.deepEqual(retained.evidenceIds, [first.id, second.id]);
    assert.equal(store.listCollections().length, 1);
    const packet = store.exportCollection(collection.id, 'json');
    assert.equal(packet.sources[1].textHash, second.textHash);
    assert.equal(packet.sources[1].text, 'Recorded vote');
    assert.match(store.exportCollection(collection.id, 'markdown'), /Recorded vote/);
    assert.match(store.exportCollection(collection.id, 'markdown'), /UNTRUSTED_EVIDENCE/);
    assert.equal(store.search('Recorded', { collectionId: collection.id }).length, 1);
    store.pinCollection(collection.id, false);
    assert.equal(store.getCollection(collection.id).pinned, false);
    assert.throws(() => store.exportCollection(collection.id, 'html'), /INVALID_EXPORT/);
  } finally { store.close(); rmSync(dir, { recursive: true }); }
});

test('retained search locates passages using original Unicode character offsets', () => {
  const dir = mkdtempSync(join(tmpdir(), 'siftwing-unicode-search-'));
  const store = createEvidenceStore(dir);
  try {
    const text = 'İ '.repeat(5000) + 'The juniper decision is recorded here.';
    store.acquire({ sourceUrl: 'https://example.org/unicode', bytes: Buffer.from(text), text, completeness: 'full' });
    const hit = store.search('juniper')[0];
    assert.ok(hit.text.includes('juniper'), 'search window must contain the matched original passage');
    assert.equal(hit.text, text.slice(hit.start, hit.end));
  } finally { store.close(); rmSync(dir, { recursive: true }); }
});
