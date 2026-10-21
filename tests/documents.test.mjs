import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,rm,mkdir,writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createDocuments } from '../packages/documents/service.ts';
import { createEvidenceStore } from '../packages/evidence/index.ts';
import { preflightDocumentMemory } from '../packages/documents/resource-policy.ts';
import { createDocumentJobs } from '../packages/documents/jobs.ts';

test('document worker preserves a physical memory reserve before inference',()=>{
 assert.throws(()=>preflightDocumentMemory(undefined,5*1024**3),/memory/i);
 assert.equal(preflightDocumentMemory(undefined,20*1024**3).maxRssBytes,4*1024**3);
});

test('settled enrichment timeout keeps only bound embedded passages; cancellation and altered checkpoints fail closed',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-embedded-checkpoint-')),evidence=createEvidenceStore(dir),controller=new AbortController();let mode='valid';
 const source=evidence.acquire({sourceUrl:'https://fixture.example/original.pdf',contentType:'application/pdf',bytes:Buffer.from('%PDF-1.7\nretained fixture'),text:''});
 const documents=createDocuments({dataDir:dir,evidenceStore:evidence,hardwareProbe:async()=>({logicalCores:4,availableRamBytes:64*1024**3,gpus:[]}),runWorker:async(_python,_script,file,options)=>{
  assert.ok(options.timeoutMs>50000&&options.timeoutMs<=57000);const request=JSON.parse(await readFile(file,'utf8')),body='The original record says the application remains pending.',text='\n\n[Page 1 — embedded]\n'+body,start=text.length-body.length;
  const checkpoint={checkpoint:'embedded-v1',ok:true,status:'PARTIAL',originalBytesHash:mode==='bad-hash'?'0'.repeat(64):source.bytesHash,text,passages:[{page:1,method:mode==='ocr'?'ocr':'embedded',start,end:text.length,text:body,eligibleForSupportedFacts:true,coordinateAccuracy:'page'}],ledger:{totalPages:1,pages:[{page:1,outcome:'extracted',embeddedText:body,ocrText:'',ocrCells:[]}]},warnings:['DOCUMENT_ENRICHMENT_TIMEOUT'],receipt:{engines:['pypdf'],retainedChannels:['embedded']}};
  await writeFile(join(request.outputDir,'embedded-checkpoint.json'),JSON.stringify(checkpoint));if(mode==='cancel')controller.abort(Error('operator cancelled'));throw Object.assign(Error('native enrichment stopped after physical exit'),{code:'TIMEOUT'});
 }});
 try{
  const result=await documents.process({evidenceId:source.id,maxPages:1,timeoutSecs:60});assert.equal(result.status,'PARTIAL');assert.equal(result.originalBytesHash,source.bytesHash);assert.equal(result.text.slice(result.passages[0].start,result.passages[0].end),result.passages[0].text);assert.equal(result.passages[0].method,'embedded');assert.equal(result.receipt.enrichment.status,'TIMED-OUT');assert.ok(result.warnings.includes('DOCUMENT_ENRICHMENT_TIMEOUT'));
  for(mode of ['bad-hash','ocr'])await assert.rejects(documents.process({evidenceId:source.id,maxPages:1,timeoutSecs:60}),{code:'TIMEOUT'});
  mode='cancel';await assert.rejects(documents.process({evidenceId:source.id,maxPages:1,timeoutSecs:60},{signal:controller.signal}),/operator cancelled/);
 }finally{await documents.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});

