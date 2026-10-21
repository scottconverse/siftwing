// Adapt Wigolo's retained-candidate semantic ranking to the already bundled
// XERJ Candle backend. No embedding proxy, download, or external reranker.
import {randomUUID} from 'node:crypto';
import {createSearchRuntime} from './runtime.mjs';
export function createLocalSimilarity({dataDir,runtime=createSearchRuntime({dataDir,mode:'neural'})}:any){
 return {
  async rank(query:string,sources:any[],{signal,maxPassagesPerSource=1}:any){
   signal.throwIfAborted();
   if(!sources.length)return [];
   if(sources.length>1000)throw Object.assign(Error('Similarity candidate limit exceeded'),{code:'SIMILARITY_BUDGET'});
   const chunks:any[]=[];
   for(const source of sources)for(let start=0;start<source.text.length;start+=1000){
    if(chunks.length>=10000)throw Object.assign(Error('Similarity text exceeds the 10000-chunk request budget'),{code:'SIMILARITY_BUDGET'});
    const end=Math.min(source.text.length,start+1200);chunks.push({id:source.id+':'+start,source,start,end,body:source.text.slice(start,end)});if(end===source.text.length)break;
   }
   const endpoint=await runtime.ready({signal});signal.throwIfAborted();
   const index='siftwing-related-'+randomUUID(),allowed=new Map(chunks.map(chunk=>[chunk.id,chunk]));
   const request=async(path:string,body:any,method='POST')=>{
    const response=await fetch(endpoint+path,{method,headers:{'content-type':typeof body==='string'?'application/x-ndjson':'application/json'},...(body?{body:typeof body==='string'?body:JSON.stringify(body)}:{}),signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])});
    const value=await response.json();if(!response.ok)throw Object.assign(Error('Local similarity request failed'),{code:'SIMILARITY_FAILED'});return value;
   };
   let created=false;
   try{
    await request('/'+index,{mappings:{properties:{body:{type:'semantic_text'},evidenceId:{type:'keyword'},textHash:{type:'keyword'}}}},'PUT');created=true;
    for(let offset=0;offset<chunks.length;offset+=100){signal.throwIfAborted();const batch=chunks.slice(offset,offset+100),lines=batch.flatMap(chunk=>[JSON.stringify({index:{_index:index,_id:chunk.id}}),JSON.stringify({body:chunk.body,evidenceId:chunk.id,textHash:chunk.source.textHash})]);const stored=await request('/_bulk?refresh=true',lines.join('\n')+'\n');if(stored.errors)throw Object.assign(Error('Semantic chunk indexing failed'),{code:'SIMILARITY_INDEX_INCOMPLETE'});}
    const result=await request('/'+index+'/_search',{size:Math.min(chunks.length,10000),query:{semantic:{field:'body',query:query.slice(0,1600)}}});
    const best=new Map<string,any[]>(),perSource=Math.max(1,Math.min(12,Number.isSafeInteger(maxPassagesPerSource)?maxPassagesPerSource:1));
    for(const hit of result.hits?.hits??[]){
     const chunk:any=allowed.get(hit._source?.evidenceId),source=chunk?.source;
     if(!source||hit._source.textHash!==source.textHash||hit._source.body!==chunk.body||!Number.isFinite(hit._score))throw Object.assign(Error('Similarity identity mismatch'),{code:'SIMILARITY_IDENTITY_MISMATCH'});
     const rows=best.get(source.id)??[];rows.push({evidenceId:source.id,textHash:source.textHash,score:hit._score,start:chunk.start,end:chunk.end,text:chunk.body});rows.sort((a,b)=>b.score-a.score);best.set(source.id,rows.slice(0,perSource));
    }
    return [...best.values()].flat().sort((a,b)=>b.score-a.score);
   }finally{
    // Cleanup must complete even when the caller cancels. Only this random
    // request's index is removed; no unrelated saved index is touched.
    if(created){const response=await fetch(endpoint+'/'+index,{method:'DELETE',signal:AbortSignal.timeout(5000)});if(!response.ok&&response.status!==404)throw Object.assign(Error('Similarity scratch cleanup failed'),{code:'SIMILARITY_CLEANUP_FAILED'});}
   }
  },
  close:()=>runtime.close(),
 };
}
