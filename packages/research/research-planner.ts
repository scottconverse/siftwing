// Adapted from Wagalo 3e69fe8; Copyright (C) 2026; AGPL-3.0-or-later.
import {
  detectJurisdictions,
  sourceTargets,
  type ResearchSourceType,
  type SourceRegistry,
} from "./source-registry.ts";
import { asksForGovernmentPolicyAuthority, researchQuery } from "./requirements.ts";

export type ResearchTrackKind = "authority" | "enforcement" | "disposition" | "docket" | "evidence";
export type ResearchTrack = {
  id: string;
  requirementIndex: number;
  requirement: string;
  kind: ResearchTrackKind;
  query: string;
  sourceTypes: ResearchSourceType[];
  searchReservation: number;
  fetchReservation: number;
};

export type LegalAnchor = { kind: "docket" | "document" | "statute" | "case"; value: string };

const LEGAL = /\b(?:law|statute|regulation|court|docket|case|complaint|order|judgment|settlement|enforc\w*|attorney general|agency)\b/i;

function compactTerms(value: string) {
  return value.replace(/\s+/g, " ").trim().slice(0, 150);
}

function trackQuery(
  question: string,
  requirement: string,
  kind: ResearchTrackKind,
  registry?: SourceRegistry,
  mode: 'generic' | 'legal' = 'generic',
) {
  // Reuse Wagalo's requirement-first term compaction and deduplication. Keeping
  // question context after the explicit requirement prevents a long preamble
  // from consuming the query before the requested subject appears.
  if (mode === 'generic') {
    // Default requirements may be the whole question: the upstream ten-term
    // allowance then erases later subjects even when they fit the char bound.
    const wholeQuestion = requirement.replace(/\s+/g, ' ').trim() === question.replace(/\s+/g, ' ').trim();
    const needsPolicyContext = asksForGovernmentPolicyAuthority(`${question} ${requirement}`);
    return compactTerms(researchQuery(question, `${requirement} ${question}`, 0, wholeQuestion || needsPolicyContext ? 64 : 10));
  }
  const text = `${question} ${requirement}`;
  const types: Record<ResearchTrackKind, ResearchSourceType[]> = {
    authority: ["statute", "regulation"],
    enforcement: ["enforcement", "agency"],
    disposition: ["court", "enforcement"],
    docket: ["docket", "court"],
    evidence: ["secondary", "community", "code", "paper"],
  };
  const targets = sourceTargets(text, types[kind], registry);
  const site = targets[0]?.domains[0];
  const angle: Record<ResearchTrackKind, string> = {
    authority: "statute law effective date",
    enforcement: "enforcement complaint investigation agency",
    disposition: "final order judgment settlement remedy",
    docket: "docket case complaint order",
    evidence: "evidence report source",
  };
  const jurisdiction = detectJurisdictions(text, registry)[0]?.jurisdiction;
  return compactTerms(`${question} ${jurisdiction ?? ""} ${requirement} ${angle[kind]} ${site ? `site:${site}` : ""}`);
}

export function buildResearchPlan(
  question: string,
  requirements: string[],
  budgets: { maxSearches: number; maxFetches: number },
  registry?: SourceRegistry,
  mode: 'generic' | 'legal' = 'generic',
) {
  const kindsByRequirement = requirements.map((requirement) =>
    mode === 'legal' && LEGAL.test(`${question} ${requirement}`)
      ? (["authority", "enforcement", "disposition", "docket"] as ResearchTrackKind[])
      : (["evidence"] as ResearchTrackKind[]),
  );
  const count = Math.max(1, kindsByRequirement.reduce((sum, kinds) => sum + kinds.length, 0));
  const searchReservation = budgets.maxSearches >= count ? 1 : 0;
  const fetchReservation = budgets.maxFetches >= count ? 1 : 0;
  const tracks: ResearchTrack[] = kindsByRequirement.flatMap((kinds, requirementIndex) =>
    kinds.map((kind) => ({
      id: `r${requirementIndex + 1}-${kind}`,
      requirementIndex,
      requirement: requirements[requirementIndex]!,
      kind,
      query: trackQuery(question, requirements[requirementIndex]!, kind, registry, mode),
      sourceTypes:
        kind === "authority" ? ["statute", "regulation"]
        : kind === "enforcement" ? ["enforcement", "agency"]
        : kind === "disposition" ? ["court", "enforcement"]
        : kind === "docket" ? ["docket", "court"]
        : ["secondary", "community", "code", "paper"],
      searchReservation,
      fetchReservation,
    })),
  );
  return { question, requirements, tracks, budgets };
}

