import { withResearchStore } from './store.ts';
import { createResearchRun,recordResearchSearch,recordResearchFetch,canonicalUrl,canonicalQuery } from './research-state.ts';
import { deriveRequirements } from './requirements.ts';
import { deepResearch } from './collect.ts';
import { selectPassages } from './passage.ts';
import{planRecordsRoute,discoveredRecordsRoute,nativeRecordsSearch,selectedRecord,isLongmontRecordsPortal}from'./records-route.ts';
import{browserResearchSchema,browserRequested,renderResearchSource,renderShellFallback}from'./browser-plan.ts';
export function createResearchService({platform,discovery,evidenceStore,candidateSimilarity}: any) {
 const active=new Map<string,any>();let closed=false;
 const context={platform,evidenceStore};
 const get=(id:string)=>{const run=platform.getRun(id);if(run.kind!=='research')throw Error('RESEARCH_RUN_NOT_FOUND');return run;};
 function result(id:string) {
  const run=get(id);const ids=[...new Set<string>((run.research?.fetches??[]).filter((r:any)=>!r.evidenceId.startsWith('ERROR:')).map((r:any)=>r.evidenceId))];
  const passages=ids.flatMap(evidenceId=>{const item=evidenceStore.get(evidenceId);return selectPassages(item.text,`${run.question}\n${run.research.requirements.map((r:any)=>r.label).join('\n')}`).map(p=>({...p,evidenceId,url:item.finalUrl}));});
  const requirements=run.research.requirements.map((r:any)=>({...r,status:r.status==='satisfied'?'candidate_supported':r.status}));
  const sources=ids.map(evidenceId=>{const e=evidenceStore.get(evidenceId),records=(run.recordsAcquisitions??[]).find((r:any)=>r.evidenceId===evidenceId),browser=(run.browserAttempts??[]).find((a:any)=>a.response?.evidenceId===evidenceId);return {evidenceId,sourceUrl:e.sourceUrl,finalUrl:e.finalUrl,title:e.title,contentType:e.contentType,bytesHash:e.bytesHash,textHash:e.textHash,retrievedAt:e.retrievedAt,sourceCompleteness:e.sourceCompleteness,...((run.sourceAcquisitions??[]).find((a:any)=>a.evidenceId===evidenceId)?{extractionMethod:(run.sourceAcquisitions??[]).find((a:any)=>a.evidenceId===evidenceId).acquisition.extractionMethod,acquisition:(run.sourceAcquisitions??[]).find((a:any)=>a.evidenceId===evidenceId).acquisition}:{}),...(records?{recordsProvenance:records.recordsProvenance}: {}),...(browser?{browserProvenance:browser.response}:{})};});
  const accessGaps=run.research.fetches.filter((f:any)=>f.evidenceId.startsWith('ERROR:')).map((f:any)=>({url:f.canonicalUrl,code:f.contentHash}));
  for(const source of sources)if(source.acquisition?.failureKind)accessGaps.push({url:source.finalUrl,code:source.acquisition.failureKind});
  return {runId:id,jobId:id,executionStatus:run.status,outcome:run.outcome??null,outcomeScope:'evidence_collection',question:run.question,requirements,evidenceIds:ids,sources,accessGaps,browser:run.browser?{plan:run.browser,attempts:run.browserAttempts??[],omissions:run.browserOmissions??[],chargedResponseBytes:(run.browserAttempts??[]).reduce((n:number,a:any)=>n+(a.chargedBytes??a.allocatedBytes),0),actualKnownResponseBytes:(run.browserAttempts??[]).every((a:any)=>a.status==='SUCCEEDED')?(run.browserAttempts??[]).reduce((n:number,a:any)=>n+a.chargedBytes,0):null,byteScope:'aggregate original HTTP response bytes; uncertain attempts reserve maximum',requestScope:'maxRequests per render; collector fetch count separate'}:null,searchReceipts:(run.searchReceipts??[]).map((receipt:any)=>({...receipt,engineOutcomes:(receipt.engineOutcomes??[]).map((o:any)=>({...o,...(['blocked','empty'].includes(o.status)?{nativeStatus:o.status,status:o.status==='blocked'?'error':'ok'}:{})}))})),recordsRoute:run.recordsRoute??null,planning:run.executionPlan??null,candidateRanking:run.candidateRanking??null,attempts:run.research.collectorCheckpoint?.attempts??{},documentGraph:run.packet?.documentGraph??{nodes:sources.map(s=>({evidenceId:s.evidenceId,url:s.finalUrl})),edges:run.research.collectorCheckpoint?.documentEdges??[]},passages,semanticSupportVerified:false,collectionSupport:'lexical_candidate_matching',stopReason:run.research.stopReason,budget:{deadlineMs:run.deadlineMs,requestTimeoutMs:discovery.limits?.().requestTimeoutMs??null,requestBudgetScope:'logical searches and source fetches; robots checks and bounded redirects are additional requests',maxDownloadBytes:run.maxDownloadBytes??2000000,maxSearches:run.research.maxSearches,maxFetches:run.research.maxFetches,searchesUsed:Math.max(run.research.searchesUsed,(run.searchDispatches??[]).length),searchResultsConsumed:run.research.searchesUsed,fetchesUsed:run.research.fetchesUsed,remainingMs:run.remainingMs},warnings:run.warnings??[],contradictions:run.packet?.contradictions??[]};
 }
 function start(id:string,hooks:any={}) {
  if(closed)throw Error('RESEARCH_SERVICE_CLOSED');const run=get(id);if(active.has(id))return run;
  const activeStarted=Date.now();const remaining=Math.max(0,(run.remainingMs??run.deadlineMs??120000)-(run.activeBudgetStartedAt?Math.max(0,activeStarted-Date.parse(run.activeBudgetStartedAt)):0));
  if(remaining===0)return platform.save('run',{...run,status:'TIMED-OUT',remainingMs:0,outcome:run.research.fetches.some((f:any)=>!f.evidenceId.startsWith('ERROR:'))?'PARTIAL':'FAILED',finishedAt:new Date().toISOString()});
  run.status='RUNNING';run.startedAt??=new Date().toISOString();run.remainingMs=remaining;run.activeBudgetStartedAt=new Date(activeStarted).toISOString();platform.save('run',run);
  const controller=new AbortController();const state:any={controller,reason:null};active.set(id,state);
  state.done=withResearchStore(context,async()=>{
   const timer=setTimeout(()=>controller.abort(Error('RESEARCH_TIMEOUT')),remaining);
   const check=()=>controller.signal.throwIfAborted();
   try {
    // A stopped native dispatch must not disappear from the logical budget and
    // be retried after restart. Preserve its explicit uncertain checkpoint.
    const recovering=get(id);if(recovering.recordsRoute?.attempted&&recovering.recordsRoute.collectorQuery&&!recovering.research.searches.some((s:any)=>s.query===recovering.recordsRoute.collectorQuery)){recordResearchSearch(id,recovering.recordsRoute.collectorQuery,'ERROR:RECORDS_INTERRUPTED',[],false,0,false,{failureCode:'RECORDS_INTERRUPTED'});const updated=get(id);platform.save('run',{...updated,recordsRoute:{...updated.recordsRoute,status:'INTERRUPTED'},searchReceipts:[...(updated.searchReceipts??[]),{query:updated.recordsRoute.collectorQuery,ok:false,code:'RECORDS_INTERRUPTED',items:[],createdAt:new Date().toISOString()}]});}
    for(const attempt of get(id).browserAttempts??[]){if(attempt.status==='SUCCEEDED'&&!get(id).research.fetches.some((f:any)=>f.canonicalUrl===attempt.canonicalUrl)){const source=evidenceStore.get(attempt.response.evidenceId);recordResearchFetch(id,attempt.canonicalUrl,source.id,source.textHash,false,source.text.length);}if(attempt.status==='STARTED'){const current=get(id);current.browserAttempts=current.browserAttempts.map((a:any)=>a.canonicalUrl===attempt.canonicalUrl?{...a,status:'UNCERTAIN',chargeScope:'reserved maximum after interrupted process; actual bytes unknown'}:a);platform.save('run',current);}if(['STARTED','UNCERTAIN','FAILED'].includes(attempt.status)&&!get(id).research.fetches.some((f:any)=>f.canonicalUrl===attempt.canonicalUrl))recordResearchFetch(id,attempt.canonicalUrl,`ERROR:BROWSER_ATTEMPT_NOT_REPLAYED:${get(id).research.fetchesUsed+1}`,'BROWSER_ATTEMPT_NOT_REPLAYED');}
    const packet=await deepResearch({runId:id,deadlineMs:remaining,plannedQueries:get(id).executionPlan?.searches},false,{
     rankCandidates:candidateSimilarity&&get(id).executionPlan?.samplingUsed?async(items:any[])=>{
      check();if(get(id).candidateRanking?.method==='lexical-fallback')return items;const sources=items.slice(0,32).map((item,index)=>({item,index})).filter(({item})=>!item.engines?.includes('planned-authority-entry')&&(!item.engines?.includes('wigolo-planner')||item.engines?.includes('retained-source-lead'))).map(({item,index})=>({id:String(index),text:(item.title+'\n'+item.snippet).slice(0,1600),textHash:''}));
      // A query copied into a planned lead is intent, not a source description.
      // It must never receive a perfect semantic score by matching itself.
      if(!sources.length)return items;
      try{
       const rows=await candidateSimilarity.rank(get(id).question,sources,{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(12000)])});check();
       const scores=new Map(rows.map((row:any)=>[row.evidenceId,row.score]));
       const current=get(id);current.candidateRanking={method:'local-minilm',scope:'untrusted-acquisition-leads-only',factualSupport:false};platform.save('run',current);
       return items.map((item,index)=>({...item,candidateSimilarity:scores.get(String(index))??null})).sort((a,b)=>(b.candidateSimilarity??-1)-(a.candidateSimilarity??-1));
      }catch(error:any){check();const current=get(id);current.candidateRanking={method:'lexical-fallback',code:error.code??'LOCAL_CANDIDATE_RANKING_UNAVAILABLE',factualSupport:false};platform.save('run',current);return items;}
     }:undefined,
     refinePlan:hooks.refinePlan?async(context:any)=>{
      check();const current=get(id);
      if(current.executionPlan?.refinement)return;
      platform.save('run',{...current,executionPlan:{...current.executionPlan,refinement:{status:'DISPATCHED',startedAt:new Date().toISOString()}}});
      const refined=await hooks.refinePlan(context,{signal:controller.signal});check();
      const latest=get(id),prefix=latest.executionPlan.searches.slice(0,context.searchesUsed);
      const suffix=[...new Set<string>((refined?.searches??[]).filter((q:any)=>typeof q==='string'&&q.trim()&&q.length<=250))].filter(q=>!prefix.includes(q)).slice(0,context.remainingSearches);
      const searches=suffix.length?[...prefix,...suffix]:latest.executionPlan.searches;
      const leads=(refined?.urls??[]).filter((value:any)=>{try{const u=new URL(value);return typeof value==='string'&&['http:','https:'].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}});
      const urls=[...new Set<string>([...leads,...latest.executionPlan.urls])].slice(0,20);
      platform.save('run',{...latest,executionPlan:{...latest.executionPlan,searches,urls,refinement:{...latest.executionPlan.refinement,...refined,searches:suffix,status:suffix.length||leads.length?'SUCCEEDED':'FALLBACK'}}});
      return searches;
     }:undefined,
     search:async(query)=>{
      check();let response:any;const prior=get(id),native=prior.recordsRoute&&!prior.recordsRoute.attempted;
      if(native){prior.recordsRoute={...prior.recordsRoute,attempted:true,status:'DISPATCHING',collectorQuery:query};platform.save('run',prior);}
      // Adapt Wigolo executor.executeSearches' concurrent dispatch to pairs.
      // Keep two unused slots for evidence-informed refinement. Reservations
      // are durable before network I/O; a lost process cannot replay a request.
      const dispatch=async(q:string)=>{
       check();const before=get(id),key=canonicalQuery(q);
       const receipt=(before.searchReceipts??[]).find((r:any)=>canonicalQuery(r.query)===key);
       if(receipt)return receipt;
       const reserved=(before.searchDispatches??[]).find((r:any)=>r.key===key);
       if(reserved){const interrupted={ok:false,code:'SEARCH_INTERRUPTED',items:[],query:q,createdAt:new Date().toISOString()};before.searchDispatches=before.searchDispatches.map((r:any)=>r.key===key?{...r,status:'UNCERTAIN'}:r);before.searchReceipts??=[];before.searchReceipts.push(interrupted);platform.save('run',before);return interrupted;}
       if((before.searchDispatches??[]).length>=before.research.maxSearches)return {ok:false,code:'SEARCH_BUDGET_EXHAUSTED',items:[],query:q};
       before.searchDispatches??=[];before.searchDispatches.push({key,query:q,status:'STARTED',startedAt:new Date().toISOString()});platform.save('run',before);
       let found:any;
       try{found=await discovery.search({query:q,maxResults:8},{signal:controller.signal});check();}
       catch(error:any){check();found={ok:false,code:error.code??'SEARCH_FAILED',message:error.message,items:[]};}
       const latest=get(id);latest.searchDispatches=latest.searchDispatches.map((r:any)=>r.key===key?{...r,status:'SETTLED',finishedAt:new Date().toISOString()}:r);
       latest.searchReceipts??=[];latest.searchReceipts.push({query:q,...found,createdAt:found.createdAt??new Date().toISOString()});platform.save('run',latest);return found;
      };
      if(!native&&prior.executionPlan?.samplingUsed){
       const queries=[query],next=prior.executionPlan.searches[prior.research.searchesUsed+1];
       if(prior.research.maxSearches>=4&&prior.research.searchesUsed%2===0&&next&&canonicalQuery(next)!==canonicalQuery(query))queries.push(next);
       const settled=await Promise.allSettled(queries.map(dispatch));check();
       const first=settled[0];if(first.status==='rejected')throw first.reason;response=first.value;
      }else{
       try{response=native?await nativeRecordsSearch({run:get(id),discovery,signal:controller.signal,runId:id}):await discovery.search({query,maxResults:8},{signal:controller.signal});check();}catch(error:any){check();response={ok:false,code:error.code??(native?'RECORDS_SEARCH_FAILED':'SEARCH_FAILED'),message:error.message,items:[]};}
       const latest=get(id);if(native)latest.recordsRoute=response.route??{...latest.recordsRoute,status:'FAILED'};latest.searchReceipts??=[];latest.searchReceipts.push({query,...response,createdAt:response.createdAt??new Date().toISOString()});platform.save('run',latest);
      }
      const current=get(id);if(!current.recordsRoute)current.recordsRoute=discoveredRecordsRoute(current.question,response.items??response.results??[]);platform.save('run',current);
      const seeds=(current.seedUrls??[]).filter((url:string)=>!(current.recordsRoute&&isLongmontRecordsPortal(url))).map((url:string,index:number)=>({citationId:`seed:${index}`,url,title:`Seed source: ${current.question}`,snippet:current.question,rrf:1,rank:index+1,engines:['seed-input']}));
      // Planned URLs are untrusted leads, not explicit seeds. The existing
      // relevance/authority ranking and guarded fetch still decide acquisition.
      // Reuse explicit planner site scopes for its URL leads; unrelated hosts cannot borrow query intent.
      const scopedHosts=(current.executionPlan?.authorityEntryPoints??[]).map((entry:any)=>new URL(entry.url).hostname);
      const planned=(current.executionPlan?.urls??[]).filter((url:string)=>{const host=new URL(url).hostname;return !scopedHosts.length||scopedHosts.some((scope:string)=>host===scope||host.endsWith('.'+scope));}).map((url:string)=>{const retained=current.executionPlan?.retainedLeads?.find((s:any)=>s.url===url),entry=current.executionPlan?.authorityEntryPoints?.find((s:any)=>s.url===url);const pathname=new URL(url).pathname,topicIntent=!entry&&pathname!=='/'&&!/\/(?:index|default)(?:\.[^/]+)?\/?$/i.test(pathname);return {url,title:retained?.title??pathname.replace(/[-_/]+/g,' '),snippet:retained?.snippet??(entry?`${current.question} ${entry.query}`:topicIntent?current.question:''),rrf:0,engines:[...(topicIntent?['wigolo-planner']:[]),...((current.executionPlan?.refinement?.urls??[]).includes(url)?['wigolo-refinement']:[]),...(retained?['retained-source-lead']:entry?['planned-authority-entry']:[])]};});
      const items=[...seeds,...(response.items??response.results??[]),...planned];
      return {...response,ok:seeds.length||planned.length?true:(response.ok??true),items,evidenceId:response.evidenceId??response.snapshotId??response.id??`search:${id}:${current.searchReceipts?.length??0}`};
     },
     fetch:async(url)=>{check();try{const maxDownloadBytes=get(id).maxDownloadBytes??2000000,selected=selectedRecord(get(id),url),requestedBrowser=browserRequested(get(id).browser,url);if(selected&&requestedBrowser){const current=get(id);current.browserOmissions??=[];current.browserOmissions.push({url,code:'NATIVE_RECORDS_PDF_BROWSER_OMITTED',reason:'Native catalogue-selected document remains on original-byte download path'});platform.save('run',current);}let response=selected?await discovery.recordsDownload({...selected,maxDownloadBytes},{signal:controller.signal,runId:id}):requestedBrowser?await renderResearchSource({platform,evidenceStore,get,runId:id,url,signal:controller.signal}):await discovery.fetch({url,maxDownloadBytes},{signal:controller.signal,runId:id});if(!selected&&!requestedBrowser)response=await renderShellFallback({platform,evidenceStore,get,runId:id,url,signal:controller.signal,response});check();if(response.ok===false)return response;const item=evidenceStore.get(response.evidenceId);if(response.acquisition){const current=get(id);current.sourceAcquisitions??=[];current.sourceAcquisitions.push({evidenceId:item.id,acquisition:response.acquisition});platform.save('run',current);}if(selected){const current=get(id);current.recordsAcquisitions??=[];current.recordsAcquisitions.push({evidenceId:item.id,recordsProvenance:{...response.recordsProvenance,downloadSnapshotId:response.downloadSnapshotId}});platform.save('run',current);}return {ok:true,...response,url:item.finalUrl,title:item.title,text:item.text,warnings:response.warnings??[],citationId:item.id,evidenceId:item.id,contentHash:item.textHash,truncated:false};}catch(error:any){check();return {ok:false,code:error.status?`HTTP_${error.status}`:error.code??'FETCH_FAILED',message:error.message};}},
    });
    check();const current=get(id);const count=current.research.fetches.filter((f:any)=>!f.evidenceId.startsWith('ERROR:')).length;
    const allMatched=current.research.requirements.length&&current.research.requirements.every((r:any)=>r.status==='satisfied');
    const recordsPending=current.recordsRoute&&!current.recordsRoute.attempted;
    const incomplete=recordsPending||current.research.fetches.some((f:any)=>f.evidenceId.startsWith('ERROR:'))||current.research.fetches.some((f:any)=>!f.evidenceId.startsWith('ERROR:')&&evidenceStore.get(f.evidenceId).sourceCompleteness!=='full')||(current.searchReceipts??[]).some((r:any)=>r.ok===false||r.nativeRecords?.outcome==='PARTIAL'||r.nativeRecords?.status==='FAILED'||(r.engineOutcomes??r.telemetry??[]).some((o:any)=>o.partial===true||o.ok===false||['error','timeout','blocked'].includes(o.kind??o.status))||(r.coverage?.enginesFailed??[]).length||r.coverage?.failed>0);
    platform.save('run',{...current,status:'SUCCEEDED',outcome:count?(allMatched&&!incomplete?'COMPLETE':'PARTIAL'):'FAILED',finishedAt:new Date().toISOString(),packet,warnings:[...new Set([...(packet.warnings??[]),...(current.searchReceipts??[]).flatMap((r:any)=>r.warnings??[]),...(recordsPending?['NATIVE_RECORDS_QUERY_BUDGET_EXHAUSTED']:[])])]});
   }catch(error:any){const current=get(id);if(state.reason==='INTERRUPTED')platform.save('run',{...current,status:'RUNNING',statusMessage:'Research resumes from retained ledger after service restart'});else platform.save('run',{...current,status:state.reason??(controller.signal.aborted?'TIMED-OUT':'FAILED'),outcome:(current.research.fetches.some((f:any)=>!f.evidenceId.startsWith('ERROR:'))?'PARTIAL':'FAILED'),statusMessage:error.message,finishedAt:new Date().toISOString()});}
   finally{clearTimeout(timer);const current=get(id);delete current.activeBudgetStartedAt;platform.save('run',{...current,remainingMs:Math.max(0,remaining-(Date.now()-activeStarted))});active.delete(id);}
  });return get(id);
 }
 const api={
  create(args:any,hooks:any={}){if(closed)throw Error('RESEARCH_SERVICE_CLOSED');if(typeof args?.question!=='string'||!args.question.trim())throw Error('EMPTY_QUESTION');if(args.synthesize)throw Error('SYNTHESIS_NOT_AVAILABLE');for(const field of ['maxSearches','maxFetches','deadlineMs'])if(args[field]!==undefined&&(!Number.isSafeInteger(args[field])||args[field]<1))throw Error(`INVALID_${field.toUpperCase()}`);
   if(args.executionPlan!==undefined){const p=args.executionPlan;if(!p||!Array.isArray(p.searches)||p.searches.length>5||p.searches.some((q:any)=>typeof q!=='string'||!q.trim()||q.length>250)||!Array.isArray(p.urls)||p.urls.length>20||p.urls.some((v:any)=>{try{const u=new URL(v);return !['http:','https:'].includes(u.protocol)||!!u.username||!!u.password;}catch{return true;}}))throw Error('INVALID_EXECUTION_PLAN');}
   const browser=args.browser===undefined?undefined:browserResearchSchema.parse(args.browser);
   if(args.maxDownloadBytes!==undefined&&(!Number.isSafeInteger(args.maxDownloadBytes)||args.maxDownloadBytes<1||args.maxDownloadBytes>20000000))throw Error('INVALID_MAXDOWNLOADBYTES');
   if(args.requirements!==undefined&&(!Array.isArray(args.requirements)||args.requirements.length>50||args.requirements.some((r:any)=>typeof r!=='string'||!r.trim()||r.length>1000)))throw Error('INVALID_REQUIREMENTS');
   if(args.seedUrls!==undefined&&(!Array.isArray(args.seedUrls)||args.seedUrls.length>50||args.seedUrls.some((url:any)=>{try{const u=new URL(url);return typeof url!=='string'||!['http:','https:'].includes(u.protocol)||u.username||u.password;}catch{return true;}})))throw Error('INVALID_SEED_URLS');
   const mergedSeeds=[...new Map([...(args.seedUrls??[]),...(browser?.urls??[])].map((url:string)=>[canonicalUrl(url),url])).values()];if(mergedSeeds.length>50)throw Error('INVALID_SEED_URLS');
   const state=withResearchStore(context,()=>createResearchRun({...args,requirements:args.requirements?.length?args.requirements:deriveRequirements(args.question)}));const run=get(state.id);platform.save('run',{...run,question:args.question,maxDownloadBytes:args.maxDownloadBytes??2000000,seedUrls:mergedSeeds,executionPlan:args.executionPlan,browser,browserAttempts:browser?[]:undefined,recordsRoute:planRecordsRoute(args.question,args.seedUrls??[]),deadlineMs:Math.min(args.deadlineMs??120000,180000),createdAt:state.createdAt});return start(state.id,hooks);},
  get,result,
  export(id:string,format='json'){const packet=result(id);if(format==='json')return JSON.stringify(packet,null,2);if(format!=='markdown')throw Error('UNSUPPORTED_EXPORT_FORMAT');return `# ${packet.question}\n\nOutcome: ${packet.outcome}\n\nSemantic support verified: false\n\n${packet.requirements.map((r:any)=>`- ${r.label}: ${r.status}`).join('\n')}\n\n${packet.passages.map((p:any)=>`> ${p.text}\n\n[${p.evidenceId}](${p.url}) offsets ${p.start}–${p.end}`).join('\n\n')}`;},
  async pause(id:string){const state=active.get(id);if(!state)throw Error('RESEARCH_NOT_RUNNING');state.reason='PAUSED';state.controller.abort(Error('Research paused'));await state.done;return get(id);},
  async resume(id:string){if(get(id).status!=='PAUSED')throw Error('RESEARCH_NOT_PAUSED');return start(id);},
  async cancel(id:string){const run=get(id),state=active.get(id);if(state){state.reason='CANCELLED';state.controller.abort(Error('Research cancelled'));await state.done;}else if(['READY','PAUSED'].includes(run.status))platform.save('run',{...run,status:'CANCELLED',outcome:'PARTIAL',statusMessage:'Research cancelled',finishedAt:new Date().toISOString()});return get(id);},
  async close(){closed=true;await Promise.all([...active.values()].map(async(state)=>{state.reason='INTERRUPTED';state.controller.abort(Error('Research service stopping'));await state.done;}));await candidateSimilarity?.close();},
 };
 platform.research=api;
 for(const run of platform.listRuns())if(run.kind==='research'&&['RUNNING','READY'].includes(run.status))start(run.id);
 return api;
}
