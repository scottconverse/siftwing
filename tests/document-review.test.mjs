import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {Platform} from '../packages/platform/index.mjs';
import {createDocuments} from '../packages/documents/service.ts';
import {createSynthesisService} from '../packages/synthesis/service.ts';
import {fixture} from './helpers/synthesis-documents.mjs';
const hash=v=>createHash('sha256').update(v).digest('hex');
test('explicit full OCR visual attestation persists admits exact passage and latest rejection revokes without repairing source',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-document-review-')),platform=new Platform({dataDir:dir}),f=fixture({channel:'ocr'}),id='D00000000-0000-0000-0000-000000000001';
 f.canonical.documentId=id;f.job.documentId=id;f.output.documentId=id;
 platform.save('run',f.job);
 const folder=join(dir,'documents',id);mkdirSync(folder,{recursive:true});writeFileSync(join(folder,'document.json'),JSON.stringify(f.canonical));writeFileSync(join(folder,'page-1.png'),f.imageBytes);writeFileSync(join(folder,'original.pdf'),f.bytes);
 const evidenceStore={get:()=>f.source,readBytes:()=>f.state.bytes};
 let documents=createDocuments({dataDir:dir,platform,evidenceStore,cpuWorkers:1});
 let calls=0;const service=createSynthesisService({research:{get:()=>({kind:'research',status:'SUCCEEDED'}),result:()=>f.packet},evidenceStore,documents,documentJobs:{get:()=>f.job,result:()=>f.output},broker:{getRoute:()=>({id:'M1',modelId:'fixture'}),generate:async()=>{calls++;return {text:JSON.stringify({claims:[{text:'The amount is $500.',evidenceIds:['Epdf'],passageIds:['P1']}]}),receipt:{id:'I1',routeId:'M1',status:'SUCCEEDED',requested:{modelId:'fixture'}}};}}});
 const input={researchRunId:'R1',routeId:'M1',documentRunIds:['Jdoc']},p=f.canonical.passages[0],args={page:1,start:p.start,end:p.end,textHash:hash(f.canonical.text),pageImageHash:hash(f.imageBytes),originalBytesHash:f.source.bytesHash,decision:'verified-exact',reviewer:'fixture visual comparator',reviewerKind:'agent',method:'visual-comparison',criticalValuesChecked:true,notes:'Synthetic fixture assertion only; no real page was reviewed.'};
 try{
  assert.equal((await service.synthesize(input)).ok,false);assert.equal(calls,0);
  assert.equal(typeof documents.reviewOcr,'function','a real document service must expose explicit retained review');
  assert.throws(()=>documents.reviewOcr(id,{...args,textHash:'0'.repeat(64)}),/REVIEW_SNAPSHOT_MISMATCH/);
  const receipt=documents.reviewOcr(id,args);assert.equal(receipt.semanticSupportVerified,false);assert.equal(receipt.reviewerKind,'agent');
  const result=await service.synthesize(input);assert.equal(result.ok,true);assert.equal(result.claims[0].citations[0].ocrReview.id,receipt.id);assert.equal(result.claims[0].citations[0].channel,'ocr');assert.equal(result.semanticSupportVerified,false);assert.equal(calls,1);
  await documents.close();documents=createDocuments({dataDir:dir,platform,evidenceStore,cpuWorkers:1});assert.equal(documents.getOcrReview(id,p).id,receipt.id);
  const rejected=documents.reviewOcr(id,{...args,decision:'rejected'});assert.notEqual(rejected.id,receipt.id);assert.equal(documents.getOcrReview(id,p).decision,'rejected');
  // Same referenced instance remains closed: create a fresh service for revocation.
  const denied=createSynthesisService({research:{get:()=>({kind:'research',status:'SUCCEEDED'}),result:()=>f.packet},evidenceStore,documents,documentJobs:{get:()=>f.job,result:()=>f.output},broker:{getRoute:()=>({id:'M1',modelId:'fixture'}),generate:()=>{throw Error('revoked must not dispatch');}}});
  try{const r=await denied.synthesize(input);assert.equal(r.ok,false);assert.ok(r.omissions.some(o=>o.reason==='OCR_FACTS_UNVERIFIED'));}finally{await denied.close();}
  assert.equal(JSON.parse((await import('node:fs')).readFileSync(join(folder,'document.json'),'utf8')).passages[0].eligibleForSupportedFacts,false);
 }finally{await service.close();await f.service.close();await documents.close();await platform.close();rmSync(dir,{recursive:true});}
});
test('exact reviewed OCR subspan survives whole-page uncertainty but newer overlapping rejection revokes it and unreviewed ranges stay omitted',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-document-span-')),platform=new Platform({dataDir:dir}),f=fixture({channel:'ocr',outcome:'uncertain'}),id='D00000000-0000-0000-0000-000000000002';
 f.canonical.documentId=id;f.job.documentId=id;f.output.documentId=id;platform.save('run',f.job);
 const folder=join(dir,'documents',id);mkdirSync(folder,{recursive:true});writeFileSync(join(folder,'document.json'),JSON.stringify(f.canonical));writeFileSync(join(folder,'page-1.png'),f.imageBytes);writeFileSync(join(folder,'original.pdf'),f.bytes);
 const evidenceStore={get:()=>f.source,readBytes:()=>f.state.bytes},documents=createDocuments({dataDir:dir,platform,evidenceStore,cpuWorkers:1});
 let calls=0;const service=createSynthesisService({research:{get:()=>({kind:'research',status:'SUCCEEDED'}),result:()=>f.packet},evidenceStore,documents,documentJobs:{get:()=>f.job,result:()=>f.output},broker:{getRoute:()=>({id:'M1',modelId:'fixture'}),generate:async()=>{calls++;return {text:JSON.stringify({claims:[{text:'Council budget is mentioned.',evidenceIds:['Epdf'],passageIds:['P1']}]}),receipt:{id:'I1',routeId:'M1',status:'SUCCEEDED',requested:{modelId:'fixture'}}};}}});
 const p=f.canonical.passages[0],base={page:1,start:p.start,end:p.end,textHash:hash(f.canonical.text),pageImageHash:hash(f.imageBytes),originalBytesHash:f.source.bytesHash,decision:'uncertain',reviewer:'fixture span visual comparator',reviewerKind:'agent',method:'visual-comparison',criticalValuesChecked:false,notes:'Synthetic span fixture only.'};
 try{
  documents.reviewOcr(id,base);
  const end=p.start+'Council 😊 budget'.length;
  let receipt,error;try{receipt=documents.reviewOcr(id,{...base,end,decision:'verified-exact',criticalValuesChecked:true});}catch(e){error=e;}
  assert.ok(receipt,'exact retained contained subspan must be reviewable: '+error?.message);
  assert.equal(receipt.parentStart,p.start);assert.equal(receipt.parentEnd,p.end);assert.equal(receipt.reviewedTextHash,hash(f.canonical.text.slice(p.start,end)));
  const result=await service.synthesize({researchRunId:'R1',routeId:'M1',documentRunIds:['Jdoc']});
  assert.equal(result.ok,true);assert.equal(result.status,'PARTIAL');const c=result.claims[0].citations[0];assert.equal(c.start,p.start);assert.equal(c.end,end);assert.equal(c.text,f.canonical.text.slice(p.start,end));assert.equal(c.ocrReview.id,receipt.id);assert.ok(result.omissions.some(o=>o.reason==='OCR_UNREVIEWED_RANGE'&&o.start===end&&o.end===p.end));assert.equal(calls,1);
  const latest=documents.reviewOcr(id,{...base,start:p.start+2,end:end-2,decision:'rejected'});
  assert.equal(documents.getOcrReview(id,{page:1,start:p.start,end}).id,latest.id);assert.equal(documents.getOcrReviews(id,p).length,0);
  const denied=await service.synthesize({researchRunId:'R1',routeId:'M1',documentRunIds:['Jdoc']});assert.equal(denied.ok,false);assert.equal(calls,1);
 }finally{await service.close();await f.service.close();await documents.close();await platform.close();rmSync(dir,{recursive:true});}
});