test('completed document search retains late-page offsets, collection scope and OCR safety without altering evidence',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-document-search-'));
 const run={id:'job',kind:'document',status:'SUCCEEDED',documentId:'Dfixture',evidenceId:'Efixture',storage:join(dir,'job')};
 const text='Unrelated preface. '.repeat(1000),page='Examples of other permits includes signs and ACA online permits.',ocr='Unverified OCR 1974';
 const output={status:'PARTIAL',documentId:run.documentId,text:text+page+ocr,passages:[{page:13,method:'embedded',start:text.length,end:text.length+page.length,text:page,eligibleForSupportedFacts:true},{page:7,method:'ocr',start:text.length+page.length,end:text.length+page.length+ocr.length,text:ocr,eligibleForSupportedFacts:false}],ledger:{pages:[{page:13,outcome:'extracted'},{page:7,outcome:'uncertain'}]}};
 const source={id:run.evidenceId,text:'',sourceUrl:'https://fixture.example/retained.pdf',bytesHash:'original-hash',textHash:'empty-hash'};
 const documents=createDocumentJobs({platform:{dataDir:dir,listRuns:()=>[run,{...run,id:'unfinished',status:'RUNNING'}],getRun:id=>{assert.equal(id,run.id);return run;}},documents:{},evidenceStore:{get:()=>source,getCollection:id=>({evidenceIds:id==='member'?[run.evidenceId]:[]})}});
 try{
  await mkdir(join(run.storage,'key_value_stores','default'),{recursive:true});await writeFile(join(run.storage,'key_value_stores','default','OUTPUT.json'),JSON.stringify(output));
  const [hit]=documents.search('ACA online permits',{collectionId:'member'});assert.equal(hit.documentId,run.documentId);assert.equal(hit.page,13);assert.equal(hit.method,'text-layer');assert.equal(output.text.slice(hit.start,hit.end),hit.text);assert.match(hit.text,/ACA online permits/);
  assert.deepEqual(documents.search('ACA online permits',{collectionId:'other'}),[]);
  const [scan]=documents.search('1974');assert.equal(scan.method,'ocr');assert.equal(scan.eligibleForSupportedFacts,false);assert.ok(scan.warnings.includes('OCR_VERIFY_CRITICAL_VALUES'));
  assert.deepEqual(source,{id:run.evidenceId,text:'',sourceUrl:'https://fixture.example/retained.pdf',bytesHash:'original-hash',textHash:'empty-hash'});
 }finally{await documents.close();await rm(dir,{recursive:true,force:true});}
});

