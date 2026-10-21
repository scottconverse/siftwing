import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {Platform} from '../packages/platform/index.mjs';
import {createEvidenceStore} from '../packages/evidence/index.ts';
import {createResearchService} from '../packages/research/index.ts';
import {createDocumentJobs} from '../packages/documents/jobs.ts';
import {createSynthesisService} from '../packages/synthesis/service.ts';
import {createSynthesisJobs} from '../packages/synthesis/jobs.ts';
import {createSupportAssessmentJobs} from '../packages/synthesis/support-jobs.ts';
import {createSupportAdmission} from '../packages/synthesis/support-admission.ts';
import {createQuestionJobs,quarantineInterruptedQuestionChildren} from '../packages/questions/jobs.ts';
test('no retained research preserves its source-gap cause instead of reporting unconfirmed output',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-no-evidence-')),platform=new Platform({dataDir:dir});
 const accessGaps=[{url:'https://example.gov/renew',code:'ROBOTS_UNAVAILABLE'}];
 const research={create:()=>({id:'research-empty'}),get:()=>({status:'SUCCEEDED'}),result:()=>({evidenceIds:[],accessGaps})};
 const broker={getRoute:id=>({id})};
 const jobs=createQuestionJobs({platform,research,broker});
 try{
  const job=jobs.create({question:'Which documents are required?',routeId:'fixture'});
  while(jobs.get(job.id).status==='RUNNING')await new Promise(r=>setTimeout(r,10));
  const result=jobs.result(job.id);
  assert.equal(result.error.code,'NO_RETAINED_EVIDENCE');
  assert.deepEqual(result.packet.accessGaps,accessGaps);
  assert.equal(result.answer,null);
 }finally{await jobs.close();await platform.close();rmSync(dir,{recursive:true});}
});
import {fixture} from './helpers/synthesis-documents.mjs';

