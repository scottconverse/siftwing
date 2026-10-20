// Adapted from Siftwing packages/documents/document-worker.ts, itself derived
// from Wagalo src/lib/wagalo/document-worker.ts (3e69fe8, AGPL-3.0-or-later).
// Preserve bounded settlement/abort cleanup; reject raw diagnostic exposure.
import { spawn,execFile } from 'node:child_process';
import { join,isAbsolute } from 'node:path';
import { StringDecoder } from 'node:string_decoder';
import {win32JobAttach,killPid,untrackPid} from '../browser/vendor/wagalo/containment.ts';
const messages:Record<string,string>={INVALID_REQUEST:'Invalid subscription worker request',INPUT_LIMIT:'Subscription input exceeds limit',OUTPUT_LIMIT:'Subscription output exceeds limit',EXECUTABLE_NOT_FOUND:'Subscription executable not found',WORKER_EXIT:'Subscription worker exited unsuccessfully',WORKER_FAILED:'Subscription worker failed',WORKER_CONTAINMENT_UNAVAILABLE:'Owned subscription process containment unavailable',TIMEOUT:'Subscription worker deadline exceeded',CANCELLED:'Subscription worker cancelled',MALFORMED_OUTPUT:'Malformed subscription output',INCOMPLETE_OUTPUT:'Incomplete subscription output',TOOLS_NOT_DISABLED:'Generation-only tool qualification failed',PROVIDER_FAILED:'Subscription provider returned an unsuccessful result',UNSUPPORTED_EFFORT:'Requested effort is not qualified',MODEL_REQUIRED:'An explicit exact model ID is required'};
export function subscriptionError(code:string){const nativeFailures:Record<string,string>={AUTH_UNAVAILABLE:'Native subscription authentication unavailable',MODEL_UNAVAILABLE:'Native subscription model unavailable'};const accepted=Object.hasOwn(messages,code)||Object.hasOwn(nativeFailures,code)?code:'WORKER_FAILED';return Object.assign(new Error(messages[accepted]??nativeFailures[accepted]),{code:accepted});}
// Only fixed protocol labels may leave the worker; never retain event values.
export function protocolDiagnostic(stage:any,eventType:any,systemSubtype?:any){
 const stages=['before-init','stream','after-result','finish','jsonl'];
 const types=['system','assistant','result','rate_limit_event','tool_use','tool_result','user','stream_event','auth_status','tool_progress','tool_use_summary'];
 const subtypes=['init','api_retry','status','compact_boundary','hook_started','hook_progress','hook_response','task_started','task_progress','task_notification','commands_changed','elicitation_complete','files_persisted','informational','local_command_output','memory_recall','mirror_error','model_refusal_fallback','notification','permission_denied','plugin_install','session_state_changed','task_updated','thinking_tokens','worker_shutting_down','error','api_error'];
 return {stage:stages.includes(stage)?stage:'jsonl',eventType:types.includes(eventType)?eventType:'unknown',...(eventType==='system'&&systemSubtype!==undefined?{systemSubtype:subtypes.includes(systemSubtype)?systemSubtype:'unknown'}:{})};
}
export async function runJsonlWorker(request:any){
 const {executable,argv,input,cwd,signal,onEvent}=request;
 const timeoutMs=request.timeoutMs??30000,maxInputBytes=request.maxInputBytes??1048576,maxOutputBytes=request.maxOutputBytes??1048576,maxStderrBytes=request.maxStderrBytes??65536;
 if(typeof executable!=='string'||!isAbsolute(executable)||!Array.isArray(argv)||!argv.every(a=>typeof a==='string'&&!a.includes('\0'))||typeof input!=='string'||![timeoutMs,maxInputBytes,maxOutputBytes,maxStderrBytes].every(n=>Number.isInteger(n)&&n>0)||timeoutMs>300000||Math.max(maxInputBytes,maxOutputBytes,maxStderrBytes)>1048576)throw subscriptionError('INVALID_REQUEST');
 if(Buffer.byteLength(input)>maxInputBytes)throw subscriptionError('INPUT_LIMIT');
 if(signal?.aborted)throw subscriptionError('CANCELLED');
 return new Promise<any>((resolve,reject)=>{
  const worker=spawn(executable,argv,{cwd,stdio:['pipe','pipe','pipe'],shell:false,windowsHide:true,detached:process.platform!=='win32',env:request.env??process.env});
  let settled=false,buffer='',statusText='',stdoutBytes=0,stderrBytes=0,pendingError:any,killPending=false,closed=false,rootExited=false,contained=false,exitCode:number|null=null;
  const events:any[]=[],decoder=new StringDecoder('utf8');
  const finish=()=>{if(settled||!closed||killPending)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);const nativeStatus=request.statusProbe==='codex-login'?{chatgptAccount:/logged in using chatgpt/i.test(statusText),apiKey:/logged in using.*api key/i.test(statusText),notSignedIn:/not logged in/i.test(statusText)}:undefined;statusText='';const failure=pendingError??(exitCode!==0?subscriptionError('WORKER_EXIT'):undefined);if(failure){Object.assign(failure,{workerReceipt:{exitCode,stdoutBytes,stderrBytes,physicalSettlement:true,...(nativeStatus?{nativeStatus}:{}),...(failure.protocolDiagnostic?{protocolDiagnostic:failure.protocolDiagnostic}:{})}});reject(failure);}else resolve({events,exitCode,stdoutBytes,stderrBytes,physicalSettlement:true,...(nativeStatus?{nativeStatus}:{})});};
  const stop=(error:any)=>{if(settled||pendingError)return;pendingError=subscriptionError(error?.code);if(error?.protocolDiagnostic)Object.assign(pendingError,{protocolDiagnostic:protocolDiagnostic(error.protocolDiagnostic.stage,error.protocolDiagnostic.eventType,error.protocolDiagnostic.systemSubtype)});if(worker.pid&&!closed){killPending=true;if(process.platform==='win32'&&contained){killPid(worker.pid,'SIGKILL');killPending=false;finish();}else if(process.platform==='win32'){execFile(join(process.env.SystemRoot??'C:/Windows','System32','taskkill.exe'),['/PID',String(worker.pid),'/T','/F'],{windowsHide:true},failure=>{if(failure)worker.kill('SIGKILL');untrackPid(worker.pid!);killPending=false;finish();});}else{try{process.kill(-worker.pid,'SIGKILL');}catch{worker.kill('SIGKILL');}killPending=false;}}};
  const abort=()=>stop(subscriptionError('CANCELLED'));
  try{request.onSpawn?.(worker.pid);}catch{stop(subscriptionError('WORKER_FAILED'));}
  const timer=setTimeout(()=>stop(subscriptionError('TIMEOUT')),timeoutMs);signal?.addEventListener('abort',abort,{once:true});
  const consume=(line:string)=>{if(pendingError||!line.trim())return;if(request.statusProbe==='codex-login'){statusText+=line+'\n';return;}try{const event=JSON.parse(line);if(!event||typeof event!=='object'||Array.isArray(event))throw subscriptionError('MALFORMED_OUTPUT');onEvent?.(event);events.push(event);}catch(error:any){const failure=subscriptionError(error?.code??'MALFORMED_OUTPUT');Object.assign(failure,{protocolDiagnostic:error?.protocolDiagnostic??protocolDiagnostic('jsonl',undefined)});stop(failure);}};
  worker.stdout.on('data',chunk=>{stdoutBytes+=chunk.length;if(stdoutBytes>maxOutputBytes){stop(subscriptionError('OUTPUT_LIMIT'));return;}buffer+=decoder.write(chunk);let index;while((index=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,index);buffer=buffer.slice(index+1);consume(line);}});
  worker.stderr.on('data',chunk=>{stderrBytes+=chunk.length;if(stderrBytes>maxStderrBytes)stop(subscriptionError('OUTPUT_LIMIT'));else if(request.statusProbe==='codex-login')statusText+=chunk.toString('utf8');});
  worker.once('error',(error:any)=>{pendingError??=subscriptionError(error.code==='ENOENT'?'EXECUTABLE_NOT_FOUND':'WORKER_FAILED');});
  // Close the owned Job Object when the root exits, before stdout closes.
  // Descendants may retain those pipes after a successful root exit.
  worker.once('exit',()=>{rootExited=true;if(worker.pid)untrackPid(worker.pid);});
  worker.once('close',code=>{exitCode=code;closed=true;buffer+=decoder.end();if(buffer.trim())consume(buffer);finish();});
  worker.stdin.on('error',()=>{stop(subscriptionError('WORKER_FAILED'));});
  void (async()=>{
   if(process.platform==='win32'&&worker.pid){
    const attached=await win32JobAttach(worker.pid);
    if(rootExited){untrackPid(worker.pid);return;}
    if(!attached.ok){stop(subscriptionError('WORKER_CONTAINMENT_UNAVAILABLE'));return;}
    contained=true;
    if(pendingError){killPid(worker.pid,'SIGKILL');return;}
   }
   if(!pendingError)worker.stdin.end(input);
  })().catch(()=>stop(subscriptionError('WORKER_CONTAINMENT_UNAVAILABLE')));
  if(signal?.aborted)abort();
 });
}