const ledgerPython=process.env.SIFTWING_DOCUMENT_PYTHON??'work/documents-venv/Scripts/python.exe';
test('source fixture ledger retains all page outcomes and exact UTF-16 offsets without fabricating OCR',{skip:!existsSync(ledgerPython)&&'needs configured document Python runtime (local only)'},()=>{
 const orderCode=`import sys,json,copy;sys.path.insert(0,"packages/documents");from worker import qualify_ocr_order
from ocr_order import filtered_metadata,directional_order,DirectionalOcrAdapter,cell_identity
from rapidocr.ch_ppocr_det.main import TextDetector
import numpy as np
def cell(text,l,t,r,b):return dict(text=text,confidence=.99,box=dict(l=l,t=t,r=r,b=b,coord_origin="TOPLEFT"))
raw=[cell("second",0,20,80,30),cell("first",0,0,80,10)];snapshot=copy.deepcopy(raw)
horizontal=qualify_ocr_order(raw,["first second"])
rotated=[cell("one",20,0,30,100),cell("two",0,0,10,100)]
vertical=qualify_ocr_order(rotated,["one two"])
unmapped=qualify_ocr_order(raw,["first"])
assert qualify_ocr_order([raw[1]],["first first","first"])["qualified"] is False
assert raw==snapshot and horizontal["indexes"]==[1,0] and horizontal["cells"]==[raw[1],raw[0]]
assert vertical["qualified"] is False and vertical["cells"]==rotated and vertical["indexes"] is None
assert unmapped["qualified"] is False and unmapped["cells"]==raw
def quad(l,t,r,b):return [[l,t],[r,t],[r,b],[l,b]]
def sort(boxes):return TextDetector.sorted_boxes(np.asarray(boxes,dtype=float))
def oriented(q,label):
 c=cell("same repeated text",q[0][0],q[0][1],q[2][0],q[2][1]);m=filtered_metadata([q],[(label,.99)],[c["text"]],[.99],.5,.9)[0];c["orientation"]=dict(m,pageQuadrilateral=q,nativeScale=1);return c
cw=[oriented(quad(0,0,10,100),"0"),oriented(quad(20,0,30,100),"0")]
ccw=[oriented(quad(0,0,10,100),"180"),oriented(quad(20,0,30,100),"180")]
upside=[oriented(quad(0,0,100,10),"180"),oriented(quad(0,20,100,30),"180")]
before=copy.deepcopy(cw)
assert directional_order(cw,sort)["indexes"]==[1,0]
assert directional_order(ccw,sort)["indexes"]==[0,1]
assert directional_order(upside,sort)["indexes"]==[1,0]
assert cw==before
def slant(q):return [[x+.03*y,y+.02*x] for x,y in q]
slanted_cw=[oriented(slant(quad(0,0,10,100)),"0"),oriented(slant(quad(20,0,30,100)),"0")]
slanted_ccw=[oriented(slant(quad(0,0,10,100)),"180"),oriented(slant(quad(20,0,30,100)),"180")]
slanted_180=[oriented(slant(quad(0,0,100,10)),"180"),oriented(slant(quad(0,20,100,30)),"180")]
slanted_before=copy.deepcopy(slanted_cw)
assert directional_order(slanted_cw,sort)["indexes"]==[1,0]
assert directional_order(slanted_ccw,sort)["indexes"]==[0,1]
assert directional_order(slanted_180,sort)["indexes"]==[1,0]
assert slanted_cw==slanted_before
horizontal_slant=[oriented(slant(quad(0,0,100,10)),"0")]
assert directional_order(horizontal_slant,sort) is None
degenerate=copy.deepcopy(cw[0]);degenerate["orientation"]["pageQuadrilateral"]=[[0,0],[1,0],[2,0],[3,0]]
assert directional_order([degenerate],sort)["reason"]=="OCR_READING_ORDER_DIRECTION_UNQUALIFIED"
import math
conflict=copy.deepcopy(cw[1]);a=math.radians(110)
conflict["orientation"]["pageQuadrilateral"]=[[math.cos(a)*x-math.sin(a)*y,math.sin(a)*x+math.cos(a)*y] for x,y in conflict["orientation"]["pageQuadrilateral"]]
assert directional_order([cw[0],conflict],sort)["reason"]=="OCR_READING_ORDER_INCONSISTENT_BASIS"
json.dumps(dict(cw=slanted_cw,ccw=slanted_ccw,upside=slanted_180,order=directional_order(slanted_cw,sort)))
filtered=filtered_metadata([quad(0,0,100,10)]*4,[("0",.99)]*4,["duplicate","","low","duplicate"],[.99,.99,.1,.95],.5,.9)
assert [m["detectionIndex"] for m in filtered]==[0,3] and [m["confidence"] for m in filtered]==[.99,.95]
native_scalars=filtered_metadata([quad(0,0,10,100),quad(20,0,30,100)],[(np.str_("0"),np.float32(.99)),(np.str_("180"),np.float32(.99))],["native CW","native CCW"],[np.float32(.99),np.float32(.98)],np.float32(.5),np.float32(.9))
assert all(type(m["directionQualified"]) is bool and type(m["classifierFlip180"]) is bool for m in native_scalars)
json.dumps(dict(native=native_scalars,filtered=filtered,oriented=cw,order=directional_order(cw,sort)))
try:filtered_metadata([quad(0,0,10,100)],[],["missing"],[.99],.5,.9)
except ValueError as e:assert "CONTRACT_DRIFT" in str(e)
else:raise AssertionError("missing metadata accepted")
assert directional_order([cell("missing",0,0,10,100)],sort)["qualified"] is False
assert directional_order([cw[0],ccw[1]],sort)["reason"]=="OCR_READING_ORDER_MIXED_DIRECTION"
assert directional_order([cw[0],copy.deepcopy(cw[0])],sort)["reason"]=="OCR_READING_ORDER_DUPLICATE_GEOMETRY"
adapter=DirectionalOcrAdapter();same=copy.deepcopy(raw[0]);adapter.records={1:{cell_identity(same):[dict(directionQualified=True),dict(directionQualified=True)]}};adapter.attach(1,[same]);assert same["orientation"]["directionQualified"] is False
print(json.dumps(dict(horizontal=horizontal,vertical=vertical,unmapped=unmapped)))`;
 const order=JSON.parse(execFileSync(ledgerPython,['-c',orderCode],{encoding:'utf8'}));assert.equal(order.horizontal.qualified,true);assert.match(order.vertical.reason,/ORIENTATION_UNQUALIFIED/);assert.match(order.unmapped.reason,/UNMAPPED/);
 const fixture=[{page:1,kind:'text',embeddedText:'Council 😊 vote $500.',ocrText:'',outcome:'pending',warnings:[],ocrCells:[],image:null},{page:2,kind:'scanned',embeddedText:'',ocrText:'Scan fixture uncertain value 50O',outcome:'pending',warnings:['OCR_UNCERTAIN_VERIFY_CRITICAL_VALUES'],ocrCells:[{confidence:.6}],image:null},{page:3,kind:'mixed',embeddedText:'Heading',ocrText:'Image region',outcome:'pending',warnings:[],ocrCells:[],image:null},{page:4,kind:'scanned',embeddedText:'',ocrText:'',outcome:'pending',warnings:[],ocrCells:[],image:null},{page:5,kind:'scanned',embeddedText:'',ocrText:'',outcome:'skipped',reason:'PAGE_BUDGET',warnings:[],ocrCells:[],image:null}];
 const code='import sys,json;sys.path.insert(0,"packages/documents");from worker import finalize_ledger;print(json.dumps(finalize_ledger(json.loads(sys.stdin.read()))))';const result=JSON.parse(execFileSync(ledgerPython,['-c',code],{input:JSON.stringify(fixture),encoding:'utf8'}));assert.equal(result.status,'PARTIAL');assert.equal(result.ledger.totalPages,5);assert.equal(result.ledger.pages[1].outcome,'uncertain');assert.equal(result.ledger.pages[3].outcome,'failed');assert.equal(result.ledger.pages[4].outcome,'skipped');for(const p of result.passages)assert.equal(result.text.slice(p.start,p.end),p.text);assert.equal(result.passages.find(p=>p.method==='ocr').eligibleForSupportedFacts,false);assert.equal(result.ledger.pages[1].interpretation,null);
});

