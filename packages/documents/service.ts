import { availableParallelism } from 'node:os';
import { mkdirSync,writeFileSync,readFileSync,existsSync,renameSync,statSync } from 'node:fs';
import { join,resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID,createHash } from 'node:crypto';
import { z } from 'zod';
import { runDocumentWorker } from './document-worker.ts';
import { preflightDocumentMemory } from './resource-policy.ts';
import { readNativeInferenceJournal } from './inference-journal.ts';
import {probeHardware,resolveHardwareProfile} from '../hardware/index.ts';
export const documentRequestSchema=z.object({evidenceId:z.string().min(1),ocr:z.boolean().optional(),maxPages:z.number().int().min(1).max(500).optional(),timeoutSecs:z.number().min(1).max(600).optional()}).strict();
const schema=documentRequestSchema;
const sha=z.string().regex(/^[0-9a-f]{64}$/);
export const documentReviewSchema=z.object({page:z.number().int().min(1).max(500),start:z.number().int().min(0).max(4000000),end:z.number().int().min(1).max(4000000),textHash:sha,pageImageHash:sha,originalBytesHash:sha,decision:z.enum(['verified-exact','uncertain','rejected']),reviewer:z.string().trim().min(1).max(200),reviewerKind:z.enum(['human','agent']),method:z.literal('visual-comparison'),criticalValuesChecked:z.boolean(),notes:z.string().max(2000).optional()}).strict().refine(v=>v.end>v.start&&(v.decision!=='verified-exact'||v.criticalValuesChecked&&v.end-v.start<=12000),'Exact verification requires critical values checked within a retained span of at most 12000 characters');
export function createDocuments(options:any){
 const directory=join(options.dataDir,'documents');mkdirSync(directory,{recursive:true});
 const root=fileURLToPath(new URL('../../',import.meta.url)),env=options.env??process.env;
 const threads=Number(env.SIFTWING_DOCUMENT_THREADS??8);if(!Number.isSafeInteger(threads)||threads<1)throw Error('INVALID_DOCUMENT_THREADS');
 const selectedPython=options.pythonPath??env.SIFTWING_DOCUMENT_PYTHON??join(root,'work','documents-venv','Scripts','python.exe'),selectedArtifacts=options.artifactsPath??env.SIFTWING_DOCUMENT_ARTIFACTS??join(root,'work','documents-artifacts','models');
 for(const path of [selectedPython,selectedArtifacts])if(typeof path!=='string'||!path.trim())throw Error('INVALID_DOCUMENT_RUNTIME_PATH');
 const python=resolve(selectedPython),artifacts=resolve(selectedArtifacts),configuration={python:options.pythonPath!==undefined?'option':env.SIFTWING_DOCUMENT_PYTHON!==undefined?'environment':'default',artifacts:options.artifactsPath!==undefined?'option':env.SIFTWING_DOCUMENT_ARTIFACTS!==undefined?'environment':'default'};
 const hardwareOverrides=structuredClone(options.hardwareOverrides??{});if(options.cpuWorkers!==undefined){if(hardwareOverrides.cpuOcrWorkers!==undefined&&hardwareOverrides.cpuOcrWorkers!==options.cpuWorkers)throw Error('CONFLICTING_CPU_WORKERS');hardwareOverrides.cpuOcrWorkers=options.cpuWorkers;}
 const startupPolicy=resolveHardwareProfile({logicalCores:availableParallelism(),gpus:[],source:'startup Node core-count validation only'},hardwareOverrides);let cpuWorkers=startupPolicy.limits.cpuOcrWorkers,poolInitialized=false;const hardwareProbe=options.hardwareProbe??probeHardware;
 const closing=new AbortController(),active=new Set<Promise<any>>();let used=0;const queue:any[]=[];
 function get(id:string){if(!/^D[0-9a-f-]{36}$/.test(id))throw new Error('INVALID_DOCUMENT_ID');const file=join(directory,id,'document.json');if(!existsSync(file))throw new Error('DOCUMENT_NOT_FOUND');return JSON.parse(readFileSync(file,'utf8'));}
 function save(id:string,record:any){const file=join(directory,id,'document.json');writeFileSync(file+'.tmp',JSON.stringify(record));renameSync(file+'.tmp',file);return record;}
 const hash=(bytes:any)=>createHash('sha256').update(bytes).digest('hex');
 function pageSnapshot(id:string,page:number){
  const record=get(id);if(!['COMPLETE','PARTIAL'].includes(record.status)||!Number.isInteger(page)||page<1||page>500)throw Error('DOCUMENT_REVIEW_UNAVAILABLE');
  const entry=record.ledger?.pages?.find((p:any)=>p.page===page),image=entry?.image;
  if(!image||image.file!==`page-${page}.png`)throw Error('PAGE_IMAGE_NOT_FOUND');
  const file=join(directory,id,image.file);if(statSync(file).size>16000000)throw Error('PAGE_IMAGE_BYTE_LIMIT');const imageBytes=readFileSync(file);
  const source=options.evidenceStore.get(record.evidenceId),original=options.evidenceStore.readBytes(record.evidenceId),retainedFile=join(directory,id,'original.pdf');
  if(original.length>50000000||statSync(retainedFile).size>50000000)throw Error('DOCUMENT_BYTE_LIMIT');
  if(original.subarray(0,4).toString()!=='%PDF'||hash(original)!==source.bytesHash||source.bytesHash!==record.originalBytesHash||hash(readFileSync(retainedFile))!==source.bytesHash||hash(imageBytes)!==image.sha256||typeof record.text!=='string'||record.text.length>4000000)throw Error('REVIEW_SNAPSHOT_MISMATCH');
  return {record,entry,imageBytes,originalBytesHash:source.bytesHash,textHash:hash(record.text),pageImageHash:hash(imageBytes)};
 }
 function ocrSnapshot(id:string,position:any){
  const snapshot=pageSnapshot(id,position.page),{record,entry}=snapshot;
  const job=options.platform?.getRun?.(record.runId);
  if(!job||job.kind!=='document'||job.status!=='SUCCEEDED'||job.documentId!==id||job.evidenceId!==record.evidenceId||job.originalBytesHash!==record.originalBytesHash)throw Error('DOCUMENT_REVIEW_UNCONFIRMED');
  if(!Number.isSafeInteger(position.start)||!Number.isSafeInteger(position.end)||position.start<0||position.end<=position.start||position.end>4000000)throw Error('REVIEW_SNAPSHOT_MISMATCH');
  const p=record.passages?.find((p:any)=>p.method==='ocr'&&p.page===position.page&&p.start<=position.start&&p.end>=position.end);
  if(!p||!['extracted','uncertain'].includes(entry.outcome)||typeof entry.ocrText!=='string'||!entry.ocrText.trim()||p.text!==entry.ocrText||record.text.slice(p.start,p.end)!==p.text)throw Error('REVIEW_SNAPSHOT_MISMATCH');
  // Reconstruct exact channel positions, so identical text on another page cannot pass.
  let text='',start=-1,end=-1;
  for(const page of record.ledger.pages)if(page.outcome!=='skipped')for(const [channel,field] of [['embedded','embeddedText'],['ocr','ocrText']]){
   if(typeof page[field]!=='string')throw Error('REVIEW_SNAPSHOT_MISMATCH');if(!page[field].trim())continue;text+=`\n\n[Page ${page.page} — ${channel}]\n`;const from=text.length;text+=page[field];if(page.page===p.page&&channel==='ocr'){start=from;end=text.length;}
  }
  const reviewedText=record.text.slice(position.start,position.end),splitsSurrogate=(offset:number)=>offset>0&&offset<record.text.length&&/[\uD800-\uDBFF]/.test(record.text[offset-1])&&/[\uDC00-\uDFFF]/.test(record.text[offset]);
  if(text!==record.text||p.start!==start||p.end!==end||!reviewedText.trim()||splitsSurrogate(position.start)||splitsSurrogate(position.end))throw Error('REVIEW_SNAPSHOT_MISMATCH');
  const cells=Array.isArray(entry.ocrCells)?entry.ocrCells:[],ocrCellsHash=hash(JSON.stringify(cells));let ocrCellLocators:any=null;
  if(cells.length&&cells.every((c:any)=>typeof c.text==='string')&&cells.map((c:any)=>c.text).join('\n')===p.text){let offset=p.start;ocrCellLocators=[];for(let index=0;index<cells.length;index++){const cell=cells[index],end=offset+cell.text.length;if(offset<position.end&&position.start<end)ocrCellLocators.push({index,start:offset,end,box:cell.box??null,confidence:cell.confidence??null});offset=end+1;}if(ocrCellLocators.length>128){if(position.decision==='verified-exact')throw Error('DOCUMENT_REVIEW_CELL_BUDGET');ocrCellLocators=null;}}
  return {...snapshot,passage:p,reviewedTextHash:hash(reviewedText),ocrCellsHash,ocrCellLocators};
 }
 function reviewOcr(id:string,raw:any){
  if(closing.signal.aborted)throw Error('DOCUMENT_SERVICE_CLOSED');if(!options.platform?.save||!options.platform?.all)throw Error('DOCUMENT_REVIEW_STORE_UNAVAILABLE');
  const args=documentReviewSchema.parse(raw),s=ocrSnapshot(id,args);
  if(args.textHash!==s.textHash||args.pageImageHash!==s.pageImageHash||args.originalBytesHash!==s.originalBytesHash)throw Error('REVIEW_SNAPSHOT_MISMATCH');
  const sequence=options.platform.all('documentReview').reduce((max:number,r:any)=>Math.max(max,r.sequence??0),0)+1;
  return options.platform.save('documentReview',{...args,id:randomUUID(),sequence,documentId:id,documentRunId:s.record.runId,evidenceId:s.record.evidenceId,channel:'ocr',parentStart:s.passage.start,parentEnd:s.passage.end,reviewedTextHash:s.reviewedTextHash,ocrCellsHash:s.ocrCellsHash,ocrCellLocators:s.ocrCellLocators,createdAt:new Date().toISOString(),verificationScope:'operator-attested-ocr-span',semanticSupportVerified:false,sourceOutcome:s.entry.outcome,sourceWarnings:s.entry.warnings??[]});
 }
 const overlaps=(a:any,b:any)=>a.start<b.end&&b.start<a.end;
 function validateReview(id:string,r:any){
  const {page,start,end,textHash,pageImageHash,originalBytesHash,decision,reviewer,reviewerKind,method,criticalValuesChecked,notes}=r;documentReviewSchema.parse({page,start,end,textHash,pageImageHash,originalBytesHash,decision,reviewer,reviewerKind,method,criticalValuesChecked,...(notes!==undefined?{notes}:{})});
  const s=ocrSnapshot(id,r);
  if(r.textHash!==s.textHash||r.pageImageHash!==s.pageImageHash||r.originalBytesHash!==s.originalBytesHash||r.evidenceId!==s.record.evidenceId||r.documentRunId!==s.record.runId||r.channel!=='ocr'||r.decision==='verified-exact'&&(r.parentStart!==s.passage.start||r.parentEnd!==s.passage.end||r.reviewedTextHash!==s.reviewedTextHash||r.ocrCellsHash!==s.ocrCellsHash||JSON.stringify(r.ocrCellLocators)!==JSON.stringify(s.ocrCellLocators)))throw Error('REVIEW_SNAPSHOT_MISMATCH');return r;
 }
 function getOcrReview(id:string,position:any){
  if(!options.platform?.all)return null;ocrSnapshot(id,position);
  const r=options.platform.all('documentReview').filter((r:any)=>r.documentId===id&&r.page===position.page&&overlaps(r,position)).sort((a:any,b:any)=>b.sequence-a.sequence)[0];return r?validateReview(id,r):null;
 }
 function getOcrReviews(id:string,position:any){
  if(!options.platform?.all)return [];const snapshot=ocrSnapshot(id,position),all=options.platform.all('documentReview').filter((r:any)=>r.documentId===id),verified=all.filter((r:any)=>r.decision==='verified-exact'&&!all.some((newer:any)=>newer.page===r.page&&newer.sequence>r.sequence&&overlaps(newer,r)));
  if(verified.length>32||verified.filter((r:any)=>r.page===position.page).length>16)throw Error('DOCUMENT_REVIEW_SPAN_BUDGET');
  return verified.filter((r:any)=>r.page===position.page&&r.start>=snapshot.passage.start&&r.end<=snapshot.passage.end).sort((a:any,b:any)=>a.start-b.start).map((r:any)=>validateReview(id,r));
 }
 async function lease(signal:AbortSignal){signal.throwIfAborted();if(used>=cpuWorkers)await new Promise<void>((resolve,reject)=>{const waiter={grant:()=>{signal.removeEventListener('abort',abort);resolve();}};const abort=()=>{const i=queue.indexOf(waiter);if(i>=0)queue.splice(i,1);reject(signal.reason);};queue.push(waiter);signal.addEventListener('abort',abort,{once:true});});else used++;return ()=>{const next=queue.shift();if(next)next.grant();else used--;};}
 async function processDocument(raw:any,{signal:caller,runId,onProgress}:any={}){
  const args=schema.parse(raw),source=options.evidenceStore.get(args.evidenceId),bytes=options.evidenceStore.readBytes(args.evidenceId);if(bytes.length>50000000)throw new Error('DOCUMENT_BYTE_LIMIT');if(bytes.subarray(0,4).toString()!=='%PDF')throw new Error('UNSUPPORTED_DOCUMENT: this worker requires PDF original bytes');
  const timeoutSecs=args.timeoutSecs??600,timeoutMs=Math.max(1,Math.floor(timeoutSecs*1000)),expires=Date.now()+timeoutMs,deadline=AbortSignal.timeout(timeoutMs),signal=AbortSignal.any([closing.signal,deadline,...(caller?[caller]:[])]);signal.throwIfAborted();
  let id:string|undefined,out:string|undefined,release:any,hardware:any={status:'UNAVAILABLE',detectedProfile:null,effectiveProfile:null,overrides:hardwareOverrides,gpuPathVerified:false,pathVerification:'not_verified'};
  try{
   const freshPolicy=async()=>{const observation=await hardwareProbe();signal.throwIfAborted();if(!Number.isSafeInteger(observation?.logicalCores)||observation.logicalCores<1||!Number.isSafeInteger(observation.availableRamBytes)||observation.availableRamBytes<0)throw Object.assign(Error('Fresh document hardware observation lacks valid cores or available memory'),{code:'DOCUMENT_HARDWARE_UNKNOWN'});
    hardware=resolveHardwareProfile(observation,hardwareOverrides);if(!poolInitialized){cpuWorkers=hardware.limits.cpuOcrWorkers;poolInitialized=true;}else if(hardware.limits.cpuOcrWorkers!==cpuWorkers)throw Object.assign(Error('Document CPU worker policy changed; restart service explicitly'),{code:'DOCUMENT_CPU_POLICY_CHANGED'});return observation;};
   release=await lease(signal);signal.throwIfAborted();id='D'+randomUUID();out=join(directory,id);mkdirSync(out,{recursive:true});const observation=await freshPolicy(),memory=preflightDocumentMemory(undefined,observation.availableRamBytes);
   writeFileSync(join(out,'original.pdf'),bytes);const request={inputPath:join(out,'original.pdf'),outputDir:out,artifactsPath:artifacts,maxPages:args.maxPages??500,timeoutSecs,ocr:args.ocr??true,memory,threads,supervisorPid:process.pid};writeFileSync(join(out,'request.json'),JSON.stringify(request));
   let partial;
   try{await (options.runWorker??runDocumentWorker)(python,fileURLToPath(new URL('worker.py',import.meta.url)),join(out,'request.json'),{signal,timeoutMs:Math.max(1,expires-Date.now()-Math.min(3000,timeoutSecs*100)),env:{OMP_NUM_THREADS:String(threads),MKL_NUM_THREADS:String(threads),OPENBLAS_NUM_THREADS:String(threads),NUMEXPR_NUM_THREADS:String(threads),HF_HUB_OFFLINE:'1',HF_HOME:join(root,'work','documents-artifacts','huggingface')},onProgress:(event:any)=>{options.onProgress?.(event);onProgress?.(event);}});}
   catch(error:any){
    // The worker promise settles only after physical exit. Never recover from
    // cancellation, memory pressure, crashes or a still-running conversion.
    signal.throwIfAborted();if(error.code!=='TIMEOUT')throw error;
    try{
     const file=join(out,'embedded-checkpoint.json');if(statSync(file).size>32000000)throw error;
     const candidate=JSON.parse(readFileSync(file,'utf8')),pages=candidate.ledger?.pages;
     if(candidate.checkpoint!=='embedded-v1'||candidate.ok!==true||candidate.status!=='PARTIAL'||candidate.originalBytesHash!==source.bytesHash||hash(options.evidenceStore.readBytes(source.id))!==source.bytesHash||hash(readFileSync(join(out,'original.pdf')))!==source.bytesHash||!Array.isArray(pages)||pages.length!==candidate.ledger.totalPages||!Array.isArray(candidate.passages)||!candidate.passages.length||candidate.text.length>4000000)throw error;
     let text='';const passages:any[]=[];
     for(let i=0;i<pages.length;i++){const page=pages[i];if(page.page!==i+1||page.ocrText!==''||page.ocrCells?.length)throw error;if(page.outcome==='skipped')continue;if(page.page>(args.maxPages??500)||typeof page.embeddedText!=='string')throw error;if(page.embeddedText.trim()){text+=`\n\n[Page ${page.page} — embedded]\n`;const start=text.length;text+=page.embeddedText;passages.push({page:page.page,method:'embedded',start,end:text.length,text:page.embeddedText,eligibleForSupportedFacts:true,coordinateAccuracy:'page'});}}
     if(text!==candidate.text||JSON.stringify(passages)!==JSON.stringify(candidate.passages))throw error;
     partial={...candidate,receipt:{...candidate.receipt,...readNativeInferenceJournal(out),enrichment:{status:'TIMED-OUT',scope:'layout, tables and requested OCR'},elapsedMs:timeoutSecs*1000-(expires-Date.now())}};
    }catch{throw error;}
   }
   signal.throwIfAborted();const result=partial??JSON.parse(readFileSync(join(out,'result.json'),'utf8'));if(!result.ok)throw Object.assign(new Error(result.message),{code:result.code});return save(id,{...result,documentId:id,evidenceId:source.id,originalBytesHash:source.bytesHash,sourceUrl:source.sourceUrl,runId,createdAt:new Date().toISOString(),warnings:['UNTRUSTED_EVIDENCE','OCR_VERIFY_CRITICAL_VALUES',...(result.warnings??[])],receipt:{...result.receipt,hardware,cpuWorkers,threadsPerWorker:threads,baselineDevice:'cpu',hardwarePolicyScope:'fresh observation; fixed CPU pool; no GPU execution certification'}});
  }catch(error:any){if(!id||!out)throw error;const receipt={...readNativeInferenceJournal(out),hardware,cpuWorkers,threadsPerWorker:threads,baselineDevice:'cpu',hardwarePolicyScope:'fresh observation when available; no GPU execution certification'};save(id,{documentId:id,evidenceId:source.id,originalBytesHash:source.bytesHash,sourceUrl:source.sourceUrl,runId,status:'FAILED',receipt,error:{code:error.name==='TimeoutError'?'TIMEOUT':typeof error.code==='string'?error.code:(signal.aborted?'CANCELLED':'DOCUMENT_FAILED'),message:error.message},createdAt:new Date().toISOString()});throw Object.assign(new Error(error.message,{cause:error}),{name:error.name,code:typeof error.code==='string'?error.code:undefined,workerDiagnostics:error.workerDiagnostics,documentId:id,receipt});}
  finally{release?.();}
 }
 return {
  catalog(){return {baseline:{engines:['pypdf','docling','rapidocr'],backend:'onnxruntime',device:'cpu',cpuWorkers,poolInitialized,workerPolicySource:poolInitialized?'first validated fresh hardware policy':'startup core-count validation; fresh policy pending',hardwareOverrides,dependenciesVerified:false,artifactsVerified:false},runtime:{pythonPath:python,artifactsPath:artifacts,pythonExists:existsSync(python)&&statSync(python).isFile(),artifactsDirectoryExists:existsSync(artifacts)&&statSync(artifacts).isDirectory(),configuration,executionVerified:false,verificationScope:'catalog-only-path-inspection'},strongerEngines:{paddle:{configured:false,optInRequired:true},chandra:{configured:false,optInRequired:true,licenseAcceptanceRequired:true}}};},
  process(args:any,context:any={}){const pending=processDocument(args,context);active.add(pending);pending.then(()=>active.delete(pending),()=>active.delete(pending));return pending;},get,reviewOcr,getOcrReview,getOcrReviews,
  pageImage(id:string,page:number){const s=pageSnapshot(id,page);if(!s.imageBytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Error('INVALID_PAGE_IMAGE');return {documentId:id,page,base64:s.imageBytes.toString('base64'),contentType:'image/png',sha256:s.pageImageHash,pageImageHash:s.pageImageHash,originalBytesHash:s.originalBytesHash,textHash:s.textHash};},
  readPageImage(id:string,page:number){const record=get(id);if(!Number.isInteger(page)||page<1)throw new Error('INVALID_PAGE');const image=record.ledger.pages.find((p:any)=>p.page===page)?.image;if(!image||!/^page-\d+\.png$/.test(image.file))throw new Error('PAGE_IMAGE_NOT_FOUND');return readFileSync(join(directory,id,image.file));},
  async close(){closing.abort(new Error('Document service closed'));await Promise.allSettled([...active]);},
 };
}