export function extractLegalAnchors(text: string): LegalAnchor[] {
  const anchors: LegalAnchor[] = [];
  const add = (kind: LegalAnchor["kind"], value: string) => {
    const cleaned = value.trim().replace(/[.,;:]+$/, "");
    if (cleaned && !anchors.some((anchor) => anchor.kind === kind && anchor.value === cleaned))
      anchors.push({ kind, value: cleaned });
  };
  for (const match of text.matchAll(/\b(?:case|docket)(?:\s+(?:no\.?|number))?\s*[:#]?\s*([A-Z0-9][A-Z0-9:-]{5,})\b/gi)) add("docket", match[1]!);
  for (const match of text.matchAll(/\bDocument\s*(?:No\.?|#|Number)?\s*(\d{1,6})\b/gi)) add("document", match[1]!);
  for (const match of text.matchAll(/\b((?:(?:Colo|Minn|Mass|Cal|N\.Y|Or)\.?(?:\s+Rev\.?)?\s+Stat(?:utes?)?\.?|[A-Z][A-Za-z. ]{1,30}\s+(?:Code|Statutes?))\s*(?:§|sec(?:tion)?\.?)?\s*[\w.-]+(?:\([\w-]+\))*)/g)) add("statute", match[1]!);
  for (const match of text.matchAll(/\b([A-Z][\w.&'-]+(?:\s+[A-Z][\w.&'-]+){0,4}\s+v\.\s+[A-Z][\w.&'-]+(?:\s+[A-Z][\w.&'-]+){0,4})\b/g)) add("case", match[1]!);
  return anchors.slice(0, 24);
}

export function anchorQueries(anchors: LegalAnchor[], text: string, registry?: SourceRegistry) {
  const jurisdictions = detectJurisdictions(text, registry);
  return anchors.flatMap((anchor) => {
    const types: ResearchSourceType[] = anchor.kind === "statute" ? ["statute"] : ["docket", "court"];
    const domains = jurisdictions.flatMap((jurisdiction) => jurisdiction.sources.filter((source) => types.includes(source.sourceType)).flatMap((source) => source.domains));
    return [...new Set(domains)].slice(0, 2).map((domain) => compactTerms(`"${anchor.value}" site:${domain}`));
  });
}

export function classifySourceAuthority(url: string, text: string) {
  let host = "";
  let path = "";
  try { const parsed = new URL(url); host = parsed.hostname.toLowerCase(); path = parsed.pathname.toLowerCase(); } catch { /* classified as unknown */ }
  const primary = host.endsWith(".gov") || /(?:^|\.)(?:courts?|judiciary|legislature)\./.test(host) || /courtlistener\.com$/.test(host);
  const sourceType: ResearchSourceType = /court|docket|case|filing/i.test(`${host} ${path} ${text.slice(0, 500)}`) ? "court" : /statute|legislature|\b§\b/i.test(`${path} ${text.slice(0, 1000)}`) ? "statute" : /enforc|attorney.general|settlement/i.test(`${path} ${text.slice(0, 1000)}`) ? "enforcement" : "secondary";
  const proceduralStatus = /\b(?:final judgment|final order|entered judgment|consent decree|case dismissed|settlement approved|ordered restitution)\b/i.test(text)
    ? "final"
    : /\b(?:complaint|petition|alleg(?:e|es|ed|ation)|relief requested|charges? filed)\b/i.test(text)
      ? "allegation"
      : /\b(?:proposed|pending|motion|hearing scheduled|investigation)\b/i.test(text)
        ? "pending"
        : "unknown";
  return { authority: primary ? ("primary" as const) : ("secondary" as const), sourceType, proceduralStatus };
}

export function extractDocumentRelations(text: string, baseUrl: string) {
  return [...text.matchAll(/\[([^\]]{1,160})\]\(([^)\s]+)\)/g)].flatMap((match) => {
    let parsed: URL;
    try { parsed = new URL(match[2]!.replaceAll("&amp;", "&"), baseUrl); if(!['http:','https:'].includes(parsed.protocol)||parsed.username||parsed.password)return []; } catch { return []; }
    const label = `${match[1]} ${parsed.pathname.replace(/[-_]/g, ' ')}`.toLowerCase();
    const relation = /complaint|petition/.test(label) ? "complaint" : /final.*(?:order|judgment)|(?:order|judgment).*final/.test(label) ? "final-order" : /settlement|consent.*(?:order|decree|agreement)/.test(label) ? "disposition" : /docket|case/.test(label) ? "docket" : /minutes/.test(label) ? "minutes" : /agenda/.test(label) ? "agenda" : /staff\s*report/.test(label) ? "staff-report" : /packet|attachment/.test(label) ? "packet" : /ordinance/.test(label) ? "ordinance" : /resolution/.test(label) ? "resolution" : "related";
    if (relation === "related") return [];
    return [{url:parsed.href,relation}];
  });
}

type MatterEvidence = { evidenceId: string; url: string; title: string; text: string };
export function clusterResearchMatters(
  items: MatterEvidence[],
  edges: { fromEvidenceId: string; toUrl: string; relation: string }[] = [],
) {
  const parent = items.map((_, index) => index);
  const root = (index: number): number => parent[index] === index ? index : (parent[index] = root(parent[index]!));
  const union = (left: number, right: number) => {
    const a = root(left); const b = root(right);
    if (a !== b) parent[b] = a;
  };
  const keyIndex = new Map<string, number>();
  items.forEach((item, index) => {
    const docket = extractLegalAnchors(`${item.title}\n${item.text}`).find((anchor) => anchor.kind === "docket")?.value.toLowerCase();
    if (!docket) return;
    const key = `docket:${docket}`;
    const prior = keyIndex.get(key);
    if (prior === undefined) keyIndex.set(key, index); else union(prior, index);
  });
  for (const edge of edges) {
    const from = items.findIndex((item) => item.evidenceId === edge.fromEvidenceId);
    const to = items.findIndex((item) => item.url === edge.toUrl);
    if (from >= 0 && to >= 0) union(from, to);
  }
  const groups = new Map<number, { key: string; evidenceIds: string[]; urls: string[] }>();
  items.forEach((item, index) => {
    const group = root(index);
    const docket = extractLegalAnchors(`${item.title}\n${item.text}`).find((anchor) => anchor.kind === "docket")?.value.toLowerCase();
    const key = docket ? `docket:${docket}` : `title:${item.title.toLowerCase().replace(/\W+/g, " ").trim()}`;
    const cluster = groups.get(group) ?? { key, evidenceIds: [], urls: [] };
    cluster.evidenceIds.push(item.evidenceId);
    cluster.urls.push(item.url);
    if (!groups.has(group)) groups.set(group, cluster);
  });
  return [...groups.values()];
}

export function fallbackQuery(query: string, reason: string, kind: ResearchTrackKind) {
  const base = query.replace(/\s+site:[^\s]+/gi, "").replace(/\s+(?:statute law effective date|enforcement complaint investigation agency|final order judgment settlement remedy|docket case complaint order|evidence report source)$/i, "").trim();
  if (/RATE|TIMEOUT|UNAVAILABLE|BLOCK/i.test(reason)) return compactTerms(`${base} ${kind === "docket" ? "site:courtlistener.com" : "official PDF"}`);
  if (/ZERO|NO_RESULTS|EMPTY/i.test(reason)) {
    const attempt = Number(reason.match(/(\d+)$/)?.[1] ?? 1);
    const angle = attempt % 3 === 2
      ? "filetype:pdf"
      : kind === "docket" ? "docket OR case" : kind === "disposition" ? "order OR judgment OR settlement" : `${kind} OR report`;
    return compactTerms(`${base} ${angle}`);
  }
  if (/QUERY|REJECT|SYNTAX/i.test(reason)) return compactTerms(`${base} ${kind === "authority" ? "statute law" : kind}`);
  return compactTerms(`${base} ${kind}`);
}