test('document service requires retained original evidence and declares CPU baseline without loading models',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-documents-')),evidence=createEvidenceStore(dir),documents=createDocuments({dataDir:dir,evidenceStore:evidence});
 try{assert.equal(typeof documents.process,'function');const capabilities=documents.catalog();assert.equal(capabilities.baseline.device,'cpu');assert.equal(capabilities.baseline.backend,'onnxruntime');assert.equal(capabilities.strongerEngines.chandra.optInRequired,true);await assert.rejects(()=>documents.process({evidenceId:'missing'}),/EVIDENCE_NOT_FOUND/);}finally{await documents.close?.();evidence.close();await rm(dir,{recursive:true,force:true});}
});

test('real generated mixed PDF retains every page, OCR provenance, images and exact page passages',{skip:!existsSync('work/documents-venv/Scripts/python.exe')&&'needs work/documents-venv/Scripts/python.exe (local only)'},async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-document-corpus-')),evidence=createEvidenceStore(dir),documents=createDocuments({dataDir:dir,evidenceStore:evidence});
 try{execFileSync('work/documents-venv/Scripts/python.exe',['packages/documents/generate_corpus.py',dir]);const original=evidence.acquire({sourceUrl:'https://fixture.example/mixed.pdf',contentType:'application/pdf',bytes:await readFile(join(dir,'mixed.pdf')),text:''});const result=await documents.process({evidenceId:original.id,timeoutSecs:150}).catch(error=>({status:"FAILED",error:error.message}));assert.equal(result.status,"PARTIAL");assert.equal(result.ledger.totalPages,4);assert.equal(result.ledger.pages.length,4);assert.equal(result.ledger.pages[0].kind,'text');assert.equal(result.ledger.pages[1].kind,'scanned');assert.equal(result.ledger.pages[2].kind,'mixed');assert.equal(result.ledger.pages[3].outcome,'failed');assert.equal(result.status,'PARTIAL');assert.match(result.ledger.pages[1].ocrText,/Scanned ordinance approved/i);assert.match(result.ledger.pages[2].embeddedText,/MIXED-23/);assert.match(result.ledger.pages[2].ocrText,/SCAN-42/);assert.ok(!result.ledger.pages[2].ocrText.includes('MIXED-23'));assert.equal(result.ledger.pages[2].interpretation,null);assert.ok(result.ledger.pages.every(p=>p.image.sha256));for(const p of result.passages)assert.equal(documents.get(result.documentId).text.slice(p.start,p.end),p.text);assert.ok(result.passages.some(p=>p.page===3&&p.method==='ocr'));}finally{await documents.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});

test('one scanned PDF page runs the actual Docling RapidOCR ONNX CPU baseline within memory limits',{skip:!existsSync('work/documents-venv/Scripts/python.exe')&&'needs work/documents-venv/Scripts/python.exe (local only)'},async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-one-page-')),evidence=createEvidenceStore(dir),documents=createDocuments({dataDir:dir,evidenceStore:evidence,cpuWorkers:1,onProgress:event=>console.log('OCR progress',event.stage)});
 try{execFileSync('work/documents-venv/Scripts/python.exe',['packages/documents/generate_corpus.py',dir]);const original=evidence.acquire({sourceUrl:'https://fixture.example/scan.pdf',contentType:'application/pdf',bytes:await readFile(join(dir,'scan.pdf')),text:''});const result=await documents.process({evidenceId:original.id,timeoutSecs:150});assert.equal(result.ledger.totalPages,1);assert.match(result.ledger.pages[0].ocrText,/Scanned ordinance approved/i);assert.equal(result.ledger.pages[0].embeddedText,'');assert.equal(result.receipt.backend,'onnxruntime');assert.equal(result.receipt.device,'cpu');assert.equal(result.receipt.cpuWorkers,1);assert.ok(result.ledger.pages[0].ocrCells.every(cell=>cell.box&&typeof cell.confidence==='number'));}finally{await documents.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});