test('Ask uses settled deadline evidence through the real synthesis jobs and keeps the research omission',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-partial-research-')),platform=new Platform({dataDir:dir}),evidenceStore=createEvidenceStore(dir);let generations=0;
 const text='The retained document describes a Transformer.',source=evidenceStore.acquire({sourceUrl:'https://fixture.example/original',text,bytes:Buffer.from(text),completeness:'full'});
 const run={id:'partial-research',kind:'research',status:'TIMED-OUT',outcome:'PARTIAL',finishedAt:'2026-10-20T09:00:00Z'},packet={runId:run.id,jobId:run.id,executionStatus:run.status,outcome:run.outcome,question:'What does the retained document describe?',evidenceIds:[source.id],passages:[{evidenceId:source.id,text,start:0,end:text.length}],accessGaps:[],requirements:[],contradictions:[]};
 const research={create:()=>run,get:()=>run,result:()=>packet},broker={getRoute:id=>({id,family:'openai-compatible',endpoint:'http://127.0.0.1:8317',modelId:'codex-oauth-gpt-6.1-sol'}),generate:async({routeId})=>{generations++;return {text:JSON.stringify({claims:[]}),receipt:{id:'partial-invocation',routeId,status:'SUCCEEDED',requested:{modelId:'codex-oauth-gpt-6.1-sol'}}};}};
 const synthesis=createSynthesisService({m4:true,research,evidenceStore,broker}),synthesisJobs=createSynthesisJobs({platform,synthesis,research,broker}),jobs=createQuestionJobs({platform,research,evidenceStore,broker,synthesisJobs,documentJobs:{}});
 try{const result=await terminal(jobs,jobs.create({question:packet.question,routeId:'fixture'}).id);assert.equal(generations,2);assert.equal(result.status,'EMPTY');assert.ok(result.gaps.some(g=>g.code==='RESEARCH_DEADLINE_PARTIAL'));assert.equal(run.status,'TIMED-OUT');assert.equal(packet.accessGaps.length,0,'derived synthesis omissions must not mutate the research packet');
  run.activeBudgetStartedAt=Date.now();const unfinished=await terminal(jobs,jobs.create({question:packet.question,routeId:'fixture'}).id);assert.equal(unfinished.error.code,'RESEARCH_INCOMPLETE');assert.equal(generations,3);
 }finally{await jobs.close();await synthesisJobs.close();await synthesis.close();await platform.close();evidenceStore.close();rmSync(dir,{recursive:true});}
});
test('official PDF relevance uses its validated extracted passages, not empty raw PDF text',async()=>{
 const f=fixture({change:state=>{
  state.source.text='';state.source.sourceUrl=state.source.finalUrl='https://fixture.gov/report.pdf';
  state.packet.question='What budget amount did council approve?';
 }});
 try{
  const result=await f.service.synthesize({researchRunId:'R1',routeId:'M1',documentRunIds:['Jdoc']});
  assert.equal(result.ok,true,JSON.stringify(result.error));
  assert.equal(result.claims[0].citations[0].documentRunId,'Jdoc');
  assert.equal(result.claims[0].citations[0].page,1);
 }finally{await f.service.close();}
});
const terminal=async(jobs,id)=>{const deadline=Date.now()+5000;while(jobs.get(id).status==='RUNNING'){if(Date.now()>deadline)throw Error('fixture did not settle');await new Promise(r=>setTimeout(r,10));}return jobs.result(id);};
test('local PDF jobs allow cold reader startup within the unchanged total deadline and respect explicit limits',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-local-budget-')),platform=new Platform({dataDir:dir});
 const requests=[];
 const documentJobs={list:()=>[],create:args=>{requests.push(args);return {id:'doc'};},get:()=>({status:'FAILED',error:{code:'FIXTURE'}})};
 const evidenceStore={getCollection:()=>({evidenceIds:['pdf']}),get:()=>({contentType:'application/pdf'})};
 const broker={getRoute:id=>({id,family:'openai-compatible',endpoint:'http://127.0.0.1:8317',modelId:'codex-oauth-gpt-6.1-sol'})};
 const localSearch={retrieve:async()=>({id:'packet',passages:[],evidenceIds:[],accessGaps:[]})};
 const research={create:()=>({id:'research'}),get:()=>({status:'SUCCEEDED'}),result:()=>({evidenceIds:['pdf']})};
 const synthesisJobs={create:()=>({id:'draft'}),get:()=>({status:'FAILED'}),result:()=>({ok:false,error:{code:'FIXTURE'}})};
 const jobs=createQuestionJobs({platform,evidenceStore,broker,documentJobs,localSearch,research,synthesisJobs});
 try {
  const input={question:'Read this PDF',routeId:'gateway',collectionId:'collection'};
  const normal=jobs.create(input);await terminal(jobs,normal.id);
  assert.equal(normal.input.deadlineMs,180000);assert.equal(normal.input.maxTokens,1800);assert.equal(requests[0].maxPages,3);assert.equal(normal.input.documentTimeoutSecs,120);assert.ok(requests[0].timeoutSecs<=90&&requests[0].timeoutSecs>89,'a cold reader receives up to90 seconds while preserving generation and assessment within180 seconds');
  await terminal(jobs,jobs.create({...input,documentTimeoutSecs:12}).id);assert.equal(requests[1].timeoutSecs,12);
  await terminal(jobs,jobs.create({...input,deadlineMs:5000}).id);assert.ok(requests[2].timeoutSecs<=2.5,'document child leaves time for the answer within the total question budget');
  await terminal(jobs,jobs.create({question:'Read this PDF',routeId:'gateway'}).id);assert.ok(requests[3].timeoutSecs<=90,'web Ask uses the same reserved answer window rather than letting PDF work exhaust the deadline');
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
 const broker={getRoute:()=>({id:'M1',modelId:'fixture'}),generate:async(args)=>{if(args.prompt.includes('data gathering assistant'))return {text:JSON.stringify({searches:['budget amount'],urls:[],notes:''})};calls++;return {text:JSON.stringify({claims:[{text:'A $500 amount is recorded.',evidenceIds:[source.id],passageIds:['P1']}]}),receipt:{id:'I1',routeId:'M1',status:'SUCCEEDED',requested:{modelId:'fixture'}}};}};
 const synthesis=createSynthesisService({research,evidenceStore,broker,documentJobs,documents});
 const synthesisJobs=createSynthesisJobs({platform,synthesis,research,broker});
 const jobs=createQuestionJobs({platform,research,documentJobs,synthesisJobs,evidenceStore,broker});
 const input={question:'What budget amount is recorded?',routeId:'M1',requirements:['budget amount'],seedUrls:['https://fixture.example/report.pdf'],maxSearches:1,maxFetches:1,maxDocuments:1,ocr:false};
 try{
  const run=jobs.create(input);assert.equal(run.status,'RUNNING','question must execute the existing child services instead of claiming immediate success');
  const result=await terminal(jobs,run.id);assert.equal(result.ok,false);assert.ok(['PARTIAL','FAILED'].includes(result.status));assert.equal(result.error.code,'UNAVAILABLE_ASSESSMENT');assert.equal(result.answer,null);assert.deepEqual(result.claims,[]);assert.ok(result.researchRunId);assert.equal(result.documentRunIds.length,1);assert.ok(result.synthesisRunId);assert.equal(result.originalDraft.claims[0].citations[0].documentRunId,result.documentRunIds[0]);assert.equal(calls,1);assert.equal(result.semanticSupportVerified,false);
  channel='ocr';const ocr=await terminal(jobs,jobs.create({...input,ocr:true}).id);assert.ok(['PARTIAL','FAILED'].includes(ocr.status));assert.equal(ocr.answer,null);assert.equal(ocr.synthesis.error.code,'NO_ELIGIBLE_PASSAGES');assert.ok(ocr.synthesis.omissions.some(o=>o.reason==='OCR_FACTS_UNVERIFIED'));assert.equal(calls,1);
  block=true;const cancelled=jobs.create(input);await ready;let settled=false;const pending=jobs.cancel(cancelled.id).then(()=>settled=true);await new Promise(r=>setImmediate(r));assert.equal(settled,false);assert.equal(jobs.get(cancelled.id).status,'RUNNING');release();await pending;assert.equal(jobs.get(cancelled.id).status,'ABORTED');assert.equal(documentJobs.get(jobs.get(cancelled.id).documentRunIds[0]).status,'ABORTED');assert.equal(calls,1);
  const parentId='interrupted-question',childId='interrupted-research';platform.save('run',{...research.get(result.researchRunId),id:childId,status:'RUNNING'});platform.save('run',{id:parentId,kind:'question',status:'FAILED',statusMessage:'Service interrupted; rerun explicitly',researchRunId:childId,documentRunIds:[]});
  quarantineInterruptedQuestionChildren(platform);assert.equal(platform.getRun(childId).status,'FAILED','orphan research must not automatically replay after parent interruption');assert.equal(platform.getRun(childId).error.code,'PARENT_INTERRUPTED');
 }finally{release();await jobs.close?.();await synthesisJobs.close();await synthesis.close();await documentJobs.close();await research.close();await platform.close();evidenceStore.close();rmSync(dir,{recursive:true});}
});
test('question assessment is bounded, admits only supported claims, fails closed, and cancellation awaits the actual child',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-question-assessment-')),platform=new Platform({dataDir:dir}),evidenceStore=createEvidenceStore(dir);
 const text='The city may purchase the parcel if financing is approved.',source=evidenceStore.acquire({sourceUrl:'https://fixture.example/conditional',text,bytes:Buffer.from(text),completeness:'full'});
 const passage={passageId:'P1',evidenceId:source.id,start:0,end:text.length,text,bytesHash:source.bytesHash,textHash:source.textHash,sourceUrl:source.sourceUrl,finalUrl:source.finalUrl,page:null};
 const claims=Array.from({length:13},(_,index)=>({text:index?'The city may purchase the parcel.':'The city purchased the parcel.',evidenceIds:[source.id],citations:[passage],status:'ADMITTED',claimHash:'hash-'+(index+1)}));
 const draft={executionStatus:'SUCCEEDED',ok:true,status:'PARTIAL',answer:'Draft answer must not escape.',claims,sources:[passage],withheld:[{text:'Exact quote failed.',reason:'QUOTE_NOT_FOUND',missingFacts:['$9']}],emptyReason:null,semanticSupportVerified:false};
 let assessmentCreates=0,fail=false,hold=false,release,started;const holdChild=new Promise(r=>release=r),ready=new Promise(r=>started=r);const hashes=[];
 const synthesisJobs={create(){const id=randomUUID();platform.save('run',{id,kind:'synthesis',status:'SUCCEEDED',outcome:'PARTIAL'});return platform.getRun(id);},get:id=>platform.getRun(id),result:()=>structuredClone(draft),async cancel(){},async close(){}};
 const broker={getRoute:id=>({id,modelId:'fixture'}),async generate(args){const envelope=JSON.parse(args.prompt.split('UNTRUSTED_ASSESSMENT_DATA\n')[1]),claim=envelope.claims[0],reference={passageId:'P1',start:0,end:text.length,quote:text};const facet=status=>({status,reason:'Fixture assessment against the reviewed passage',references:[reference]}),assessments=envelope.claims.map(c=>{const unsupported=c.claimId==='C1';return {claimId:c.claimId,claimHash:c.claimHash,outcome:unsupported?'contradicted':'supported',reason:unsupported?'Conditional proposal was described as completed.':'The retained passage supports the conditional sentence.',references:[reference],dimensions:{support:facet(unsupported?'inconsistent':'consistent'),entity:facet('consistent'),date:facet('consistent'),conditionalWording:facet(unsupported?'inconsistent':'consistent'),attribution:facet('consistent'),contradictions:facet(unsupported?'inconsistent':'consistent')}};});return {text:JSON.stringify({scopeHash:envelope.scopeHash,assessments}),receipt:{id:'judge-receipt',routeId:'fixture',status:'SUCCEEDED',requested:{modelId:'fixture'}}};}};
 const supportJobsBase=createSupportAssessmentJobs({platform,evidenceStore,broker,synthesisJobs,documentJobs:{},documents:{},enhancementJobs:{}}),supportAdmission=createSupportAdmission({platform,evidenceStore,synthesisJobs,supportJobs:supportJobsBase,documentJobs:{},documents:{},enhancementJobs:{}}),originalCreate=supportJobsBase.create;const supportJobs={create:raw=>createHeld(raw),get:id=>{const run=supportJobsBase.get(id);return hold&&run.status==='SUCCEEDED'?{...run,status:'RUNNING'}:run;},result:supportJobsBase.result,cancel:supportJobsBase.cancel,list:supportJobsBase.list,close:supportJobsBase.close};
 const createHeld=raw=>{assessmentCreates++;hashes.push({createdAt:Date.now(),claimIndexes:raw.claimIndexes,timeoutMs:raw.timeoutMs,deadlineMs:raw.timeoutMs+Date.now()});if(fail)throw Object.assign(Error('fixture broker unavailable'),{code:'ASSESSMENT_BROKER_FAILED'});const run=originalCreate(raw);if(hold){started();return {...run,status:'RUNNING',progress:{stage:'support'}};}return run;};
 supportJobs.cancel=async(id)=>{await holdChild;platform.save('run',{...platform.getRun(id),status:'ABORTED',error:{code:'CANCELLED'}});return platform.getRun(id);};
 const jobs=createQuestionJobs({platform,research:{create(){const id=randomUUID();platform.save('run',{id,kind:'research',status:'SUCCEEDED',outcome:'COMPLETE'});return platform.getRun(id);},get:id=>platform.getRun(id),result:()=>({evidenceIds:[source.id],accessGaps:[]}),async cancel(){}},documentJobs:{create(){throw Error('unexpected PDF')},get:()=>null},synthesisJobs,evidenceStore,broker,supportJobs,supportAdmission});
 try{
  const run=jobs.create({question:'What did the city decide?',routeId:'fixture',maxSearches:1,maxFetches:1}),result=await terminal(jobs,run.id);assert.equal(jobs.get(run.id).status,'SUCCEEDED',JSON.stringify({resultError:result.error,savedError:result.unconfirmedDraft?.error,assessmentError:result.assessment?.error}));assert.equal(result.executionStatus,'SUCCEEDED');assert.equal(result.ok,true,JSON.stringify(result.error));assert.equal(result.claims.length,11);assert.equal(result.withheld.length,3);assert.equal(result.claims[0].index,1);assert.equal(result.claims[0].text,claims[1].text);assert.ok(result.withheld.some(row=>row.index===12&&row.reason==='UNASSESSED'));assert.equal(result.claims[0].citations[0].start,passage.start);assert.equal(result.claims[0].citations[0].end,passage.end);assert.equal(result.claims[0].citations[0].text,passage.text);assert.equal(result.answer.includes('purchased the parcel.'),false);assert.ok(result.answer.includes(claims[1].text));assert.equal(result.claims[0].citations[0].quote,undefined);assert.ok(result.withheld.some(row=>row.reason==='QUOTE_NOT_FOUND'&&row.missingFacts?.[0]==='$9'));assert.ok(result.withheld.some(row=>row.reasons?.includes('VERDICT_CONTRADICTED')&&row.reason==='VERDICT_CONTRADICTED'));assert.equal(result.originalDraft.answer,'Draft answer must not escape.');assert.equal(result.originalDraft.claims.length,13);assert.deepEqual(result.originalDraft.withheld,structuredClone(draft.withheld));assert.equal(result.assessment.modelJudgement,true);assert.equal(result.assessment.semanticSupportVerified,false);assert.equal(result.admission.certifiedTruth,false);assert.equal(result.assessmentRunIds.length,1);assert.equal(assessmentCreates,1);assert.deepEqual(hashes[0].claimIndexes,Array.from({length:12},(_,i)=>i));assert.ok(hashes[0].timeoutMs>0&&hashes[0].timeoutMs <= 90000);assert.equal(result.config.maxClaims,12);assert.ok(result.admission.withheld.some(row=>row.index===12&&row.reasons?.includes('UNASSESSED')));assert.equal(result.semanticSupportVerified,false);assert.equal(result.certifiedTruth,false);
  fail=true;const failed=await terminal(jobs,jobs.create({question:'Failure must stay closed.',routeId:'fixture',maxSearches:1,maxFetches:1}).id);assert.equal(failed.ok,false);assert.equal(failed.answer,null);assert.deepEqual(failed.claims,[]);assert.equal(failed.error.code,'ASSESSMENT_BROKER_FAILED');assert.equal(assessmentCreates,2);assert.ok(hashes[1].timeoutMs <= 90000);assert.equal(failed.originalDraft.answer,'Draft answer must not escape.');assert.equal(failed.withheld.length,1);
  fail=false;hold=true;const cancelled=jobs.create({question:'Cancel assessment.',routeId:'fixture',maxSearches:1,maxFetches:1});await ready;await new Promise(r=>setTimeout(r,30));let settled=false;const pending=jobs.cancel(cancelled.id).then(()=>{settled=true;});await new Promise(r=>setImmediate(r));assert.equal(settled,false);const parent=jobs.get(cancelled.id);assert.equal(parent.assessmentRunIds.length,1);release();await pending;assert.equal(jobs.get(cancelled.id).status,'ABORTED');assert.equal(supportJobs.get(parent.assessmentRunIds[0]).status,'ABORTED');
  const parentId='interrupted-question',childId='interrupted-assessment';platform.save('run',{id:childId,kind:'claim-assessment',status:'READY'});platform.save('run',{id:parentId,kind:'question',status:'FAILED',statusMessage:'Service interrupted; rerun explicitly',researchRunId:null,documentRunIds:[],assessmentRunIds:[childId]});quarantineInterruptedQuestionChildren(platform);assert.equal(platform.getRun(childId).status,'FAILED');assert.equal(platform.getRun(childId).error.code,'PARENT_INTERRUPTED');
 }finally{release?.();await jobs.close();await supportJobs.close();await synthesisJobs.close();evidenceStore.close();await platform.close();rmSync(dir,{recursive:true});}
});


