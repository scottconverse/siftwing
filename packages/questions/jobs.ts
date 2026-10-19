// Lifecycle/storage glue adapted from documents/jobs.ts and synthesis/jobs.ts.
// All acquisition, extraction, citation validation and model dispatch stay in
// their existing Wagalo/Wigolo/Crawlee-derived services.
import {randomUUID} from 'node:crypto';
import {mkdirSync,writeFileSync,readFileSync,existsSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {z} from 'zod';
import {isM4GatewayRoute} from '../synthesis/m4.ts';
import {browserResearchSchema} from '../research/browser-plan.ts';
export const questionRequestSchema=z.object({question:z.string().trim().min(1).max(10000),routeId:z.string().min(1).max(200),collectionId:z.string().min(1).max(200).optional(),browser:browserResearchSchema.optional(),requirements:z.array(z.string().trim().min(1).max(1000)).max(20).optional(),seedUrls:z.array(z.string().max(4000).url().refine(v=>{const u=new URL(v);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password;})).max(30).optional(),maxSearches:z.number().int().min(1).max(20).default(4),maxFetches:z.number().int().min(1).max(30).default(8),maxDownloadBytes:z.number().int().min(1).max(20000000).default(2000000),deadlineMs:z.number().int().min(1000).max(300000).default(180000),researchDeadlineMs:z.number().int().min(1000).max(180000).default(60000),maxDocuments:z.number().int().min(0).max(4).default(2),maxPages:z.number().int().min(1).max(50).default(3),ocr:z.boolean().default(false),documentTimeoutSecs:z.number().min(1).max(150).default(90),maxTokens:z.number().int().min(1).max(8192).default(800),synthesisTimeoutMs:z.number().int().min(1).max(45000).default(45000)}).strict();
// Call before constructing the auto-recovering research service on restart.
// Platform has already marked non-research interrupted runs FAILED. Do not
// change children belonging to live or normally completed question workflows.
export function quarantineInterruptedQuestionChildren(platform:any){
 for(const parent of platform.listRuns())if(parent.kind==='question'&&parent.status==='FAILED'&&parent.statusMessage==='Service interrupted; rerun explicitly'){
  for(const childId of [parent.researchRunId,...(parent.documentRunIds??[]),parent.synthesisRunId].filter(Boolean)){
   const child=platform.getRun(childId);if(child&&['READY','RUNNING'].includes(child.status))platform.save('run',{...child,status:'FAILED',outcome:'FAILED',error:{code:'PARENT_INTERRUPTED',message:'Question workflow interrupted; child is retained without automatic replay'},statusMessage:'Parent question interrupted; rerun explicitly',finishedAt:new Date().toISOString()});
  }
 }
}
export function createQuestionJobs({platform,research,localSearch,documentJobs,synthesisJobs,evidenceStore,broker}:any){
 const active=new Map<string,any>();let closed=false,closing:Promise<any>|undefined;
 quarantineInterruptedQuestionChildren(platform);
 const get=(id:string)=>{const r=platform.getRun(id);if(r?.kind!=='question')throw Error('QUESTION_RUN_NOT_FOUND');return r;};
 for(const r of platform.listRuns())if(r.kind==='question'&&['READY','RUNNING'].includes(r.status)||r.kind==='question'&&r.status==='FAILED'&&r.statusMessage==='Service interrupted; rerun explicitly')platform.save('run',{...r,status:'FAILED',outcome:'FAILED',error:{code:'INTERRUPTED',message:'Question workflow interrupted; retained children are available; no automatic replay'},progress:{stage:'interrupted'},finishedAt:new Date().toISOString()});
 const saveOutput=(run:any,output:any)=>{const file=join(run.storage,'key_value_stores','default','OUTPUT.json');writeFileSync(file+'.tmp',JSON.stringify(output));renameSync(file+'.tmp',file);};
 const result=(id:string)=>{const run=get(id),file=join(run.storage,'key_value_stores','default','OUTPUT.json');if(!existsSync(file))throw Error('QUESTION_RESULT_NOT_AVAILABLE');const output=JSON.parse(readFileSync(file,'utf8'));return {...output,...(run.status!=='SUCCEEDED'&&output.ok?{ok:false,status:'FAILED',answer:null,claims:[],unconfirmedDraft:output,error:run.error??{code:'UNCONFIRMED_OUTPUT',message:'Question output has no confirmed successful execution'}}:{}),jobId:id,executionStatus:run.status};};
 const patch=(id:string,data:any)=>platform.save('run',{...get(id),...data});
 async function cancelChild(state:any){if(state.child){const {service,id}=state.child;state.cancelPending??=Promise.resolve().then(()=>service.cancel(id));await state.cancelPending;}}
 async function waitChild(state:any,service:any,id:string){state.child={service,id};state.cancelPending=null;try{while(true){state.controller.signal.throwIfAborted();const run=service.get(id);if(!['READY','RUNNING'].includes(run.status))return run;await delay(100,undefined,{signal:state.controller.signal});}}finally{if(!state.controller.signal.aborted)state.child=null;}}
 function create(raw:any){
  if(closed)throw Error('QUESTION_JOBS_CLOSED');const input=questionRequestSchema.parse(raw?.collectionId && raw.documentTimeoutSecs===undefined ? {...raw,documentTimeoutSecs:120} : raw),route=broker.getRoute(input.routeId);if(!route||route.id!==input.routeId)throw Error('ROUTE_NOT_FOUND');
  if(input.collectionId){evidenceStore.getCollection(input.collectionId);if(!localSearch)throw Error('LOCAL_SEARCH_UNAVAILABLE');if(!isM4GatewayRoute(route))throw Error('LOCAL_ANSWER_REQUIRES_APPROVED_GATEWAY');}
  const id=randomUUID(),storage=join(platform.dataDir,'runs',id);mkdirSync(join(storage,'key_value_stores','default'),{recursive:true});writeFileSync(join(storage,'key_value_stores','default','INPUT.json'),JSON.stringify(input));
  platform.save('run',{id,kind:'question',question:input.question,input,routeId:input.routeId,status:'RUNNING',outcome:null,createdAt:new Date().toISOString(),startedAt:new Date().toISOString(),storage,researchRunId:null,evidencePacketId:null,documentRunIds:[],synthesisRunId:null,gaps:[],progress:{stage:input.collectionId?'retrieval':'research'},semanticSupportVerified:false});
  const state:any={controller:new AbortController(),reason:null,child:null,cancelPending:null};active.set(id,state);const expires=Date.now()+input.deadlineMs;
  const timer=setTimeout(()=>{state.reason??='TIMED-OUT';state.controller.abort(Error('Question deadline exceeded'));},input.deadlineMs);
  const remaining=()=>{state.controller.signal.throwIfAborted();const ms=expires-Date.now();if(ms<=0){state.reason??='TIMED-OUT';state.controller.abort(Error('Question deadline exceeded'));state.controller.signal.throwIfAborted();}return ms;};
  state.done=Promise.resolve().then(async()=>{
   let packet:any=null,synthesis:any=null,documents:any[]=[],gaps:any[]=[],receiptId:any=null;
   const brief=(code:string)=>({ok:!!packet?.evidenceIds?.length,status:packet?.evidenceIds?.length?'PARTIAL':'FAILED',outcomeScope:'question_evidence_brief',answer:null,claims:[],warning:code,packet,documents,gaps,researchRunId:get(id).researchRunId,documentRunIds:get(id).documentRunIds,synthesisRunId:get(id).synthesisRunId,synthesis,receiptId,semanticSupportVerified:false});
   try{
    if(input.collectionId){
    patch(id,{progress:{stage:'documents'}});
    const pdfs=[];for(const evidenceId of [...new Set<string>(evidenceStore.getCollection(input.collectionId).evidenceIds)]){const source=evidenceStore.get(evidenceId);if(source.contentType?.toLowerCase().includes('application/pdf')||evidenceStore.readBytes(evidenceId).subarray(0,4).toString()==='%PDF')pdfs.push(evidenceId);}
    for(const evidenceId of pdfs){
     remaining();if(get(id).documentRunIds.length>=input.maxDocuments){gaps.push({stage:'documents',evidenceId,code:'DOCUMENT_BUDGET_OMITTED'});continue;}
     try{
      const timeoutSecs=Math.min(input.documentTimeoutSecs,remaining()/1000);if(timeoutSecs<1)throw Error('INSUFFICIENT_DOCUMENT_BUDGET');
      const reused=documentJobs.list().find((r:any)=>r.evidenceId===evidenceId&&r.status==='SUCCEEDED'&&r.input.ocr===input.ocr&&r.input.maxPages===input.maxPages);
      const child=reused??documentJobs.create({evidenceId,ocr:input.ocr,maxPages:input.maxPages,timeoutSecs});patch(id,{documentRunIds:[...get(id).documentRunIds,child.id],progress:{stage:'documents',documentRunId:child.id},gaps});
      const run=await waitChild(state,documentJobs,child.id);remaining();
      if(run.status==='SUCCEEDED'){const doc=documentJobs.result(child.id);documents.push({runId:child.id,evidenceId,documentId:doc.documentId,status:doc.status,totalPages:doc.ledger?.totalPages??null});if(doc.status!=='COMPLETE')gaps.push({stage:'documents',evidenceId,runId:child.id,code:'DOCUMENT_PARTIAL'});if(!input.ocr&&doc.ledger?.pages?.some((p:any)=>p.kind==='scanned'||p.kind==='mixed'||p.warnings?.includes('OCR_DISABLED')))gaps.push({stage:'documents',evidenceId,runId:child.id,code:'OCR_DISABLED'});}
      else gaps.push({stage:'documents',evidenceId,runId:child.id,code:run.error?.code??'DOCUMENT_FAILED',executionStatus:run.status});
     }catch(error:any){remaining();gaps.push({stage:'documents',evidenceId,code:error.code??'DOCUMENT_FAILED'});}
     patch(id,{gaps});
    }
     patch(id,{progress:{stage:'retrieval'}});
     packet=await localSearch.retrieve({question:input.question,collectionId:input.collectionId,documentRunIds:get(id).documentRunIds.filter((runId:string)=>documentJobs.get(runId).status==='SUCCEEDED')},{signal:state.controller.signal});remaining();
     patch(id,{evidencePacketId:packet.id});gaps.push(...packet.accessGaps);
     if(!packet.passages.length){const out={...brief('NO_ELIGIBLE_PASSAGES'),ok:true,status:'EMPTY',answer:'',claims:[],withheld:[],emptyReason:'No matching passages were found in this collection.'};saveOutput(get(id),out);patch(id,{status:'SUCCEEDED',outcome:'EMPTY',gaps,finishedAt:new Date().toISOString(),progress:{stage:'finished'}});return;}
     patch(id,{progress:{stage:'synthesis'},gaps});
     const child=synthesisJobs.create({evidencePacketId:packet.id,...(packet.documentRunIds.length?{documentRunIds:packet.documentRunIds}:{}),routeId:input.routeId,maxTokens:input.maxTokens,timeoutMs:Math.floor(Math.min(input.synthesisTimeoutMs,remaining()))});patch(id,{synthesisRunId:child.id});
     await waitChild(state,synthesisJobs,child.id);synthesis=synthesisJobs.result(child.id);remaining();receiptId=synthesis.receiptId??null;
     const out={...synthesis,outcomeScope:'local_collection_cited_draft',collectionId:input.collectionId,evidencePacketId:packet.id,packet,documents,gaps,synthesisRunId:child.id};saveOutput(get(id),out);patch(id,{status:synthesis.ok?'SUCCEEDED':'FAILED',outcome:synthesis.status,gaps,error:synthesis.error??null,invocationReceiptId:receiptId,finishedAt:new Date().toISOString(),progress:{stage:'finished'}});return;
    }
    const researchMs=Math.floor(Math.min(input.researchDeadlineMs,remaining()));if(researchMs<1000)throw Error('INSUFFICIENT_RESEARCH_BUDGET');
    const r=research.create({question:input.question,...(input.browser?{browser:input.browser}:{}),...(input.requirements?{requirements:input.requirements}:{}),...(input.seedUrls?{seedUrls:input.seedUrls}:{}),maxSearches:input.maxSearches,maxFetches:input.maxFetches,maxDownloadBytes:input.maxDownloadBytes,deadlineMs:researchMs});patch(id,{researchRunId:r.id});
    const researchRun=await waitChild(state,research,r.id);packet=research.result(r.id);remaining();
    if(researchRun.status!=='SUCCEEDED'||!packet.evidenceIds.length){gaps.push({stage:'research',runId:r.id,code:researchRun.status==='SUCCEEDED'?'NO_RETAINED_EVIDENCE':'RESEARCH_INCOMPLETE',executionStatus:researchRun.status});const out=brief('RESEARCH_INCOMPLETE');saveOutput(get(id),out);patch(id,{status:out.ok?'SUCCEEDED':'FAILED',outcome:out.status,gaps,finishedAt:new Date().toISOString(),progress:{stage:'finished'}});return;}
    patch(id,{progress:{stage:'documents'}});
    const pdfs=[];for(const evidenceId of [...new Set<string>(packet.evidenceIds)]){const source=evidenceStore.get(evidenceId);if(source.contentType?.toLowerCase().includes('application/pdf')||evidenceStore.readBytes(evidenceId).subarray(0,4).toString()==='%PDF')pdfs.push(evidenceId);}
    for(const evidenceId of pdfs){
     remaining();if(get(id).documentRunIds.length>=input.maxDocuments){gaps.push({stage:'documents',evidenceId,code:'DOCUMENT_BUDGET_OMITTED'});continue;}
     try{
      const timeoutSecs=Math.min(input.documentTimeoutSecs,remaining()/1000);if(timeoutSecs<1)throw Error('INSUFFICIENT_DOCUMENT_BUDGET');
      const child=documentJobs.create({evidenceId,ocr:input.ocr,maxPages:input.maxPages,timeoutSecs});patch(id,{documentRunIds:[...get(id).documentRunIds,child.id],progress:{stage:'documents',documentRunId:child.id},gaps});
      const run=await waitChild(state,documentJobs,child.id);remaining();
      if(run.status==='SUCCEEDED'){const doc=documentJobs.result(child.id);documents.push({runId:child.id,evidenceId,documentId:doc.documentId,status:doc.status,totalPages:doc.ledger?.totalPages??null});if(doc.status!=='COMPLETE')gaps.push({stage:'documents',evidenceId,runId:child.id,code:'DOCUMENT_PARTIAL'});if(!input.ocr&&doc.ledger?.pages?.some((p:any)=>p.kind==='scanned'||p.kind==='mixed'||p.warnings?.includes('OCR_DISABLED')))gaps.push({stage:'documents',evidenceId,runId:child.id,code:'OCR_DISABLED'});}
      else gaps.push({stage:'documents',evidenceId,runId:child.id,code:run.error?.code??'DOCUMENT_FAILED',executionStatus:run.status});
     }catch(error:any){remaining();gaps.push({stage:'documents',evidenceId,code:error.code??'DOCUMENT_FAILED'});}
     patch(id,{gaps});
    }
    remaining();patch(id,{progress:{stage:'synthesis'},gaps});
    const attachments=get(id).documentRunIds.filter((runId:string)=>documentJobs.get(runId).status==='SUCCEEDED');
    const child=synthesisJobs.create({researchRunId:r.id,routeId:input.routeId,...(attachments.length?{documentRunIds:attachments}:{}),maxTokens:input.maxTokens,timeoutMs:Math.floor(Math.min(input.synthesisTimeoutMs,remaining()))});patch(id,{synthesisRunId:child.id});
    await waitChild(state,synthesisJobs,child.id);synthesis=synthesisJobs.result(child.id);receiptId=synthesis.receiptId??null;remaining();
    if(!synthesis.ok){gaps.push({stage:'synthesis',runId:child.id,code:synthesis.error?.code??'SYNTHESIS_FAILED'});const out=synthesis.error?.code==='NO_ELIGIBLE_PASSAGES'?brief('NO_ELIGIBLE_PASSAGES'): {...brief('SYNTHESIS_FAILED'),ok:false,status:'FAILED'};saveOutput(get(id),out);patch(id,{status:out.ok?'SUCCEEDED':'FAILED',outcome:out.status,gaps,invocationReceiptId:receiptId,finishedAt:new Date().toISOString(),progress:{stage:'finished'}});return;}
    const out={...synthesis,status:gaps.length?'PARTIAL':synthesis.status,outcomeScope:'question_cited_draft',researchRunId:r.id,documentRunIds:get(id).documentRunIds,synthesisRunId:child.id,packet,documents,gaps,synthesis,semanticSupportVerified:false};saveOutput(get(id),out);patch(id,{status:'SUCCEEDED',outcome:out.status,gaps,invocationReceiptId:receiptId,finishedAt:new Date().toISOString(),progress:{stage:'finished'}});
   }catch(error:any){
    try{await cancelChild(state);}catch{gaps.push({stage:'cancel',code:'CHILD_CANCEL_FAILED'});}
    const synthesisId=get(id).synthesisRunId;if(synthesisId)try{synthesis=synthesisJobs.result(synthesisId);receiptId=synthesis.receiptId??null;}catch{}
    const out={...brief(state.reason??'QUESTION_FAILED'),ok:false,status:'FAILED',error:{code:state.reason==='ABORTED'?'CANCELLED':state.reason==='TIMED-OUT'?'TIMEOUT':state.reason==='INTERRUPTED'?'INTERRUPTED':error.code??'QUESTION_FAILED',message:state.reason?state.controller.signal.reason.message:error.message}};
    try{saveOutput(get(id),out);}catch{out.error={code:'RESULT_STORAGE_FAILED',message:'Could not retain question output'};}patch(id,{status:state.reason==='INTERRUPTED'?'FAILED':state.reason??'FAILED',outcome:'FAILED',gaps,invocationReceiptId:receiptId,error:out.error,finishedAt:new Date().toISOString(),progress:{stage:'finished'}});
   }finally{clearTimeout(timer);active.delete(id);}
  });return get(id);
 }
 async function cancel(id:string){get(id);const state=active.get(id);if(state){state.reason??='ABORTED';state.controller.abort(Error('Question cancelled'));await state.done;}return get(id);}
 return {create,get,result,list:()=>platform.listRuns().filter((r:any)=>r.kind==='question'),cancel,
  export(id:string,format='json'){const output=result(id);if(format==='json')return JSON.stringify(output,null,2);if(format!=='markdown')throw Error('UNSUPPORTED_EXPORT_FORMAT');return `# ${get(id).question}\n\nExecution: ${output.executionStatus}\nOutcome: ${output.status}\nSemantic support verified: false\n\n${output.answer??'No cited answer; retained evidence and gaps are available.'}\n\n${JSON.stringify({researchRunId:output.researchRunId,documentRunIds:output.documentRunIds,synthesisRunId:output.synthesisRunId,gaps:output.gaps},null,2)}`;},
  close(){if(closing)return closing;closed=true;for(const state of active.values()){state.reason??='INTERRUPTED';state.controller.abort(Error('Question service closed'));}return closing=Promise.all([...active.values()].map(s=>s.done));}
 };
}
