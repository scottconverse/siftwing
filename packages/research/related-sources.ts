// Glue for Wigolo's key-term and web-expansion workflow. No embedding service,
// external reranker, duplicate cache, or unretained search snippet as evidence.
import {z} from 'zod';
import {extractKeyTerms} from './vendor/wigolo/embedding/key-terms.ts';
import {generateSearchQueries} from './vendor/wigolo/search/related-queries.ts';
import {canonicalForCrawl} from './vendor/wigolo/crawl/url-utils.ts';
import {fuseSearchResults} from '../discovery/index.ts';
import {rankResearchCandidates} from './requirements.ts';
const schema=z.object({url:z.string().url().max(8000).optional(),evidenceId:z.string().min(1).max(200).optional(),concept:z.string().trim().min(1).max(2000).optional(),collectionId:z.string().min(1).max(200).optional(),includeWeb:z.boolean().default(true),maxResults:z.number().int().min(1).max(20).default(5),maxSearches:z.number().int().min(0).max(3).default(3),maxFetches:z.number().int().min(0).max(10).default(3),deadlineMs:z.number().int().min(1000).max(120000).default(60000)}).strict().refine(v=>v.url||v.evidenceId||v.concept,'Supply a URL, retained evidence ID or concept');
export async function relatedSources(raw:any,{discovery,evidenceStore,signal:caller}:any){
 const input=schema.parse(raw),signal=AbortSignal.any([AbortSignal.timeout(input.deadlineMs),...(caller?[caller]:[])]),omissions:any[]=[],searchReceipts:any[]=[];let source:any=null;
 if(input.url){const url=new URL(input.url);if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw Error('INVALID_SOURCE_URL');}
 if(input.evidenceId){source=evidenceStore.get(input.evidenceId);evidenceStore.readBytes(source.id);}
 else if(input.url){const acquired=await discovery.fetch({url:input.url,maxDownloadBytes:2000000},{signal});if(acquired.ok===false)throw Object.assign(Error('Seed acquisition failed'),{code:acquired.code??'ACQUISITION_FAILED'});source=evidenceStore.get(acquired.evidenceId);evidenceStore.readBytes(source.id);}
 const title=input.concept??source?.title??'',terms=extractKeyTerms(source?.text??input.concept??'',title),queries=generateSearchQueries(terms,title),groups:any[]=[],known=new Map<string,any>();
 const seed=source?.finalUrl??input.url,seedKey=seed?canonicalForCrawl(seed):null;
 // The existing evidence index uses AND queries. Several bounded term groups
 // supply the upstream lexical fallback without changing that public contract.
 for(const query of queries){signal.throwIfAborted();for(const hit of evidenceStore.search(query,{limit:20,collectionId:input.collectionId})){const item=evidenceStore.get(hit.evidenceId),url=canonicalForCrawl(item.finalUrl);if(url===seedKey)continue;evidenceStore.readBytes(item.id);known.set(url,{url,title:item.title,snippet:hit.text,evidenceId:item.id,textHash:item.textHash,sourceUrl:item.sourceUrl,finalUrl:item.finalUrl,sourceCompleteness:item.sourceCompleteness,source:'retained'});}}
 groups.push({engine:'retained',results:[...known.values()]});
 if(input.includeWeb)for(const query of queries.slice(0,input.maxSearches)){
  try{signal.throwIfAborted();const result=await discovery.search({query,maxResults:20},{signal});searchReceipts.push({query,ok:result.ok!==false,code:result.code??null,engineOutcomes:result.engineOutcomes??result.telemetry??[],warnings:result.warnings??[]});if(result.ok===false){omissions.push({query,code:result.code??'SEARCH_FAILED'});continue;}
   const items=(result.items??result.results??[]).filter((item:any)=>canonicalForCrawl(item.url)!==seedKey);for(const item of items){const url=canonicalForCrawl(item.url);if(!known.has(url))known.set(url,{...item,url,source:'web-candidate'});}groups.push({engine:'web:'+query,results:items.map((item:any)=>({...item,url:canonicalForCrawl(item.url)}))});
  }catch(error:any){if(caller?.aborted)throw caller.reason;omissions.push({query,code:signal.aborted?'RELATED_DEADLINE':error.code??'SEARCH_FAILED'});if(signal.aborted)break;}
 }
 const ranked=rankResearchCandidates(title,terms.join(' '),fuseSearchResults(groups).map((item:any)=>({...known.get(item.url),...item,snippet:known.get(item.url)?.snippet??item.description??'',rrf:item.relevanceScore}))).slice(0,input.maxResults),rows:any[]=[];let fetches=0;
 for(const item of ranked){const row:any={...item,matchMethod:'lexical-rank-fusion',semanticSimilarityVerified:false};
  if(!row.evidenceId&&fetches<input.maxFetches&&!signal.aborted){fetches++;try{const acquired=await discovery.fetch({url:item.url,maxDownloadBytes:2000000},{signal});if(acquired.ok===false)throw Object.assign(Error('Acquisition failed'),{code:acquired.code});const retained=evidenceStore.get(acquired.evidenceId);evidenceStore.readBytes(retained.id);Object.assign(row,{evidenceId:retained.id,textHash:retained.textHash,sourceUrl:retained.sourceUrl,finalUrl:retained.finalUrl,sourceCompleteness:retained.sourceCompleteness});if(retained.sourceCompleteness!=='full')omissions.push({url:item.url,code:'SOURCE_PARTIAL',evidenceId:retained.id});}catch(error:any){if(caller?.aborted)throw caller.reason;omissions.push({url:item.url,code:signal.aborted?'RELATED_DEADLINE':error.code??'ACQUISITION_FAILED'});}}
  row.status=row.evidenceId?'retained':'candidate-only';rows.push(row);
 }
 if(!queries.length)omissions.push({code:'INSUFFICIENT_TOPIC_SIGNAL'});
 if(!rows.length)omissions.push({code:'NO_RELATED_SOURCES',message:'No related results were established by the selected lexical search and source limits.'});
 const candidates=rows.filter(row=>!row.evidenceId).length;if(candidates)omissions.push({code:'UNRETAINED_CANDIDATES',count:candidates,message:'Search snippets are discovery leads, not answer evidence.'});
 return {status:omissions.length?'PARTIAL':'COMPLETE',method:'wigolo-key-terms-web-expansion',embeddingAvailable:false,exhaustive:false,seedEvidenceId:source?.id??null,terms,queries,searchReceipts,rows,omissions,budget:{searches:searchReceipts.length,fetches,maxSearches:input.maxSearches,maxFetches:input.maxFetches}};
}
