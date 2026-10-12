// Reused from Wigolo da59eee72ee5e6c6a79a290e9c0f6d3720588711
// src/search/highlights.ts splitIntoPassages; AGPL-3.0-only.
// Adapter retains all nonempty bounded blocks; oversized blocks use the selector fallback.
const MAX_PASSAGE_LENGTH = 2_000;
export interface Passage { text: string; charStart: number; charEnd: number; }
function shouldKeep(trimmed: string): boolean { return trimmed.length > 0 && trimmed.length <= MAX_PASSAGE_LENGTH; }

export function splitIntoPassages(markdown: string): Passage[] {
  if (!markdown) return [];
  const out: Passage[] = [];
  const re = /\n\n+/g;
  let blockStart = 0;
  let m: RegExpExecArray | null;
  const consider = (rawStart: number, rawEnd: number) => {
    // raw block is markdown.slice(rawStart, rawEnd); compute trimmed range.
    const raw = markdown.slice(rawStart, rawEnd);
    if (!raw) return;
    let leading = 0;
    while (leading < raw.length && /\s/.test(raw[leading])) leading++;
    let trailing = raw.length;
    while (trailing > leading && /\s/.test(raw[trailing - 1])) trailing--;
    if (trailing <= leading) return;
    const trimmedStart = rawStart + leading;
    const trimmedEnd = rawStart + trailing;
    const trimmed = markdown.slice(trimmedStart, trimmedEnd);
    if (!shouldKeep(trimmed)) return;
    const text = trimmed.length > MAX_PASSAGE_LENGTH ? trimmed.slice(0, MAX_PASSAGE_LENGTH) : trimmed;
    const charEnd = trimmedStart + text.length;
    out.push({ text, charStart: trimmedStart, charEnd });
  };
  while ((m = re.exec(markdown)) !== null) {
    consider(blockStart, m.index);
    blockStart = m.index + m[0].length;
  }
  consider(blockStart, markdown.length);
  return out;
}

