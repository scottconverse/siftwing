import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { createEvidenceStore } from '../packages/evidence/index.ts';
import { DatabaseSync } from 'node:sqlite';

test('evidence acquisition persists separate raw and extracted hashes and pages offline after restart', () => {
  const dir = mkdtempSync(join(tmpdir(), 'siftwing-evidence-'));
  let store = createEvidenceStore(dir);
  try {
    const bytes = Buffer.from('<p>Alpha beta gamma</p>');
    const record = store.acquire({ sourceUrl: 'https://example.org/source', finalUrl: 'https://example.org/final', bytes, text: 'Alpha beta gamma', runId: 'run-1', completeness: 'full' });
    assert.ok(record?.id, 'acquisition returns a retained evidence identity');
    assert.equal(record.bytesHash, createHash('sha256').update(bytes).digest('hex'));
    assert.notEqual(record.bytesHash, record.textHash);
    const first = store.page(record.id, { size: 6 });
    assert.equal(first.text, 'Alpha ');
    assert.equal(first.sourceCompleteness, 'full');
    assert.equal(first.hasMore, true);
    store.close();
    store = createEvidenceStore(dir);
    assert.equal(store.get(record.id).runId, 'run-1');
    assert.deepEqual(store.readBytes(record.id), bytes);
    assert.equal(store.readCursor(first.cursor).text, 'beta g');
    assert.throws(() => store.readCursor(first.cursor + 'forged'), /CURSOR_FORGED/);
    assert.throws(() => store.page(record.id, { offset: -1 }), /INVALID_OFFSET/);
    assert.throws(() => store.page('missing'), /EVIDENCE_NOT_FOUND/);
    assert.throws(() => store.acquire({ sourceUrl: 'javascript:alert(1)', bytes, text: '' }), /INVALID_SOURCE_URL/);
  } finally { store.close(); rmSync(dir, { recursive: true }); }
});
test('evidence get and page detect modified extracted text without matching stored hash', () => {
  const dir = mkdtempSync(join(tmpdir(), 'siftwing-text-integrity-'));
  const store = createEvidenceStore(dir);
  const db = new DatabaseSync(join(dir, 'evidence', 'evidence.sqlite'));
  try {
    const record = store.acquire({ sourceUrl: 'https://example.org', bytes: Buffer.from('raw'), text: 'original extraction', runId: 'original-run' });
    assert.equal(store.get(record.id).runId, 'original-run');
    db.prepare('UPDATE snapshots SET record=? WHERE id=?').run(JSON.stringify({ ...record, text: 'modified extraction' }), record.id);
    assert.throws(() => store.get(record.id), /EVIDENCE_INTEGRITY_ERROR/, 'get must reject altered extraction');
    assert.throws(() => store.page(record.id), /EVIDENCE_INTEGRITY_ERROR/, 'page must reject altered extraction');
  } finally { db.close(); store.close(); rmSync(dir, { recursive: true }); }
});
test('evidence rejects forged, expired, wrong-scope cursors and detects raw-byte corruption', async () => {
  const { signCursor } = await import('../packages/evidence/cursors.ts');
  const dir = mkdtempSync(join(tmpdir(), 'siftwing-evidence-security-'));
  const otherDir = mkdtempSync(join(tmpdir(), 'siftwing-evidence-other-'));
  const store = createEvidenceStore(dir); const other = createEvidenceStore(otherDir);
  try {
    const record = store.acquire({ sourceUrl: 'https://a.org', bytes: Buffer.from('original'), text: '12345', completeness: 'partial' });
    const page = store.page(record.id, { size: 1 });
    assert.throws(() => store.readCursor('malformed'), /CURSOR_MALFORMED/);
    assert.throws(() => other.readCursor(page.cursor!), /CURSOR_FORGED/);
    assert.throws(() => store.page(record.id, { size: 0 }), /INVALID_PAGE_SIZE/);
    const { readFileSync } = await import('node:fs');
    const secret = readFileSync(join(dir, 'evidence', 'cursor-secret')).toString('hex');
    assert.throws(() => store.readCursor(signCursor(record.id, 1, 'evidence:1', secret, -1)), /CURSOR_EXPIRED/);
    assert.throws(() => store.readCursor(signCursor(record.id, 1, 'web_search', secret)), /CURSOR_WRONG_TOOL/);
    writeFileSync(join(dir, 'evidence', 'blobs', record.bytesHash), 'corrupt');
    assert.throws(() => store.readBytes(record.id), /EVIDENCE_INTEGRITY_ERROR/);
    assert.equal(store.page(record.id).sourceCompleteness, 'partial');
    assert.equal(store.page(record.id, { offset: 100 }).text, '');
  } finally { store.close(); other.close(); rmSync(dir, { recursive: true }); rmSync(otherDir, { recursive: true }); }
});