test('abort terminates the actual native Python child and persists failed document identity',{skip:!existsSync('work/documents-venv/Scripts/python.exe')&&'needs work/documents-venv/Scripts/python.exe (local only)'},async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-document-abort-')),evidence=createEvidenceStore(dir),controller=new AbortController();let pid;
 const documents=createDocuments({dataDir:dir,evidenceStore:evidence,cpuWorkers:1,onProgress:event=>{if(event.stage==='import-numpy'){pid=event.pid;controller.abort(new Error('operator cancelled document'));}}});
 try{execFileSync('work/documents-venv/Scripts/python.exe',['packages/documents/generate_corpus.py',dir]);const original=evidence.acquire({sourceUrl:'https://fixture.example/scan.pdf',contentType:'application/pdf',bytes:await readFile(join(dir,'scan.pdf')),text:''});let error;try{await documents.process({evidenceId:original.id},{signal:controller.signal});}catch(e){error=e;}assert.match(error.message,/operator cancelled/);assert.ok(pid);assert.throws(()=>process.kill(pid,0));assert.equal(documents.get(error.documentId).status,'FAILED');assert.equal(documents.get(error.documentId).error.code,'CANCELLED');}finally{await documents.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});

test('deadline terminates startup work before models can bypass its budget',{skip:!existsSync('work/documents-venv/Scripts/python.exe')&&'needs work/documents-venv/Scripts/python.exe (local only)'},async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-document-timeout-')),evidence=createEvidenceStore(dir),documents=createDocuments({dataDir:dir,evidenceStore:evidence,cpuWorkers:1});
 try{execFileSync('work/documents-venv/Scripts/python.exe',['packages/documents/generate_corpus.py',dir]);const original=evidence.acquire({sourceUrl:'https://fixture.example/scan.pdf',contentType:'application/pdf',bytes:await readFile(join(dir,'scan.pdf')),text:''});const started=Date.now();let error;try{await documents.process({evidenceId:original.id,timeoutSecs:1});}catch(e){error=e;}assert.match(error.message,/timeout|deadline/i);assert.equal(documents.get(error.documentId).error.code,'TIMEOUT');assert.ok(Date.now()-started<10000);}finally{await documents.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});

test('service close rejects queued work and settles after active native worker termination',{skip:!existsSync('work/documents-venv/Scripts/python.exe')&&'needs work/documents-venv/Scripts/python.exe (local only)'},async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-document-close-')),evidence=createEvidenceStore(dir);let pid,closePending;
 const documents=createDocuments({dataDir:dir,evidenceStore:evidence,cpuWorkers:1,onProgress:event=>{if(event.stage==='import-numpy'){pid=event.pid;closePending=documents.close();}}});
 try{execFileSync('work/documents-venv/Scripts/python.exe',['packages/documents/generate_corpus.py',dir]);const original=evidence.acquire({sourceUrl:'https://fixture.example/scan.pdf',contentType:'application/pdf',bytes:await readFile(join(dir,'scan.pdf')),text:''});const pending=[documents.process({evidenceId:original.id}),documents.process({evidenceId:original.id})];const result=await Promise.allSettled(pending);await closePending;assert.ok(pid);assert.throws(()=>process.kill(pid,0));assert.ok(result.every(entry=>entry.status==='rejected'));assert.match(result[0].reason.message,/closed/i);assert.match(result[1].reason.message,/closed/i);assert.equal(documents.get(result[0].reason.documentId).error.code,'CANCELLED');assert.equal(result[1].reason.documentId,undefined);}finally{await documents.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});



test('fractional remaining document seconds reach the worker within an integer millisecond deadline',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-fractional-document-')),evidence=createEvidenceStore(dir);let dispatched=false;
 const source=evidence.acquire({sourceUrl:'https://fixture.example/timer.pdf',contentType:'application/pdf',bytes:Buffer.from('%PDF-1.7 retained timer fixture'),text:''});
 const documents=createDocuments({dataDir:dir,evidenceStore:evidence,hardwareProbe:async()=>({logicalCores:4,availableRamBytes:64*1024**3,gpus:[]}),runWorker:async(_python,_script,_file,options)=>{dispatched=true;assert.ok(options.timeoutMs>0&&options.timeoutMs<=64249);throw Object.assign(Error('bounded worker reached'),{code:'WORKER_PROBE'});}});
 try{await assert.rejects(documents.process({evidenceId:source.id,maxPages:3,timeoutSecs:64.249}),{code:'WORKER_PROBE'});assert.equal(dispatched,true);}finally{await documents.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});