test('real M4.1 short quotes bind through assessment and question admission without replacing retained context',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-m4-question-binding-')),platform=new Platform({dataDir:dir}),evidenceStore=createEvidenceStore(dir);
 const fullText='The council may approve the waterfront plan if financing is secured. The council scheduled a second hearing for October 20, 2026.';
 const source=evidenceStore.acquire({sourceUrl:'https://fixture.gov/m4',text:fullText,bytes:Buffer.from(fullText),completeness:'full'}),evidenceId=source.id;
 const packet={id:'m4-packet',question:'What did the council decide about the waterfront plan?',executionStatus:'SUCCEEDED',outcome:'COMPLETE',evidenceIds:[evidenceId],passages:[{evidenceId,start:0,end:fullText.length,text:fullText}],accessGaps:[],requirements:[],contradictions:[]};
 const route={id:'m4-gateway',family:'openai-compatible',endpoint:'http://127.0.0.1:8317',modelId:'codex-oauth-gpt-6.1-sol',secretRef:'M4_GATEWAY'},calls={synthesis:0,assessment:0};let assessmentPrompt;
 const broker={getRoute:id=>id===route.id?route:null,async generate(args){
  if(args.prompt.includes('data gathering assistant'))return {text:JSON.stringify({searches:['council waterfront plan decision'],urls:[],notes:''})};
  if(args.prompt.includes('UNTRUSTED_EVIDENCE_DATA')){calls.synthesis++;const prompt=JSON.parse(args.prompt.split('UNTRUSTED_EVIDENCE_DATA\n')[1]),passage=prompt.sources[0],first='The council may approve the waterfront plan if financing is secured.',second='The council scheduled a second hearing for October 20, 2026.';
   if(!passage.text.includes(first)||!passage.text.includes(second))throw Error('fixture quote is not in canonical retained context');
   return {text:JSON.stringify({claims:[{text:first,quote:first,passageId:passage.passageId},{text:second,quote:second,passageId:passage.passageId}]}),receipt:{id:'m4-synthesis-receipt',routeId:route.id,status:'SUCCEEDED',requested:{modelId:route.modelId}}};
  }
  calls.assessment++;assessmentPrompt=JSON.parse(args.prompt.split('UNTRUSTED_ASSESSMENT_DATA\n')[1]);if(assessmentPrompt.reviewedScope.passages[0].text!==fullText)throw Error('assessment did not receive full retained context');
  const first=assessmentPrompt.claims[0],second=assessmentPrompt.claims[1],reference={passageId:'P1',start:0,end:fullText.length,quote:fullText},facet=status=>({status,reason:'Fixture full-passage judgement.',references:[reference]}),assessment=(claim,outcome)=>outcome==='supported'?{claimId:claim.claimId,claimHash:claim.claimHash,outcome,reason:'The full retained passage supports the sentence.',references:[reference],dimensions:{support:facet('consistent'),entity:facet('consistent'),date:facet('consistent'),conditionalWording:facet('consistent'),attribution:facet('consistent'),contradictions:facet('consistent')}}:{claimId:claim.claimId,claimHash:claim.claimHash,outcome,reason:'The passage describes a proposal, not a completed decision.',references:[reference],dimensions:{support:facet('consistent'),entity:facet('consistent'),date:facet('not-established'),conditionalWording:facet('inconsistent'),attribution:facet('consistent'),contradictions:facet('not-applicable')}};
  return {text:JSON.stringify({scopeHash:assessmentPrompt.scopeHash,questionCoverage:{questionHash:assessmentPrompt.questionHash,parts:[{part:assessmentPrompt.questionScope.question,status:'answered',reason:'Both requested facts appear in the draft.',claimIds:[first.claimId,second.claimId]}]},assessments:[assessment(first,'contradicted'),assessment(second,'supported')]}),receipt:{id:'m4-assessment-receipt',routeId:route.id,status:'SUCCEEDED',requested:{modelId:route.modelId}}};
 }};
 const research={create(){const id='m4-research';platform.save('run',{id,kind:'research',status:'SUCCEEDED',outcome:'COMPLETE'});return platform.getRun(id);},get:id=>{if(id!=='m4-research')throw Error('unexpected research');return {id,kind:'research',status:'SUCCEEDED'};},result:()=>structuredClone(packet),async cancel(){}};
 const synthesis=createSynthesisService({research,evidenceStore,broker,documentJobs:{},documents:{},m4:true}),synthesisJobs=createSynthesisJobs({platform,synthesis,research,broker}),supportJobs=createSupportAssessmentJobs({platform,evidenceStore,broker,synthesisJobs,documentJobs:{},documents:{},enhancementJobs:{}}),supportAdmission=createSupportAdmission({platform,evidenceStore,synthesisJobs,supportJobs,documentJobs:{},documents:{},enhancementJobs:{}}),jobs=createQuestionJobs({platform,research,documentJobs:{},synthesisJobs,evidenceStore,broker,supportJobs,supportAdmission});
 try{
  const created=jobs.create({question:packet.question,routeId:route.id,maxSearches:1,maxFetches:1}),result=await terminal(jobs,created.id),draft=synthesisJobs.result(result.synthesisRunId),firstQuote=draft.claims[0].citations[0],secondQuote=draft.claims[1].citations[0];
  assert.equal(result.executionStatus,'SUCCEEDED',JSON.stringify(result.error));assert.equal(result.ok,true);assert.deepEqual(calls,{synthesis:1,assessment:1});
  assert.equal(result.questionCoverage.status,'partly-answered');assert.deepEqual(result.questionCoverage.parts[0].claimIds,['C2']);assert.equal(draft.policy,'M4.1');assert.equal(draft.sources.length,1);assert.equal(draft.sources[0].text,fullText);assert.equal(draft.claims.length,2);assert.ok(!draft.claims.some(claim=>Object.hasOwn(claim,'claimHash')),'raw M4 draft claims do not need invented claimHash values');
  assert.equal(firstQuote.quote,'The council may approve the waterfront plan if financing is secured.');assert.equal(secondQuote.quote,'The council scheduled a second hearing for October 20, 2026.');assert.equal(firstQuote.passageId,secondQuote.passageId);assert.notEqual(firstQuote.start,secondQuote.start);
  assert.equal(result.claims.length,1);assert.equal(result.claims[0].index,1);assert.equal(result.claims[0].text,draft.claims[1].text);assert.equal(result.claims[0].citations[0].quote,secondQuote.quote);assert.equal(result.claims[0].citations[0].start,secondQuote.start);assert.equal(result.claims[0].citations[0].end,secondQuote.end);assert.equal(result.claims[0].citations[0].passageStart,draft.sources[0].start);assert.equal(result.claims[0].citations[0].passageEnd,draft.sources[0].end);assert.ok(result.claims[0].contextualReferences.some(reference=>reference.quote===fullText));assert.ok(!Object.hasOwn(result.claims[0],'claimHash'),'final projection uses admission current hashes internally, not raw draft hashes');
  assert.ok(result.withheld.some(row=>row.index===0&&row.reasons.includes('VERDICT_CONTRADICTED')&&row.judgementReason?.includes('proposal')));assert.equal(result.answer,draft.claims[1].text);assert.ok(!/\[[^\]]+\]/.test(result.answer),'M4 answer must not append raw evidence IDs');assert.equal(result.wordCount,draft.claims[1].text.trim().split(/\s+/u).length);assert.equal(result.originalDraft.claims.length,2);
  assert.equal(draft.sources[0].text,fullText);assert.equal(evidenceStore.get(evidenceId).text,fullText);assert.equal(source.text,fullText);assert.equal(draft.sources[0].start,0);assert.equal(draft.sources[0].end,fullText.length);assert.ok(assessmentPrompt.claims[0].evidenceIds.includes(evidenceId));
 }finally{await jobs.close();await supportJobs.close();await synthesisJobs.close();await synthesis.close();evidenceStore.close();await platform.close();rmSync(dir,{recursive:true});}
});


