// Glue over the existing owned Wagalo browser lifecycle, Wigolo URL guard and
// Wagalo collector canonicalization. No independent renderer or network policy.
import {z} from 'zod';
import {browserRenderSchema} from '../browser/index.ts';
import {guardUrl} from '../discovery/vendor/wigolo/watch/ssrf.ts';
import {canonicalUrl} from './research-state.ts';
const urlSchema=z.string().min(1).max(8000).refine(raw=>{try{const u=new URL(raw);return !u.username&&!u.password&&!u.hash&&guardUrl(raw,'research browser source').ok;}catch{return false;}},'Expected a credential-free public HTTP(S) URL without a fragment');
export const browserResearchSchema=browserRenderSchema.omit({url:true}).extend({urls:z.array(urlSchema).min(1).max(4)}).strict().refine(p=>new Set(p.urls.map(canonicalUrl)).size===p.urls.length,'Browser URLs must be canonically unique');
const fault=(code:string,message:string)=>Object.assign(Error(message),{code});
export function browserRequested(plan:any,url:string){return plan?.urls.find((candidate:string)=>canonicalUrl(candidate)===canonicalUrl(url));}
export async function renderResearchSource({platform,evidenceStore,get,runId,url,signal}:any){
 const run=get(runId),plan=run.browser,requestedUrl=browserRequested(plan,url);if(!requestedUrl)throw fault('BROWSER_URL_NOT_SELECTED','Browser URL was not explicitly selected');
 const prior=(run.browserAttempts??[]).find((a:any)=>a.canonicalUrl===canonicalUrl(url));
 if(prior){if(prior.status==='SUCCEEDED')return prior.response;throw fault('BROWSER_ATTEMPT_NOT_REPLAYED','Previous browser attempt is failed or uncertain; automatic replay is withheld');}
 if(!platform.browserRenderer)throw fault('BROWSER_NOT_CONFIGURED','No owned browser renderer is attached');
 const used=(run.browserAttempts??[]).reduce((n:number,a:any)=>n+(a.chargedBytes??a.allocatedBytes),0),remaining=plan.maxTotalBytes-used;
 if(remaining<=0)throw fault('BROWSER_BYTE_BUDGET','Aggregate research browser response-byte budget exhausted');
 const attempt={canonicalUrl:canonicalUrl(url),requestedUrl,status:'STARTED',startedAt:new Date().toISOString(),allocatedBytes:remaining,chargedBytes:remaining,chargeScope:'reserved maximum until actual successful response receipt',maxRequests:plan.maxRequests};
 run.browserAttempts=[...(run.browserAttempts??[]),attempt];platform.save('run',run);
 const finish=(data:any)=>{const current=get(runId);current.browserAttempts=current.browserAttempts.map((a:any)=>a.canonicalUrl===attempt.canonicalUrl?{...a,...data,finishedAt:new Date().toISOString()}:a);platform.save('run',current);};
 try{
  const response=await platform.browserRenderer.render({url:requestedUrl,maxRequests:plan.maxRequests,maxTotalBytes:remaining,maxResponseBytes:plan.maxResponseBytes,timeoutMs:plan.timeoutMs},{signal,runId});
  signal.throwIfAborted();const record=evidenceStore.get(response.evidenceId),bytes=response.requests?.totalResponseBytes,requests=response.requests?.intercepted;
  if(response.ok!==true||response.artifact!=='rendered-dom'||record.sourceCompleteness!=='partial'||!Number.isSafeInteger(bytes)||bytes<0||bytes>remaining||!Number.isSafeInteger(requests)||requests<1||requests>plan.maxRequests||!Array.isArray(response.originalResponses)||!response.originalResponses.length)throw fault('BROWSER_RECEIPT_INVALID','Owned renderer returned no valid bounded DOM/source receipt');
  let actual=0;for(const original of response.originalResponses){const source=evidenceStore.get(original.evidenceId),raw=evidenceStore.readBytes(source.id);if(source.bytesHash!==original.bytesHash||raw.length!==original.bytes)throw fault('BROWSER_RECEIPT_INVALID','Retained original response receipt mismatch');actual+=raw.length;}
  if(actual!==bytes)throw fault('BROWSER_RECEIPT_INVALID','Retained response bytes differ from renderer receipt');
  finish({status:'SUCCEEDED',chargedBytes:bytes,chargeScope:'actual retained original response bytes',interceptedRequests:requests,response});return response;
 }catch(error:any){finish({status:signal.aborted?'UNCERTAIN':'FAILED',error:{code:error.code??'BROWSER_RENDER_FAILED',message:'Browser capture failed or was interrupted'},originalResponses:error.originalResponses??[],physicalSettlement:error.physicalSettlement??null,chargeScope:'conservative reserved maximum; complete failed/interrupted response-byte count unknown'});throw error;}
}

// Automatic fallback is limited to an acquired JavaScript shell, never a
// challenge, denied source, or an override of an explicit caller browser plan.
export async function renderShellFallback({platform,evidenceStore,get,runId,url,signal,response}:any){
 if(response.acquisition?.failureKind!=='JAVASCRIPT_SHELL')return response;
 const run=get(runId);
 if(run.browser&&!run.browserAutomatic)return response;
 if((run.browserAttempts??[]).length>=2)return response;
 if(platform.browserRenderer?.readiness().status!=='CONFIGURED_UNQUALIFIED'){
  run.browserOmissions=[...(run.browserOmissions??[]),{url,code:'BROWSER_NOT_CONFIGURED'}];platform.save('run',run);return response;
 }
 run.browserAutomatic=true;
 run.browser=run.browser??{urls:[],timeoutMs:10000,maxRequests:20,maxTotalBytes:3000000,maxResponseBytes:1000000};
 if(!browserRequested(run.browser,url))run.browser.urls.push(url);
 platform.save('run',run);
 try{return await renderResearchSource({platform,evidenceStore,get,runId,url,signal});}
 catch(error:any){signal.throwIfAborted();const current=get(runId);current.browserOmissions=[...(current.browserOmissions??[]),{url,code:error.code??'BROWSER_FAILED'}];platform.save('run',current);return response;}
}
