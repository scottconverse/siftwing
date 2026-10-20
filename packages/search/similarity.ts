// Adapt Wigolo's retained-candidate semantic ranking to the already bundled
// XERJ Candle backend. No embedding proxy, download, or external reranker.
import {randomUUID} from 'node:crypto';
import {createSearchRuntime} from './runtime.mjs';
export function createLocalSimilarity({dataDir,runtime=createSearchRuntime({dataDir,mode:'neural'})}:any){
 return {
  async rank(query:string,sources:any[],{signal}:any){
   signal.throwIfAborted();
   if(!sources.length)return [];
   if(sources.length>100)throw Object.assign(Error('Similarity candidate limit exceeded'),{code:'SIMILARITY_BUDGET'});
   const endpoint=await runtime.ready(),index='siftwing-related-'+randomUUID(),allowed=new Map(sources.map(s=>[s.id,s]));
   const request=async(path:string,body:any,method='POST')=>{
    const response=await fetch(endpoint+path,{method,headers:{'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])});
    const value=await response.json();if(!response.ok)throw Object.assign(Error('Local similarity request failed'),{code:'SIMILARITY_FAILED'});return value;
   };
   let created=false;
   try{
    await request('/'+index,{mappings:{properties:{body:{type:'semantic_text'},evidenceId:{type:'keyword'},textHash:{type:'keyword'}}}},'PUT');created=true;
    for(const source of sources){signal.throwIfAborted();await request('/'+index+'/_doc/'+encodeURIComponent(source.id)+'?refresh=true',{body:(source.title+'\n'+source.text).slice(0,1600),evidenceId:source.id,textHash:source.textHash});}
    const result=await request('/'+index+'/_search',{size:sources.length,query:{semantic:{field:'body',query:query.slice(0,1600)}}});
    return (result.hits?.hits??[]).map((hit:any)=>{
     const source:any=allowed.get(hit._source?.evidenceId);
     if(!source||hit._source.textHash!==source.textHash||hit._source.body!==(source.title+'\n'+source.text).slice(0,1600)||!Number.isFinite(hit._score))throw Object.assign(Error('Similarity identity mismatch'),{code:'SIMILARITY_IDENTITY_MISMATCH'});
     return {evidenceId:source.id,textHash:source.textHash,score:hit._score};
    });
   }finally{
    // Cleanup must complete even when the caller cancels. Only this random
    // request's index is removed; no unrelated saved index is touched.
    if(created){const response=await fetch(endpoint+'/'+index,{method:'DELETE',signal:AbortSignal.timeout(5000)});if(!response.ok&&response.status!==404)throw Object.assign(Error('Similarity scratch cleanup failed'),{code:'SIMILARITY_CLEANUP_FAILED'});}
   }
  },
  close:()=>runtime.close(),
 };
}
