// Adapted from Wagalo 3e69fe8; Copyright (C) 2026; AGPL-3.0-or-later.
import type { EvidenceItem } from "./types.ts";
import { tokenize } from './vendor/wigolo/lexical-alignment.ts';

const STOP = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "for",
  "from",
  "give",
  "in",
  "is",
  "it",
  "of",
  "on",
  "or",
  "that",
  "the",
  "this",
  "to",
  "two",
  "with",
]);
const GOVERNMENT_POLICY_TOPIC = /\b(?:government|state|federal|city|county|municipal|council|school board|agency|department|dmv|tax(?:es|ation)?|benefits?|license|licensing|licence|permits?|permit applications?)\b/i;
const GOVERNMENT_POLICY_ASK = /\b(?:requirements?|required|documents?|eligibility|eligible|qualif(?:y|ication|ications)|apply|application|renew(?:al|als?|ing)?|obtain|decid\w*|decisions?|adopt\w*|approv\w*|voted?|how (?:do|can|to))\b/i;
const SOFTWARE_LICENSING = /\b(?:software|code|library|libraries|package|packages|dependency|dependencies|repo(?:sitory)?|project|API|SDK|module|framework|plugin|tool|application programming interface|open[- ]source|license file|SPDX|GPL|MIT|Apache|BSD|proprietary code|source code)\b/i;
const PROCEDURAL =
  /^(?:do not|don't|never|cite|report contradictions|use\b|search\b|produce\b|write\b|work independently\b|total token\b|stop researching\b|secondary sources?\b|primary (?:government|court|docket|sources?|documents?)\b|distinguish\b)/i;
const QUERY_GENERIC = new Set([
  "identify",
  "exact",
  "upstream",
  "made",
  "reliable",
  "establish",
  "version",
  "limitations",
  "provide",
  "detailed",
  "information",
  "source",
  "sources",
  "primary",
  "independent",
  "requested",
  "every",
]);

export type RequirementEvidence = { evidenceId: string; url: string; text: string };

const STATE_DOMAINS: Record<string, string[]> = {
  Alabama: ["alabama.gov"],
  Alaska: ["alaska.gov"],
  Arizona: ["az.gov"],
  Arkansas: ["arkansas.gov"],
  California: ["ca.gov", "courts.ca.gov"],
  Colorado: ["co.gov", "coag.gov"],
  Connecticut: ["ct.gov"],
  Delaware: ["delaware.gov"],
  Florida: ["fl.gov"],
  Georgia: ["ga.gov"],
  Hawaii: ["hawaii.gov"],
  Idaho: ["idaho.gov"],
  Illinois: ["illinois.gov"],
  Indiana: ["in.gov"],
  Iowa: ["iowa.gov"],
  Kansas: ["ks.gov"],
  Kentucky: ["ky.gov"],
  Louisiana: ["louisiana.gov"],
  Maine: ["maine.gov"],
  Maryland: ["maryland.gov"],
  Massachusetts: ["mass.gov"],
  Michigan: ["michigan.gov"],
  Minnesota: ["mn.gov", "ag.state.mn.us"],
  Mississippi: ["ms.gov"],
  Missouri: ["mo.gov"],
  Montana: ["mt.gov"],
  Nebraska: ["nebraska.gov"],
  Nevada: ["nv.gov"],
  "New Hampshire": ["nh.gov"],
  "New Jersey": ["nj.gov"],
  "New Mexico": ["nm.gov"],
  "New York": ["ny.gov", "nycourts.gov"],
  "North Carolina": ["nc.gov"],
  "North Dakota": ["nd.gov"],
  Ohio: ["ohio.gov"],
  Oklahoma: ["ok.gov"],
  Oregon: ["oregon.gov"],
  Pennsylvania: ["pa.gov"],
  "Rhode Island": ["ri.gov"],
  "South Carolina": ["sc.gov"],
  "South Dakota": ["sd.gov"],
  Tennessee: ["tn.gov"],
  Texas: ["texas.gov"],
  Utah: ["utah.gov"],
  Vermont: ["vermont.gov"],
  Virginia: ["virginia.gov"],
  Washington: ["wa.gov"],
  "West Virginia": ["wv.gov"],
  Wisconsin: ["wi.gov"],
  Wyoming: ["wyo.gov"],
};

// Legacy state-government namespaces remain primary policy authorities too.
const STATE_POSTAL:Record<string,string>={Alabama:'al',Alaska:'ak',Arizona:'az',Arkansas:'ar',California:'ca',Colorado:'co',Connecticut:'ct',Delaware:'de',Florida:'fl',Georgia:'ga',Hawaii:'hi',Idaho:'id',Illinois:'il',Indiana:'in',Iowa:'ia',Kansas:'ks',Kentucky:'ky',Louisiana:'la',Maine:'me',Maryland:'md',Massachusetts:'ma',Michigan:'mi',Minnesota:'mn',Mississippi:'ms',Missouri:'mo',Montana:'mt',Nebraska:'ne',Nevada:'nv','New Hampshire':'nh','New Jersey':'nj','New Mexico':'nm','New York':'ny','North Carolina':'nc','North Dakota':'nd',Ohio:'oh',Oklahoma:'ok',Oregon:'or',Pennsylvania:'pa','Rhode Island':'ri','South Carolina':'sc','South Dakota':'sd',Tennessee:'tn',Texas:'tx',Utah:'ut',Vermont:'vt',Virginia:'va',Washington:'wa','West Virginia':'wv',Wisconsin:'wi',Wyoming:'wy'};
for(const [state,postal]of Object.entries(STATE_POSTAL))STATE_DOMAINS[state].push(`state.${postal}.us`);

const STATE_NAMES = Object.keys(STATE_DOMAINS).sort((a, b) => b.length - a.length);
const RIGHT_TO_REPAIR_ACTS: Record<string, string> = {
  California: "SB 244 Right to Repair Act",
  Colorado: "HB24-1121 Consumer Right to Repair",
  Massachusetts: "chapter 93K Motor Vehicle Owners Right to Repair Law",
  Minnesota: "Minn. Stat. 325E.72 Digital Fair Repair Act",
  "New York": "General Business Law 399-nn Digital Fair Repair Act",
  Oregon: "SB 1596 Right to Repair",
};

const PRIMARY_LEGAL_SEARCH_DOMAINS: Record<string, string> = {
  California: "leginfo.legislature.ca.gov",
  Colorado: "leg.colorado.gov",
  Massachusetts: "malegislature.gov",
  Minnesota: "revisor.mn.gov",
  "New York": "nysenate.gov",
  Oregon: "oregonlegislature.gov",
};

function recentPublicationDay(label: string, systemDate: Date): number | null {
  const months = new Map([
    ['jan', 1], ['feb', 2], ['mar', 3], ['apr', 4], ['may', 5], ['jun', 6],
    ['jul', 7], ['aug', 8], ['sep', 9], ['oct', 10], ['nov', 11], ['dec', 12],
  ]);
  const normalizeYear = (year: string): number => (Number(year) < 100 ? 2000 + Number(year) : Number(year));
  let day: number | null = null;
  const iso = label.match(/\b((?:19|20)\d{2})[-/](0?[1-9]|1[0-2])[-/](0?[1-9]|[12]\d|3[01])\b/);
  const named = label.match(/\b(Jan(?:uary)?\.?|Feb(?:ruary)?\.?|Mar(?:ch)?\.?|Apr(?:il)?\.?|May|Jun(?:e)?\.?|Jul(?:y)?\.?|Aug(?:ust)?\.?|Sep(?:t(?:ember)?)?\.?|Oct(?:ober)?\.?|Nov(?:ember)?\.?|Dec(?:ember)?\.?)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+((?:19|20)\d{2}|\d{2})\b/i);
  const numeric = label.match(/\b(0?[1-9]|1[0-2])[/-](0?[1-9]|[12]\d|3[01])[/-]((?:19|20)\d{2}|\d{2})\b/);
  if (iso) day = Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  else if (named) day = Date.UTC(normalizeYear(named[3]!), months.get(named[1]!.slice(0, 3).toLowerCase())! - 1, Number(named[2]));
  else if (numeric) day = Date.UTC(normalizeYear(numeric[3]!), Number(numeric[1]) - 1, Number(numeric[2]));
  if (day === null) return null;
  const parsed = new Date(day);
  if (parsed.getUTCMonth() !== new Date(day).getUTCMonth()) return null;
  const today = Date.UTC(systemDate.getUTCFullYear(), systemDate.getUTCMonth(), systemDate.getUTCDate());
  const ageDays = Math.floor((today - day) / 86_400_000);
  return ageDays >= -1 && ageDays <= 14 ? ageDays : null;
}

function words(value: string): string[] {
  return (
    value
      .toLowerCase()
      .normalize("NFKC")
      .match(/[\p{L}\p{N}.+]+/gu)
      ?.map((word) => word.replace(/^\.+|\.+$/g, ""))
      .filter((word) => word.length > 2 && !STOP.has(word)) ?? []
  );
}

export function deriveRequirements(question: string): string[] {
  const protectedQuestion = question.replace(/\b(?:[A-Za-z]\.){2,}/g, (value) =>
    value.replaceAll(".", "\uE000"),
  );
  const clauses = protectedQuestion
    .replace(/\r/g, "\n")
    .split(/(?:\n+|(?<=[.!?;])\s+)/)
      .flatMap(part=>part.split(/\s+(?:and|also)\s+(?=(?:what|when|where|who|why|how|which)\b)/i))
    .map((part) =>
      part
        .replaceAll("\uE000", ".")
        .replace(/^\s*(?:[-*]|\d+[.)])\s*/, "")
        .trim()
          .replace(/[,.;]+$/, ""),
    )
    .filter((part) => part.length >= 6 && !PROCEDURAL.test(part));
  const expanded = clauses.flatMap((clause) => {
    if (!/^cover at least\b/i.test(clause)) return [clause];
    const jurisdictions = STATE_NAMES.filter((state) =>
      new RegExp(`\\b${state.replace(/ /g, "\\s+")}\\b`, "i").test(clause),
    );
    if (jurisdictions.length < 2) return [clause];
    const subject = /right[- ]to[- ]repair/i.test(clause)
      ? "right-to-repair statute, effective date, and enforcement outcome"
      : "requested coverage";
    return jurisdictions.map((state) => `${state} ${subject}`);
  });
  const useful = expanded.length ? expanded : [question.trim()];
  return [...new Map(useful.map((label) => [words(label).join(" "), label])).values()].slice(0, 12);
}

