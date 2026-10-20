// Existing Actor/API glue around actual Wigolo planning and grounded extraction.
import {z} from 'zod';
import {planExecution} from './vendor/wigolo/agent/planner.ts';
import {preFilterCandidates} from './vendor/wigolo/agent/relevance.ts';
import {validateExtractionSchema} from '../extraction/schema.ts';
import {canonicalForCrawl} from './vendor/wigolo/crawl/url-utils.ts';
import {rankResearchCandidates} from './requirements.ts';
const url=z.string().url().max(8000).refine(value=>{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password;});
const schema=z.object({question:z.string().trim().min(1).max(10000),schema:z.record(z.unknown()),urls:z.array(url).max(20).default([]),routeId:z.string().min(1).max(200).optional(),modelPlanning:z.boolean().optional(),maxSearches:z.number().int().min(0).max(5).default(3),maxPages:z.number().int().min(1).max(10).default(3),deadlineMs:z.number().int().min(1000).max(300000).default(120000),maxTokens:z.number().int().min(64).max(8192).default(2000)}).strict();
export function loopbackActorService(value='http://127.0.0.1:4310'){
 const u=new URL(value);if(u.protocol!=='http:'||u.hostname!=='127.0.0.1'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('ACTOR_SERVICE_MUST_BE_LOOPBACK');return u.origin;
}
export async function researchExtract(raw:any,{call,signal:caller}:any){
 const input=schema.parse(raw);validateExtractionSchema(input.schema);
 if(input.modelPlanning&&!input.routeId)throw Error('AGENT_ROUTE_REQUIRED');
 const signal=AbortSignal.any([AbortSignal.timeout(input.deadlineMs),...(caller?[caller]:[])]),started=Date.now(),expires=started+input.deadlineMs,omissions:any[]=[],planningReceipts:string[]=[],searchReceipts:any[]=[],rows:any[]=[];
 const left=()=>{signal.throwIfAborted();return Math.max(1,expires-Date.now());};
 const invoke=(name:string,args:any)=>{left();return call(name,args,{signal});};
 const useModel=input.modelPlanning??!!input.routeId;
 const sampling=useModel?{getClientCapabilities:()=>({sampling:{}}),createMessage:async({messages,maxTokens}:any)=>{
  try{const generated=await invoke('model_generate',{routeId:input.routeId,prompt:messages.map((message:any)=>message.content.text).join('\n'),maxTokens,timeoutMs:Math.min(15000,left())});
   if(generated.receipt?.id)planningReceipts.push(generated.receipt.id);
   return {model:generated.receipt?.actual?.modelId??'unknown',content:{type:'text',text:generated.text}};
  }catch(error:any){omissions.push({stage:'plan',code:signal.aborted?'AGENT_DEADLINE':error.code??'MODEL_PLAN_FAILED'});throw error;}
 }}:undefined;
 const upstream=await planExecution(input.question,input.urls,sampling);left();
 // Model queries and URLs are untrusted leads. Enforce Siftwing bounds before
 // using the upstream plan; URL acquisition still goes through guarded APIs.
 const queries=[...new Set(upstream.searches.filter((query:any)=>typeof query==='string'&&query.trim()).map((query:string)=>query.trim().slice(0,250)))].slice(0,input.maxSearches);
 const candidates=new Map<string,any>(),add=(item:any)=>{const checked=url.safeParse(item?.url);if(!checked.success){omissions.push({stage:'source',code:'INVALID_PLANNED_URL'});return;}const key=canonicalForCrawl(checked.data),rankScore=item.rrf??item.relevanceScore??item.relevance_score??0;if(!candidates.has(key))candidates.set(key,{...item,url:key,rrf:Number.isFinite(rankScore)?rankScore:0});};
 for(const rawUrl of [...input.urls,...upstream.urls.slice(0,20)])add({url:rawUrl,title:input.question,snippet:input.question,seed:true});
 if(useModel&&!upstream.samplingUsed)omissions.push({stage:'plan',code:'MODEL_PLAN_FALLBACK',message:'The requested model did not produce a usable plan; upstream keyword planning was used.'});
 let searches=0;
 for(const query of queries){try{
  searches++;
  const response=await invoke('web_search',{query,maxResults:10});searchReceipts.push({query,ok:response.ok!==false,coverage:response.coverage??null,engineOutcomes:response.engineOutcomes??[]});
  if(response.ok===false){omissions.push({stage:'search',query,code:response.code??'SEARCH_FAILED'});continue;}
  for(const item of response.items??response.results??[])add(item);
 }catch(error:any){if(caller?.aborted)throw caller.reason;omissions.push({stage:'search',query,code:signal.aborted?'AGENT_DEADLINE':error.code??'SEARCH_FAILED'});if(signal.aborted)break;}}
 const filtered=preFilterCandidates([...candidates.values()]);for(const rejected of filtered.excluded)omissions.push({stage:'source',url:rejected.item.url,code:rejected.reason});
 const seeded=filtered.kept.filter((item:any)=>item.seed),ranked=rankResearchCandidates(input.question,input.question,filtered.kept.filter((item:any)=>!item.seed));
 const selected=[...seeded,...ranked].slice(0,input.maxPages);let fetched=0;
 for(const item of selected){try{
  fetched++;const result=await invoke('document_extract',{url:item.url,mode:'schema',schema:input.schema,...(input.routeId?{routeId:input.routeId,maxTokens:input.maxTokens,timeoutMs:Math.min(45000,left()),maxRepairs:0}:{} )});
  if(result.ok===false)throw Object.assign(Error('Schema extraction failed'),{code:result.code??result.error?.code});
  rows.push({...result,url:item.url});if(result.status!=='COMPLETE'||result.sourceCompleteness!=='full')omissions.push({stage:'extract',url:item.url,evidenceId:result.evidenceId,code:'SCHEMA_OR_SOURCE_PARTIAL'});
 }catch(error:any){if(caller?.aborted)throw caller.reason;omissions.push({stage:'extract',url:item.url,code:signal.aborted?'AGENT_DEADLINE':error.code??'EXTRACTION_FAILED'});if(signal.aborted)break;}}
 if(filtered.kept.length>selected.length)omissions.push({stage:'source',code:'PAGE_LIMIT',count:filtered.kept.length-selected.length});
 if(upstream.searches.length>queries.length)omissions.push({stage:'search',code:'SEARCH_LIMIT',count:upstream.searches.length-queries.length});
 const populated=rows.some(row=>Object.keys(row.data??{}).length);
 return {status:!populated?'EMPTY':omissions.length?'PARTIAL':'COMPLETE',outcomeScope:'requested-schema-fields-only',question:input.question,rows,plan:{searches:queries,urls:upstream.urls.slice(0,20),notes:upstream.notes,samplingUsed:upstream.samplingUsed,receiptIds:planningReceipts,excludedUrls:upstream.excluded_urls??[]},searchReceipts,omissions,...(!populated?{emptyReason:'No requested fields could be grounded in retained sources. No free-text answer is substituted.'}:{}),budget:{searches,fetches:fetched,maxSearches:input.maxSearches,maxPages:input.maxPages,durationMs:Date.now()-started},semanticSupportVerified:false,exhaustive:false};
}