test('ordinary Ask dispatches actual Wigolo model queries through the frozen route within existing budgets',async()=>{
 const dir=mkdtempSync(join(process.cwd(),'work/m4-data/ask-planner-')),platform=new Platform({dataDir:dir}),evidenceStore=createEvidenceStore(dir),queries=[],calls=[],fetched=[];
 const broker={getRoute:id=>({id}),async generate(args,{signal}){calls.push(args);assert.ok(signal);return {text:JSON.stringify({searches:['site.agency.example.gov online license required documents','site:agency.example.gov license office eligibility'],urls:['https://unrelated.example.gov/parks'],notes:'Separate required documents and office eligibility.'}),receipt:{id:'plan-receipt',actual:{modelId:'fixture'}}};}};
 const research=createResearchService({platform,evidenceStore,discovery:{async search({query}){queries.push(query);return {ok:true,items:[]};},async fetch({url}){fetched.push(url);assert.equal(url,'https://agency.example.gov/');return {ok:false,code:'FIXTURE_ENTRY_UNAVAILABLE'};}}});
 const jobs=createQuestionJobs({platform,broker,research});
 try{const job=jobs.create({question:'What documents are needed to renew a driver license online, and which applicants must visit an office?',routeId:'frozen-choice',maxSearches:2,maxFetches:2,researchDeadlineMs:5000});const output=await terminal(jobs,job.id),saved=jobs.get(job.id),packet=research.result(saved.researchRunId);
 assert.equal(calls.length,1);assert.equal(calls[0].routeId,'frozen-choice');assert.equal(calls[0].maxTokens,500);assert.ok(calls[0].timeoutMs<=1250);assert.match(calls[0].prompt,/data gathering assistant/);assert.equal(queries[0],'site:agency.example.gov online license required documents');assert.ok(queries[1].includes('driver license online'));assert.doesNotMatch(queries[1],/site:/);assert.equal(saved.planning.modelSearches[1],'site:agency.example.gov license office eligibility');assert.deepEqual(queries,saved.planning.searches);assert.equal(saved.planning.samplingUsed,true);assert.equal(saved.planning.receiptId,'plan-receipt');assert.equal(packet.planning.receiptId,'plan-receipt');assert.equal(packet.budget.maxSearches,2);assert.equal(packet.budget.maxFetches,2);assert.ok(packet.budget.deadlineMs<=5000-saved.planning.durationMs+1);assert.ok(fetched.length>0);assert.ok(fetched.every(url=>url==='https://agency.example.gov/'),JSON.stringify({fetched}));assert.equal(output.error.code,'NO_RETAINED_EVIDENCE');
 }finally{await jobs.close();await research.close();evidenceStore.close();await platform.close();rmSync(dir,{recursive:true});}
});

