// XERJ handles indexing/ranking. Siftwing owns immutable text and citations.
import {createHash,randomUUID} from 'node:crypto';
import {splitIntoPassages} from '../research/paragraphs.ts';
import {retainedDocumentPassages} from '../documents/retained-passages.ts';
import {createSearchRuntime} from './runtime.mjs';
const index='siftwing-passages-v2';
const fault=(code:string,message:string)=>Object.assign(Error(message),{code});
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
// Reuse Wigolo paragraph boundaries; fill oversized gaps without dropping text.
export function indexPassages(text:string){
 const blocks=splitIntoPassages(text),ranges:any[]=[];let cursor=0;
 for(const block of [...blocks,{charStart:text.length,charEnd:text.length,text:''}]){
  for(let start=cursor;start<block.charStart;start+=1600){const end=Math.min(start+1800,block.charStart);if(text.slice(start,end).trim())ranges.push({start,end});}
  if(block.text)ranges.push({start:block.charStart,end:block.charEnd});cursor=block.charEnd;
 }
 const packed:any[]=[];
 for(const r of ranges){const previous=packed.at(-1);if(previous&&r.end-previous.start<=1800)previous.end=r.end;else packed.push({...r});}
 return packed.map(({start,end})=>({start,end,text:text.slice(start,end)}));
}
export function createLocalSearch({platform,evidenceStore,documentJobs,documents,runtime=createSearchRuntime({dataDir:platform.dataDir})}:any){
 let initialized=false,queue=Promise.resolve();const indexed=new Set<string>();
 async function request(path:string,body?:any,method='POST',signal?:AbortSignal){
  const endpoint=await runtime.ready();signal?.throwIfAborted();
  const response=await fetch(endpoint+path,{method,headers:{'content-type':typeof body==='string'?'application/x-ndjson':'application/json'},...(body===undefined?{}:{body:typeof body==='string'?body:JSON.stringify(body)}),signal:AbortSignal.any([AbortSignal.timeout(15000),...(signal?[signal]:[])])});
  const value=await response.json();if(!response.ok)throw fault('LOCAL_SEARCH_FAILED',`Local search returned HTTP ${response.status}`);return value;
 }
 async function sync(sources:any[],signal:AbortSignal){
  if(!initialized){const endpoint=await runtime.ready();const exists=await fetch(endpoint+'/'+index,{signal});if(exists.status===404)await request('/'+index,{mappings:{properties:{evidenceId:{type:'keyword'},textHash:{type:'keyword'},recordKey:{type:'keyword'},title:{type:'text'},body:{type:'text'},start:{type:'integer'},end:{type:'integer'}}}},'PUT',signal);else if(!exists.ok)throw fault('LOCAL_SEARCH_FAILED','Cannot inspect the local index');initialized=true;}
  for(const source of sources){
   signal.throwIfAborted();const key=source.key;if(indexed.has(key))continue;
   const chunks=indexPassages(source.text);if(chunks.length>10000)throw fault('LOCAL_SEARCH_BUDGET','Source exceeds the local indexing limit');
   for(let i=0;i<chunks.length;i+=100){const lines=chunks.slice(i,i+100).flatMap(p=>[JSON.stringify({index:{_index:index,_id:hash(key+':'+p.start)}}),JSON.stringify({evidenceId:source.id,textHash:source.textHash,title:source.title,body:p.text,start:p.start+source.offset,end:p.end+source.offset,recordKey:key})]);const result=await request('/_bulk?refresh=true',lines.join('\n')+'\n','POST',signal);if(result.errors)throw fault('LOCAL_INDEX_INCOMPLETE','Some passages were not indexed');}
   indexed.add(key);
  }
 }
 async function retrieve({question,collectionId,documentRunIds=[]}:any,{signal}:any){
  const collection=evidenceStore.getCollection(collectionId),all=collection.evidenceIds.map((id:string)=>evidenceStore.get(id));
  if(!all.length)throw fault('EMPTY_COLLECTION','Choose a collection containing saved sources');
  const sources:any[]=all.filter((s:any)=>s.text.trim()&&!/pdf/i.test(s.contentType)).map((s:any)=>({...s,offset:0,key:hash(s.id+':'+s.textHash)}));
  const retained=await retainedDocumentPassages({documentRunIds,allowed:new Set(collection.evidenceIds),documentJobs,documents,evidenceStore,signal});
  const gaps:any[]=[...retained.omissions.map((p:any)=>({...p,code:p.reason}))];
  for(const coverage of retained.documentCoverage)if(coverage.status!=='COMPLETE')gaps.push({evidenceId:coverage.evidenceId,code:'DOCUMENT_PARTIAL',message:'Only processed, eligible pages can be searched.'});
  for(const p of retained.passages){const source=evidenceStore.get(p.evidenceId),d=p.documentProvenance;
   const locator={documentRunId:d.documentRunId,documentId:d.documentId,page:d.page,channel:d.channel,documentTextHash:d.documentTextHash};
   sources.push({...source,text:p.text,textHash:d.documentTextHash,offset:p.start,documentLocator:locator,key:hash(JSON.stringify([source.id,locator,p.start,p.end,d.ocrReview?.id??null,d.machineOcrAdmission?.policy??null]))});
  }
  for(const source of all)if(!sources.some(s=>s.id===source.id))gaps.push({evidenceId:source.id,code:'NO_ELIGIBLE_PASSAGES',message:'No eligible retained text. Scanned text must pass automatic confidence and reading-order checks, or have an accepted exact review.'});
  // Serial writes; queries retain their own cancellation and collection filter.
  const pending=queue.then(()=>sync(sources,signal));queue=pending.catch(()=>{});await pending;signal.throwIfAborted();
  // The pinned Windows engine returns constant-score, unfiltered hits for
  // multi_match. Match the retained body explicitly: a title alone cannot
  // supply evidence, and actual BM25 order must reach the source budget.
  const result=sources.length?await request('/'+index+'/_search',{size:12,query:{bool:{must:[{match:{body:question}}],filter:[{terms:{recordKey:sources.map((s:any)=>s.key)}}]}}},'POST',signal):{hits:{hits:[]}};
  const allowed=new Map(sources.map((s:any)=>[s.key,s]));
  const passages=(result.hits?.hits??[]).map((hit:any)=>{
   const p=hit._source,source:any=allowed.get(p.recordKey);
   if(!source||p.textHash!==source.textHash||!Number.isSafeInteger(p.start)||!Number.isSafeInteger(p.end)||p.evidenceId!==source.id||p.start<source.offset||p.end<=p.start||p.end>source.offset+source.text.length||source.text.slice(p.start-source.offset,p.end-source.offset)!==p.body)throw fault('LOCAL_PASSAGE_MISMATCH','Indexed passage no longer matches retained evidence');
   return {evidenceId:source.id,start:p.start,end:p.end,text:p.body,textHash:source.textHash,score:hit._score,...(source.documentLocator?{documentLocator:source.documentLocator}:{})};
  });
  const id=randomUUID(),packet={id,question,collectionId,executionStatus:'SUCCEEDED',outcome:gaps.length?'PARTIAL':'COMPLETE',evidenceIds:[...new Set(passages.map((p:any)=>p.evidenceId))],passages,documentRunIds:[...new Set(passages.map((p:any)=>p.documentLocator?.documentRunId).filter(Boolean))],documentOmissions:retained.omissions,accessGaps:[...new Map(gaps.map(g=>[g.evidenceId+':'+g.code,{evidenceId:g.evidenceId,code:g.code,message:g.message??g.code}])).values()].slice(0,30),contradictions:[],requirements:[],retrieval:{engine:'xerj',mode:'lexical',local:true,reranker:false,index,collectionId,indexedSources:new Set(sources.map(s=>s.id)).size,passageCount:passages.length},semanticSupportVerified:false};
  signal.throwIfAborted();platform.save('evidencePacket',{id,kind:'retrieval',status:'SUCCEEDED',packet,createdAt:new Date().toISOString()});return packet;
 }
 return {retrieve,get:(id:string)=>platform.get('evidencePacket',id),result:(id:string)=>platform.get('evidencePacket',id).packet,close:()=>runtime.close()};
}
