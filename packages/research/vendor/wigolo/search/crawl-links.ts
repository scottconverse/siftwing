// Extracted from Wigolo src/search/find-similar/crawl-rank.ts, AGPL-3.0-only.
// Link filtering and degraded-result ordering are unchanged; exports/type import only.
import type {FindSimilarResult} from '../../../../discovery/vendor/wigolo/types.ts';
export function filterLinks(
  links: string[],
  seedHost: string,
  includeDomains: string[] | undefined,
  excludeDomains: string[] | undefined,
  maxPages: number,
): string[] {
  const allowOtherHosts = (includeDomains?.length ?? 0) > 0;
  const seen = new Set<string>();
  const out: string[] = [];

  for (const raw of links) {
    let parsed: URL;
    try {
      parsed = new URL(raw);
    } catch {
      continue;
    }

    const host = parsed.hostname;

    if (!allowOtherHosts && host !== seedHost) continue;
    if (allowOtherHosts && host !== seedHost) {
      const widened = includeDomains!.some(d => domainMatches(host, d));
      if (!widened) continue;
    }
    if (excludeDomains && excludeDomains.some(d => domainMatches(host, d))) continue;

    const normalized = normalize(parsed);
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    out.push(parsed.toString());
    if (out.length >= maxPages) break;
  }

  return out;
}

function domainMatches(host: string, pattern: string): boolean {
  const p = pattern.toLowerCase().replace(/^\*\./, '');
  const h = host.toLowerCase();
  return h === p || h.endsWith(`.${p}`);
}

function normalize(parsed: URL): string {
  const copy = new URL(parsed.toString());
  copy.hash = '';
  return copy.toString().replace(/\/$/, '');
}

export function degradedResults(links: string[], maxResults: number): FindSimilarResult[] {
  const limited = links.slice(0, maxResults);
  const n = limited.length;
  return limited.map((url, i) => ({
    url,
    title: url,
    markdown: '',
    relevance_score: n > 0 ? 1 - i / n : 0,
    source: 'search',
    match_signals: {
      fused_score: n > 0 ? 1 - i / n : 0,
    },
  }));
}