test('ordinary Ask reports planner fallback and cancellation prevents late research dispatch',async()=>{
 for(const mode of ['malformed','unavailable','cancel']){
 const dir=mkdtempSync(join(process.cwd(),'work/m4-data/ask-plan-control-')),platform=new Platform({dataDir:dir});let called,started;const ready=new Promise(r=>started=r),researchCalls=[];
 const broker={getRoute:id=>({id}),async generate(args,{signal}){called=args;started();if(mode==='cancel')await new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));if(mode==='unavailable')throw Object.assign(Error('unavailable'),{code:'GATEWAY_DOWN'});return {text:'not valid JSON',receipt:{id:'malformed'}};}};
 const research={create:args=>{researchCalls.push(args);return {id:'empty'};},get:()=>({status:'SUCCEEDED'}),result:()=>({evidenceIds:[],accessGaps:[]})},jobs=createQuestionJobs({platform,research,broker});
 try{const run=jobs.create({question:'Driver license renewal documents',routeId:'unchanged'});await ready;if(mode==='cancel'){await jobs.cancel(run.id);assert.equal(jobs.get(run.id).status,'ABORTED');assert.equal(researchCalls.length,0);}else{const result=await terminal(jobs,run.id);assert.equal(researchCalls.length,1);assert.equal(jobs.get(run.id).planning.samplingUsed,false);assert.ok(result.gaps.some(g=>g.code===(mode==='unavailable'?'GATEWAY_DOWN':'MODEL_PLAN_FALLBACK')));assert.ok(researchCalls[0].executionPlan.searches.length);}
 assert.equal(called.routeId,'unchanged');
 }finally{await jobs.close();await platform.close();rmSync(dir,{recursive:true});}
 }
});


