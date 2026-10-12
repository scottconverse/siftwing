// Selected bounded collector from Wagalo specialty.ts; AGPL-3.0-or-later.
import { assessRequirements, deriveRequirements, findPotentialContradictions, isLikelyPrimarySource, rankResearchCandidates, relevantExcerpt, researchEvidenceLinks, type RequirementEvidence } from './requirements.ts';
import { closeUnresolvedRequirements, createResearchRun, getResearchRun, inspectResearchFetch, inspectResearchSearch, markRequirement, recordResearchFetch, recordResearchSearch, researchPacket, nextResearchTrack, researchTrackFetchAllowance, persist } from './research-state.ts';
import { anchorQueries, classifySourceAuthority, clusterResearchMatters, extractLegalAnchors, extractDocumentRelations, fallbackQuery } from './research-planner.ts';
import { cacheGet, loadSnapshot } from './store.ts';
import { passageText, selectEvidencePassages } from './passage.ts';
import type { EvidenceItem, FetchEnvelope, SearchResult } from './types.ts';
export type DeepResearchRequest = { question?:string;runId?:string;requirements?:string[];maxSearches?:number;maxFetches?:number;deadlineMs?:number;forceRefresh?:boolean; synthesize?:boolean };
type ResearchDeps = {search:(query:string)=>Promise<SearchResult>;fetch:(url:string)=>Promise<any>};
export async function deepResearch(
  input: string | DeepResearchRequest,
  legacySynthesisOrDeps: boolean | ResearchDeps = false,
  injectedDeps?: ResearchDeps,
) {
  const request: DeepResearchRequest =
    typeof input === "string"
      ? { question: input, synthesize: legacySynthesisOrDeps === true }
      : input;
  const deps =
    typeof legacySynthesisOrDeps === "object"
      ? legacySynthesisOrDeps
      : injectedDeps!;
  let run = request.runId ? getResearchRun(request.runId) : null;
  if (request.runId && !run)
    return {
      ok: false as const,
      code: "RESEARCH_RUN_NOT_FOUND",
      message: `Research run not found or expired: ${request.runId}`,
    };
  const question = request.question?.trim() || run?.question || "";
  if (!question)
    return { ok: false as const, code: "EMPTY_QUESTION", message: "question or runId required" };
  if (!run) {
    run = createResearchRun({
      question,
      requirements: request.requirements?.length
        ? request.requirements
        : deriveRequirements(question),
      maxSearches: request.maxSearches,
      maxFetches: request.maxFetches,
    });
  }
  if (run.stopRecommended && !request.forceRefresh) {
    return {
      ok: true as const,
      question,
      ...researchPacket(run),
      contradictions: [],
      pages: [],
      sources: [],
      matters: [],
      documentGraph: { nodes: [], edges: [] },
      warnings: ["DEEP_RESEARCH", "RUN_ALREADY_COMPLETE", "NO_NETWORK_REQUEST"],
    };
  }

  const started = Date.now();
  const deadlineMs = Math.min(Math.max(request.deadlineMs ?? 120_000, 1_000), 180_000);
  const evidence: RequirementEvidence[] = [];
  const pages: FetchEnvelope[] = [];
  const sourceRecords: { evidenceId: string; url: string; title: string; text: string }[] = [];
  const searchItems = new Map<string, EvidenceItem>();
  const checkpoint = (run as any).collectorCheckpoint;
  const attempts = new Map<string, number>(Object.entries(checkpoint?.attempts ?? {}));
  const pendingAnchorQueries: string[] = [...(checkpoint?.pendingAnchorQueries ?? [])];
  const documentEdges: { fromEvidenceId: string; toUrl: string; relation: string }[] = [...(checkpoint?.documentEdges ?? [])];
  const checkpointCollector = () => { const latest = getResearchRun(run!.id)!; (latest as any).collectorCheckpoint = {attempts:Object.fromEntries(attempts),pendingAnchorQueries:[...pendingAnchorQueries],documentEdges:[...documentEdges]}; persist(latest); run = latest; };
  const warnings = new Set<string>(["DEEP_RESEARCH", "FINITE_RESEARCH_RUN", "UNTRUSTED_EVIDENCE"]);
  // Rehydrate pre-pause evidence rather than assessing only this invocation's pages.
  for (const entry of run.fetches) {
    if (entry.evidenceId.startsWith('ERROR:')) continue;
    const snapshot = loadSnapshot(entry.evidenceId);
    if (!snapshot || snapshot.kind !== 'page') throw new Error('RESEARCH_EVIDENCE_MISSING');
    const passages = selectEvidencePassages(entry.evidenceId, question, snapshot.body, {maxChars:1200});
    evidence.push({evidenceId:entry.evidenceId,url:snapshot.url??entry.canonicalUrl,text:passageText(passages)||snapshot.body});
    sourceRecords.push({evidenceId:entry.evidenceId,url:snapshot.url??entry.canonicalUrl,title:snapshot.title??'',text:snapshot.body});
  }

  while (!run.stopRecommended && Date.now() - started < deadlineMs) {
    const track = nextResearchTrack(run);
    const unresolved = track ? run.requirements[track.requirementIndex] : undefined;
    if (!track || !unresolved) break;
    if (run.searchesUsed >= run.maxSearches || run.fetchesUsed >= run.maxFetches) break;
    const attempt = attempts.get(track.id) ?? 0;
    const query = pendingAnchorQueries.shift() ?? (attempt === 0
      ? track.query
      : fallbackQuery(
          track.query,
          track.lastFailureCode ?? (track.lastNewUrlCount === 0 ? `ZERO_RESULTS_${attempt}` : `EXPAND_${attempt}`),
          track.kind,
        ));
    attempts.set(track.id, attempt + 1);
    checkpointCollector();
    if (inspectResearchSearch(run.id, query, request.forceRefresh).duplicate) {
      run = closeUnresolvedRequirements(run.id, 'evidence_saturated', 'No new bounded query remained; prior failed or completed search was not dispatched again.');
      warnings.add('DUPLICATE_QUERY_NOT_DISPATCHED');
      break;
    }
    const search = await deps.search(query);
    if (!search.ok) {
      warnings.add(search.code);
      recordResearchSearch(
        run.id,
        query,
        `ERROR:${search.code}`,
        [],
        request.forceRefresh,
        JSON.stringify(search).length,
        false,
        { trackId: track.id, failureCode: search.code },
      );
      run = getResearchRun(run.id)!;
      continue;
    }
    // An explicitly selected source is acquisition intent, not a relevance
    // guess. Preserve its priority while still recording general discovery.
    const seeds = search.items.filter(item => item.engines?.includes('seed-input'));
    const ranked = rankResearchCandidates(query, unresolved.label, search.items.filter(item => !item.engines?.includes('seed-input')));
    const candidates = [...new Map([...seeds, ...ranked].map(item => [item.url, item])).values()];
    const skipped = search.items.length - candidates.length;
    if (skipped > 0) warnings.add(`IRRELEVANT_RESULTS_SKIPPED:${skipped}`);
    for (const item of candidates) searchItems.set(item.url, item);
    const allowSaturation = run.requirements
      .map((requirement, requirementIndex) => ({
        requirement,
        tracks: run!.tracks.filter((candidate) => candidate.requirementIndex === requirementIndex),
      }))
      .filter(({ requirement }) => requirement.status === "unresolved")
      .every(({ tracks }) =>
        tracks.length > 1
          ? tracks.every((candidate) => (attempts.get(candidate.id) ?? 0) >= 1)
          : tracks.every((candidate) => (attempts.get(candidate.id) ?? 0) >= 2),
      );
    const novelty = recordResearchSearch(
      run.id,
      query,
      search.evidenceId ?? search.items[0]?.citationId ?? "",
      candidates.map((item) => item.url),
      request.forceRefresh,
      JSON.stringify(search).length,
      allowSaturation,
      { trackId: track.id, failureCode: candidates.length ? undefined : "ZERO_RESULTS" },
    );
    if (novelty.duplicate) warnings.add("DUPLICATE_QUERY_REUSED");
    if (novelty.newUrlCount === 0) warnings.add("NO_NEW_EVIDENCE");
    run = getResearchRun(run.id)!;

    const searchesIncludingCurrent = Math.max(1, run.maxSearches - run.searchesUsed + 1);
    const fetchesRemaining = run.maxFetches - run.fetchesUsed;
    const desiredFetchLimit = Math.min(
      3,
      fetchesRemaining,
      Math.max(2, Math.floor(fetchesRemaining / searchesIncludingCurrent)),
    );
    const fetchLimit = researchTrackFetchAllowance(run, track.id, desiredFetchLimit);
    let fetchedThisSearch = 0;
    for (const item of candidates) {
      checkpointCollector();
      if (fetchedThisSearch >= fetchLimit) break;
      if (run.fetchesUsed >= run.maxFetches || Date.now() - started >= deadlineMs) break;
      const existing = inspectResearchFetch(run.id, item.url, request.forceRefresh);
      if (existing.duplicate) {
        warnings.add("DUPLICATE_FETCH_REUSED");
        continue;
      }
      const page = await deps.fetch(item.url);
      if (!page.ok) {
        warnings.add(page.code);
        recordResearchFetch(
          run.id,
          item.url,
          `ERROR:${page.code}:${run.fetchesUsed + 1}`,
          page.code,
          request.forceRefresh,
          JSON.stringify(page).length,
          { trackId: track.id },
        );
        fetchedThisSearch += 1;
        run = getResearchRun(run.id)!;
        if (fetchedThisSearch >= fetchLimit) break;
        continue;
      }
      recordResearchFetch(
        run.id,
        page.url,
        page.evidenceId ?? page.citationId,
        page.contentHash,
        request.forceRefresh,
        JSON.stringify(page).length,
        { trackId: track.id },
      );
      const passageQuery = `${question}\n${unresolved.label}`;
      const passages = selectEvidencePassages(
        page.evidenceId ?? page.citationId,
        passageQuery,
        page.text,
        { maxChars: 1200 },
      );
      const excerpt = passages.length
        ? passageText(passages)
        : relevantExcerpt(page.text, passageQuery, 1200);
      sourceRecords.push({
        evidenceId: page.evidenceId ?? page.citationId,
        url: page.url,
        title: page.title,
        text: `${page.text}\n${excerpt}`,
      });
      pages.push({
        ...page,
        text: excerpt,
        passages,
        truncated: page.truncated || page.text.length > 1200,
      });
      evidence.push({
        evidenceId: page.evidenceId ?? page.citationId,
        url: page.url,
        text: excerpt,
      });
      for (const followUp of anchorQueries(extractLegalAnchors(`${page.text}\n${excerpt}`), passageQuery))
        if (!pendingAnchorQueries.includes(followUp) && !run.searches.some((entry) => entry.query === followUp))
          pendingAnchorQueries.push(followUp);
      fetchedThisSearch += 1;
      run = getResearchRun(run.id)!;

      const relations = extractDocumentRelations(cacheGet(page.url)?.body ?? page.text, page.url);
      for (const relation of relations)
        if (!documentEdges.some((edge) => edge.fromEvidenceId === (page.evidenceId ?? page.citationId) && edge.toUrl === relation.url))
          documentEdges.push({ fromEvidenceId: page.evidenceId ?? page.citationId, toUrl: relation.url, relation: relation.relation });
      const linkedEvidence = [...new Set([
        ...relations.map((relation) => relation.url),
        ...researchEvidenceLinks(
        cacheGet(page.url)?.body ?? page.text,
        page.url,
        `${question}\n${unresolved.label}`,
        fetchLimit - fetchedThisSearch,
        ),
      ])].slice(0, Math.max(0, fetchLimit - fetchedThisSearch));
      for (const linkedUrl of linkedEvidence) {
        if (run.fetchesUsed >= run.maxFetches || fetchedThisSearch >= fetchLimit) break;
        const priorLinked = inspectResearchFetch(run.id, linkedUrl, request.forceRefresh);
        if (priorLinked.duplicate) {
          warnings.add("DUPLICATE_FETCH_REUSED");
          continue;
        }
        const linkedPage = await deps.fetch(linkedUrl);
        if (!linkedPage.ok) {
          warnings.add(linkedPage.code);
          recordResearchFetch(
            run.id,
            linkedUrl,
            `ERROR:${linkedPage.code}:${run.fetchesUsed + 1}`,
            linkedPage.code,
            request.forceRefresh,
            JSON.stringify(linkedPage).length,
            { trackId: track.id },
          );
          fetchedThisSearch += 1;
          run = getResearchRun(run.id)!;
          continue;
        }
        recordResearchFetch(
          run.id,
          linkedPage.url,
          linkedPage.evidenceId ?? linkedPage.citationId,
          linkedPage.contentHash,
          request.forceRefresh,
          JSON.stringify(linkedPage).length,
          { trackId: track.id },
        );
        const linkedQuery = `${question}\n${unresolved.label}`;
        const linkedPassages = selectEvidencePassages(
          linkedPage.evidenceId ?? linkedPage.citationId,
          linkedQuery,
          linkedPage.text,
          { maxChars: 1200 },
        );
        const linkedExcerpt = linkedPassages.length
          ? passageText(linkedPassages)
          : relevantExcerpt(linkedPage.text, linkedQuery, 1200);
        sourceRecords.push({
          evidenceId: linkedPage.evidenceId ?? linkedPage.citationId,
          url: linkedPage.url,
          title: linkedPage.title,
          text: `${linkedPage.text}\n${linkedExcerpt}`,
        });
        pages.push({
          ...linkedPage,
          text: linkedExcerpt,
          passages: linkedPassages,
          truncated: linkedPage.truncated || linkedPage.text.length > 1200,
        });
        evidence.push({
          evidenceId: linkedPage.evidenceId ?? linkedPage.citationId,
          url: linkedPage.url,
          text: linkedExcerpt,
        });
        for (const followUp of anchorQueries(extractLegalAnchors(`${linkedPage.text}\n${linkedExcerpt}`), linkedQuery))
          if (!pendingAnchorQueries.includes(followUp) && !run.searches.some((entry) => entry.query === followUp))
            pendingAnchorQueries.push(followUp);
        warnings.add("LINKED_PRIMARY_EVIDENCE");
        fetchedThisSearch += 1;
        run = getResearchRun(run.id)!;
      }
      checkpointCollector();
      if (fetchedThisSearch >= fetchLimit) break;
    }

    for (const assessment of assessRequirements(
      run.requirements.map((requirement) => requirement.label),
      evidence,
    )) {
      if (assessment.status === "satisfied")
        markRequirement(run.id, assessment.label, "satisfied", assessment.evidenceIds);
    }
    run = getResearchRun(run.id)!;
  }

  run = getResearchRun(run.id)!;
  if (!run.stopRecommended) {
    const reason =
      Date.now() - started >= deadlineMs
        ? "deadline_exhausted"
        : run.fetchesUsed >= run.maxFetches
          ? "fetch_budget_exhausted"
          : "search_budget_exhausted";
    run = closeUnresolvedRequirements(
      run.id,
      reason,
      "The finite research run ended without qualifying retained evidence for this requirement.",
    );
  } else if (run.requirements.some((requirement) => requirement.status === "unresolved")) {
    run = closeUnresolvedRequirements(
      run.id,
      run.stopReason,
      "Searches saturated without qualifying retained evidence for this requirement.",
    );
  }

  const primarySourceCount = evidence.filter((item) => isLikelyPrimarySource(item.url)).length;
  const sources = sourceRecords.map((page) => ({
    evidenceId: page.evidenceId,
    url: page.url,
    title: page.title,
    ...classifySourceAuthority(page.url, page.text),
  }));
  const matters = clusterResearchMatters(sourceRecords, documentEdges);
  const documentGraph = {
    nodes: sourceRecords.map((source) => ({ evidenceId: source.evidenceId, url: source.url, title: source.title })),
    edges: documentEdges,
  };
  const result = {
    ok: true as const,
    question,
    ...researchPacket(run),
    contradictions: findPotentialContradictions(
      run.requirements.map((requirement) => requirement.label),
      evidence,
    ),
    items: [...searchItems.values()],
    pages,
    sources,
    matters,
    documentGraph,
    warnings: [...warnings, `FETCHED_${pages.length}`, `PRIMARY_SOURCES_${primarySourceCount}`],
    elapsedMs: Date.now() - started,
  };
  return result;
}


