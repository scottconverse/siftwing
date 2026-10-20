// Glue: existing guarded acquisition/evidence plus actual Wigolo URL and diff
// algorithms. Exposed through the existing trusted native Actor workflow.
import {z} from 'zod';
import {createHash} from 'node:crypto';
import {parseDocument} from 'htmlparser2';
import {canonicalForCrawl} from './vendor/wigolo/crawl/url-utils.ts';
import {computeDiffEnvelope} from './vendor/wigolo/cache/diff-engine.ts';
import {parseSitemapEntries,parseSitemapIndex,sortSitemapEntries,extractSitemapUrlFromRobots} from '../discovery/vendor/wigolo/crawl/sitemap.ts';
const schema=z.object({url:z.string().url().max(8000),maxPages:z.number().int().min(1).max(20).default(5),maxDepth:z.number().int().min(0).max(4).default(1),deadlineMs:z.number().int().min(1000).max(120000).default(60000),maxDownloadBytes:z.number().int().min(1).max(2000000).default(2000000),monitorKey:z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/).optional(),expectedIntervalSecs:z.number().int().min(60).max(2592000).default(3600)}).strict();
const crawlSchema=schema.extend({strategy:z.enum(['bfs','dfs','sitemap','auto','map','urls']).default('bfs'),urls:z.array(z.string().url().max(8000)).max(200).optional()});
export function websiteCollectionInput(raw:any){const input=crawlSchema.parse(raw),url=new URL(input.url);if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw Error('INVALID_SOURCE_URL');return input;}
function links(html:string,base:string,origin:string){
 const result:string[]=[];let nodes=0;
 const visit=(node:any)=>{if(++nodes>100000)return;if(node.name==='a'&&node.attribs?.href){try{const url=new URL(node.attribs.href,base);if(url.origin===origin&&['http:','https:'].includes(url.protocol)&&!url.username&&!url.password)result.push(canonicalForCrawl(url.href));}catch{}}
  for(const child of node.children??[])visit(child);
 };
 visit(parseDocument(html));return [...new Set(result)].slice(0,200);
}
export async function collectWebsite(raw:any,{discovery,evidenceStore,previous=null,signal:caller,now=()=>new Date().toISOString()}:any){
 const input=websiteCollectionInput(raw),startedAt=now(),origin=new URL(input.url).origin;
 const signal=AbortSignal.any([AbortSignal.timeout(input.deadlineMs),...(caller?[caller]:[])]);
 const configHash=createHash('sha256').update(JSON.stringify({url:canonicalForCrawl(input.url),maxPages:input.maxPages,maxDepth:input.maxDepth,...(input.strategy!=='bfs'?{strategy:input.strategy}:{}),...(input.urls?{urls:input.urls}:{})})).digest('hex');
 const baseline=previous?.configHash===configHash?previous:null;
 const queue=[{url:canonicalForCrawl(input.url),depth:0}],seen=new Set<string>(),rows:any[]=[],omissions:any[]=[],current:any={};let retainedBytes=0;
 const discovered=new Set<string>(queue.map(row=>row.url)),discoveryReceipts:any[]=[];
 const accept=(raw:string)=>{try{const url=new URL(raw);return url.origin===origin&&['http:','https:'].includes(url.protocol)&&!url.username&&!url.password?canonicalForCrawl(url.href):null;}catch{return null;}};
 if(input.strategy==='urls'){queue.splice(0,queue.length,...[...new Set((input.urls??[]).map(url=>accept(url)).filter(Boolean))].map(url=>({url:url as string,depth:0})));if(!queue.length)omissions.push({code:'NO_EXPLICIT_URLS',message:'No eligible same-origin explicit URLs were supplied.'});for(const row of queue)discovered.add(row.url);}
 if(['sitemap','auto','map'].includes(input.strategy)){
  // Wigolo's robots/default/index discovery and lastmod/priority ordering,
  // adapted to existing guarded acquisition, a shared deadline and 4 reads.
  const pending=[origin+'/robots.txt'],checked=new Set<string>(),entries:any[]=[];
  while(pending.length&&checked.size<4&&!signal.aborted){
   const url=pending.shift()!;if(checked.has(url))continue;checked.add(url);
   try{const acquired=await discovery.fetch({url,forceRefresh:true,maxDownloadBytes:Math.min(input.maxDownloadBytes,20000000-retainedBytes),maxChars:1000},{signal});const source=evidenceStore.get(acquired.evidenceId),bytes=evidenceStore.readBytes(source.id);retainedBytes+=bytes.length;discoveryReceipts.push({url,evidenceId:source.id});
    if(acquired.acquisition?.failureKind||source.sourceCompleteness!=='full')throw Error('Incomplete discovery document');
    const text=bytes.toString('utf8');if(new URL(url).pathname==='/robots.txt'){const locations=extractSitemapUrlFromRobots(text);pending.push(...(locations.length?locations:[origin+'/sitemap.xml']).map(raw=>accept(raw)).filter(Boolean) as string[]);}
    else {entries.push(...parseSitemapEntries(text));pending.push(...parseSitemapIndex(text).map(raw=>accept(raw)).filter(Boolean) as string[]);}
   }catch{omissions.push({url,code:'SITEMAP_DISCOVERY_FAILED',message:'Guarded sitemap discovery failed; no access protection was bypassed.'});if(new URL(url).pathname==='/robots.txt')pending.push(origin+'/sitemap.xml');}
   if(retainedBytes>=20000000)break;
  }
  if(pending.length)omissions.push({code:'SITEMAP_DISCOVERY_LIMIT',message:'Additional sitemap documents remain outside the four-read discovery allowance.'});
  const urls=[...new Set(sortSitemapEntries(entries).map(row=>accept(row.url)).filter(Boolean))] as string[];
  for(const url of urls.slice(0,200))discovered.add(url);
  if(urls.length>200)omissions.push({code:'DISCOVERED_URL_LIMIT',message:'Only the first200 ordered sitemap URLs were retained as leads.'});
  if(urls.length){queue.splice(0,queue.length,...urls.slice(0,200).map(url=>({url,depth:0})));if(input.strategy==='map'&&!urls.includes(canonicalForCrawl(input.url)))queue.unshift({url:canonicalForCrawl(input.url),depth:0});}
  else if(input.strategy==='sitemap'){queue.length=0;omissions.push({code:'NO_SITEMAP_URLS',message:'No eligible same-origin sitemap URLs were discovered.'});}
 }
 while(queue.length&&seen.size<input.maxPages){
  if(signal.aborted){omissions.push({code:'COLLECTION_DEADLINE',message:'Remaining pages were not fetched before cancellation or deadline.'});break;}
  if(retainedBytes>=20000000){omissions.push({code:'TOTAL_BYTE_LIMIT',message:'Collection reached the20MB retained-byte limit.'});break;}
  const next=(input.strategy==='dfs'?queue.pop():queue.shift())!;if(seen.has(next.url))continue;seen.add(next.url);
  try{
   const acquired=await discovery.fetch({url:next.url,forceRefresh:true,maxDownloadBytes:Math.min(input.maxDownloadBytes,20000000-retainedBytes),maxChars:1000},{signal});
   const source=evidenceStore.get(acquired.evidenceId),bytes=evidenceStore.readBytes(source.id);retainedBytes+=bytes.length;
   const complete=source.sourceCompleteness==='full'&&!acquired.acquisition?.failureKind;
   const before=baseline?.sources?.[next.url],row:any={url:next.url,finalUrl:source.finalUrl,evidenceId:source.id,textHash:source.textHash,retrievedAt:source.retrievedAt,validatedAt:acquired.validatedAt,sourceCompleteness:source.sourceCompleteness,status:complete?(before?'unchanged':'baseline'):'partial',interpretation:'Observed source text only; no claim about the significance of a change.'};
   if(complete&&before){
    const old=evidenceStore.get(before.evidenceId);evidenceStore.readBytes(old.id);
    const charCap=200000,clipped=old.text.length>charCap||source.text.length>charCap;
    row.diff=computeDiffEnvelope({oldMarkdown:old.text.slice(0,charCap),newMarkdown:source.text.slice(0,charCap),output:'unified',granularity:'line'});
    if(clipped)row.diff={...row.diff,truncated:true};
    row.previousEvidenceId=old.id;row.status=old.textHash===source.textHash?'unchanged':'changed';
   }
   if(complete)current[next.url]={evidenceId:source.id,textHash:source.textHash,checkedAt:acquired.validatedAt??startedAt};
   else omissions.push({url:next.url,code:acquired.acquisition?.failureKind??'SOURCE_PARTIAL',evidenceId:source.id,message:'Partial acquisition is retained but does not replace a complete watch baseline.'});
   rows.push(row);
   if(retainedBytes>=20000000){omissions.push({code:'TOTAL_BYTE_LIMIT',message:'Collection reached the20MB retained-byte limit.'});break;}
   if(next.depth<input.maxDepth&&!['sitemap','urls'].includes(input.strategy)&&/html/.test(source.contentType))for(const raw of links(bytes.toString('utf8'),source.finalUrl,origin)){const url=accept(raw);if(!url)continue;discovered.add(url);if(!seen.has(url)&&!queue.some(row=>row.url===url)&&queue.length<200)queue.push({url,depth:next.depth+1});}
  }catch(error:any){if(caller?.aborted)throw caller.reason;omissions.push({url:next.url,code:signal.aborted?'COLLECTION_DEADLINE':error.code??'ACQUISITION_FAILED',message:signal.aborted?'Collection deadline exceeded.':'Guarded source acquisition failed; previous baseline remains available.'});}
 }
 if(queue.length)omissions.push({code:'PAGE_LIMIT',message:'Additional discovered URLs remain outside the selected page or time budget.',remainingUrls:queue.length});
 if(discovered.size>200&&!omissions.some(row=>row.code==='DISCOVERED_URL_LIMIT'))omissions.push({code:'DISCOVERED_URL_LIMIT',message:'Only the first200 discovered URLs are included in the map.'});
 const downtime=baseline?.checkedAt&&Date.parse(startedAt)-Date.parse(baseline.checkedAt)>input.expectedIntervalSecs*2000;
 if(downtime)omissions.push({code:'MONITORING_GAP',from:baseline.checkedAt,to:startedAt,message:'No observations establish changes during this interval.'});
 const sources={...(baseline?.sources??{}),...current};
 return {ok:rows.length>0,status:omissions.length?'PARTIAL':'COMPLETE',startedAt,finishedAt:now(),strategy:input.strategy,rows,discoveryReceipts,discoveredUrls:[...discovered].slice(0,200),omissions,retainedBytes,scope:'bounded-same-origin-collection',exhaustive:false,baselineReason:baseline?'existing':previous?'CONFIG_CHANGED':'INITIAL_BASELINE',nextState:{configHash,checkedAt:Object.keys(current).length?startedAt:baseline?.checkedAt??null,sources}};
}
