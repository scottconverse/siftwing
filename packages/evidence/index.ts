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
      db.prepare('INSERT INTO snapshots(id,record) VALUES (?,?)').run(record.id, JSON.stringify(record)); return record;
    }, get, page,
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