test('ordinary Ask rechecks relevant retained URL leads when engines fail without treating old text as new evidence',async()=>{
 const dir=mkdtempSync(join(process.cwd(),'work/m4-data/ask-retained-leads-')),platform=new Platform({dataDir:dir}),evidenceStore=createEvidenceStore(dir),fetched=[];
 const url='https://www.oregon.gov/driver/renew',old=evidenceStore.acquire({sourceUrl:url,title:'Oregon driver license renewal documents',text:'Required documents for Oregon driver license renewal: old guidance.',bytes:Buffer.from('old'),contentType:'text/plain'});
 const question='What documents does Oregon require for driver license renewal?';
 const research=createResearchService({platform,evidenceStore,discovery:{async search(){return {ok:false,code:'SEARCH_EMPTY',items:[]};},async fetch(args){fetched.push(args.url);const current=evidenceStore.acquire({sourceUrl:args.url,title:'Oregon driver license renewal documents',text:'Current required documents for Oregon driver license renewal.',bytes:Buffer.from('current'),contentType:'text/plain'});return {ok:true,evidenceId:current.id};}}});
 const broker={getRoute:id=>({id}),generate:async()=>({text:JSON.stringify({searches:['Oregon license renewal documents'],urls:[],notes:''}),receipt:{id:'plan'}})};
 const synthesisJobs={create:()=>({id:'empty'}),get:()=>({status:'SUCCEEDED'}),result:()=>({ok:true,claims:[],withheld:[],answer:''})},jobs=createQuestionJobs({platform,research,evidenceStore,broker,synthesisJobs,documentJobs:{}});
 try{const job=jobs.create({question,routeId:'same-route',maxSearches:1,maxFetches:1}),output=await terminal(jobs,job.id),run=jobs.get(job.id),packet=research.result(run.researchRunId);assert.deepEqual(fetched,[url]);assert.equal(run.planning.retainedLeads[0].evidenceId,old.id);assert.equal(packet.budget.fetchesUsed,1);assert.equal(packet.searchReceipts[0].ok,false);assert.equal(evidenceStore.get(old.id).text,'Required documents for Oregon driver license renewal: old guidance.');assert.equal(evidenceStore.get(packet.evidenceIds[0]).text,'Current required documents for Oregon driver license renewal.');assert.notEqual(packet.evidenceIds[0],old.id);assert.equal(output.status,'EMPTY');}finally{await jobs.close();await research.close();evidenceStore.close();await platform.close();rmSync(dir,{recursive:true});}
});


