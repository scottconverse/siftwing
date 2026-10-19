// Wagalo owned-worker/containment pattern, with the existing guarded HTTP
// bridge as the only admitted network path. No user browser/profile attachment.
import {fork} from 'node:child_process';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {z} from 'zod';
import {guardUrl} from '../discovery/vendor/wigolo/watch/ssrf.ts';
import {trackPid,killPid,untrackPid,win32JobAttach} from './vendor/wagalo/containment.ts';
export const browserRenderSchema=z.object({url:z.string().min(1).max(8000),timeoutMs:z.number().int().min(1000).max(60000).default(20000),maxRequests:z.number().int().min(1).max(100).default(40),maxTotalBytes:z.number().int().min(1).max(20000000).default(10000000),maxResponseBytes:z.number().int().min(1).max(2000000).default(2000000)}).strict();
const fault=(code:string,message:string)=>Object.assign(Error(message),{code});
function checkedUrl(raw:string){const url=new URL(raw),check=guardUrl(raw,'browser source');if(url.username||url.password||!check.ok)throw fault('BROWSER_URL_DENIED','Expected a credential-free public HTTP(S) browser source');return url;}
export function createBrowserRenderer(options:any){
 // Reuse a standard installed Windows browser in an isolated headless process.
 // Never attach to the user's running browser or profile; explicit/bundled paths win.
 if(!options.executablePath&&process.platform==='win32'){
  const candidates=[join(process.env['ProgramFiles(x86)']??'C:/Program Files (x86)','Microsoft/Edge/Application/msedge.exe'),join(process.env.ProgramFiles??'C:/Program Files','Google/Chrome/Application/chrome.exe')];
  options={...options,executablePath:candidates.find(path=>existsSync(path))};
 }

 const active=new Set<any>();let closed=false,closing:Promise<any>|undefined;
 function readiness(){const require=createRequire(import.meta.url);let playwright=false,koffi=process.platform!=='win32';try{require.resolve('playwright-core');playwright=true;}catch{}try{require.resolve('koffi');koffi=true;}catch{}return {status:playwright&&koffi&&!!options.executablePath&&existsSync(options.executablePath)?'CONFIGURED_UNQUALIFIED':'UNCONFIGURED',playwrightCore:playwright,windowsContainmentDependency:koffi,executableConfigured:!!options.executablePath,executableExists:!!options.executablePath&&existsSync(options.executablePath),launchVerified:false,osNetworkIsolationVerified:false};}
 async function render(raw:any,{signal:caller,runId}:any={}){
  if(closed)throw fault('BROWSER_CLOSED','Managed renderer closed');const input=browserRenderSchema.parse(raw);checkedUrl(input.url);caller?.throwIfAborted();
  if(!options.workerFactory&&readiness().status!=='CONFIGURED_UNQUALIFIED')throw fault('BROWSER_NOT_CONFIGURED','Explicit browser executable and Playwright/containment dependencies are required');
  const controller=new AbortController(),signal=caller?AbortSignal.any([caller,controller.signal]):controller.signal,state:any={controller};active.add(state);
  state.done=execute();return state.done;
  async function execute(){
   let worker:any,captured:any,fatal:any,exited=false,exitResolve:any;const exit=new Promise<void>(resolve=>exitResolve=resolve),bridges=new Set<Promise<any>>(),originalResponses:any[]=[],gaps:any[]=[],bridgeController=new AbortController(),bridgeSignal=AbortSignal.any([signal,bridgeController.signal]);let requests=0,totalBytes=0,closingWorker:Promise<void>|undefined,bridgeTail=Promise.resolve();
   const timer=setTimeout(()=>controller.abort(fault('BROWSER_TIMEOUT','Managed render deadline exceeded')),input.timeoutMs);
   const send=(message:any)=>{if(worker?.connected&&!exited)worker.send(message,()=>{});};
   const stop=()=>closingWorker??=(async()=>{if(!worker||exited)return;send({type:'close'});const killTimer=setTimeout(()=>{if(!exited)killPid(worker.pid);},1500);try{await exit;}finally{clearTimeout(killTimer);}})();
   const abort=()=>{fatal??=signal.reason?.code==='BROWSER_TIMEOUT'?signal.reason:fault('BROWSER_CANCELLED','Managed render cancelled');void stop();};
   const pendingResult=new Promise<void>((resolve,reject)=>{state.resolve=resolve;state.reject=reject;});pendingResult.catch(()=>{});
   const settleError=(error:any)=>{fatal??=error;controller.abort(error);state.reject(fatal);};
   try{
    worker=(options.workerFactory??((url:any,args:any,opts:any)=>fork(url,args,opts)))(new URL('./worker.mjs',import.meta.url),[],{execArgv:[],windowsHide:true,detached:process.platform!=='win32',serialization:'advanced',stdio:['ignore','ignore','ignore','ipc']});
    if(!worker?.pid)throw fault('BROWSER_WORKER_FAILED','Owned browser worker has no PID');trackPid(worker.pid);
    worker.once('exit',()=>{exited=true;untrackPid(worker.pid);exitResolve();if(!captured){fatal??=fault('BROWSER_WORKER_EXITED','Owned browser worker exited without confirmed capture');state.reject(fatal);}});
    worker.once('error',()=>settleError(fault('BROWSER_WORKER_FAILED','Owned browser worker failed')));
    worker.on('message',(message:any)=>{
     if(message?.type==='captured'){if(captured)return;captured=message.capture;state.resolve();return;}
     if(message?.type==='error'){settleError(fault('BROWSER_CAPTURE_FAILED','Managed browser capture failed'));return;}
     if(message?.type==='gap'){if(gaps.length<100)gaps.push({reason:String(message.reason).slice(0,100)});return;}
     if(message?.type!=='request')return;
     requests++;if(requests>input.maxRequests){settleError(fault('BROWSER_REQUEST_BUDGET','Browser intercepted-request limit exceeded'));return;}
     const work=bridgeTail.then(async()=>{const id=message.id;try{
      bridgeSignal.throwIfAborted();if(message.method==='HEAD')throw fault('BROWSER_HEAD_UNSUPPORTED','Guarded transport does not yet support HEAD');if(!Number.isSafeInteger(id)||id<1||typeof message.url!=='string'||message.url.length>8000||message.method!=='GET')throw fault('BROWSER_REQUEST_DENIED','Unsupported browser request');checkedUrl(message.url);
      const remaining=input.maxTotalBytes-totalBytes;if(remaining<=0)throw fault('BROWSER_BYTE_BUDGET','Managed browser byte budget exhausted');const result=await options.requestBytes(message.url,{signal:bridgeSignal,requireRobots:true,maxBytes:Math.min(input.maxResponseBytes,remaining),timeoutMs:input.timeoutMs,method:'GET'});bridgeSignal.throwIfAborted();
      const bytes=Buffer.from(result.bytes);checkedUrl(result.finalUrl);if(bytes.length>input.maxResponseBytes||totalBytes+bytes.length>input.maxTotalBytes)throw fault('BROWSER_BYTE_BUDGET','Managed browser response byte budget exceeded');totalBytes+=bytes.length;
      const record=options.evidenceStore.acquire({sourceUrl:message.url,finalUrl:result.finalUrl,contentType:result.contentType,bytes,text:'',runId,completeness:'partial'});originalResponses.push({url:message.url,finalUrl:result.finalUrl,evidenceId:record.id,bytesHash:record.bytesHash,bytes:bytes.length,status:result.status,resourceType:String(message.resourceType??'unknown').slice(0,50),artifact:'original-http-response',semanticSupportVerified:false});
      send({type:'response',id,bytes,contentType:result.contentType,status:result.status,finalUrl:result.finalUrl,headers:Object.fromEntries(Object.entries(result.headers??{}).filter(([key])=>/^(content-type|content-security-policy|access-control-allow-origin|cross-origin-resource-policy)$/i.test(key)))});
     }catch(error:any){if(signal.aborted||['BROWSER_REQUEST_BUDGET','BROWSER_BYTE_BUDGET','BODY_LIMIT'].includes(error.code)){settleError(error.code==='BODY_LIMIT'?fault('BROWSER_BYTE_BUDGET','Managed browser response byte budget exceeded'):error);}else{if(gaps.length<100)gaps.push({url:typeof message.url==='string'?message.url.slice(0,8000):null,reason:typeof error.code==='string'?error.code:'BROWSER_RESOURCE_BLOCKED'});send({type:'response',id,blocked:true});}}});bridgeTail=work;bridges.add(work);work.finally(()=>bridges.delete(work));
    });
    signal.addEventListener('abort',abort,{once:true});signal.throwIfAborted();
    const containment=await (options.attachWorker??win32JobAttach)(worker.pid);if(process.platform==='win32'&&!containment.ok)throw fault('BROWSER_CONTAINMENT_UNAVAILABLE','Windows owned browser containment could not be attached');signal.throwIfAborted();
    send({type:'launch',input,executablePath:options.executablePath});await pendingResult;signal.throwIfAborted();
    if(!captured||typeof captured.html!=='string'||typeof captured.text!=='string'||typeof captured.url!=='string'||Buffer.byteLength(captured.html)>input.maxResponseBytes||Buffer.byteLength(captured.text)>input.maxResponseBytes)throw fault('BROWSER_CAPTURE_BUDGET','Rendered capture exceeds its bounded output contract');checkedUrl(captured.url);
    await stop();bridgeController.abort(fault('BROWSER_CAPTURE_FINISHED','Subrequest did not finish before capture'));await Promise.allSettled([...bridges]);signal.throwIfAborted();
    if(!originalResponses.some(row=>row.finalUrl===captured.url&&row.resourceType==='document'))throw fault('BROWSER_SOURCE_LINK_MISSING','Rendered DOM does not link to a retained original document response');
    const record=options.evidenceStore.acquire({sourceUrl:input.url,finalUrl:captured.url,title:String(captured.title??'').slice(0,180),contentType:'text/html',bytes:Buffer.from(captured.html),text:captured.text,runId,completeness:'partial'});
    return {ok:true,status:'PARTIAL',evidenceId:record.id,sourceUrl:input.url,finalUrl:captured.url,method:'managed-browser',artifact:'rendered-dom',bytesHash:record.bytesHash,textHash:record.textHash,originalResponses,gaps:[...gaps,...(captured.gaps??[])].slice(0,100),renderCompleteness:captured.completeness??{level:'partial',reason:'unknown'},requests:{intercepted:requests,totalResponseBytes:totalBytes,scope:'browser-intercepts; guarded-bridge redirect/robots accounting separate'},containment:{...containment,workerExited:exited,fixture:!!options.workerFactory,osNetworkIsolationVerified:false},semanticSupportVerified:false,warnings:['RENDERED_DOM_SEPARATE_FROM_ORIGINAL_RESPONSES','BROWSER_RENDER_NOT_FACT_CHECKED','NO_OS_NETWORK_ISOLATION_CLAIM']};
   }catch(error:any){fatal??=error;controller.abort(error);bridgeController.abort(error);await stop();await Promise.allSettled([...bridges]);throw Object.assign(fatal,{originalResponses,gaps,physicalSettlement:{workerExited:exited,guardedRequestsSettled:bridges.size===0,remoteServerExecutionStopped:false}});}finally{clearTimeout(timer);signal.removeEventListener('abort',abort);active.delete(state);}
  }
 }
 return {readiness,render,close(){if(closing)return closing;closed=true;for(const state of active)state.controller.abort(fault('BROWSER_CLOSED','Managed renderer closed'));return closing=Promise.allSettled([...active].map(state=>state.done));}};
}
