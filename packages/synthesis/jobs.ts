import {reasoningBudgetDefaults} from '../broker/limits.ts';
import {isM4Request} from './m4.ts';
// Adapted from Siftwing documents/jobs.ts: shared Platform rows, INPUT/OUTPUT,
// detached cancellation settlement, interrupted recovery and repeated close.
import {randomUUID} from 'node:crypto';
import {usableResearchPacket} from '../research/usable-packet.ts';
import {mkdirSync,writeFileSync,readFileSync,existsSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {synthesisRequestSchema} from './service.ts';
export function createSynthesisJobs({platform,synthesis,research,localSearch,broker}:any){
 const active=new Map<string,any>();let closed=false,closing:Promise<any>|undefined;
 for(const run of platform.listRuns())if(run.kind==='synthesis'&&run.status==='FAILED'&&run.statusMessage==='Service interrupted; rerun explicitly'&&!run.error)platform.save('run',{...run,outcome:'FAILED',error:{code:'INTERRUPTED',message:run.statusMessage},progress:{stage:'interrupted'}});
 const get=(id:string)=>{const run=platform.getRun(id);if(run.kind!=='synthesis')throw Error('SYNTHESIS_RUN_NOT_FOUND');return run;};
 const result=(id:string)=>{const run=get(id),file=join(run.storage,'key_value_stores','default','OUTPUT.json');if(!existsSync(file))throw Error('SYNTHESIS_RESULT_NOT_AVAILABLE');const output=JSON.parse(readFileSync(file,'utf8'));const unconfirmed=run.error?.code==='INTERRUPTED'||run.status!=='SUCCEEDED'&&output.ok===true;return {...output,...(unconfirmed?{ok:false,status:'FAILED',answer:null,claims:[],semanticSupportVerified:false,error:run.error??{code:'UNCONFIRMED_OUTPUT',message:'Stored draft has no confirmed successful job status'},unconfirmedDraft:output}:{}),executionStatus:run.status,jobId:id};};
 const saveOutput=(run:any,output:any)=>{const file=join(run.storage,'key_value_stores','default','OUTPUT.json');writeFileSync(file+'.tmp',JSON.stringify(output));renameSync(file+'.tmp',file);};
 function create(raw:any){
  if(closed)throw Error('SYNTHESIS_JOBS_CLOSED');const input=synthesisRequestSchema.parse(reasoningBudgetDefaults(raw,broker)),source=(input.evidencePacketId?localSearch:research).get(input.evidencePacketId??input.researchRunId),route=broker.getRoute(input.routeId);
  if(input.evidencePacketId?source.kind!=='retrieval'||source.status!=='SUCCEEDED':!usableResearchPacket(source,research.result(input.researchRunId)))throw Error('RESEARCH_NOT_COMPLETE');if(!route||route.id!==input.routeId)throw Error('ROUTE_NOT_FOUND');
  const id=randomUUID(),storage=join(platform.dataDir,'runs',id),records=join(storage,'key_value_stores','default');mkdirSync(records,{recursive:true});writeFileSync(join(records,'INPUT.json'),JSON.stringify(input));
  platform.save('run',{id,kind:'synthesis',input,researchRunId:input.researchRunId??null,evidencePacketId:input.evidencePacketId??null,routeId:input.routeId,status:'RUNNING',outcome:null,createdAt:new Date().toISOString(),startedAt:new Date().toISOString(),storage,progress:{stage:'synthesis'},semanticSupportVerified:false});
  const controller=new AbortController(),state:any={controller,reason:null};active.set(id,state);
  const timer=setTimeout(()=>{state.reason??='TIMED-OUT';controller.abort(Error('Synthesis job deadline exceeded'));},input.timeoutMs);
  state.done=Promise.resolve().then(async()=>{
   try{
    let output=await synthesis.synthesize(input,{signal:controller.signal});
    state.receiptId=output.receiptId??null;
    if(controller.signal.aborted)output={...output,ok:false,status:'FAILED',answer:null,claims:[],error:{code:state.reason==='TIMED-OUT'?'TIMEOUT':'CANCELLED',message:controller.signal.reason.message}};
    if(state.reason==='CANCELLED')return;
    saveOutput(get(id),output);platform.save('run',{...get(id),status:state.reason??(output.ok?'SUCCEEDED':output.error?.code==='TIMEOUT'?'TIMED-OUT':output.error?.code==='CANCELLED'?'CANCELLED':'FAILED'),outcome:output.ok?output.status:'FAILED',invocationReceiptId:output.receiptId??null,error:output.error??null,finishedAt:new Date().toISOString(),progress:{stage:'finished'}});
   }catch(error:any){if(state.reason==='CANCELLED')return;const output={ok:false,status:'FAILED',answer:null,claims:[],semanticSupportVerified:false,receiptId:error.receiptId??state.receiptId??null,error:{code:state.reason==='TIMED-OUT'?'TIMEOUT':error.code??'SYNTHESIS_FAILED',message:error.message}};try{saveOutput(get(id),output);}catch{output.error={code:'RESULT_STORAGE_FAILED',message:'Could not retain synthesis output'};}platform.save('run',{...get(id),status:state.reason??'FAILED',outcome:'FAILED',invocationReceiptId:output.receiptId,error:output.error,finishedAt:new Date().toISOString(),progress:{stage:'finished'}});}
   finally{clearTimeout(timer);active.delete(id);}
  });return get(id);
 }
 async function cancel(id:string){const state=active.get(id),run=get(id);if(state&&run.status==='RUNNING'){
  state.reason='CANCELLED';state.controller.abort(Error('Synthesis cancelled'));
  const m4=isM4Request(run.input,broker);
  // Preserve M4's immediate terminal result. Main workers settle physically
  // before cancellation returns; close waits for both kinds of worker.
  if(!m4)await state.done;
  const status=m4?'CANCELLED':'ABORTED';
  const output={ok:false,status,answer:'',claims:[],withheld:[],semanticSupportVerified:false,receiptId:state.receiptId??null,error:{code:'CANCELLED',message:'Synthesis cancelled'}};
  try{saveOutput(run,output);}catch{output.error={code:'RESULT_STORAGE_FAILED',message:'Could not retain cancelled synthesis output'};}
  platform.save('run',{...get(id),status,outcome:status,invocationReceiptId:output.receiptId,error:output.error,finishedAt:new Date().toISOString(),progress:{stage:'cancelled'}});
 }return get(id);}
 return {create,get,result,list:()=>platform.listRuns().filter((run:any)=>run.kind==='synthesis'),cancel,
  export(id:string,format='json'){const output=result(id);if(format==='json')return JSON.stringify(output,null,2);if(format!=='markdown')throw Error('UNSUPPORTED_EXPORT_FORMAT');return `# Cited synthesis draft\n\nExecution: ${output.executionStatus}\n\nOutcome: ${output.status}\n\nSemantic support verified: false\n\nReceipt: ${output.receiptId??'unavailable'}\n\n${output.answer??'No answer retained.'}\n\n${(output.claims??[]).flatMap((claim:any)=>claim.citations??[]).map((citation:any)=>`- ${citation.evidenceId}: offsets ${citation.start}–${citation.end}, ${citation.sourceUrl??''}`).join('\n')}`;},
  close(){if(closing)return closing;closed=true;return closing=(async()=>{const states=[...active.values()];await Promise.all([...active.keys()].map(id=>cancel(id)));await Promise.all(states.map(s=>s.done));})();},
 };
}