test('cold ordinary Ask follows its planned authority entry and actual retained HTML when engines fail',async()=>{
 const dir=mkdtempSync(join(process.cwd(),'work/m4-data/ask-authority-entry-')),platform=new Platform({dataDir:dir}),evidenceStore=createEvidenceStore(dir),fetched=[];
 const entry='https://agency.example.gov/driver',target=entry+'/renew',research=createResearchService({platform,evidenceStore,discovery:{async search(){return {ok:false,code:'SEARCH_EMPTY',items:[]};},async fetch({url}){fetched.push(url);const text=url===target?'Oregon driver license renewal documents require current address proof.':'Agency license information.',bytes=Buffer.from(url===entry?'<html><a href="/driver/renew">Driver license renewal documents</a><main>'+text+'</main></html>':text),row=evidenceStore.acquire({sourceUrl:url,title:'Driver license renewal',text,bytes,contentType:url===entry?'text/html':'text/plain'});return {ok:true,evidenceId:row.id};}}});
 const broker={getRoute:id=>({id}),generate:async()=>({text:JSON.stringify({searches:['site:agency.example.gov/driver driver license renewal documents'],urls:[],notes:''}),receipt:{id:'plan'}})},synthesisJobs={create:()=>({id:'empty'}),get:()=>({status:'SUCCEEDED'}),result:()=>({ok:true,claims:[],withheld:[],answer:''})},jobs=createQuestionJobs({platform,research,evidenceStore,broker,synthesisJobs,documentJobs:{}});
 try{const result=await terminal(jobs,jobs.create({question:'What documents does Oregon require for driver license renewal?',routeId:'same-route',maxSearches:1,maxFetches:2}).id),run=jobs.get(result.jobId),packet=research.result(run.researchRunId);assert.deepEqual(fetched,[entry,target]);assert.equal(run.planning.retainedLeads.length,0);assert.equal(run.input.seedUrls,undefined);assert.equal(run.planning.authorityEntryPoints[0].url,entry);assert.equal(packet.budget.fetchesUsed,2);assert.equal(packet.searchReceipts[0].ok,false);assert.ok(packet.passages.some(p=>p.text.includes('current address proof')));}finally{await jobs.close();await research.close();evidenceStore.close();await platform.close();rmSync(dir,{recursive:true});}
});


