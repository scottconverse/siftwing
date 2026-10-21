// Selected bounded collector from Wagalo specialty.ts; AGPL-3.0-or-later.
import { assessRequirements, asksForGovernmentPolicyAuthority, isGovernmentPolicySource, deriveRequirements, findPotentialContradictions, isLikelyPrimarySource, rankResearchCandidates, relevantExcerpt, researchEvidenceCandidates, type RequirementEvidence } from './requirements.ts';
import { canonicalUrl, closeUnresolvedRequirements, createResearchRun, getResearchRun, inspectResearchFetch, inspectResearchSearch, markRequirement, recordResearchFetch, recordResearchSearch, researchPacket, nextResearchTrack, persist, researchTrackFetchAllowance, type ResearchRun } from './research-state.ts';
import { anchorQueries, classifySourceAuthority, clusterResearchMatters, extractLegalAnchors, extractDocumentRelations, fallbackQuery } from './research-planner.ts';
import { loadSnapshot } from './store.ts';
import { passageText, selectEvidencePassages } from './passage.ts';
import type { EvidenceItem, FetchEnvelope, SearchResult } from './types.ts';
export type DeepResearchRequest = { question?:string;runId?:string;plannedQueries?:string[];requirements?:string[];maxSearches?:number;maxFetches?:number;deadlineMs?:number;forceRefresh?:boolean; synthesize?:boolean };
type ResearchDeps = {rankCandidates?:(items:EvidenceItem[])=>Promise<EvidenceItem[]>;refinePlan?:(context:any)=>Promise<string[]|undefined>;search:(query:string)=>Promise<SearchResult>;fetch:(url:string)=>Promise<any>};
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
  const checkpoint = (run as any).collectorCheckpoint;
  const canDrainRetainedCandidates = !request.forceRefresh
    && (run.stopReason === 'search_budget_exhausted' || run.stopReason === 'evidence_saturated' || run.stopReason === 'requirements_resolved')
    && run.fetchesUsed < run.maxFetches
    && checkpoint?.remainingCandidates?.some((group: {id:string; items:unknown[]}) => group.items.length);
  if (run.stopRecommended && !request.forceRefresh && !canDrainRetainedCandidates) {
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
  const warnings = new Set<string>(["DEEP_RESEARCH", "FINITE_RESEARCH_RUN", "UNTRUSTED_EVIDENCE"]);
  let refinementChecked=false;
  const attempts = new Map<string, number>(Object.entries(checkpoint?.attempts ?? {}));
  const pendingAnchorQueries: string[] = [...(checkpoint?.pendingAnchorQueries ?? [])];
  const documentEdges: { fromEvidenceId: string; toUrl: string; relation: string }[] = [...(checkpoint?.documentEdges ?? [])];
  const remainingCandidateGroups: NonNullable<NonNullable<ResearchRun['collectorCheckpoint']>['remainingCandidates']> = [...(checkpoint?.remainingCandidates ?? [])];
  const checkpointCollector = () => { const latest = getResearchRun(run!.id)!; (latest as any).collectorCheckpoint = {attempts:Object.fromEntries(attempts),pendingAnchorQueries:[...pendingAnchorQueries],documentEdges:[...documentEdges],remainingCandidates:remainingCandidateGroups}; persist(latest); run = latest; };
  const declaredCaseAliases=new Set<string>();
  const caseAliasKey=(raw:string)=>{try{const u=new URL(raw);return `${u.origin}${u.pathname.toLowerCase()}${u.search}`;}catch{return raw;}};
  const rememberCanonical=(snapshot:any)=>{
    const canonical=snapshot?.extra?.canonicalUrl;
    // Only infer case aliases after this publisher has declared a canonical
    // spelling different from the URL actually served. Arbitrary URL paths
    // remain case-sensitive; evidence identities/bytes are never rewritten.
    if(canonical&&canonicalUrl(canonical)!==canonicalUrl(snapshot.url)&&caseAliasKey(canonical)===caseAliasKey(snapshot.url))declaredCaseAliases.add(caseAliasKey(canonical));
  };
  const declaredAliasSeen=(url:string)=>!request.forceRefresh&&declaredCaseAliases.has(caseAliasKey(url));
  const retainedLinks = async (page:any, label:string) => {
    const id=page.evidenceId??page.citationId, acquired=loadSnapshot(id);
    rememberCanonical(acquired);
    const text=acquired?.kind==='page'?acquired.body:page.text;
    const relations=extractDocumentRelations(text,page.url);
    const legalIntent=/\b(?:settlement|consent|order|judgment|decision|complaint|docket|decree|agreement|statute|law|case|motion)\b/i.test(`${question} ${label}`);
    const relevantRelations=relations.filter(r=>legalIntent||!['complaint','final-order','disposition','docket'].includes(r.relation));
    const candidates=researchEvidenceCandidates(`${text}\n${acquired?.extra?.discoveryLinks??''}`,page.url,`${question}\n${label}`,deps.rankCandidates?32:Math.min(run!.maxFetches,20)).filter(candidate=>!declaredAliasSeen(candidate.url)&&!run!.fetches.some(f=>f.canonicalUrl===canonicalUrl(candidate.url)||f.requestedUrl===canonicalUrl(candidate.url))).map(candidate=>({...candidate,citationId:id,engines:['retained-source-link'],rrf:0,rank:0}));
    // Rank actual retained anchor descriptions, not the research question
    // copied into a synthetic lead. Guarded acquisition still owns every fetch.
    const ranked=deps.rankCandidates&&candidates.length>1?await deps.rankCandidates(candidates):candidates;
    const links=[...new Set([...ranked.slice(0,Math.min(run!.maxFetches,20)).map(candidate=>candidate.url),...relevantRelations.map(r=>r.url)])];
    for(const url of links)if(!documentEdges.some(e=>e.fromEvidenceId===id&&e.toUrl===url))documentEdges.push({fromEvidenceId:id,toUrl:url,relation:relations.find(r=>r.url===url)?.relation??'related'});
    return links;
  };
  const queueLinks = (links:string[],trackId:string,parentId:string) => {
    const items=links.filter(url=>!declaredAliasSeen(url)&&!run!.fetches.some(f=>f.canonicalUrl===canonicalUrl(url))&&!remainingCandidateGroups.some(g=>g.items.some(i=>canonicalUrl(i.url)===canonicalUrl(url)))).map(url=>({url,title:'Retained source link',snippet:question,citationId:parentId,source:'retained-html',engines:['retained-source-link'],rrf:0,rank:0}));
    // Wigolo's breadth-first queue: siblings get a turn before a specialized
    // child's descendants can consume the remaining acquisition allowance.
    if(items.length)remainingCandidateGroups.push({query:`retained-links:${parentId}`,trackId,items});
  };
  // Rehydrate pre-pause evidence rather than assessing only this invocation's pages.
  for (const entry of run.fetches) {
    if (entry.evidenceId.startsWith('ERROR:')) continue;
    const snapshot = loadSnapshot(entry.evidenceId);
    if (!snapshot || snapshot.kind !== 'page') throw new Error('RESEARCH_EVIDENCE_MISSING');
    rememberCanonical(snapshot);
    const passages = selectEvidencePassages(entry.evidenceId, question, snapshot.body, {maxChars:1200});
    evidence.push({evidenceId:entry.evidenceId,url:snapshot.url??entry.canonicalUrl,text:passageText(passages)||snapshot.body});
    sourceRecords.push({evidenceId:entry.evidenceId,url:snapshot.url??entry.canonicalUrl,title:snapshot.title??'',text:snapshot.body});
  }

  while (run.fetchesUsed < run.maxFetches && Date.now() - started < deadlineMs) {
    // Retained candidates are acquisition work already admitted by a bounded
    // search. Refined searches get their bounded acquisition turn before
    // queued navigation drains the remaining budget. Once searches stop,
    // resume the durable queue without reopening any limit.
    while ((run.stopRecommended || run.searchesUsed >= run.maxSearches || !nextResearchTrack(run)) && remainingCandidateGroups.some((group) => group.items.length) && run.fetchesUsed < run.maxFetches && Date.now() - started < deadlineMs) {
      const group = remainingCandidateGroups.find((candidate) => candidate.items.length && researchTrackFetchAllowance(run!,candidate.trackId,1)>0);
      if (!group) break;
      const queuedTrack = run.tracks.find((candidate) => candidate.id === group.trackId);
      const requirement = queuedTrack && run.requirements[queuedTrack.requirementIndex];
      if (!queuedTrack || !requirement) { remainingCandidateGroups.splice(remainingCandidateGroups.indexOf(group), 1); checkpointCollector(); continue; }
      const fetchLimit = researchTrackFetchAllowance(run, queuedTrack.id, run.maxFetches - run.fetchesUsed);
      if (!fetchLimit) break;
      const item = group.items.shift()!;
      checkpointCollector();
      if (inspectResearchFetch(run.id, item.url, request.forceRefresh).duplicate || declaredAliasSeen(item.url)) {
        warnings.add('DUPLICATE_FETCH_REUSED');
        continue;
      }
      const page = await deps.fetch(item.url);
      if (!page.ok) {
        warnings.add(page.code);
        recordResearchFetch(run.id, item.url, `ERROR:${page.code}:${run.fetchesUsed + 1}`, page.code, request.forceRefresh, JSON.stringify(page).length, { trackId: queuedTrack.id });
        run = getResearchRun(run.id)!;
        continue;
      }
      recordResearchFetch(run.id, page.url, page.evidenceId ?? page.citationId, page.contentHash, request.forceRefresh, JSON.stringify(page).length, { trackId: queuedTrack.id, requestedUrl:item.url });
      const passageQuery = `${question}\n${requirement.label}`;
      const passages = selectEvidencePassages(page.evidenceId ?? page.citationId, passageQuery, page.text, { maxChars: 1200 });
      const excerpt = passages.length ? passageText(passages) : relevantExcerpt(page.text, passageQuery, 1200);
      sourceRecords.push({ evidenceId: page.evidenceId ?? page.citationId, url: page.url, title: page.title, text: `${page.text}\n${excerpt}` });
      pages.push({ ...page, text: excerpt, passages, truncated: page.truncated || page.text.length > 1200 });
      evidence.push({ evidenceId: page.evidenceId ?? page.citationId, url: page.url, text: excerpt });
      const acquired = loadSnapshot(page.evidenceId ?? page.citationId);
      const acquiredText = acquired?.kind === 'page' ? acquired.body : page.text;
      for (const relation of extractDocumentRelations(acquiredText, page.url))
        if (!documentEdges.some((edge) => edge.fromEvidenceId === (page.evidenceId ?? page.citationId) && edge.toUrl === relation.url)) documentEdges.push({ fromEvidenceId: page.evidenceId ?? page.citationId, toUrl: relation.url, relation: relation.relation });
      run = getResearchRun(run.id)!;
      queueLinks(await retainedLinks(page,requirement.label),queuedTrack.id,page.evidenceId??page.citationId);
      checkpointCollector();
    }
    if (run.searchesUsed >= run.maxSearches) break;
    const track = nextResearchTrack(run);
    const unresolved = track ? run.requirements[track.requirementIndex] : undefined;
    if (!track || !unresolved) break;
    // One evidence-informed Wigolo refinement spends only unused search slots.
    // The service records dispatch before sampling so restarts cannot replay it.
    if(!refinementChecked&&deps.refinePlan&&run.searchesUsed>=Math.min(2,run.maxSearches-1)&&sourceRecords.length&&run.fetchesUsed<run.maxFetches){
      refinementChecked=true;
      const candidateLeads=[...new Map(remainingCandidateGroups.flatMap(group=>group.items).filter(item=>!run!.fetches.some(f=>f.canonicalUrl===canonicalUrl(item.url)||f.requestedUrl===canonicalUrl(item.url))).map(item=>[item.url,{url:item.url,title:item.title,snippet:(item.snippet??'').slice(0,400)}])).values()].slice(0,16);
      const queries=await deps.refinePlan({question,requirements:run.requirements,sourceRecords,candidateLeads,searchesUsed:run.searchesUsed,remainingSearches:run.maxSearches-run.searchesUsed,remainingMs:Math.max(0,deadlineMs-(Date.now()-started))});
      if(queries?.length)request.plannedQueries=queries;
      run=getResearchRun(run.id)!;
    }
    const attempt = attempts.get(track.id) ?? 0;
    const query = request.plannedQueries?.[run.searchesUsed] ?? (track.kind !== 'evidence' ? pendingAnchorQueries.shift() : undefined) ?? (attempt === 0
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
    // A refined query and a later requirement may both omit the service's
    // defining subject. Keep the original question in relevance filtering;
    // the actual planner query dispatched above remains unchanged.
    const ranked = rankResearchCandidates(query, `${question}\n${unresolved.label}`, search.items.filter(item => !item.engines?.includes('seed-input')));
    // Policy summaries remain in the retained search receipt as leads. They
    // cannot satisfy policy admission, so do not drain the fetch budget on them
    // while an unresolved official-source search is still executable.
    let eligible = asksForGovernmentPolicyAuthority(`${question} ${unresolved.label}`) ? ranked.filter(item => isGovernmentPolicySource(item.url)) : ranked;
    if (eligible.length < ranked.length) warnings.add(`SECONDARY_POLICY_SOURCES_NOT_ACQUIRED:${ranked.length-eligible.length}`);
    if(deps.rankCandidates&&eligible.length>1)eligible=await deps.rankCandidates(eligible);
    // One final citation bridge can recover an original rule omitted by search.
    // It shares the existing fetch allowance, reserves room for the original,
    // and secondary content remains ineligible for policy answer admission.
    const novelEligible=eligible.filter(item=>request.forceRefresh||!run!.fetches.some(f=>f.canonicalUrl===canonicalUrl(item.url)||f.requestedUrl===canonicalUrl(item.url))&&!declaredAliasSeen(item.url));
    const bridge = !novelEligible.length && asksForGovernmentPolicyAuthority(question) && run.searchesUsed === run.maxSearches-1 && run.maxFetches-run.fetchesUsed>=2 && !sourceRecords.some(s=>!isGovernmentPolicySource(s.url))
      ? ranked.filter(item=>/\b(?:rule|regulation|statute|code)\b/i.test(`${item.title} ${item.snippet}`)).slice(0,1) : [];
    if(bridge.length)warnings.add('SECONDARY_POLICY_CITATION_BRIDGE');
    // Wigolo executor Phase 1 keeps plan.urls ahead of discovered URLs. These
    // remain untrusted acquisition intents, subject to authority/jurisdiction,
    // guarded fetch and all existing evidence/admission checks.
    const plannedOrder=new Map(search.items.filter(item=>item.engines?.includes('wigolo-planner')).map((item,index)=>[item.url,index]));
    const plannedEligible=eligible.filter(item=>plannedOrder.has(item.url)).sort((a,b)=>plannedOrder.get(a.url)!-plannedOrder.get(b.url)!);
    const discoveredEligible=eligible.filter(item=>!plannedOrder.has(item.url));
    const refinedEligible=plannedEligible.filter(item=>item.engines?.includes('wigolo-refinement'));
    const oldPlannedEligible=plannedEligible.filter(item=>!item.engines?.includes('wigolo-refinement'));
    // Plan-first acquisition is an initial phase, not a priority reset on
    // every search. Newly refined URLs get their one acquisition phase;
    // old planned navigation cannot reset priority. Later searches need discoveries to fill the
    // requested evidence gaps before old planned leads consume more slots.
    const ordered=run.searchesUsed===0
      ? [...plannedEligible.slice(0,1),...discoveredEligible.slice(0,1),...plannedEligible.slice(1),...discoveredEligible.slice(1)]
      : [...refinedEligible,...discoveredEligible,...oldPlannedEligible];
    const candidates = [...new Map([...seeds,...ordered,...bridge].map(item => [item.url, item])).values()];
    const skipped = search.items.length - new Set([...seeds,...ranked].map(item=>item.url)).size;
    if (skipped > 0) warnings.add(`IRRELEVANT_RESULTS_SKIPPED:${skipped}`);
    for (const item of candidates) searchItems.set(item.url, item);
    remainingCandidateGroups.push({ query, trackId: track.id, items: candidates });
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
    for (const row of assessRequirements(run.requirements.map((requirement) => requirement.label), evidence, question)) if (row.status === 'satisfied') markRequirement(run.id, row.label, 'satisfied', row.evidenceIds);
    run = getResearchRun(run.id)!;

    const searchesIncludingCurrent = Math.max(1, run.maxSearches - run.searchesUsed + 1);
    const fetchesRemaining = run.maxFetches - run.fetchesUsed;
    const desiredFetchLimit = Math.max(1, Math.min(
      fetchesRemaining,
      Math.max(2, Math.floor(fetchesRemaining / searchesIncludingCurrent)),
    ));
    const fetchLimit = researchTrackFetchAllowance(run, track.id, desiredFetchLimit);
    let fetchedThisSearch = 0;
    for (const item of candidates) {
      checkpointCollector();
      if (fetchedThisSearch >= fetchLimit) break;
      if (run.fetchesUsed >= run.maxFetches || Date.now() - started >= deadlineMs) break;
      const group = remainingCandidateGroups.find((candidate) => candidate.query === query && candidate.trackId === track.id);
      if (group) group.items = group.items.filter((candidate) => candidate.url !== item.url);
      checkpointCollector();
      const existing = inspectResearchFetch(run.id, item.url, request.forceRefresh);
      if (existing.duplicate || declaredAliasSeen(item.url)) {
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
        { trackId: track.id, requestedUrl:item.url },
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
      for (const followUp of track.kind !== 'evidence' ? anchorQueries(extractLegalAnchors(`${page.text}\n${excerpt}`), passageQuery) : [])
        if (!pendingAnchorQueries.includes(followUp) && !run.searches.some((entry) => entry.query === followUp))
          pendingAnchorQueries.push(followUp);
      fetchedThisSearch += 1;
      run = getResearchRun(run.id)!;

      // Link discovery must use this acquisition's full retained version, not
      // the first historical cache entry sharing its URL.
      const acquired = loadSnapshot(page.evidenceId ?? page.citationId);
      const acquiredText = acquired?.kind === 'page' ? acquired.body : page.text;
      const relations = extractDocumentRelations(acquiredText, page.url);
      for (const relation of relations)
        if (!documentEdges.some((edge) => edge.fromEvidenceId === (page.evidenceId ?? page.citationId) && edge.toUrl === relation.url))
          documentEdges.push({ fromEvidenceId: page.evidenceId ?? page.citationId, toUrl: relation.url, relation: relation.relation });
      const linkedEvidence = await retainedLinks(page,unresolved.label);
      // Selection establishes a source relation even if acquisition later
      // fails. Keep the exact current parent version and any specific type.
      for (const linkedUrl of linkedEvidence)
        if (!documentEdges.some(edge => edge.fromEvidenceId === (page.evidenceId ?? page.citationId) && edge.toUrl === linkedUrl))
          documentEdges.push({fromEvidenceId: page.evidenceId ?? page.citationId, toUrl: linkedUrl, relation: 'related'});
      checkpointCollector();
      const attemptedLinks = new Set<string>();
      // Breadth first: another candidate from this search gets its existing
      // acquisition turn before a fetched page's children consume the slot.
      const pendingCandidate=candidates.some(candidate=>candidate.url!==item.url&&!declaredAliasSeen(candidate.url)&&!run!.fetches.some(f=>f.canonicalUrl===canonicalUrl(candidate.url)||f.requestedUrl===canonicalUrl(candidate.url)));
      for (const linkedUrl of pendingCandidate?[]:linkedEvidence) {
        if (run.fetchesUsed >= run.maxFetches || fetchedThisSearch >= fetchLimit) break;
        const priorLinked = inspectResearchFetch(run.id, linkedUrl, request.forceRefresh);
        if (priorLinked.duplicate || declaredAliasSeen(linkedUrl)) {
          attemptedLinks.add(linkedUrl);
          warnings.add("DUPLICATE_FETCH_REUSED");
          continue;
        }
        const linkedPage = await deps.fetch(linkedUrl);
        attemptedLinks.add(linkedUrl);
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
          { trackId: track.id, requestedUrl:linkedUrl },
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
        const linkedSnapshot = loadSnapshot(linkedPage.evidenceId ?? linkedPage.citationId);
        const linkedFullText = linkedSnapshot?.kind === 'page' ? linkedSnapshot.body : linkedPage.text;
        for (const relation of extractDocumentRelations(linkedFullText, linkedPage.url)) {
          if (!documentEdges.some(edge => edge.fromEvidenceId === (linkedPage.evidenceId ?? linkedPage.citationId) && edge.toUrl === relation.url))
            documentEdges.push({fromEvidenceId: linkedPage.evidenceId ?? linkedPage.citationId, toUrl: relation.url, relation: relation.relation});
        }
        const childLinks=await retainedLinks(linkedPage,unresolved.label);
        for(const url of childLinks)if(!linkedEvidence.includes(url))linkedEvidence.push(url);
        queueLinks(childLinks,track.id,linkedPage.evidenceId??linkedPage.citationId);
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
        for (const followUp of track.kind !== 'evidence' ? anchorQueries(extractLegalAnchors(`${linkedPage.text}\n${linkedExcerpt}`), linkedQuery) : [])
          if (!pendingAnchorQueries.includes(followUp) && !run.searches.some((entry) => entry.query === followUp))
            pendingAnchorQueries.push(followUp);
        warnings.add("LINKED_PRIMARY_EVIDENCE");
        fetchedThisSearch += 1;
        run = getResearchRun(run.id)!;
      }
      if (linkedEvidence.some(url => !attemptedLinks.has(url))) warnings.add('DOCUMENT_LINKS_NOT_ATTEMPTED_WITHIN_BUDGET');
      queueLinks(linkedEvidence.filter(url=>!attemptedLinks.has(url)),track.id,page.evidenceId??page.citationId);
      checkpointCollector();
      if (fetchedThisSearch >= fetchLimit) break;
    }

    for (const assessment of assessRequirements(
      run.requirements.map((requirement) => requirement.label),
      evidence,
      question,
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


