import {runV1Search} from './vendor/wigolo-core/search/core/orchestrator.ts';
import {lexicalAlignment} from './vendor/wigolo-core/search/core/lexical-alignment.ts';
import {withSearchRequest} from './vendor/wigolo-core/request.ts';
import {asksForGovernmentPolicyAuthority,isGovernmentPolicySource,isSponsoredSearchResult,rankResearchCandidates,researchQuery} from '../research/requirements.ts';
// Reuse Wigolo's vertical search and general fallback. Siftwing requires a
// subject match before a result can consume its small acquisition budget.
export async function searchWeb(query: string, request: any, parent: AbortSignal, disabledEngines: string[] = []) {
 const controller=new AbortController(),signal=AbortSignal.any([parent,controller.signal]);
 const deadline=setTimeout(()=>controller.abort(Object.assign(new Error('Web search deadline reached'),{code:'TIMEOUT'})),15000);
 try {
  return await withSearchRequest(request,signal,async()=>{
   const first=await runV1Search({query,maxResults:30,timeoutMs:7000,disabledEngines});
   const general=first.vertical!=='general'?await runV1Search({query,category:'general',maxResults:30,timeoutMs:7000,disabledEngines}):null;
   const initial=[...first.results,...(general?.results??[])];
   const policy=asksForGovernmentPolicyAuthority(query);
   const relevant=(rows:any[])=>policy?rankResearchCandidates(query,query,rows.map(row=>({...row,rrf:row.relevance_score??0}))):rows;
   // Reuse the original engine coordinator and shared physical request budget.
   // Search the public authority namespace only when policy discovery returned
   // no subject-matching official result, even if summaries match. This is a query rewrite, never a source URL.
   const subjectMatches=relevant(initial);
   const authorityQuery=policy&&!subjectMatches.some(row=>isGovernmentPolicySource(row.url))?`${researchQuery(query,query,0,64)} site:gov`:null;
   const authority=authorityQuery?await runV1Search({query:authorityQuery,category:'general',maxResults:30,timeoutMs:7000,disabledEngines}):null;
   const unique=new Map<string,any>();
   for(const row of relevant([...initial,...(authority?.results??[])])){
    if(isSponsoredSearchResult(row.url))continue;
    const alignment=lexicalAlignment(query,row.title??'',row.snippet??'');
    if(alignment<0.2)continue;
    const ranked={...row,relevance_score:alignment*(0.5+0.5*row.relevance_score)};
    if(!unique.has(row.url)||unique.get(row.url).relevance_score<ranked.relevance_score)unique.set(row.url,ranked);
   }
   const results=[...unique.values()].sort((a,b)=>(policy?Number(isGovernmentPolicySource(b.url))-Number(isGovernmentPolicySource(a.url)):0)||b.relevance_score-a.relevance_score);
   return {...first,results,outcomes:[...first.outcomes,...(general?.outcomes??[]),...(authority?.outcomes??[])],queryRewrites:authorityQuery?[{query:authorityQuery,reason:subjectMatches.length?'NO_POLICY_AUTHORITY_MATCH':'NO_POLICY_SUBJECT_MATCH'}]:[],degraded:first.degraded||results.length===0};
  });
 } finally {clearTimeout(deadline);controller.abort(new Error('Search wave completed'));}
}
