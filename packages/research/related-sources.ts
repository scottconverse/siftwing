// Glue for Wigolo's key-term/web-expansion workflow and local XERJ embeddings.
// No external reranker, duplicate evidence cache, or snippet as evidence.
import {z} from 'zod';
import {extractKeyTerms} from './vendor/wigolo/embedding/key-terms.ts';
import {generateSearchQueries} from './vendor/wigolo/search/related-queries.ts';
import {canonicalForCrawl} from './vendor/wigolo/crawl/url-utils.ts';
import {fuseSearchResults} from '../discovery/index.ts';
import {rankResearchCandidates} from './requirements.ts';
import {parseDocument} from 'htmlparser2';
import {filterLinks,degradedResults} from './vendor/wigolo/search/crawl-links.ts';
const schema=z.object({url:z.string().url().max(8000).optional(),evidenceId:z.string().min(1).max(200).optional(),concept:z.string().trim().min(1).max(2000).optional(),collectionId:z.string().min(1).max(200).optional(),mode:z.enum(['web-expansion','crawl-rank']).default('web-expansion'),includeWeb:z.boolean().default(true),maxResults:z.number().int().min(1).max(20).default(5),maxSearches:z.number().int().min(0).max(3).default(3),maxFetches:z.number().int().min(0).max(10).default(3),deadlineMs:z.number().int().min(1000).max(120000).default(60000)}).strict().refine(v=>v.url||v.evidenceId||v.concept,'Supply a URL, retained evidence ID or concept');
async function rankRetained(rows:any[],query:string,{similarity,evidenceStore,signal,caller}:any,omissions:any[]){
 if(!similarity)return false;
 const sources=[...new Map(rows.filter(row=>row.evidenceId).map(row=>{const source=evidenceStore.get(row.evidenceId);evidenceStore.readBytes(source.id);return [source.id,source];})).values()].filter((source:any)=>source.text.trim()&&!/pdf/i.test(source.contentType));
 if(!sources.length)return false;
 try{
  const ranked=await similarity.rank(query,sources,{signal}),scores=new Map(ranked.map((row:any)=>[row.evidenceId,row.score]));
  for(const row of rows)if(scores.has(row.evidenceId))Object.assign(row,{relevanceScore:scores.get(row.evidenceId),matchMethod:'local-minilm-semantic',semanticSimilarityVerified:true});
  rows.sort((a,b)=>Number(b.semanticSimilarityVerified)-Number(a.semanticSimilarityVerified)||(b.relevanceScore??0)-(a.relevanceScore??0));
  return ranked.length>0;
 }catch(error:any){if(caller?.aborted)throw caller.reason;omissions.push({code:signal.aborted?'RELATED_DEADLINE':error.code??'EMBEDDING_UNAVAILABLE',message:'Local embedding failed; retained lexical/link-order results remain available.'});return false;}
}
async function crawlLinkedSources(input:any,source:any,{discovery,evidenceStore,signal,caller,similarity}:any){
 // The upstream no-embedding branch returns ordered links. Keep that honest
 // degradation, then use Siftwing's existing acquisition to retain bounded leads.
 const omissions:any[]=[],links:string[]=[];
 if(source.sourceCompleteness!=='full')omissions.push({code:'SOURCE_PARTIAL',evidenceId:source.id,message:'Seed link discovery uses an incomplete retained source.'});
 const base=new URL(source.finalUrl),stack:any[]=[parseDocument(/html/.test(source.contentType)?evidenceStore.readBytes(source.id).toString('utf8'):'')];let visited=0;
 while(stack.length&&visited++<100000){const node=stack.pop();if(node.name==='a'&&node.attribs?.href){try{const url=new URL(node.attribs.href,base);if(url.origin===base.origin&&['http:','https:'].includes(url.protocol)&&!url.username&&!url.password&&canonicalForCrawl(url.href)!==canonicalForCrawl(source.finalUrl))links.push(url.href);}catch{}}
  const children=node.children??[];for(let index=children.length-1;index>=0;index--)stack.push(children[index]);
 }
 if(stack.length)omissions.push({code:'LINK_PARSE_LIMIT'});
 const candidates=degradedResults(filterLinks(links,base.hostname,undefined,undefined,input.maxResults),input.maxResults),rows:any[]=[];let fetches=0;
 for(const candidate of candidates){
  if(caller?.aborted)throw caller.reason;
  const row:any={url:canonicalForCrawl(candidate.url),title:candidate.title,relevanceScore:candidate.relevance_score,matchMethod:'source-link-order-no-embedding',semanticSimilarityVerified:false,source:'seed-link',status:'candidate-only'};
  if(fetches<input.maxFetches&&!signal.aborted){fetches++;try{
   const acquired=await discovery.fetch({url:row.url,maxDownloadBytes:2000000},{signal});if(acquired.ok===false)throw Object.assign(Error('Acquisition failed'),{code:acquired.code});
   const retained=evidenceStore.get(acquired.evidenceId);evidenceStore.readBytes(retained.id);Object.assign(row,{status:'retained',title:retained.title,evidenceId:retained.id,textHash:retained.textHash,sourceUrl:retained.sourceUrl,finalUrl:retained.finalUrl,sourceCompleteness:retained.sourceCompleteness});
   if(retained.sourceCompleteness!=='full')omissions.push({url:row.url,code:'SOURCE_PARTIAL',evidenceId:retained.id});
  }catch(error:any){if(caller?.aborted)throw caller.reason;omissions.push({url:row.url,code:signal.aborted?'RELATED_DEADLINE':error.code??'ACQUISITION_FAILED'});}}
  rows.push(row);
 }
 if(signal.aborted)omissions.push({code:'RELATED_DEADLINE'});
 const embeddingAvailable=await rankRetained(rows,source.title+'\n'+source.text,{similarity,evidenceStore,signal,caller},omissions);
 if(!embeddingAvailable)omissions.push({code:'EMBEDDING_UNAVAILABLE',message:'Results are in source link order, not semantic similarity order.'});
 if(!rows.length)omissions.push({code:'NO_RELATED_LINKS',message:'The retained seed has no eligible same-origin HTML links.'});
 const candidatesOnly=rows.filter(row=>!row.evidenceId).length;if(candidatesOnly)omissions.push({code:'UNRETAINED_CANDIDATES',count:candidatesOnly,message:'Discovered links without retained content cannot support answers.'});
 return {status:omissions.length?'PARTIAL':'COMPLETE',method:'wigolo-crawl-links',mode:'crawl-rank',embeddingAvailable,semanticSupportVerified:false,similarityScope:embeddingAvailable?'Local MiniLM across overlapping 1200-character retained-text chunks, up to 512 model tokens per chunk and 10000 chunks per request; ranking is not factual support.':null,exhaustive:false,scope:'one-hop-same-origin',seedEvidenceId:source.id,terms:[],queries:[],searchReceipts:[],rows,omissions,budget:{searches:0,fetches,seedFetches:input.evidenceId?0:1,maxSearches:0,maxFetches:input.maxFetches}};
}
export async function relatedSources(raw:any,{discovery,evidenceStore,similarity,signal:caller}:any){
 const input=schema.parse(raw),signal=AbortSignal.any([AbortSignal.timeout(input.deadlineMs),...(caller?[caller]:[])]),omissions:any[]=[],searchReceipts:any[]=[];let source:any=null;
 signal.throwIfAborted();
 if(input.mode==='crawl-rank'&&(!input.includeWeb||!input.url&&!input.evidenceId))throw Object.assign(Error('Crawl mode requires a URL or retained seed and includeWeb enabled'),{code:'INVALID_CRAWL_INPUT'});
 if(input.url){const url=new URL(input.url);if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw Error('INVALID_SOURCE_URL');}
 if(input.evidenceId){source=evidenceStore.get(input.evidenceId);evidenceStore.readBytes(source.id);}
 else if(input.url){const acquired=await discovery.fetch({url:input.url,maxDownloadBytes:2000000},{signal});if(acquired.ok===false)throw Object.assign(Error('Seed acquisition failed'),{code:acquired.code??'ACQUISITION_FAILED'});source=evidenceStore.get(acquired.evidenceId);evidenceStore.readBytes(source.id);}
 if(input.mode==='crawl-rank')return crawlLinkedSources(input,source,{discovery,evidenceStore,similarity,signal,caller});
 const title=input.concept??source?.title??'',terms=extractKeyTerms(source?.text??input.concept??'',title),queries=generateSearchQueries(terms,title),groups:any[]=[],known=new Map<string,any>();
 const seed=source?.finalUrl??input.url,seedKey=seed?canonicalForCrawl(seed):null;
 if(similarity){
  const allowed=input.collectionId?evidenceStore.getCollection(input.collectionId).evidenceIds.map((id:string)=>evidenceStore.get(id)):evidenceStore.list();
  const eligible=allowed.filter((s:any)=>canonicalForCrawl(s.finalUrl)!==seedKey&&s.text.trim()&&!/pdf/i.test(s.contentType));
  if(eligible.length>100)omissions.push({code:'SIMILARITY_SOURCE_LIMIT',count:eligible.length-100,message:'Semantic recall examines the latest 100 eligible retained records.'});
  const local=eligible.slice(-100).map((s:any)=>({url:canonicalForCrawl(s.finalUrl),title:s.title,snippet:s.text.slice(0,500),evidenceId:s.id,textHash:s.textHash,sourceUrl:s.sourceUrl,finalUrl:s.finalUrl,sourceCompleteness:s.sourceCompleteness,source:'retained',semanticSimilarityVerified:false}));
  if(await rankRetained(local,input.concept??source?.title+'\n'+source?.text,{similarity,evidenceStore,signal,caller},omissions)){
   const selected=local.slice(0,20);for(const row of selected)known.set(row.url,row);groups.push({engine:'local-semantic',results:selected});
  }
 }
 // The existing evidence index uses AND queries. Several bounded term groups
 // supply the upstream lexical fallback without changing that public contract.
 for(const query of queries){signal.throwIfAborted();for(const hit of evidenceStore.search(query,{limit:20,collectionId:input.collectionId})){const item=evidenceStore.get(hit.evidenceId),url=canonicalForCrawl(item.finalUrl);if(url===seedKey)continue;evidenceStore.readBytes(item.id);known.set(url,{url,title:item.title,snippet:hit.text,evidenceId:item.id,textHash:item.textHash,sourceUrl:item.sourceUrl,finalUrl:item.finalUrl,sourceCompleteness:item.sourceCompleteness,source:'retained'});}}
 groups.push({engine:'retained',results:[...known.values()]});
 if(input.includeWeb)for(const query of queries.slice(0,input.maxSearches)){
  try{signal.throwIfAborted();const result=await discovery.search({query,maxResults:20},{signal});searchReceipts.push({query,ok:result.ok!==false,code:result.code??null,engineOutcomes:result.engineOutcomes??result.telemetry??[],warnings:result.warnings??[]});if(result.ok===false){omissions.push({query,code:result.code??'SEARCH_FAILED'});continue;}
   const items=(result.items??result.results??[]).filter((item:any)=>canonicalForCrawl(item.url)!==seedKey);for(const item of items){const url=canonicalForCrawl(item.url);if(!known.has(url))known.set(url,{...item,url,source:'web-candidate'});}groups.push({engine:'web:'+query,results:items.map((item:any)=>({...item,url:canonicalForCrawl(item.url)}))});
  }catch(error:any){if(caller?.aborted)throw caller.reason;omissions.push({query,code:signal.aborted?'RELATED_DEADLINE':error.code??'SEARCH_FAILED'});if(signal.aborted)break;}
 }
 const fused=fuseSearchResults(groups).map((item:any)=>({...known.get(item.url),...item,snippet:known.get(item.url)?.snippet??item.description??'',rrf:item.relevanceScore}));
 const lexical=rankResearchCandidates(title,terms.join(' '),fused);
 // Semantic recall must not be removed merely for lacking exact query words.
 // This is related-source discovery, never factual claim admission.
 const ranked=[...new Map([...lexical,...fused.filter((item:any)=>item.semanticSimilarityVerified)].map((item:any)=>[item.url,item])).values()].slice(0,input.maxResults),rows:any[]=[];let fetches=0;
 for(const item of ranked){const row:any={...item,matchMethod:item.semanticSimilarityVerified?'local-minilm-semantic':'lexical-rank-fusion',semanticSimilarityVerified:item.semanticSimilarityVerified??false};
  if(!row.evidenceId&&fetches<input.maxFetches&&!signal.aborted){fetches++;try{const acquired=await discovery.fetch({url:item.url,maxDownloadBytes:2000000},{signal});if(acquired.ok===false)throw Object.assign(Error('Acquisition failed'),{code:acquired.code});const retained=evidenceStore.get(acquired.evidenceId);evidenceStore.readBytes(retained.id);Object.assign(row,{evidenceId:retained.id,textHash:retained.textHash,sourceUrl:retained.sourceUrl,finalUrl:retained.finalUrl,sourceCompleteness:retained.sourceCompleteness});if(retained.sourceCompleteness!=='full')omissions.push({url:item.url,code:'SOURCE_PARTIAL',evidenceId:retained.id});}catch(error:any){if(caller?.aborted)throw caller.reason;omissions.push({url:item.url,code:signal.aborted?'RELATED_DEADLINE':error.code??'ACQUISITION_FAILED'});}}
  row.status=row.evidenceId?'retained':'candidate-only';rows.push(row);
 }
 if(!queries.length)omissions.push({code:'INSUFFICIENT_TOPIC_SIGNAL'});
 if(!rows.length)omissions.push({code:'NO_RELATED_SOURCES',message:'No related results were established by the selected lexical search and source limits.'});
 const candidates=rows.filter(row=>!row.evidenceId).length;if(candidates)omissions.push({code:'UNRETAINED_CANDIDATES',count:candidates,message:'Search snippets are discovery leads, not answer evidence.'});
 const embeddingAvailable=await rankRetained(rows,input.concept??source?.title+'\n'+source?.text,{similarity,evidenceStore,signal,caller},omissions);
 return {status:omissions.length?'PARTIAL':'COMPLETE',method:'wigolo-key-terms-web-expansion',embeddingAvailable,semanticSupportVerified:false,similarityScope:embeddingAvailable?'Local MiniLM across overlapping 1200-character retained-text chunks, up to 512 model tokens per chunk and 10000 chunks per request; ranking is not factual support.':null,exhaustive:false,seedEvidenceId:source?.id??null,terms,queries,searchReceipts,rows,omissions,budget:{searches:searchReceipts.length,fetches,maxSearches:input.maxSearches,maxFetches:input.maxFetches}};
}
