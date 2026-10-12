// Adapted lifecycle from Wagalo src/lib/wagalo/document-worker.ts at
// 3e69fe8e9cd51acb47e88906526e7b783fa2fe51. AGPL-3.0-or-later.
// Worker threads become a Python JSON subprocess; settlement, timeout and abort
// cleanup preserve the upstream bounded-worker pattern.
import { spawn,execFile } from 'node:child_process';
export function runDocumentWorker(python:string,script:string,requestPath:string,options:{signal:AbortSignal,timeoutMs:number,env:Record<string,string>,onProgress?:(event:any)=>void}){
 options.signal.throwIfAborted();
 return new Promise<void>((resolve,reject)=>{
  const worker=spawn(python,['-u',script,requestPath],{stdio:['pipe','pipe','pipe'],windowsHide:true,env:{...process.env,...options.env}});
  let settled=false,buffer='',diagnostics='';let pendingError:Error|undefined;
  const finish=(error?:Error)=>{if(settled)return;settled=true;clearTimeout(timer);options.signal.removeEventListener('abort',abort);if(error&&diagnostics)Object.assign(error,{workerDiagnostics:diagnostics});error?reject(error):resolve();};
  const stop=(error:Error)=>{if(settled||pendingError)return;pendingError=error;if(process.platform==='win32'&&worker.pid)execFile('taskkill',['/PID',String(worker.pid),'/T','/F'],{windowsHide:true},failure=>{if(failure)worker.kill('SIGKILL');});else worker.kill('SIGKILL');};
  const abort=()=>stop(options.signal.reason instanceof Error?options.signal.reason:new Error('Document cancelled'));
  const timer=setTimeout(()=>stop(Object.assign(new Error('Document worker deadline exceeded'),{code:'TIMEOUT'})),options.timeoutMs);
  options.signal.addEventListener('abort',abort,{once:true});
  worker.once('error',finish);
  worker.once('close',code=>finish(pendingError??(code?Object.assign(new Error(`Document worker exited ${code}: ${code===91?'Memory reserve or RSS budget exceeded':diagnostics.slice(-1000)}`),{code:code===91?'MEMORY_PRESSURE':'WORKER_EXIT'}):undefined)));
  worker.stdout.on('data',chunk=>{buffer+=chunk.toString();if(buffer.length>65536)buffer=buffer.slice(-65536);let index;while((index=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,index);buffer=buffer.slice(index+1);try{const event=JSON.parse(line);if(event.type==='progress')options.onProgress?.(event);}catch{/* Third-party informational output is not a protocol result. */}}});
  worker.stderr.on('data',chunk=>{diagnostics=(diagnostics+chunk.toString()).slice(-65536);});
  if(options.signal.aborted)abort();
 });
}
