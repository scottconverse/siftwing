// Glue: existing guarded acquisition/evidence plus actual Wigolo URL and diff
// algorithms. Exposed through the existing trusted native Actor workflow.
import {z} from 'zod';
import {createHash} from 'node:crypto';
import {parseDocument} from 'htmlparser2';
import {canonicalForCrawl} from './vendor/wigolo/crawl/url-utils.ts';
import {computeDiffEnvelope} from './vendor/wigolo/cache/diff-engine.ts';
const schema=z.object({url:z.string().url().max(8000),maxPages:z.number().int().min(1).max(20).default(5),maxDepth:z.number().int().min(0).max(4).default(1),deadlineMs:z.number().int().min(1000).max(120000).default(60000),maxDownloadBytes:z.number().int().min(1).max(2000000).default(2000000),monitorKey:z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/).optional(),expectedIntervalSecs:z.number().int().min(60).max(2592000).default(3600)}).strict();
export function websiteCollectionInput(raw:any){const input=schema.parse(raw),url=new URL(input.url);if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw Error('INVALID_SOURCE_URL');return input;}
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
 const configHash=createHash('sha256').update(JSON.stringify({url:canonicalForCrawl(input.url),maxPages:input.maxPages,maxDepth:input.maxDepth})).digest('hex');
 const baseline=previous?.configHash===configHash?previous:null;
 const queue=[{url:canonicalForCrawl(input.url),depth:0}],seen=new Set<string>(),rows:any[]=[],omissions:any[]=[],current:any={};let retainedBytes=0;
 while(queue.length&&seen.size<input.maxPages){
  if(signal.aborted){omissions.push({code:'COLLECTION_DEADLINE',message:'Remaining pages were not fetched before cancellation or deadline.'});break;}
  const next=queue.shift()!;if(seen.has(next.url))continue;seen.add(next.url);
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
   if(next.depth<input.maxDepth&&/html/.test(source.contentType))for(const url of links(bytes.toString('utf8'),source.finalUrl,origin))if(!seen.has(url)&&queue.length<200)queue.push({url,depth:next.depth+1});
  }catch(error:any){if(caller?.aborted)throw caller.reason;omissions.push({url:next.url,code:signal.aborted?'COLLECTION_DEADLINE':error.code??'ACQUISITION_FAILED',message:signal.aborted?'Collection deadline exceeded.':'Guarded source acquisition failed; previous baseline remains available.'});}
 }
 if(queue.length)omissions.push({code:'PAGE_LIMIT',message:'Additional discovered URLs remain outside the selected page or time budget.',remainingUrls:queue.length});
 const downtime=baseline?.checkedAt&&Date.parse(startedAt)-Date.parse(baseline.checkedAt)>input.expectedIntervalSecs*2000;
 if(downtime)omissions.push({code:'MONITORING_GAP',from:baseline.checkedAt,to:startedAt,message:'No observations establish changes during this interval.'});
 const sources={...(baseline?.sources??{}),...current};
 return {ok:rows.length>0,status:omissions.length?'PARTIAL':'COMPLETE',startedAt,finishedAt:now(),rows,omissions,retainedBytes,scope:'bounded-same-origin-collection',exhaustive:false,baselineReason:baseline?'existing':previous?'CONFIG_CHANGED':'INITIAL_BASELINE',nextState:{configHash,checkedAt:Object.keys(current).length?startedAt:baseline?.checkedAt??null,sources}};
}
