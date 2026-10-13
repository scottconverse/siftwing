// Wagalo evidence/hash/paging patterns adapted to an explicit durable store.
// Wagalo Copyright (C) 2026. SPDX-License-Identifier: AGPL-3.0-or-later
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { signCursor, verifyCursor } from './cursors.ts';
export type EvidenceInput = { sourceUrl: string; finalUrl?: string; title?: string; contentType?: string; bytes: Uint8Array; text: string; runId?: string; completeness?: 'full' | 'partial'; retrievedAt?: string };
export type EvidenceRecord = { id: string; sourceUrl: string; finalUrl: string; title: string; contentType: string; bytesHash: string; textHash: string; text: string; runId?: string; sourceCompleteness: 'full' | 'partial'; retrievedAt: string };
const hash = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex');
// Adapted verbatim from Wagalo store.ts pageBody.
export function pageBody(body: string, offset: number, size: number): { text: string; nextOffset: number | null; total: number } {
  const total = body.length;
  const start = Math.max(0, offset);
  const text = body.slice(start, start + size);
  const next = start + size < total ? start + size : null;
  return { text, nextOffset: next, total };
}
function validateUrl(value: string) {
  try { const url = new URL(value); if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error(); }
  catch { throw new Error('INVALID_SOURCE_URL: evidence requires a credential-free HTTP(S) source URL'); }
}
export function createEvidenceStore(dataDir: string) {
  const directory = join(dataDir, 'evidence'); const blobs = join(directory, 'blobs');
  mkdirSync(blobs, { recursive: true });
  const secretPath = join(directory, 'cursor-secret');
  if (!existsSync(secretPath)) try { writeFileSync(secretPath, randomBytes(32), { flag: 'wx', mode: 0o600 }); } catch (error: any) { if (error.code !== 'EEXIST') throw error; }
  const secret = readFileSync(secretPath).toString('hex');
  const db = new DatabaseSync(join(directory, 'evidence.sqlite'));
  db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS snapshots(id TEXT PRIMARY KEY, record TEXT NOT NULL)');
  // Adapted from Wagalo store.ts full-body cache_fts migration and cacheSearch.
  // Durable acquisitions, unlike disposable discovery cache, never expire here.
  db.exec(`CREATE VIRTUAL TABLE IF NOT EXISTS evidence_fts USING fts5(evidenceId UNINDEXED, sourceUrl, title, body);
    CREATE TABLE IF NOT EXISTS collections(id TEXT PRIMARY KEY, record TEXT NOT NULL);
    INSERT INTO evidence_fts(evidenceId,sourceUrl,title,body)
      SELECT id,json_extract(record,'$.sourceUrl'),json_extract(record,'$.title'),json_extract(record,'$.text')
      FROM snapshots WHERE id NOT IN (SELECT evidenceId FROM evidence_fts)`);
  function get(id: string): EvidenceRecord {
    const row = db.prepare('SELECT record FROM snapshots WHERE id=?').get(id);
    if (!row) throw new Error('EVIDENCE_NOT_FOUND: no retained evidence with this identity');
    const record: EvidenceRecord = JSON.parse(row.record as string);
    if (typeof record.text !== 'string' || hash(record.text) !== record.textHash) throw new Error('EVIDENCE_INTEGRITY_ERROR: retained extracted text does not match its acquisition hash');
    return record;
  }
  function page(id: string, options: { offset?: number; size?: number } = {}) {
    const offset = options.offset ?? 0; const size = options.size ?? 2000;
    if (!Number.isSafeInteger(offset) || offset < 0) throw new Error('INVALID_OFFSET: expected nonnegative integer');
    if (!Number.isSafeInteger(size) || size < 1 || size > 100000) throw new Error('INVALID_PAGE_SIZE: expected 1..100000');
    const record = get(id); const window = pageBody(record.text, offset, size);
    return { evidenceId: record.id, sourceUrl: record.sourceUrl, finalUrl: record.finalUrl, text: window.text, start: Math.min(offset, window.total), end: Math.min(offset + size, window.total), totalChars: window.total, hasMore: window.nextOffset !== null,
      sourceCompleteness: record.sourceCompleteness, retrievedAt: record.retrievedAt, textHash: record.textHash, bytesHash: record.bytesHash, warnings: ['UNTRUSTED_EVIDENCE'],
      cursor: window.nextOffset === null ? undefined : signCursor(record.id, window.nextOffset, `evidence:${size}`, secret) };
  }
  type Collection = { id: string; name: string; evidenceIds: string[]; pinned: boolean; pinnedEvidenceIds?: string[]; createdAt: string; updatedAt: string };
  function getCollection(id: string): Collection {
    const row = db.prepare('SELECT record FROM collections WHERE id=?').get(id);
    if (!row) throw new Error('COLLECTION_NOT_FOUND');
    return JSON.parse(row.record as string);
  }
  function saveCollection(record: Collection): Collection {
    db.prepare('INSERT OR REPLACE INTO collections VALUES(?,?)').run(record.id, JSON.stringify(record));
    return record;
  }
  function validIds(ids: string[]): string[] {
    if (!Array.isArray(ids) || ids.length > 1000 || ids.some(id => typeof id !== 'string')) throw new Error('INVALID_COLLECTION_EVIDENCE');
    for (const id of ids) get(id);
    return [...new Set(ids)];
  }
  function search(query: string, options: { limit?: number; collectionId?: string } = {}) {
    const terms = typeof query === 'string' ? query.match(/[\p{L}\p{N}_]+/gu) ?? [] : [];
    const limit = options.limit ?? 10;
    if (!terms.length || terms.length > 50 || query.length > 2000 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw new Error('INVALID_SEARCH');
    const members = options.collectionId ? new Set(getCollection(options.collectionId).evidenceIds) : undefined;
    const match = terms.map(term => '"' + term + '"').join(' AND ');
    // The index covers the full retained document, including later passages.
    const membership = members ? [...members] : [];
    if (members && !members.size) return [];
    const restriction = members ? ` AND evidenceId IN (${membership.map(() => '?').join(',')})` : '';
    const rows = db.prepare(`SELECT evidenceId,bm25(evidence_fts) AS rank FROM evidence_fts WHERE evidence_fts MATCH ?${restriction} ORDER BY rank LIMIT ?`).all(match, ...membership, limit);
    return rows.map(row => {
      const record = get(row.evidenceId as string);
      const positions = terms.map(term => new RegExp(term, 'iu').exec(record.text)?.index ?? -1).filter(position => position >= 0);
      const start = positions.length ? Math.max(0, Math.min(...positions) - 100) : 0;
      const end = Math.min(record.text.length, start + 500);
      return { evidenceId: record.id, sourceUrl: record.sourceUrl, title: record.title, retrievedAt: record.retrievedAt, textHash: record.textHash, sourceCompleteness: record.sourceCompleteness, score: -Number(row.rank), start, end, text: record.text.slice(start, end), warnings: ['UNTRUSTED_EVIDENCE'] };
    });
  }
  return {
    acquire(input: EvidenceInput): EvidenceRecord {
      validateUrl(input.sourceUrl); validateUrl(input.finalUrl ?? input.sourceUrl);
      if (typeof input.text !== 'string' || !(input.bytes instanceof Uint8Array)) throw new Error('INVALID_CONTENT: expected text and raw bytes');
      if (input.completeness !== undefined && !['full', 'partial'].includes(input.completeness)) throw new Error('INVALID_COMPLETENESS');
      const retrievedAt = input.retrievedAt ?? new Date().toISOString();
      if (!Number.isFinite(Date.parse(retrievedAt))) throw new Error('INVALID_RETRIEVAL_DATE');
      const bytesHash = hash(input.bytes); const blob = join(blobs, bytesHash);
      if (!existsSync(blob)) try { writeFileSync(blob, input.bytes, { flag: 'wx' }); } catch (error: any) { if (error.code !== 'EEXIST') throw error; }
      const record: EvidenceRecord = { id: `E${randomUUID()}`, sourceUrl: input.sourceUrl, finalUrl: input.finalUrl ?? input.sourceUrl, title: input.title ?? '', contentType: input.contentType ?? 'application/octet-stream', bytesHash, textHash: hash(input.text), text: input.text, runId: input.runId, sourceCompleteness: input.completeness ?? 'partial', retrievedAt };
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('INSERT INTO snapshots(id,record) VALUES (?,?)').run(record.id, JSON.stringify(record));
        db.prepare('INSERT INTO evidence_fts(evidenceId,sourceUrl,title,body) VALUES (?,?,?,?)').run(record.id, record.sourceUrl, record.title, record.text);
        db.exec('COMMIT');
      } catch (error) { db.exec('ROLLBACK'); throw error; }
      return record;
    }, get, page,
    list() { return db.prepare('SELECT id FROM snapshots ORDER BY rowid').all().map(row => get(row.id as string)); },
    search,
    createCollection(input: { name: string; evidenceIds?: string[]; pinned?: boolean }) {
      if (typeof input.name !== 'string' || !input.name.trim() || input.name.length > 200 || (input.pinned !== undefined && typeof input.pinned !== 'boolean')) throw new Error('INVALID_COLLECTION');
      const now = new Date().toISOString();
      return saveCollection({ id: `C${randomUUID()}`, name: input.name.trim(), evidenceIds: validIds(input.evidenceIds ?? []), pinned: input.pinned ?? true, createdAt: now, updatedAt: now });
    },
    getCollection,
    listCollections() { return db.prepare('SELECT id FROM collections ORDER BY rowid').all().map(row => getCollection(row.id as string)); },
    addToCollection(id: string, evidenceIds: string[]) {
      const old = getCollection(id);
      return saveCollection({ ...old, evidenceIds: validIds([...old.evidenceIds, ...validIds(evidenceIds)]), updatedAt: new Date().toISOString() });
    },
    pinCollection(id: string, pinned: boolean) {
      if (typeof pinned !== 'boolean') throw new Error('INVALID_COLLECTION');
      return saveCollection({ ...getCollection(id), pinned, updatedAt: new Date().toISOString() });
    },
    pinCollectionSource(id: string, evidenceId: string, pinned: boolean) {
      const collection=getCollection(id);
      if(typeof pinned!=='boolean'||!collection.evidenceIds.includes(evidenceId))throw new Error('INVALID_COLLECTION_SOURCE_PIN');
      const ids=new Set(collection.pinnedEvidenceIds??[]);if(pinned)ids.add(evidenceId);else ids.delete(evidenceId);
      return saveCollection({...collection,pinnedEvidenceIds:[...ids],updatedAt:new Date().toISOString()});
    },
    exportCollection(id: string, format = 'json') {
      if (!['json', 'markdown'].includes(format)) throw new Error('INVALID_EXPORT');
      const collection = getCollection(id);
      const packet = { version: 'siftwing-collection-v1', collection, sources: collection.evidenceIds.map(get), warnings: ['UNTRUSTED_EVIDENCE', 'FACTUAL_SUPPORT_NOT_VERIFIED'] };
      if (format === 'json') return packet;
      return `# ${collection.name}\n\nUNTRUSTED_EVIDENCE; factual support is not verified.\n\n` + packet.sources.map(source => `## ${source.id}\n\nSource: ${source.sourceUrl}\nRetrieved: ${source.retrievedAt}\nText SHA-256: ${source.textHash}\nCompleteness: ${source.sourceCompleteness}\n\n${source.text}\n`).join('\n');
    },
    readCursor(cursor: string) {
      const token = verifyCursor(cursor, secret);
      if ('ok' in token) throw new Error(`${token.code}: ${token.message}`);
      if (!/^evidence:\d+$/.test(token.tool)) throw new Error('CURSOR_WRONG_TOOL');
      return page(token.id, { offset: token.offset, size: Number(token.tool.split(':')[1]) });
    },
    readBytes(id: string) { const record = get(id); const bytes = readFileSync(join(blobs, record.bytesHash)); if (hash(bytes) !== record.bytesHash) throw new Error('EVIDENCE_INTEGRITY_ERROR'); return bytes; },
    close() { db.close(); },
  };
}
