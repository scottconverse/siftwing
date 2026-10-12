// Adapt existing documents/jobs.ts and synthesis/jobs.ts INPUT/OUTPUT,
// interrupted quarantine, repeated close and cancellation-settlement lifecycle.
import {randomUUID} from 'node:crypto';
import {mkdirSync,writeFileSync,readFileSync,existsSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {browserRenderSchema} from './index.ts';
const fault=(code:string,message:string)=>Object.assign(Error(message),{code});
export function createBrowserJobs({platform,renderer}:any){
 const active=new Map<string,any>();let closed=false,closing:Promise<any>|undefined;
 for(const run of platform.listRuns())if(run.kind==='browser'&&((run.status==='FAILED'&&run.statusMessage==='Service interrupted; rerun explicitly')||['RUNNING','READY'].includes(run.status)))platform.save('run',{...run,status:'FAILED',outcome:'FAILED',error:{code:'INTERRUPTED',message:'Service interrupted; rerun explicitly'},finishedAt:run.finishedAt??new Date().toISOString(),progress:{stage:'interrupted'}});
 const get=(id:string)=>{const run=platform.getRun(id);if(run.kind!=='browser')throw fault('BROWSER_RUN_NOT_FOUND','Managed browser run not found');return run;};
 const outputPath=(run:any)=>join(run.storage,'key_value_stores','default','OUTPUT.json');
 const saveOutput=(run:any,output:any)=>{const file=outputPath(run);writeFileSync(file+'.tmp',JSON.stringify(output));renameSync(file+'.tmp',file);};
 const result=(id:string)=>{const run=get(id),file=outputPath(run);if(!existsSync(file))throw fault('BROWSER_RESULT_NOT_AVAILABLE','Managed browser result not yet retained');const output=JSON.parse(readFileSync(file,'utf8'));return {...output,...(run.status!=='SUCCEEDED'?{ok:false,status:'FAILED',evidenceId:null,text:null,semanticSupportVerified:false,error:run.error??output.error??{code:'UNCONFIRMED_OUTPUT',message:'Stored browser artifact has no confirmed successful job status'},unconfirmedArtifact:output}:{}),executionStatus:run.status,jobId:id};};
 function create(raw:any){
  if(closed)throw fault('BROWSER_JOBS_CLOSED','Managed browser job service closed');const input=browserRenderSchema.parse(raw),id=randomUUID(),storage=join(platform.dataDir,'runs',id),records=join(storage,'key_value_stores','default');mkdirSync(records,{recursive:true});writeFileSync(join(records,'INPUT.json'),JSON.stringify(input));
  platform.save('run',{id,kind:'browser',input,sourceUrl:input.url,storage,status:'RUNNING',outcome:null,createdAt:new Date().toISOString(),startedAt:new Date().toISOString(),progress:{stage:'queued'},semanticSupportVerified:false});
  const controller=new AbortController(),state:any={controller,reason:null};active.set(id,state);
  const timer=setTimeout(()=>{state.reason??='TIMED-OUT';controller.abort(fault('BROWSER_TIMEOUT','Managed browser job deadline exceeded'));},input.timeoutMs);
  state.done=Promise.resolve().then(async()=>{try{
   controller.signal.throwIfAborted();platform.save('run',{...get(id),progress:{stage:'browser'}});
   const output=await renderer.render(input,{signal:controller.signal,runId:id});controller.signal.throwIfAborted();
   if(output?.ok!==true||typeof output.evidenceId!=='string'||!output.evidenceId)throw fault('BROWSER_OUTPUT_INVALID','Managed renderer did not return a confirmed retained artifact');
   const retained={...output,status:'PARTIAL',semanticSupportVerified:false};saveOutput(get(id),retained);platform.save('run',{...get(id),status:'SUCCEEDED',outcome:'PARTIAL',evidenceId:retained.evidenceId,evidenceIds:[retained.evidenceId,...(retained.originalResponses??[]).map((row:any)=>row.evidenceId)],finishedAt:new Date().toISOString(),progress:{stage:'finished'}});
  }catch(error:any){
   const timeout=state.reason==='TIMED-OUT'||error.code==='BROWSER_TIMEOUT',cancelled=state.reason==='ABORTED'||error.code==='BROWSER_CANCELLED';
   const output={ok:false,status:'FAILED',evidenceId:null,semanticSupportVerified:false,originalResponses:error.originalResponses??[],gaps:error.gaps??[],physicalSettlement:error.physicalSettlement??null,error:{code:timeout?'TIMEOUT':cancelled?'CANCELLED':typeof error.code==='string'?error.code:'BROWSER_FAILED',message:timeout?'Managed browser job deadline exceeded':cancelled?'Managed browser job cancelled':'Managed browser job failed'}};
   try{saveOutput(get(id),output);}catch{output.error={code:'RESULT_STORAGE_FAILED',message:'Could not retain managed browser output'};}
   platform.save('run',{...get(id),status:timeout?'TIMED-OUT':cancelled?'ABORTED':'FAILED',outcome:'FAILED',error:output.error,physicalSettlement:output.physicalSettlement,finishedAt:new Date().toISOString(),progress:{stage:'finished'}});
  }finally{clearTimeout(timer);active.delete(id);}});return get(id);
 }
 async function cancel(id:string){get(id);const state=active.get(id);if(state){state.reason??='ABORTED';state.controller.abort(fault('BROWSER_CANCELLED','Managed browser job cancelled'));await state.done;}return get(id);}
 return {create,get,list:()=>platform.listRuns().filter((run:any)=>run.kind==='browser'),result,cancel,close(){if(closing)return closing;closed=true;return closing=Promise.all([...active.keys()].map(cancel));}};
}