export function researchQuery(question: string, requirement: string, iteration: number, maxTerms = 10): string {
  const combined = `${question} ${requirement}`;
  const rightToRepair = /right[- ]to[- ]repair/i.test(combined);
  const legalOutcome =
    /\b(?:enforc|settlement|consent order|judgment|administrative order|statute|docket)\w*/i.test(
      combined,
    );
  if (rightToRepair && legalOutcome) {
    const state = STATE_NAMES.find((name) =>
      new RegExp(`\\b${name.replace(/ /g, "\\s+")}\\b`, "i").test(requirement),
    );
    const place = state ?? "state";
    if (/^for every plausible enforcement matter/i.test(requirement)) {
      return `${place} right repair enforcement docket penalty remedy`.slice(0, 180);
    }
    const act = state ? RIGHT_TO_REPAIR_ACTS[state] : undefined;
    const officialDomain = state ? PRIMARY_LEGAL_SEARCH_DOMAINS[state] : undefined;
    const angles = [
      `${place} ${act ?? ""} right repair enforcement settlement order manufacturer`,
      act
        ? `${officialDomain ?? place} ${act} statute effective date`
        : `${place} right repair law statute effective date official`,
      `${place} right repair complaint docket judgment`,
    ];
    return angles[iteration % angles.length]!.slice(0, 180);
  }
  const requirementTerms = words(requirement);
  const contextTerms = words(question).filter(
    (term) => /\.|\d/.test(term) || /^(?:rocm|cuda|metal|vulkan|directml|opencl)$/i.test(term),
  );
  const terms = [...new Set([...requirementTerms, ...contextTerms])].filter(
    (term) => !QUERY_GENERIC.has(term),
  );
  const anchors = terms.filter((term) => /\.|\d/.test(term));
  const intent = terms.filter((term) =>
    /^(commit|release|issue|pull|request|paper|study|report|benchmark|price|date)$/i.test(term),
  );
  const rest = terms.filter(
    (term) => !anchors.slice(0, 2).includes(term) && !intent.includes(term),
  );
  const ordered = [...new Set([...anchors.slice(0, 2), ...intent, ...rest])];
  const angle = ["", "issue", "benchmark", "report"][iteration % 4];
  if (angle && !ordered.includes(angle)) ordered.push(angle);
  return ordered.slice(0, Math.min(64, Math.max(1, maxTerms))).join(" ").slice(0, 160);
}

