// Adapted from Wagalo 3e69fe8; Copyright (C) 2026; AGPL-3.0-or-later.
import { loadSnapshot } from "./store.ts";

export type PageReference = {
  page: number;
  offset: number;
  chars: number;
  method: string;
  confidence?: number;
};

export type EvidencePassage = {
  start: number;
  end: number;
  page?: number;
  score: number;
  matchedTerms: string[];
  text: string;
};

const STOP = new Set(["about", "after", "also", "and", "date", "find", "for", "from", "into", "its", "the", "their", "this", "what", "when", "where", "with"]);

function terms(value: string) {
  return [...new Set(value.toLowerCase().normalize("NFKC").match(/[a-z0-9][a-z0-9.:-]{2,}/g) ?? [])]
    .filter((term) => !STOP.has(term));
}

function pageAt(start: number, end: number, refs: PageReference[]) {
  const containing = refs.find((ref) =>
    (start >= ref.offset && start < ref.offset + ref.chars) ||
    (ref.offset >= start && ref.offset < end),
  );
  if (containing) return containing.page;
  return [...refs].reverse().find((ref) => ref.offset <= start)?.page;
}

export function selectPassages(
  body: string,
  query: string,
  pageReferences: PageReference[] = [],
  options: { maxPassages?: number; maxChars?: number; chunkChars?: number } = {},
): EvidencePassage[] {
  const maxPassages = Math.min(Math.max(options.maxPassages ?? 5, 1), 12);
  const maxChars = Math.min(Math.max(options.maxChars ?? 3_600, 300), 12_000);
  const chunkChars = Math.min(Math.max(options.chunkChars ?? 550, 400), 2_000);
  const overlap = Math.min(180, Math.floor(chunkChars / 4));
  const queryTerms = terms(query);
  const chunks: EvidencePassage[] = [];
  for (let start = 0; start < body.length; start += chunkChars - overlap) {
    const rawEnd = Math.min(body.length, start + chunkChars);
    const nextBreak = rawEnd < body.length ? body.lastIndexOf("\n", rawEnd) : rawEnd;
    const end = nextBreak > start + chunkChars / 2 ? nextBreak : rawEnd;
    const raw = body.slice(start, end);
    const text = raw.trim();
    const passageStart = start + raw.length - raw.trimStart().length;
    if (!text) continue;
    const lower = text.toLowerCase();
    const matchedTerms = queryTerms.filter((term) => lower.includes(term));
    const phraseBonus = [
      /\b(?:case|docket)\s*(?:no\.?|number|#)?\s*[:#]?\s*[a-z0-9:-]+/i,
      /\b(?:final order|final judgment|consent decree|settlement approved)\b/i,
      /\b(?:version|release|commit|effective|filed|entered|ordered|restitution|penalty|remedy|limitation)\b/i,
      /\b(?:\d+(?:\.\d+){1,3}|[a-f0-9]{7,40}|\$[\d,.]+)\b/i,
    ].filter((pattern) => pattern.test(text)).length;
    const density = matchedTerms.reduce((sum, term) => sum + Math.min(3, lower.split(term).length - 1), 0);
    const score = matchedTerms.length * 5 + density + phraseBonus * 2;
    if (score > 0)
      chunks.push({ start: passageStart, end: passageStart + text.length, page: pageAt(passageStart, end, pageReferences), score, matchedTerms, text });
    if (end >= body.length) break;
  }
  const selected: EvidencePassage[] = [];
  const covered = new Set<string>();
  let used = 0;
  while (selected.length < maxPassages) {
    const candidate = chunks
      .filter((chunk) => !selected.includes(chunk))
      .map((chunk) => ({
        chunk,
        adjusted: chunk.score + chunk.matchedTerms.filter((term) => !covered.has(term)).length * 7,
      }))
      .filter(({ chunk }) => used === 0 || chunk.text.length <= maxChars - used || maxChars - used >= 180)
      .sort((left, right) => right.adjusted - left.adjusted || left.chunk.start - right.chunk.start)[0]?.chunk;
    if (!candidate) break;
    const remaining = maxChars - used - (selected.length ? 2 : 0);
    if (remaining < 180) break;
    const clipped = candidate.text.slice(0, remaining);
    selected.push({ ...candidate, end: candidate.start + clipped.length, text: clipped });
    for (const term of candidate.matchedTerms) covered.add(term);
    used += clipped.length + (selected.length > 1 ? 2 : 0);
  }
  return selected;
}

export function selectEvidencePassages(
  evidenceId: string | undefined,
  query: string,
  fallbackText = "",
  options: { maxPassages?: number; maxChars?: number; chunkChars?: number } = {},
) {
  const snapshot = evidenceId ? loadSnapshot(evidenceId) : null;
  const body = snapshot?.kind === "page" ? snapshot.body : fallbackText;
  const pageReferences = snapshot?.kind === "page"
    ? (((snapshot.extra as { pageReferences?: PageReference[] } | undefined)?.pageReferences) ?? [])
    : [];
  return selectPassages(body, query, pageReferences, options);
}

export function passageText(passages: EvidencePassage[]) {
  return passages.map((passage) => `${passage.page ? `[Page ${passage.page}]\n` : ""}${passage.text}`).join("\n\n");
}

