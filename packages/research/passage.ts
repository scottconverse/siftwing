// Adapted from Wagalo 3e69fe8; Copyright (C) 2026; AGPL-3.0-or-later.
import { loadSnapshot } from "./store.ts";
import { splitIntoPassages } from "./paragraphs.ts";
import { tokenize } from "./vendor/wigolo/lexical-alignment.ts";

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

function terms(value: string) { return [...new Set(tokenize(value))]; }

export function requestedRequiredActions(query:string){
 return [...query.matchAll(/\b(?:must|required to|need to|have to)\s+([a-z]+)(?:\s+(?:a|an|the))?\s+([a-z]+)/gi)].map(m=>[m[1].toLowerCase(),m[2].toLowerCase()]);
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
  const requestedActions=requestedRequiredActions(query);
  // Some HTML converters retain an empty heading marker followed by its label.
  // Respect the publisher's sibling sections before ranking local windows.
  const sections=[...body.matchAll(/^(#{1,6})[ \t]*([^\n]*)\n/gm)].map(m=>{
    const tail=m[2].trim();const label=tail||body.slice(m.index!+m[0].length).match(/^\s*([^\n]+)\n/)?.[1]?.trim()||'';
    const tokens=terms(label.replace(/[*_`]/g,''));return{start:m.index!,level:m[1].length,label,tokens};
  });
  const compact=sections.filter(h=>h.tokens.length>0&&h.tokens.length<=3&&!/^(?:information|requirements?|overview|documentation|contents|summary|introduction|details|rules|faq|questions)$/i.test(h.label));
  const scoped=compact.filter(h=>h.tokens.every(t=>queryTerms.includes(t))&&compact.some(other=>other.level===h.level&&!other.tokens.some(t=>h.tokens.includes(t))));
  const sectionBonus=(start:number)=>scoped.some(h=>start>=h.start&&start<(sections.find(next=>next.start>h.start&&next.level<=h.level)?.start??body.length))?50:0;
  const paragraphs = splitIntoPassages(body);
  // Keep bounded, complete inline links together without changing source offsets.
  // Long or nested Markdown is left to the existing fixed-size chunk behavior.
  const links = [...body.matchAll(/!?\[(?:\\.|[^\[\]\\]){0,2000}\]\((?:\\.|[^)\\\s]){1,2000}\)/g)]
    .map((match) => ({ start: match.index!, end: match.index! + match[0].length }))
    .filter((link) => link.end - link.start <= chunkChars);
  const chunks: EvidencePassage[] = [];
  const actionContentKeys=new Map<EvidencePassage,string>(),coveredActionContent=new Set<string>();
  // A requested required action can be answered in a paragraph beneath an
  // unexpected heading. Keep the whole conditional paragraph, not just the
  // familiar eligibility list that happens to repeat the question's nouns.
  for(const p of paragraphs){
    if(p.text.length>800)continue; // longer lists already have section/window candidates
    const visible=p.text.replace(/\[([^\]]*)\]\([^)]*\)/g,'$1').toLowerCase();
    if(!requestedActions.some(action=>action.every(term=>visible.includes(term)))||!/\b(?:must|need to|required|have to|will need)\b/i.test(visible))continue;
    const matchedTerms=queryTerms.filter(term=>visible.includes(term));
    if(matchedTerms.length<2)continue;
    const candidate={start:p.charStart,end:p.charEnd,page:pageAt(p.charStart,p.charEnd,pageReferences),text:p.text,matchedTerms,score:matchedTerms.length*5+55};
    // Distinct conditions can require the same action. Deduplicate repeated
    // source wording, never all applicants sharing an action such as an office visit.
    chunks.push(candidate);actionContentKeys.set(candidate,visible.replace(/[\u200b-\u200d\ufeff]/g,'').replace(/\s+/g,' ').trim());
  }
  // Reuse exact paragraph boundaries for complete heading/checklist sections.
  // Fixed windows can rank a heading but cut off the answers immediately below
  // it, while overlapping copies of an earlier list consume the source budget.
  const headings=[...body.matchAll(/^(?:#{1,6}[^\n]+|\*\*[^\n]{3,240}\*\*)[ \t]*$/gm)];
  for(let index=0;index<headings.length;index++){
    const heading=headings[index],start=heading.index!,rawEnd=headings[index+1]?.index??body.length;
    const text=body.slice(start,rawEnd).trimEnd(),headingText=heading[0].replace(/\[[^\]]*\]\([^)]*\)/g,' ').toLowerCase();
    const headingTerms=queryTerms.filter(term=>headingText.includes(term));
    // A generic one-word heading (for example "requirements") must not
    // promote unrelated receipt boilerplate above a specific answer section.
    if(headingTerms.length<2||text.length<80||text.length>2000)continue;
    const visible=text.replace(/\[([^\]]*)\]\([^)]*\)/g,'$1').toLowerCase();
    const matchedTerms=queryTerms.filter(term=>visible.includes(term));
    const linkCount=(text.match(/\[[^\]]*\]\([^)]*\)/g)??[]).length;
    const procedure=/^(?:to|how to)\b.*\b(?:need|required|must|steps)\b/i.test(headingText.replace(/^[#*\s]+/,''))?80:0;
    const score=matchedTerms.length*5+headingTerms.length*8+50+procedure-Math.min(30,linkCount*8);
    if(score>0)chunks.push({start,end:start+text.length,page:pageAt(start,start+text.length,pageReferences),text,matchedTerms,score});
  }
  for (let start = 0; start < body.length; start += chunkChars - overlap) {
    const rawEnd = Math.min(body.length, start + chunkChars);
    const nextBreak = rawEnd < body.length ? body.lastIndexOf("\n", rawEnd) : rawEnd;
    let end = nextBreak > start + chunkChars / 2 ? nextBreak : rawEnd;
    let chunkStart = start;
    const openingLink = links.find((link) => link.start < start && start < link.end);
    if (openingLink && start - openingLink.start <= overlap) chunkStart = openingLink.start;
    const closingLink = links.find((link) => link.start < end && end < link.end);
    if (closingLink && closingLink.end - end <= overlap) end = closingLink.end;
    const raw = body.slice(chunkStart, end);
    const text = raw.trim();
    const passageStart = chunkStart + raw.length - raw.trimStart().length;
    if (!text) continue;
    // Score visible wording rather than repeated URLs and fragment identifiers.
    // Retained text, offsets and exact-quote proof stay unchanged.
    const lower = text.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").toLowerCase();
    const matchedTerms = queryTerms.filter((term) => lower.includes(term));
    const phraseBonus = [
      /\b(?:case|docket)\s*(?:no\.?|number|#)?\s*[:#]?\s*[a-z0-9:-]+/i,
      /\b(?:final order|final judgment|consent decree|settlement approved)\b/i,
      /\b(?:version|release|commit|effective|filed|entered|ordered|restitution|penalty|remedy|limitation)\b/i,
      /\b(?:\d+(?:\.\d+){1,3}|[a-f0-9]{7,40}|\$[\d,.]+)\b/i,
    ].filter((pattern) => pattern.test(text)).length;
    const density = matchedTerms.reduce((sum, term) => sum + Math.min(3, lower.split(term).length - 1), 0);
    // Attachment indexes repeat the subject in labels and URLs but are not
    // substitutes for the surrounding substantive explanation or schedule.
    // Rank visible narrative without altering retained text or exact offsets.
    const linkCount = (text.match(/\[[^\]]*\]\([^)]*\)/g) ?? []).length;
    const decisionContext = /\b(?:decid\w*|decision\w*|adopt\w*|approv\w*|vot\w*)\b/i.test(query)
      && /\b(?:adopt\w*|appropriat\w*|readings?|schedul\w*|propos\w*|approv\w*|vot\w*|reject\w*|pending)\b/i.test(lower)
      && matchedTerms.length > 0 ? 10 : 0;
    const score = matchedTerms.length * 5 + density + phraseBonus * 2 + decisionContext - Math.min(30,linkCount * 8);
    if (score > 0)
      chunks.push({ start: passageStart, end: passageStart + text.length, page: pageAt(passageStart, end, pageReferences), score, matchedTerms, text });
    if (end >= body.length) break;
  }
  const selected: EvidencePassage[] = [];
  const consumed = new Set<EvidencePassage>();
  const covered = new Set<string>();
  let used = 0;
  while (selected.length < maxPassages) {
    const candidate = chunks
      .filter((chunk) => !consumed.has(chunk)&&!coveredActionContent.has(actionContentKeys.get(chunk)??''))
      .map((chunk) => ({
        chunk,
        adjusted: chunk.score + sectionBonus(chunk.start) + chunk.matchedTerms.filter((term) => !covered.has(term)).length * 7
          - Math.max(0,...selected.map(p=>Math.max(0,Math.min(p.end,chunk.end)-Math.max(p.start,chunk.start))/Math.min(p.text.length,chunk.text.length)))*chunk.score,
      }))
      .filter(({ chunk }) => used === 0 || chunk.text.length <= maxChars - used || maxChars - used >= 180)
      .sort((left, right) => right.adjusted - left.adjusted || left.chunk.start - right.chunk.start)[0]?.chunk;
    if (!candidate) break;
    consumed.add(candidate);
    const remaining = maxChars - used - (selected.length ? 2 : 0);
    if (remaining < 180) break;
    let clippedEnd = Math.min(candidate.end, candidate.start + remaining);
    const clippedLink = links.find((link) => link.start < clippedEnd && clippedEnd < link.end);
    // A link that cannot fit is omitted, rather than presenting its label as an
    // acquired destination. Never extend past the remaining character budget.
    if (clippedLink) clippedEnd = Math.max(candidate.start, clippedLink.start);
    const clipped = body.slice(candidate.start, clippedEnd).trimEnd();
    if (!clipped || (clippedLink && clipped.length < 180)) continue;
    selected.push({ ...candidate, end: candidate.start + clipped.length, text: clipped });
    const actionContentKey=actionContentKeys.get(candidate);if(actionContentKey)coveredActionContent.add(actionContentKey);
    for (const term of candidate.matchedTerms) covered.add(term);
    used += clipped.length + (selected.length > 1 ? 2 : 0);
  }
  // Preserve Wagalo's original window ranking. Repair only the selected
  // context using Wigolo's exact paragraph offsets and remaining character budget.
  let retainedChars = selected.reduce((sum, passage) => sum + passage.text.length, Math.max(0, selected.length - 1) * 2);
  for (let index = 0; index < selected.length; index++) {
    const passage = selected[index];
    const intersecting = paragraphs.filter(paragraph => paragraph.charStart < passage.end && paragraph.charEnd > passage.start);
    let start = Math.min(passage.start, ...intersecting.map(paragraph => paragraph.charStart));
    let end = Math.max(passage.end, ...intersecting.map(paragraph => paragraph.charEnd));
    const openingLink = links.find(link => link.start < start && start < link.end);
    const closingLink = links.find(link => link.start < end && end < link.end);
    if (openingLink) start = openingLink.start;
    if (closingLink) end = closingLink.end;
    const expandedChars = end - start;
    if (expandedChars > 2_000 || retainedChars - passage.text.length + expandedChars > maxChars) continue;
    if (selected.some((other, otherIndex) => otherIndex !== index && other.start === start && other.end === end)) continue;
    const text = body.slice(start, end);
    if (start === passage.start && end === passage.end) continue;
    selected[index] = { ...passage, start, end, text, page: pageAt(start, end, pageReferences) };
    retainedChars += text.length - passage.text.length;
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

