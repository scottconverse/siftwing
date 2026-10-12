import { buildRankMap, reciprocalRankFusion, sortByRRFScore } from './rrf.ts';
export type SearchResult = { url: string; title?: string; description?: string };
export function fuseSearchResults(groups: { engine: string; results: SearchResult[] }[]) {
  const records = new Map<string, SearchResult & { engines: string[] }>();
  const lists = groups.map(group => {
    for (const result of group.results) {
      const existing = records.get(result.url);
      if (existing) { if (!existing.engines.includes(group.engine)) existing.engines.push(group.engine); }
      else records.set(result.url, { ...result, engines: [group.engine] });
    }
    return buildRankMap(group.results.map(result => result.url));
  });
  return sortByRRFScore(reciprocalRankFusion(lists)).map(([url, relevanceScore]) => ({ ...records.get(url)!, relevanceScore }));
}
