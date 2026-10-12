import { withResearchStore } from './store.ts';
import { createResearchRun } from './research-state.ts';
import { deriveRequirements } from './requirements.ts';
import { deepResearch } from './collect.ts';
import { selectPassages } from './passage.ts';
export function createResearchService({platform,discovery,evidenceStore}: any) {
 const active=new Map<string,any>();let closed=false;
 const context={platform,evidenceStore};
 const get=(id:string)=>{const run=platform.getRun(id);if(run.kind!=='research')throw Error('RESEARCH_RUN_NOT_FOUND');return run;};
 function result(id:string) {
  const run=get(id);const ids=[...new Set<string>((run.research?.fetches??[]).filter((r:any)=>!r.evidenceId.startsWith('ERROR:')).map((r:any)=>r.evidenceId))];
  const passages=ids.flatMap(evidenceId=>{const item=evidenceStore.get(evidenceId);return selectPassages(item.text,`${run.question}\n${run.research.requirements.map((r:any)=>r.label).join('\n')}`).map(p=>({...p,evidenceId,url:item.finalUrl}));});
  const requirements=run.research.requirements.map((r:any)=>({...r,status:r.status==='satisfied'?'candidate_supported':r.status}));
  const sources=ids.map(evidenceId=>{const e=evidenceStore.get(evidenceId);return {evidenceId,sourceUrl:e.sourceUrl,finalUrl:e.finalUrl,title:e.title,bytesHash:e.bytesHash,textHash:e.textHash,retrievedAt:e.retrievedAt,sourceCompleteness:e.sourceCompleteness};});
  const accessGaps=run.research.fetches.filter((f:any)=>f.evidenceId.startsWith('ERROR:')).map((f:any)=>({url:f.canonicalUrl,code:f.contentHash}));
  return {runId:id,jobId:id,executionStatus:run.status,outcome:run.outcome??null,outcomeScope:'evidence_collection',question:run.question,requirements,evidenceIds:ids,sources,accessGaps,searchReceipts:run.searchReceipts??[],attempts:run.research.collectorCheckpoint?.attempts??{},documentGraph:run.packet?.documentGraph??{nodes:sources.map(s=>({evidenceId:s.evidenceId,url:s.finalUrl})),edges:run.research.collectorCheckpoint?.documentEdges??[]},passages,semanticSupportVerified:false,collectionSupport:'lexical_candidate_matching',stopReason:run.research.stopReason,budget:{maxSearches:run.research.maxSearches,maxFetches:run.research.maxFetches,searchesUsed:run.research.searchesUsed,fetchesUsed:run.research.fetchesUsed,remainingMs:run.remainingMs},warnings:run.warnings??[],contradictions:run.packet?.contradictions??[]};
 }
 function start(id:string) {
  if(closed)throw Error('RESEARCH_SERVICE_CLOSED');const run=get(id);if(active.has(id))return run;
  const activeStarted=Date.now();const remaining=Math.max(0,(run.remainingMs??run.deadlineMs??120000)-(run.activeBudgetStartedAt?Math.max(0,activeStarted-Date.parse(run.activeBudgetStartedAt)):0));
  if(remaining===0)return platform.save('run',{...run,status:'TIMED-OUT',remainingMs:0,outcome:run.research.fetches.some((f:any)=>!f.evidenceId.startsWith('ERROR:'))?'PARTIAL':'FAILED',finishedAt:new Date().toISOString()});
  run.status='RUNNING';run.startedAt??=new Date().toISOString();run.remainingMs=remaining;run.activeBudgetStartedAt=new Date(activeStarted).toISOString();platform.save('run',run);
  const controller=new AbortController();const state:any={controller,reason:null};active.set(id,state);
  state.done=withResearchStore(context,async()=>{
   const timer=setTimeout(()=>controller.abort(Error('RESEARCH_TIMEOUT')),remaining);
   const check=()=>controller.signal.throwIfAborted();
   try {
    const packet=await deepResearch({runId:id,deadlineMs:remaining},false,{
     search:async(query)=>{
      check();let response:any;try{response=await discovery.search({query,maxResults:8},{signal:controller.signal});check();}catch(error:any){check();response={ok:false,code:error.code??'SEARCH_FAILED',message:error.message,items:[]};}
      const current=get(id);current.searchReceipts??=[];current.searchReceipts.push({query,...response,createdAt:response.createdAt??new Date().toISOString()});platform.save('run',current);
      const seeds=(current.seedUrls??[]).map((url:string,index:number)=>({citationId:`seed:${index}`,url,title:`Seed source: ${current.question}`,snippet:current.question,rrf:1,rank:index+1,engines:['seed-input']}));
      const items=[...seeds,...(response.items??response.results??[])];
      return {...response,ok:seeds.length?true:(response.ok??true),items,evidenceId:response.evidenceId??response.snapshotId??response.id??`search:${id}:${current.searchReceipts.length}`};
     },
     fetch:async(url)=>{check();try{const response=await discovery.fetch({url},{signal:controller.signal,runId:id});check();if(response.ok===false)return response;const item=evidenceStore.get(response.evidenceId);return {ok:true,...response,url:item.finalUrl,title:item.title,text:item.text,warnings:response.warnings??[],citationId:item.id,evidenceId:item.id,contentHash:item.textHash,truncated:false};}catch(error:any){check();return {ok:false,code:error.code??'FETCH_FAILED',message:error.message};}},
    });
    check();const current=get(id);const count=current.research.fetches.filter((f:any)=>!f.evidenceId.startsWith('ERROR:')).length;
    const allMatched=current.research.requirements.length&&current.research.requirements.every((r:any)=>r.status==='satisfied');
    const incomplete=current.research.fetches.some((f:any)=>f.evidenceId.startsWith('ERROR:'))||current.research.fetches.some((f:any)=>!f.evidenceId.startsWith('ERROR:')&&evidenceStore.get(f.evidenceId).sourceCompleteness!=='full')||(current.searchReceipts??[]).some((r:any)=>r.ok===false||(r.engineOutcomes??r.telemetry??[]).some((o:any)=>o.ok===false||['error','timeout','blocked'].includes(o.kind??o.status))||(r.coverage?.enginesFailed??[]).length||r.coverage?.failed>0);
    platform.save('run',{...current,status:'SUCCEEDED',outcome:count?(allMatched&&!incomplete?'COMPLETE':'PARTIAL'):'FAILED',finishedAt:new Date().toISOString(),packet,warnings:packet.warnings??[]});
   }catch(error:any){const current=get(id);if(state.reason==='INTERRUPTED')platform.save('run',{...current,status:'RUNNING',statusMessage:'Research resumes from retained ledger after service restart'});else platform.save('run',{...current,status:state.reason??(controller.signal.aborted?'TIMED-OUT':'FAILED'),outcome:(current.research.fetches.some((f:any)=>!f.evidenceId.startsWith('ERROR:'))?'PARTIAL':'FAILED'),statusMessage:error.message,finishedAt:new Date().toISOString()});}
   finally{clearTimeout(timer);const current=get(id);delete current.activeBudgetStartedAt;platform.save('run',{...current,remainingMs:Math.max(0,remaining-(Date.now()-activeStarted))});active.delete(id);}
  });return get(id);
 }
 const api={
  create(args:any){if(closed)throw Error('RESEARCH_SERVICE_CLOSED');if(typeof args?.question!=='string'||!args.question.trim())throw Error('EMPTY_QUESTION');if(args.synthesize)throw Error('SYNTHESIS_NOT_AVAILABLE');for(const field of ['maxSearches','maxFetches','deadlineMs'])if(args[field]!==undefined&&(!Number.isSafeInteger(args[field])||args[field]<1))throw Error(`INVALID_${field.toUpperCase()}`);
   if(args.requirements!==undefined&&(!Array.isArray(args.requirements)||args.requirements.length>50||args.requirements.some((r:any)=>typeof r!=='string'||!r.trim()||r.length>1000)))throw Error('INVALID_REQUIREMENTS');
   if(args.seedUrls!==undefined&&(!Array.isArray(args.seedUrls)||args.seedUrls.length>50||args.seedUrls.some((url:any)=>{try{const u=new URL(url);return typeof url!=='string'||!['http:','https:'].includes(u.protocol)||u.username||u.password;}catch{return true;}})))throw Error('INVALID_SEED_URLS');
   const state=withResearchStore(context,()=>createResearchRun({...args,requirements:args.requirements?.length?args.requirements:deriveRequirements(args.question)}));const run=get(state.id);platform.save('run',{...run,question:args.question,seedUrls:[...new Set(args.seedUrls??[])],deadlineMs:Math.min(args.deadlineMs??120000,180000),createdAt:state.createdAt});return start(state.id);},
  get,result,
  export(id:string,format='json'){const packet=result(id);if(format==='json')return JSON.stringify(packet,null,2);if(format!=='markdown')throw Error('UNSUPPORTED_EXPORT_FORMAT');return `# ${packet.question}\n\nOutcome: ${packet.outcome}\n\nSemantic support verified: false\n\n${packet.requirements.map((r:any)=>`- ${r.label}: ${r.status}`).join('\n')}\n\n${packet.passages.map((p:any)=>`> ${p.text}\n\n[${p.evidenceId}](${p.url}) offsets ${p.start}–${p.end}`).join('\n\n')}`;},
  async pause(id:string){const state=active.get(id);if(!state)throw Error('RESEARCH_NOT_RUNNING');state.reason='PAUSED';state.controller.abort(Error('Research paused'));await state.done;return get(id);},
  async resume(id:string){if(get(id).status!=='PAUSED')throw Error('RESEARCH_NOT_PAUSED');return start(id);},
  async cancel(id:string){const run=get(id),state=active.get(id);if(state){state.reason='ABORTED';state.controller.abort(Error('Research cancelled'));await state.done;}else if(['READY','PAUSED'].includes(run.status))platform.save('run',{...run,status:'ABORTED',outcome:'PARTIAL'});return get(id);},
  async close(){closed=true;await Promise.all([...active.values()].map(async(state)=>{state.reason='INTERRUPTED';state.controller.abort(Error('Research service stopping'));await state.done;}));},
 };
 platform.research=api;
 for(const run of platform.listRuns())if(run.kind==='research'&&['RUNNING','READY'].includes(run.status))start(run.id);
 return api;
}
