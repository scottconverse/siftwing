import {runV1Search} from './vendor/wigolo-core/search/core/orchestrator.ts';
import {lexicalAlignment} from './vendor/wigolo-core/search/core/lexical-alignment.ts';
import {withSearchRequest} from './vendor/wigolo-core/request.ts';
import {asksForGovernmentPolicyAuthority,isGovernmentPolicySource,policyAuthoritySites,isSponsoredSearchResult,rankResearchCandidates,researchQuery} from '../research/requirements.ts';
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
   const scopes=[...query.matchAll(/(?:^|[\s(])site:([a-z0-9.-]+)(\/[^\s")]+)?/gi)].map(m=>({host:m[1].toLowerCase(),path:(m[2]??'').toLowerCase()}));
   const scoped=(rows:any[])=>rows.filter(row=>!scopes.length||scopes.some(scope=>{try{const u=new URL(row.url),host=u.hostname.toLowerCase();return (host===scope.host||host.endsWith('.'+scope.host))&&u.pathname.toLowerCase().startsWith(scope.path);}catch{return false;}}));
   const relevant=(rows:any[])=>{const candidates=scoped(rows);return policy?rankResearchCandidates(query,query,candidates.map(row=>({...row,rrf:row.relevance_score??0}))):candidates;};
   // Reuse the original engine coordinator and shared physical request budget.
   // Search the public authority namespace only when policy discovery returned
   // no subject-matching official result, even if summaries match. This is a query rewrite, never a source URL.
   const subjectMatches=relevant(initial);
   // Reuse the existing fallback wave and physical request allowance. Quoted
   // model queries can be too restrictive; relax words without leaving their
   // requested authority, and never accept an engine ignoring that authority.
   const needsFallback=policy&&!subjectMatches.some(row=>isGovernmentPolicySource(row.url))||scopes.length&&!subjectMatches.length;
   const terms=query.replace(/(?:^|[\s(])site:[^\s)]+/gi,' ').replace(/["]/g,'');
   const authorityQuery=needsFallback?`${researchQuery(terms,terms,0,64)} ${scopes.length?(scopes.length>1?'('+scopes.map(s=>'site:'+s.host+s.path).join(' OR ')+')':'site:'+scopes[0].host+scopes[0].path):'('+policyAuthoritySites(query).join(' OR ')+')'}`:null;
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
   return {...first,results,outcomes:[...first.outcomes,...(general?.outcomes??[]),...(authority?.outcomes??[])],queryRewrites:authorityQuery?[{query:authorityQuery,reason:scopes.length&&!subjectMatches.length?'SITE_SCOPE_NO_MATCH':subjectMatches.length?'NO_POLICY_AUTHORITY_MATCH':'NO_POLICY_SUBJECT_MATCH'}]:[],degraded:first.degraded||results.length===0};
  });
 } finally {clearTimeout(deadline);controller.abort(new Error('Search wave completed'));}
}