/**
 * Detects ordinary questions seeking authoritative government policy about
 * required documents, eligibility or procedural requirements. Technical
 * software licensing questions are explicitly outside this authority rule.
 */
export function asksForGovernmentPolicyAuthority(query: string): boolean {
  return GOVERNMENT_POLICY_TOPIC.test(query) && GOVERNMENT_POLICY_ASK.test(query) && !SOFTWARE_LICENSING.test(query);
}

export function policyAuthoritySites(query:string):string[] {
 const legacy=STATE_NAMES.filter(state=>new RegExp('\\b'+state.replace(/ /g,'\\s+')+'\\b','i').test(query)).map(state=>'site:state.'+STATE_POSTAL[state]+'.us');
 return ['site:gov','site:mil',...legacy];
}

export function isGovernmentPolicySource(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (!/^https?:$/.test(parsed.protocol)) return false;
    const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
    return host.endsWith(".gov") || host.endsWith(".mil") || /(?:^|\.)state\.[a-z]{2}\.us$/.test(host);
  } catch {
    return false;
  }
}

export function isLikelyPrimarySource(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return (
      host.endsWith(".gov") ||
      host.endsWith(".mil") ||
      /(?:^|\.)state\.[a-z]{2}\.us$/.test(host) ||
      /(?:^|\.)(?:courts?|judiciary|legislature)\./.test(host)
    );
  } catch {
    return false;
  }
}

