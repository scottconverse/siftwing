// Glue over the reused Platform run store and Wagalo-derived document worker.
// No separate database, Actor dispatch, URL acquisition or model provider path.
import {randomUUID} from 'node:crypto';
import {mkdirSync,writeFileSync,readFileSync,existsSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {documentRequestSchema} from './service.ts';

export function createDocumentJobs({platform,documents,evidenceStore}:any){
 const active=new Map<string,any>();let closed=false,closing:Promise<any>|undefined;
 for(const run of platform.listRuns())if(run.kind==='document'&&run.status==='FAILED'&&run.statusMessage==='Service interrupted; rerun explicitly'&&!run.error)platform.save('run',{...run,outcome:'FAILED',error:{code:'INTERRUPTED',message:run.statusMessage},progress:{stage:'interrupted'}});
 const get=(id:string)=>{const run=platform.getRun(id);if(run.kind!=='document')throw Error('DOCUMENT_RUN_NOT_FOUND');return run;};
 // Reuse synthesis result quarantine: retained bytes do not confirm durable job success.
 const result=(id:string)=>{const run=get(id),file=join(run.storage,'key_value_stores','default','OUTPUT.json');if(!existsSync(file))throw Error('DOCUMENT_RESULT_NOT_AVAILABLE');const output=JSON.parse(readFileSync(file,'utf8'));return {...output,...(run.status!=='SUCCEEDED'?{ok:false,status:'FAILED',text:null,passages:[],ledger:null,error:run.error??output.error??{code:'UNCONFIRMED_OUTPUT',message:'Stored document has no confirmed successful job status'},unconfirmedDraft:output}:{}),executionStatus:run.status,jobId:id};};
 const storeOutput=(run:any,output:any)=>{const file=join(run.storage,'key_value_stores','default','OUTPUT.json');writeFileSync(file+'.tmp',JSON.stringify(output));renameSync(file+'.tmp',file);};
 function retainOutput(output:any){
  const ledger=output.ledger,pages=ledger?.pages;
  const covered=Number.isSafeInteger(ledger?.totalPages)&&ledger.totalPages>0&&Array.isArray(pages)&&pages.length===ledger.totalPages&&new Set(pages.map((p:any)=>p.page)).size===ledger.totalPages&&pages.every((p:any)=>Number.isInteger(p.page)&&p.page>=1&&p.page<=ledger.totalPages&&p.outcome==='extracted');
  return {...output,status:output.status==='COMPLETE'&&!covered?'PARTIAL':output.status,warnings:[...(output.warnings??[]),...(!covered?['INCOMPLETE_PAGE_LEDGER']:[])]};
 }
 function create(raw:any){
  if(closed)throw Error('DOCUMENT_JOBS_CLOSED');const input=documentRequestSchema.parse(raw),source=evidenceStore.get(input.evidenceId),bytes=evidenceStore.readBytes(input.evidenceId);
  if(bytes.length>50000000)throw Error('DOCUMENT_BYTE_LIMIT');if(bytes.subarray(0,4).toString()!=='%PDF')throw Error('UNSUPPORTED_DOCUMENT: retained PDF bytes required');
  const id=randomUUID(),storage=join(platform.dataDir,'runs',id),recordDir=join(storage,'key_value_stores','default');mkdirSync(recordDir,{recursive:true});writeFileSync(join(recordDir,'INPUT.json'),JSON.stringify(input));
  platform.save('run',{id,kind:'document',input,evidenceId:source.id,originalBytesHash:source.bytesHash,sourceUrl:source.sourceUrl,status:'RUNNING',outcome:null,createdAt:new Date().toISOString(),startedAt:new Date().toISOString(),timeoutSecs:input.timeoutSecs??600,storage,progress:{stage:'queued'},runtime:{device:'cpu',backend:'onnxruntime',cpuWorkers:1}});
  const controller=new AbortController(),state:any={controller,reason:null};active.set(id,state);
  const timer=setTimeout(()=>{state.reason='TIMED-OUT';controller.abort(Object.assign(Error('Document deadline exceeded'),{code:'TIMEOUT'}));},(input.timeoutSecs??600)*1000);
  state.done=Promise.resolve().then(async()=>{
   try{
    const output=await documents.process(input,{signal:controller.signal,runId:id,onProgress:(event:any)=>{const run=get(id);if(!controller.signal.aborted)platform.save('run',{...run,progress:{stage:event.stage,page:event.page,totalPages:event.totalPages,pid:event.pid??run.progress?.pid,updatedAt:new Date().toISOString()}});}});
    controller.signal.throwIfAborted();const retained=retainOutput(output);storeOutput(get(id),retained);platform.save('run',{...get(id),status:'SUCCEEDED',outcome:retained.status,documentId:retained.documentId,finishedAt:new Date().toISOString(),progress:{stage:'finished'}});
   }catch(error:any){
    let receipt;
    if(error.documentId&&documents.get)try{const failed=documents.get(error.documentId);if(failed.documentId===error.documentId&&failed.status==='FAILED'&&failed.evidenceId===source.id&&failed.originalBytesHash===source.bytesHash&&failed.runId===id)receipt=failed.receipt;}catch{/* Missing/corrupt receipt must not replace the original execution failure. */}
    platform.save('run',{...get(id),status:state.reason??(error.name==='TimeoutError'||error.code==='TIMEOUT'?'TIMED-OUT':'FAILED'),outcome:'FAILED',documentId:error.documentId,...(receipt?{receipt}:{}),error:{code:state.reason==='ABORTED'?'CANCELLED':state.reason==='TIMED-OUT'||error.name==='TimeoutError'?'TIMEOUT':typeof error.code==='string'?error.code:'DOCUMENT_FAILED',message:error.message},finishedAt:new Date().toISOString(),progress:{stage:'finished'}});
   }
   finally{clearTimeout(timer);active.delete(id);}
  });
  return get(id);
 }
 async function cancel(id:string){const run=get(id),state=active.get(id);if(state){state.reason='ABORTED';state.controller.abort(Error('Document cancelled'));await state.done;}return get(id);}
 function search(query:string,{limit=10,collectionId}:any={}){
  const terms=typeof query==='string'?query.match(/[\p{L}\p{N}_]+/gu)??[]:[];
  if(!terms.length||terms.length>50||query.length>2000||!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error('INVALID_SEARCH');
  const members=collectionId?new Set(evidenceStore.getCollection(collectionId).evidenceIds):null,hits:any[]=[];
  for(const run of platform.listRuns()){
   if(run.kind!=='document'||run.status!=='SUCCEEDED'||members&&!members.has(run.evidenceId))continue;
   const output=result(run.id);if(!['COMPLETE','PARTIAL'].includes(output.status)||output.documentId!==run.documentId)continue;
   const source=evidenceStore.get(run.evidenceId);
   for(const passage of output.passages??[]){
    const positions=terms.map(term=>new RegExp(term,'iu').exec(passage.text)?.index??-1);if(positions.some(position=>position<0))continue;
    const offset=Math.max(0,Math.min(...positions)-100),end=Math.min(passage.text.length,offset+500),entry=output.ledger?.pages?.find((p:any)=>p.page===passage.page);
    hits.push({evidenceId:run.evidenceId,documentId:run.documentId,documentRunId:run.id,page:passage.page,method:passage.method==='ocr'?'ocr':'text-layer',channel:passage.method,sourceUrl:source.sourceUrl,title:source.title,retrievedAt:source.retrievedAt,start:passage.start+offset,end:passage.start+end,text:passage.text.slice(offset,end),offsetScope:'retained-document-text',outcome:entry?.outcome,eligibleForSupportedFacts:passage.eligibleForSupportedFacts===true&&entry?.outcome==='extracted',warnings:['UNTRUSTED_EVIDENCE',...(entry?.warnings??[]),...(passage.method==='ocr'?['OCR_VERIFY_CRITICAL_VALUES']:[])]});
    if(hits.length>=limit)return hits;
   }
  }
  return hits;
 }
 return {create,get,result,search,list:()=>platform.listRuns().filter((run:any)=>run.kind==='document'),catalog:()=>documents.catalog(),cancel,
  review(id:string,args:any){if(closed)throw Error('DOCUMENT_JOBS_CLOSED');const run=get(id),output=result(id);if(run.status!=='SUCCEEDED'||output.status==='FAILED'||output.documentId!==run.documentId||output.evidenceId!==run.evidenceId||output.originalBytesHash!==run.originalBytesHash)throw Error('DOCUMENT_REVIEW_UNCONFIRMED');return documents.reviewOcr(run.documentId,args);},
  reviewGet(id:string,args:any){const run=get(id);if(run.status!=='SUCCEEDED')throw Error('DOCUMENT_REVIEW_UNCONFIRMED');return documents.getOcrReview(run.documentId,args);},
  pageImage(id:string,page:number){const run=get(id);if(run.status!=='SUCCEEDED')throw Error('DOCUMENT_PAGE_UNCONFIRMED');return documents.pageImage(run.documentId,page);},
  page(id:string,page:number){if(!Number.isInteger(page)||page<1)throw Error('INVALID_PAGE');if(get(id).status!=='SUCCEEDED')throw Error('DOCUMENT_PAGE_UNCONFIRMED');const output=result(id);if(output.status==='FAILED')throw Error('DOCUMENT_PAGE_UNCONFIRMED');const entry=output.ledger?.pages?.find((p:any)=>p.page===page);if(!entry)throw Error('DOCUMENT_PAGE_NOT_FOUND');const passages=(output.passages??[]).filter((p:any)=>p.page===page);return {runId:id,documentId:output.documentId,evidenceId:get(id).evidenceId,page,outcome:entry.outcome,entry,passages,text:passages.map((p:any)=>p.text).join('\n'),interpretation:null};},
  async close(){if(closing)return closing;closed=true;return closing=Promise.all([...active.keys()].map(id=>cancel(id)));},
 };
}