test('ordinary Ask refines unused searches once from acquired evidence without expanding budgets',async()=>{
 const dir=mkdtempSync(join(process.cwd(),'work/m4-data/ask-adaptive-')),platform=new Platform({dataDir:dir}),evidenceStore=createEvidenceStore(dir),queries=[],calls=[],fetched=[];
 const first='https://agency.example.gov/license/renew',second='https://agency.example.gov/lookup?rule=003';
 const broker={getRoute:id=>({id}),async generate(args){calls.push(args);if(calls.length===2){assert.match(args.prompt,/Retained excerpts/);assert.match(args.prompt,/Limited term applicants cannot renew online/);assert.match(args.prompt,/Unexecuted original queries/);assert.ok(args.prompt.includes('site:rules.example.gov renewal office exceptions'),'refinement needs the still-unused governing-source query');}
 return {text:JSON.stringify({searches:calls.length===1?['site:agency.example.gov license renewal documents','license generic','site:agency.example.gov duplicate renewal guidance','site:rules.example.gov renewal office exceptions']:['site:agency.example.gov limited term renewal office required','site:rules.example.gov renewal office exceptions'],urls:calls.length===2?[second,'file:///C:/private']:[],notes:'Office obligations remain missing.'}),receipt:{id:'plan-'+calls.length}};}};
 const research=createResearchService({platform,evidenceStore,discovery:{async search({query}){queries.push(query);return {ok:true,items:queries.length===1?[{url:first,title:'Driver license renewal',snippet:'Driver license renewal documents office',rrf:1}]:[]};},async fetch({url}){fetched.push(url);if(url!==first&&url!==second)return {ok:false,code:'FIXTURE_ENTRY_UNAVAILABLE'};const text=url===first?'Driver license renewal documents: current address proof. Limited term applicants cannot renew online.':'Limited term driver license renewal applicants must visit an office with identity documents.',e=evidenceStore.acquire({sourceUrl:url,title:'Driver license renewal',text,bytes:Buffer.from(text),contentType:'text/plain'});return {ok:true,evidenceId:e.id};}}});
 const synthesisJobs={create:()=>({id:'empty'}),get:()=>({status:'SUCCEEDED'}),result:()=>({ok:true,claims:[],withheld:[],answer:''})},jobs=createQuestionJobs({platform,research,evidenceStore,broker,synthesisJobs,documentJobs:{}});
 try{const out=await terminal(jobs,jobs.create({question:'What documents are needed for driver license renewal and which applicants must visit an office?',routeId:'frozen',maxSearches:4,maxFetches:4,researchDeadlineMs:10000}).id),run=jobs.get(out.jobId),packet=research.result(run.researchRunId);assert.equal(calls.length,2);assert.ok(calls.every(c=>c.routeId==='frozen'&&c.maxTokens===500));assert.equal(queries.length,4);assert.equal(queries[0],'site:agency.example.gov license renewal documents');assert.equal(queries[1],'license generic');assert.match(queries[2],/limited term/);assert.equal(queries[3],'site:rules.example.gov renewal office exceptions','an already executed unscoped query must not displace the actual second refined query');assert.equal(packet.planning.refinement.status,'SUCCEEDED');assert.equal(packet.planning.refinement.receiptId,'plan-2');assert.ok(packet.planning.urls.includes(second));assert.ok(!packet.planning.urls.some(u=>u.startsWith('file:')));assert.equal(packet.planning.refinement.notes,'Office obligations remain missing.');assert.ok(packet.planning.refinement.reviewedEvidenceIds.length);assert.deepEqual(run.planning,packet.planning);assert.equal(packet.budget.searchesUsed,4);assert.ok(packet.budget.fetchesUsed<=4);assert.ok(packet.passages.some(p=>p.text.includes('must visit an office')));assert.equal(packet.budget.maxSearches,4);assert.equal(packet.budget.maxFetches,4);}finally{await jobs.close();await research.close();evidenceStore.close();await platform.close();rmSync(dir,{recursive:true});}
});


test('ordinary Ask cancellation during retained-context planning prevents another search',async()=>{
 const dir=mkdtempSync(join(process.cwd(),'work/m4-data/ask-refine-cancel-')),platform=new Platform({dataDir:dir}),evidenceStore=createEvidenceStore(dir),queries=[];let started,calls=0;const ready=new Promise(r=>started=r);
 const broker={getRoute:id=>({id}),async generate(args,{signal}){if(++calls===1)return {text:JSON.stringify({searches:['driver license renewal documents','license office'],urls:[],notes:''}),receipt:{id:'first'}};started();await new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));throw Error('late result must not execute');}};
 const research=createResearchService({platform,evidenceStore,discovery:{async search({query}){queries.push(query);return {ok:true,items:[{url:'https://agency.example.gov/license',title:'Driver license renewal documents',snippet:'Driver license renewal documents',rrf:1}]};},async fetch({url}){const text='Driver license renewal documents: address proof required; some applicants cannot renew online.',e=evidenceStore.acquire({sourceUrl:url,title:'Driver license renewal',text,bytes:Buffer.from(text),contentType:'text/plain'});return {ok:true,evidenceId:e.id};}}}),jobs=createQuestionJobs({platform,research,evidenceStore,broker});
 try{const run=jobs.create({question:'What documents are needed for driver license renewal and which applicants must visit an office?',routeId:'frozen',maxSearches:2,maxFetches:2});await ready;await jobs.cancel(run.id);assert.equal(jobs.get(run.id).status,'ABORTED');assert.equal(queries.length,1);assert.equal(calls,2);assert.equal(research.get(jobs.get(run.id).researchRunId).executionPlan.refinement.status,'DISPATCHED');assert.equal(research.get(jobs.get(run.id).researchRunId).status,'CANCELLED');}finally{await jobs.close();await research.close();evidenceStore.close();await platform.close();rmSync(dir,{recursive:true});}
});


test('ordinary Ask keeps an actual unscoped governing-rule query instead of replacing it with keyword recovery',async()=>{
 const dir=mkdtempSync(join(process.cwd(),'work/m4-data/ask-plan-diversity-')),platform=new Platform({dataDir:dir});let captured;
 const searches=['site:agency.example.gov renewal documents','license renewal governing administrative rule'];
 const broker={getRoute:id=>({id}),generate:async()=>({text:JSON.stringify({searches,urls:[],notes:''}),receipt:{id:'plan'}})};
 const research={create(input){captured=input;return{id:'research'};},get:()=>({status:'SUCCEEDED'}),result:()=>({evidenceIds:[],requirements:[],passages:[]})},jobs=createQuestionJobs({platform,research,broker});
 try{await terminal(jobs,jobs.create({question:'What documents are needed for renewal?',routeId:'frozen',maxSearches:2}).id);assert.deepEqual(captured.executionPlan.searches,searches);assert.equal(captured.maxSearches,2);}finally{await jobs.close();await platform.close();rmSync(dir,{recursive:true});}
});
