import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {Platform} from '../packages/platform/index.mjs';
import {createEvidenceStore} from '../packages/evidence/index.ts';
import {createResearchService} from '../packages/research/index.ts';
import {createDocumentJobs} from '../packages/documents/jobs.ts';
import {createSynthesisService} from '../packages/synthesis/service.ts';
import {createSynthesisJobs} from '../packages/synthesis/jobs.ts';
import {createQuestionJobs,quarantineInterruptedQuestionChildren} from '../packages/questions/jobs.ts';
import {fixture} from './helpers/synthesis-documents.mjs';
const terminal=async(jobs,id)=>{const deadline=Date.now()+5000;while(jobs.get(id).status==='RUNNING'){if(Date.now()>deadline)throw Error('fixture did not settle');await new Promise(r=>setTimeout(r,10));}return jobs.result(id);};
test('local PDF jobs allow cold reader startup within the unchanged total deadline and respect explicit limits',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-local-budget-')),platform=new Platform({dataDir:dir});
 const requests=[];
 const documentJobs={list:()=>[],create:args=>{requests.push(args);return {id:'doc'};},get:()=>({status:'FAILED',error:{code:'FIXTURE'}})};
 const evidenceStore={getCollection:()=>({evidenceIds:['pdf']}),get:()=>({contentType:'application/pdf'})};
 const broker={getRoute:id=>({id,family:'openai-compatible',endpoint:'http://127.0.0.1:8317',modelId:'codex-oauth-gpt-6.1-sol'})};
 const localSearch={retrieve:async()=>({id:'packet',passages:[],evidenceIds:[],accessGaps:[]})};
 const jobs=createQuestionJobs({platform,evidenceStore,broker,documentJobs,localSearch});
 try {
  const input={question:'Read this PDF',routeId:'gateway',collectionId:'collection'};
  const normal=jobs.create(input);await terminal(jobs,normal.id);
  assert.equal(normal.input.deadlineMs,180000);assert.equal(requests[0].maxPages,3);assert.equal(requests[0].timeoutSecs,120);
  await terminal(jobs,jobs.create({...input,documentTimeoutSecs:12}).id);assert.equal(requests[1].timeoutSecs,12);
  await terminal(jobs,jobs.create({...input,deadlineMs:5000}).id);assert.ok(requests[2].timeoutSecs<=5,'child cannot outlive the total question budget');
 } finally {await jobs.close();await platform.close();rmSync(dir,{recursive:true});}
});
test('one question links retained PDF extraction and cited synthesis, withholds unreviewed OCR, and cancellation awaits its actual child settlement',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-question-')),platform=new Platform({dataDir:dir}),evidenceStore=createEvidenceStore(dir);
 let source,canonical,block=false,channel='embedded',started,release,calls=0;
 const ready=new Promise(r=>started=r),blocked=new Promise(r=>release=r);
 const discovery={async search(){return {ok:true,items:[],engineOutcomes:[],coverage:{failed:0}};},async fetch({url},{runId}){source=evidenceStore.acquire({sourceUrl:url,bytes:Buffer.from('%PDF question fixture'),text:'',contentType:'application/pdf',runId,completeness:'partial'});return {ok:true,evidenceId:source.id};}};
 const research=createResearchService({platform,discovery,evidenceStore});
 const documents={async process(args,{runId,signal}){if(block){started();await blocked;signal.throwIfAborted();}const f=fixture({channel});canonical={...f.canonical,documentId:'D00000000-0000-0000-0000-000000000003',runId,evidenceId:source.id,originalBytesHash:source.bytesHash};await f.service.close();return canonical;},get:()=>canonical,readPageImage:()=>Buffer.from('retained fixture image'),catalog:()=>({})};
 const documentJobs=createDocumentJobs({platform,documents,evidenceStore});
 const broker={getRoute:()=>({id:'M1',modelId:'fixture'}),generate:async()=>{calls++;return {text:JSON.stringify({claims:[{text:'A $500 amount is recorded.',evidenceIds:[source.id],passageIds:['P1']}]}),receipt:{id:'I1',routeId:'M1',status:'SUCCEEDED',requested:{modelId:'fixture'}}};}};
 const synthesis=createSynthesisService({research,evidenceStore,broker,documentJobs,documents});
 const synthesisJobs=createSynthesisJobs({platform,synthesis,research,broker});
 const jobs=createQuestionJobs({platform,research,documentJobs,synthesisJobs,evidenceStore,broker});
 const input={question:'What budget amount is recorded?',routeId:'M1',requirements:['budget amount'],seedUrls:['https://fixture.example/report.pdf'],maxSearches:1,maxFetches:1,maxDocuments:1,ocr:false};
 try{
  const run=jobs.create(input);assert.equal(run.status,'RUNNING','question must execute the existing child services instead of claiming immediate success');
  const result=await terminal(jobs,run.id);assert.equal(result.ok,true);assert.equal(result.status,'PARTIAL');assert.ok(result.researchRunId);assert.equal(result.documentRunIds.length,1);assert.ok(result.synthesisRunId);assert.equal(result.synthesis.claims[0].citations[0].documentRunId,result.documentRunIds[0]);assert.equal(calls,1);assert.equal(result.semanticSupportVerified,false);
  channel='ocr';const ocr=await terminal(jobs,jobs.create({...input,ocr:true}).id);assert.equal(ocr.status,'PARTIAL');assert.equal(ocr.answer,null);assert.equal(ocr.synthesis.error.code,'NO_ELIGIBLE_PASSAGES');assert.ok(ocr.synthesis.omissions.some(o=>o.reason==='OCR_FACTS_UNVERIFIED'));assert.equal(calls,1);
  block=true;const cancelled=jobs.create(input);await ready;let settled=false;const pending=jobs.cancel(cancelled.id).then(()=>settled=true);await new Promise(r=>setImmediate(r));assert.equal(settled,false);assert.equal(jobs.get(cancelled.id).status,'RUNNING');release();await pending;assert.equal(jobs.get(cancelled.id).status,'ABORTED');assert.equal(documentJobs.get(jobs.get(cancelled.id).documentRunIds[0]).status,'ABORTED');assert.equal(calls,1);
  const parentId='interrupted-question',childId='interrupted-research';platform.save('run',{...research.get(result.researchRunId),id:childId,status:'RUNNING'});platform.save('run',{id:parentId,kind:'question',status:'FAILED',statusMessage:'Service interrupted; rerun explicitly',researchRunId:childId,documentRunIds:[]});
  quarantineInterruptedQuestionChildren(platform);assert.equal(platform.getRun(childId).status,'FAILED','orphan research must not automatically replay after parent interruption');assert.equal(platform.getRun(childId).error.code,'PARENT_INTERRUPTED');
 }finally{release();await jobs.close?.();await synthesisJobs.close();await synthesis.close();await documentJobs.close();await research.close();await platform.close();evidenceStore.close();rmSync(dir,{recursive:true});}
});