export function researchEvidenceCandidates(
  text: string,
  baseUrl: string,
  query: string,
  limit = 2,
): {url:string;title:string;snippet:string}[] {
  let baseHost = "";
  try {
    baseHost = new URL(baseUrl).hostname.toLowerCase();
  } catch {
    return [];
  }
  const queryTerms = words(query).filter((term) => !QUERY_GENERIC.has(term));
  const genericTemporal = /\b(?:latest|recent|this\s+week|today|news|announced|updates?)\b/i.test(query);
  const linkView = text.replace(/!\[[^\]]*\]\(([^)]+)\)/g, '');
  const candidates = [...linkView.matchAll(/\[([^\]]{1,180})\]\(([^)\s]+)\)/g)].flatMap(
    (match, index) => {
      try {
        const url = new URL(match[2]!.replaceAll("&amp;", "&"), baseUrl);
        url.hash = "";
        if (!/^https?:$/.test(url.protocol)) return [];
        if (/(?:^|\.)bulkorder\./i.test(url.hostname)) return [];
        if (/\.(?:png|jpe?g|gif|svg|webp|ico)(?:$|\?)/i.test(url.href)) return [];
        const label = match[1]!.replace(/[*_`]/g, " ");
        if (
          /\b(?:bulk order|order free|contact|home|privacy|subscribe|newsletter|careers|accessibility)\b/i.test(
            label,
          )
        )
          return [];
        const haystack = `${label} ${url.pathname}`.toLowerCase();
        const legal =
          /\b(?:settlement|stipulat\w*|consent|order|judgment|decision|complaint|docket|decree|agreement|statute|law|case|motion)\b/i.test(
            haystack,
          );
        const primary = isLikelyPrimarySource(url.href);
        const samePrimaryHost = isLikelyPrimarySource(baseUrl) && url.hostname === baseHost;
        if (!primary && !samePrimaryHost) return [];
        const primaryCitation=primary && asksForGovernmentPolicyAuthority(query) && /\b(?:original source|official source|source of (?:this|the) (?:rule|law|regulation)|original (?:rule|law|regulation))\b/i.test(label);
        const documentReference=samePrimaryHost&&/\b(?:documents?|documentation|proof|requirements?)\b/i.test(query)&&/\b(?:proof|identity|documents?|documentation)\b/i.test(label);
        const overlap = queryTerms.filter((term) => haystack.includes(term)).length;
        let score = Math.min(overlap, 4) * 2;
        const recentDay = samePrimaryHost ? recentPublicationDay(label, new Date()) : null;
        const legalIntent=/\b(?:settlement|consent|order|judgment|decision|complaint|docket|decree|agreement|statute|law|case|motion)\b/i.test(query);
        if(!overlap&&recentDay===null&&!(legal&&legalIntent)&&!primaryCitation&&!documentReference)return [];
        if (genericTemporal && recentDay !== null) score += 20 - recentDay * 2;
        if (legal && legalIntent) score += 8;
        if (/\.pdf$/i.test(url.pathname)) score += 5;
        if (
          /\b(?:stipulat\w*|consent|final)\b/i.test(haystack) &&
          /\b(?:order|judgment|decree|agreement|motion)\b/i.test(haystack)
        )
          score += 12;
        if (/\/press-releases?\//i.test(url.pathname)) score -= 8;
        if (/\b(?:faq|library|publications?|report|about)\b/i.test(url.pathname)) score -= 6;
        if (primaryCitation) score += 12;
        if (documentReference) score += 12;
        if (primary) score += 4;
        if (samePrimaryHost) score += 2;
        if (url.href === baseUrl || score < (samePrimaryHost?8:10)) return [];
        const blockStart=linkView.lastIndexOf('\n\n',match.index!);
        const blockEnd=linkView.indexOf('\n\n',match.index!+match[0].length);
        const context=linkView.slice(Math.max(blockStart+2,match.index!-220),Math.min(blockEnd<0?linkView.length:blockEnd,match.index!+match[0].length+220));
        return [{ url: url.href, title:label.trim(), snippet:context.slice(0,600), score, index }];
      } catch {
        return [];
      }
    },
  );
  return [
    ...new Map(
      candidates
        .sort((a, b) => b.score - a.score || a.index - b.index)
        .map((candidate) => [candidate.url, candidate]),
    ).values(),
  ]
    .slice(0, Math.max(0, limit))
    .map(({url,title,snippet}) => ({url,title,snippet}));
}

export function researchEvidenceLinks(text:string,baseUrl:string,query:string,limit=2):string[]{
  return researchEvidenceCandidates(text,baseUrl,query,limit).map(candidate=>candidate.url);
}

const ORIGINAL_SOURCE_HOSTS = /^(?:export\.)?arxiv\.org$|^(?:www\.)?aclanthology\.org$|^(?:www\.)?biorxiv\.org$|^(?:www\.)?medrxiv\.org$|^(?:www\.)?pubmed\.ncbi\.nlm\.nih\.gov$|^(?:www\.)?europepmc\.org$|^(?:www\.)?nature\.com$|^(?:www\.)?science\.org$|^(?:www\.)?ieee\.org$|^(?:www\.)?acm\.org$|^(?:www\.)?springer\.com$|^(?:www\.)?link\.springer\.com$|^(?:www\.)?sciencedirect\.com$|^(?:www\.)?plos\.org$|^(?:www\.)?openreview\.net$|^(?:www\.)?papers\.ssrn\.com$|^(?:www\.)?ssrn\.com$/;
const ORIGINAL_SOURCE_AGGREGATORS = /^(?:www\.)?semanticscholar\.org$|^(?:www\.)?researchgate\.net$/;
const ORIGINAL_SOURCE_ASK = /\boriginal\s+(?:(?![.!?;\n])[\s\S]){0,120}?\b(?:paper|study|publication|work)\b|\b(?:research|conference|journal|academic)\s+paper\b|\bacademic\s+study\b/;

function normalizedPaperTitle(title: string): string {
  return title
    .normalize("NFKC")
    .replace(/^\s*\[[^\]]{1,40}\]\s*/i, "")
    .replace(/\s*(?:\|\s*(?:arxiv|semantic scholar|pubmed|researchgate|ssrn|openreview|ieee xplore|acm digital library)|\s*[---]\s*(?:arxiv|semantic scholar|pubmed|ssrn|openreview))\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function paperTitleIdentity(query: string, title: string): boolean {
  const normalizedTitle = title.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const normalizedQuestion = query.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return normalizedTitle.split(" ").filter((word) => word.length > 1).length >= 3 &&
    new RegExp(`(?:^| )${normalizedTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?: |$)`).test(normalizedQuestion);
}

function originalPaperIdentity(query: string, item: EvidenceItem): number {
  const title = normalizedPaperTitle(item.title);
  const titleIdentity = paperTitleIdentity(query, title);
  let score = 0;
  if (titleIdentity) score += 20;
  if (titleIdentity && isOriginalSourceOfRecord(item.url)) score += 12;
  if (/\b(?:summary|summarized|explained|explainer|breakdown|tutorial|review|overview|guide|commentary)\b/i.test(title)) score -= 15;
  return score;
}

function isOriginalSourceOfRecord(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (!/^https?:$/.test(parsed.protocol)) return false;
    const host = parsed.hostname.toLowerCase();
    if (ORIGINAL_SOURCE_AGGREGATORS.test(host)) return false;
    return ORIGINAL_SOURCE_HOSTS.test(host);
  } catch {
    return false;
  }
}

function asksForOriginalSource(query: string, requirement: string): boolean {
  return ORIGINAL_SOURCE_ASK.test(`${query} ${requirement}`);
}

/**
 * Selects retained scholarly sources of record for an explicit original
 * paper/study/publication/work request. Null means not applicable; an empty
 * set means the request applies but the packet has no retained title-matching
 * original source. Aggregators and arbitrary article-looking paths never qualify.
 */
export function selectOriginalSourceIds(
  query: string,
  requirement: string,
  items: EvidenceItem[],
): Set<string> | null {
  if (!asksForOriginalSource(query, requirement)) return null;
  return new Set(
    items
      .filter((item) =>
        paperTitleIdentity(query, normalizedPaperTitle(item.title)) &&
        isOriginalSourceOfRecord(item.url),
      )
      .map((item) => item.evidenceId),
  );
}
function researchCandidateScore(query: string, requirement: string, item: EvidenceItem): number {
  if (isSponsoredSearchResult(item.url)) return Number.NEGATIVE_INFINITY;
  const haystack = `${item.title} ${item.snippet} ${item.url}`.toLowerCase();
  const terms = [
    ...new Set(
      tokenize(`${query} ${requirement}`.replace(/(?:^|[\s(])site:[^\s)]+/gi,' ')).filter(
        (term) => !QUERY_GENERIC.has(term) && !term.startsWith("site"),
      ),
    ),
  ];
  // Reuse Wigolo's English surface-token matching: URL paths and embedded
  // substrings are not evidence that a result's title/snippet addresses a term.
  const titleTerms = new Set(tokenize(item.title));
  const surfaceTerms = new Set(tokenize(`${item.title} ${item.snippet}`));
  const overlap = terms.filter((term) => surfaceTerms.has(term)).length;
  const titleOverlap = terms.filter((term) => titleTerms.has(term)).length;
  // Authority and engine rank describe provenance, not subject relevance.
  // Explicit seed URLs bypass this ranker in the collector. A discovered
  // result must match a subject term before authority can boost its rank.
  if (terms.length && overlap === 0) return Number.NEGATIVE_INFINITY;
  if (asksForGovernmentPolicyAuthority(`${query} ${requirement}`)) {
    // Reuse Wagalo's jurisdiction registry: another state's government is not
    // authority for the requested state merely because procedure words match.
    const requested=STATE_NAMES.filter(state=>new RegExp(`\\b${state.replace(/ /g,'\\s+')}\\b`,'i').test(`${query} ${requirement}`));
    let host='';try{host=new URL(item.url).hostname.toLowerCase();}catch{}
    const owner=STATE_NAMES.find(state=>[...STATE_DOMAINS[state],state.toLowerCase().replaceAll(' ','')+'.gov'].some(domain=>host===domain||host.endsWith('.'+domain)));
    if(requested.length&&owner&&!requested.includes(owner))return Number.NEGATIVE_INFINITY;
    const jurisdictionTerms=new Set(requested.flatMap(state=>tokenize(state)));
    const subject = terms.filter(term => !jurisdictionTerms.has(term)&&!/^(?:documents?|requirements?|required|require|eligibility|eligible|standard|online|apply|application|obtain|statutes?|laws?|regulations?|rules?|code|governing|administrative)$/.test(term));
    // Service-category words alone collide across unrelated public services.
    // Keep the explicit modifier from e.g. a nursing licence, building permit
    // or property tax, rather than letting renewal/office words stand in for it.
    // Use the natural question context: a keyword fallback can turn "office for permit" into "office permit".
    const serviceModifiers=[...requirement.toLowerCase().matchAll(/\b([a-z]+)\s+(?:licen[cs](?:e|es|ing)|permits?|tax(?:es)?|benefits?)\b/g)].map(m=>m[1]).filter(term=>!tokenize(term).length?false:!/^(?:renew|renewal|replace|replacement|online|standard|current|existing|new|original|required|government|state|federal|apply|application|obtain|get|a|the)$/.test(term));
    if(serviceModifiers.length&&!serviceModifiers.some(term=>new RegExp('\\b'+term+"(?:s|['’]s)?\\s+(?:licen[cs](?:e|es|ing)|permits?|tax(?:es)?|benefits?)\\b",'i').test(`${item.title} ${item.snippet}`)))return Number.NEGATIVE_INFINITY;
    const matched = subject.filter(term => surfaceTerms.has(term)).length;
    if (matched < Math.min(2, subject.length)) return Number.NEGATIVE_INFINITY;
  }
  let score = overlap * 2 + item.rrf;
  score += titleOverlap * 3;
  // Result titles are the strongest portable identity signal. Favor an
  // actual paper/report/document over a page merely mentioning its title,
  // without treating a repository host as proof of identity.
  const titleCoverage = terms.length ? titleOverlap / terms.length : 0;
  if (titleCoverage >= 0.65) score += 10;
  if (/\b(?:original|official|primary)\b/i.test(`${query} ${requirement}`) && titleCoverage >= 0.65) score += 5;
  if (/\b(?:original|(?:research|conference|journal|academic) paper|study|publication|publication version)\b/i.test(`${query} ${requirement}`)) score += originalPaperIdentity(query, item);
  if (isLikelyPrimarySource(item.url)) score += 14;
  if (
    /\b(?:attorney general|court|consent order|settlement|judgment|docket|statute|legislature|regulation)\b/i.test(`${query} ${requirement}`) &&
    /\b(?:attorney general|court|consent order|settlement|judgment|docket|statute|legislature|regulation)\b/i.test(
      haystack,
    )
  )
    score += 4;
  if (/\b(?:affiliate|advertisement|shopping|coupon|stimulus check)\b/i.test(haystack)) score -= 12;
  return score;
}

export function rankResearchCandidates(
  query: string,
  requirement: string,
  items: EvidenceItem[],
): EvidenceItem[] {
  return items
    .map((item, index) => ({
      item,
      index,
      score: researchCandidateScore(query, requirement, item),
    }))
    .filter((row) => Number.isFinite(row.score) && row.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((row, rank) => ({ ...row.item, rank: rank + 1 }));
}

export function isSponsoredSearchResult(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.searchParams.has('ad_provider') || url.searchParams.has('ad_domain') ||
      /(?:^|\.)bing\.com$/.test(url.hostname) && url.pathname === '/aclick';
  } catch { return false; }
}

export function relevantExcerpt(text: string, query: string, maxChars = 1800): string {
  const terms = [...new Set(words(query).filter((term) => !QUERY_GENERIC.has(term)))];
  const normalized = text.trim();
  const formalLegalDocument =
    /\b(?:UNITED STATES DISTRICT COURT|Case (?:No\.|Number|:)|STIPULATED (?:FINAL )?ORDER|IT IS (?:HEREBY )?ORDERED|Be it enacted)\b/i.test(
      normalized.slice(0, 8_000),
    );
  const lead = formalLegalDocument
    ? normalized.slice(0, Math.min(2_200, Math.max(0, maxChars - 400)))
    : "";
  const blocks = normalized
    .split(/\n+|(?<=[.!?])\s+(?=[A-Z])/)
    .map((block, index) => ({ block: block.trim().replace(/\s+/g, " "), index }))
    .filter((row) => row.block.length >= 20)
    .map((row) => {
      const lower = row.block.toLowerCase();
      const hits = terms.filter((term) => lower.includes(term)).length;
      const legal =
        /\b(?:attorney general|consent order|settlement|judgment|docket|statute|effective|enforcement|complaint)\b/i.test(
          row.block,
        )
          ? 3
          : 0;
      const noise =
        /\b(?:advertisement|affiliate|menu|skip to (?:main )?content|cookie|subscribe|products?|official website|secure websites?|share sensitive|premerger notification|view enforcement|state organizations|log ?in)\b/i.test(
          row.block,
        )
          ? 12
          : (row.block.match(/\]\(/g)?.length ?? 0) > 2
            ? 8
            : 0;
      return { ...row, score: hits * 2 + legal - noise };
    })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index);
  if (!blocks.length) return text.trim().slice(0, maxChars);
  const selected: string[] = lead ? [lead] : [];
  let used = lead.length;
  for (const row of blocks.slice(0, 8)) {
    if (lead && lead.includes(row.block)) continue;
    const remaining = maxChars - used - (selected.length ? 2 : 0);
    if (remaining <= 20) break;
    selected.push(row.block.slice(0, remaining));
    used += Math.min(row.block.length, remaining) + (selected.length > 1 ? 2 : 0);
  }
  return selected.join("\n\n").slice(0, maxChars);
}

export function assessRequirements(requirements: string[], evidence: RequirementEvidence[], question = '') {
  return requirements.map((label) => {
    const material = [...new Set(tokenize(label))];
    const jurisdiction = STATE_NAMES.find((state) =>
      new RegExp(`\\b${state.replace(/ /g, "\\s+")}\\b`, "i").test(label),
    );
    const legalEnforcement =
      /\b(?:successfully enforced|enforcement outcome|plausible enforcement matter)\b/i.test(label);
    let matches: RequirementEvidence[];
    if (/\b(?:two|2)\b.*\breports?\b/i.test(label)) {
      const fields = [
        /\bmodel\b/i,
        /\bquant(?:ization)?\b/i,
        /\bcontext\b/i,
        /\b(?:software|version)\b/i,
        /\bmemory\b|\b(?:GB|MB)\b/i,
        /\bprompt\b.*\bspeed\b|\bprefill\b/i,
        /\bgeneration\b.*\bspeed\b|\btok(?:en)?s?\/s\b/i,
      ];
      matches = evidence.filter(
        (item) => fields.filter((field) => field.test(item.text)).length >= 6,
      );
      return {
        label,
        status: matches.length >= 2 ? ("satisfied" as const) : ("unresolved" as const),
        evidenceIds: matches.map((item) => item.evidenceId),
        semanticStatus: "unverified" as const,
      };
    }
    matches = evidence.filter((item) => {
      // Match synthesis admission: a secondary policy summary cannot satisfy
      // the collector and prevent acquisition of a required official source.
      if(asksForGovernmentPolicyAuthority(`${question} ${label}`)&&!isGovernmentPolicySource(item.url))return false;
      const haystack = item.text.toLowerCase();
      if (jurisdiction && /\b(?:law|statute|enforcement|repair)\b/i.test(label)) {
        const statePattern = new RegExp(`\\b${jurisdiction.replace(/ /g, "\\s+")}\\b`, "gi");
        const contextual = [...item.text.matchAll(statePattern)].some((match) => {
          const start = Math.max(0, (match.index ?? 0) - 350);
          const end = Math.min(item.text.length, (match.index ?? 0) + jurisdiction.length + 350);
          const window = item.text.slice(start, end);
          return (
            /\brepair\w*\b/i.test(window) &&
            /\b(?:law|statute|effective|settlement|order|judgment|enforc\w*)\b/i.test(window)
          );
        });
        if (!contextual) return false;
      }
      const requiredYears = label.match(/\b(?:19|20)\d{2}\b/g) ?? [];
      const needsDecision = /\b(?:decide|decided|decision|adopted|approved|vote|voted)\b/i.test(label);
      const windows = item.text.split(/\n\s*\n/).flatMap(paragraph => {
        const parts:string[]=[];for(let start=0;start<paragraph.length;start+=500)parts.push(paragraph.slice(start,start+800));return parts;
      });
      const usable = windows.filter(window => {
        if(requiredYears.some(year=>!window.includes(year)))return false;
        if(needsDecision&&!/\b(?:approved|adopted|voted|rejected|passed|decided|motion carried|motion failed)\b/i.test(window))return false;
        const withoutLinks=window.replace(/\[[^\]]*\]\([^)]*\)/g,'').trim();
        if((window.match(/\[[^\]]*\]\([^)]*\)/g)??[]).length>=2&&withoutLinks.split(/\s+/).length<12)return false;
        return true;
      });
      const found = Math.max(0,...usable.map(window=>material.filter(term=>window.toLowerCase().includes(term)).length));
      // A broad six-keyword cap prematurely closed long multi-part questions.
      // Keep collecting within the existing budgets unless most subject terms
      // occur together; this remains candidate support, never semantic proof.
      const needed = Math.min(material.length, Math.max(2, Math.ceil(material.length * 0.8)));
      const needsPrimary =
        /\b(?:statute|enforcement outcome|final (?:order|judgment)|consent order)\b/i.test(label);
      if (legalEnforcement) {
        const hasRepairSubject =
          /\bright[- ]to[- ]repair\b|\brepair (?:access|restriction|law|statute)\b/i.test(
            item.text,
          );
        const hasDisposition =
          /\b(?:settlement|consent (?:agreement|order)|final (?:administrative )?order|final (?:judicial )?judgment|court (?:upheld|entered|ordered)|secured victory)\b/i.test(
            item.text,
          );
        const hasRepairLaw =
          /\bright[- ]to[- ]repair (?:law|statute)\b|\brepair (?:access )?(?:law|statute)\b/i.test(
            item.text,
          );
        if (
          !isLikelyPrimarySource(item.url) ||
          !hasRepairSubject ||
          !hasDisposition ||
          (/\bsuccessfully enforced\b/i.test(label) && !hasRepairLaw)
        )
          return false;
      }
      return (
        material.length > 0 && found >= needed && (!needsPrimary || isLikelyPrimarySource(item.url))
      );
    });
    return {
      label,
      status: matches.length ? ("satisfied" as const) : ("unresolved" as const),
      evidenceIds: matches.map((item) => item.evidenceId),
      // Lexical candidate support never establishes semantic adequacy.
      semanticStatus: "unverified" as const,
    };
  });
}

export function findPotentialContradictions(
  requirements: string[],
  evidence: RequirementEvidence[],
) {
  const out: { requirement: string; values: string[]; evidenceIds: string[] }[] = [];
  for (const requirement of requirements) {
    const terms = words(requirement);
    const relevant = evidence.filter((item) =>
      terms.some((term) => item.text.toLowerCase().includes(term)),
    );
    const claims = new Map<string, Map<string, Set<string>>>();
    for (const item of relevant) {
      const patterns = [
        /\b((?:minimum|required|supported)\s+(?:[\p{L}\p{N}_.+-]+\s+){0,3}version|(?:rocm|cuda|driver|software|package)\s+version)\s*(?:is|was|:|=)?\s*v?(\d+(?:\.\d+){1,3})\b/giu,
        /\b((?:memory|vram|ram)(?:\s+(?:use|usage|required|minimum|maximum))?)\s*(?:is|was|:|=)?\s*(\d+(?:\.\d+)?)\s*(gb|mb)\b/gi,
        /\b((?:prompt|prefill|generation|decode)\s+(?:speed|rate))\s*(?:is|was|:|=)?\s*(\d+(?:\.\d+)?)\s*(?:tok\/s|tokens?\/s)\b/gi,
      ];
      for (const pattern of patterns) {
        for (const match of item.text.matchAll(pattern)) {
          const metric = match[1]!.toLowerCase().replace(/\s+/g, " ");
          const value = `${match[2]!.toLowerCase()}${match[3] ? ` ${match[3].toLowerCase()}` : ""}`;
          if (!claims.has(metric)) claims.set(metric, new Map());
          const values = claims.get(metric)!;
          if (!values.has(value)) values.set(value, new Set());
          values.get(value)!.add(item.evidenceId);
        }
      }
    }
    for (const values of claims.values()) {
      const evidenceIds = [...new Set([...values.values()].flatMap((ids) => [...ids]))];
      if (values.size > 1 && evidenceIds.length > 1) {
        out.push({ requirement, values: [...values.keys()].slice(0, 12), evidenceIds });
        break;
      }
    }
  }
  return out;
}

