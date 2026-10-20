import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {Platform} from '../packages/platform/index.mjs';
import {createEvidenceStore} from '../packages/evidence/index.ts';
import {createSupportAssessmentJobs} from '../packages/synthesis/support-jobs.ts';
import {fixture} from './helpers/synthesis-documents.mjs';
import {validateQuestionCoverage,projectQuestionCoverage} from '../packages/synthesis/question-coverage.ts';
import {digest} from '../packages/synthesis/support-snapshot.ts';

test('coverage rejects foreign question and claim identities and keeps missing parts and conflict evidence visible',()=>{
 const scope={question:'When is the hearing and what was the final vote?',requirements:[]},hash=digest(JSON.stringify(scope)),claim={claimId:'C1'},reference={passageId:'P1',start:0,end:19,quote:'Hearing is planned.'};
 const parts=[{part:'When is the hearing?',status:'answered',reason:'A scheduled date is stated.',claimIds:['C1']},{part:'What was the final vote?',status:'not-established',reason:'No vote is in the retained record.',claimIds:[]}],raw={questionHash:hash,parts};
 assert.throws(()=>validateQuestionCoverage({...raw,questionHash:'0'.repeat(64)},scope,[claim]),{code:'ASSESSMENT_QUESTION_MISMATCH'});
 assert.throws(()=>validateQuestionCoverage({...raw,parts:[{...parts[0],claimIds:['FOREIGN']}]},scope,[claim]),{code:'ASSESSMENT_COVERAGE_MISMATCH'});
 const conflict={...parts[0],status:'conflicting'};
 assert.throws(()=>validateQuestionCoverage({...raw,parts:[conflict]},scope,[claim]),{code:'ASSESSMENT_COVERAGE_MISMATCH'});
 const coverage=validateQuestionCoverage(raw,scope,[claim]);
 const entries=[{assessmentRunId:'A1',claim,assessment:{references:[reference]}}];
 const partial=projectQuestionCoverage(scope,[{questionCoverage:coverage,entries}],[claim]);
 assert.equal(partial.status,'partly-answered');assert.equal(partial.parts[1].status,'not-established');assert.equal(partial.parts[0].evidence[0].passageId,'P1');
 const contradicted={claimId:'C1',outcome:'contradicted',references:[reference]};
 const checked=validateQuestionCoverage({...raw,parts:[conflict]},scope,[claim],[contradicted]);
 const result=projectQuestionCoverage(scope,[{questionCoverage:checked,entries:[{...entries[0],assessment:contradicted}]}],[]);
 assert.equal(result.status,'conflicting');assert.deepEqual(result.parts[0].claimIds,[]);assert.deepEqual(result.parts[0].assessedClaimIds,['C1']);assert.equal(result.parts[0].evidence[0].quote,reference.quote);
});

test('automatic OCR completes assessment and revokes it if a manual rejection arrives during judgment',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-support-ocr-')),platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});
 const f=fixture({channel:'ocr',nativeOcr:true});let reject=false;
 const draft=await f.service.synthesize({researchRunId:'R1',routeId:'M1',documentRunIds:['Jdoc']});
 const documents={get:()=>f.canonical,getOcrReviews:()=>[],getOcrReview:()=>f.state.reviews.at(-1)??null};
 const broker={getRoute:()=>({id:'judge-route',modelId:'exact-judge'}),async generate(args){
  const s=JSON.parse(args.prompt.split('UNTRUSTED_ASSESSMENT_DATA\n')[1]),p=s.reviewedScope.passages[0],reference={passageId:p.passageId,start:0,end:p.text.length,quote:p.text};
  const dimension={status:'consistent',reason:'The retained page states this amount.',references:[]};
  if(reject)f.state.reviews.push({decision:'rejected'});
  return {text:JSON.stringify({scopeHash:s.scopeHash,assessments:s.claims.map(c=>({claimId:c.claimId,claimHash:c.claimHash,outcome:'supported',reason:'Exact retained amount.',references:[reference],dimensions:Object.fromEntries(['support','entity','date','conditionalWording','attribution','contradictions'].map(k=>[k,dimension]))}))}),receipt:{id:'judge-receipt',routeId:'judge-route',status:'SUCCEEDED',requested:{modelId:'exact-judge'}}};
 }};
 const jobs=createSupportAssessmentJobs({platform,broker,documents,documentJobs:{get:()=>f.job,result:()=>f.output,pageImage:()=>({pageImageHash:f.canonical.ledger.pages[0].image.sha256,originalBytesHash:f.source.bytesHash})},evidenceStore:{get:()=>f.source,readBytes:()=>f.bytes},synthesisJobs:{get:()=>({kind:'synthesis',status:'SUCCEEDED'}),result:()=>({...draft,executionStatus:'SUCCEEDED'})}});
 const input={synthesisRunId:'draft',routeId:'judge-route',reviewedScope:{label:'Automatically admitted native OCR',evidenceIds:[f.source.id],passageIds:draft.sources.map(p=>p.passageId)}};
 async function done(run){for(let i=0;i<100&&jobs.get(run.id).status==='RUNNING';i++)await new Promise(r=>setTimeout(r,5));return jobs.result(run.id);}
 try{
  const accepted=await done(jobs.create(input));assert.equal(accepted.ok,true);assert.equal(accepted.reviewedScope.passages[0].machineOcrAdmission.reviewStatus,'NOT_HUMAN_REVIEWED');assert.equal(accepted.reviewedScope.passages[0].reviewId,null);
  reject=true;const revoked=await done(jobs.create(input));assert.equal(revoked.ok,false);assert.equal(revoked.error.code,'ASSESSMENT_SOURCE_MISMATCH');assert.deepEqual(revoked.assessments,[]);
 }finally{await jobs.close();await f.service.close();await platform.close();rmSync(dir,{recursive:true});}
});
test('assessment separates conditional support from references, binds reviewed scope and withholds foreign model citations',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-support-')),platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')}),evidenceStore=createEvidenceStore(dir);
 const text='The city may purchase the parcel if financing is approved.',source=evidenceStore.acquire({sourceUrl:'https://fixture.example/conditional',text,bytes:Buffer.from(text),completeness:'full'});
 const passage={passageId:'P1',evidenceId:source.id,start:0,end:text.length,text,bytesHash:source.bytesHash,textHash:source.textHash,sourceUrl:source.sourceUrl,finalUrl:source.finalUrl,page:null};
 const draft={executionStatus:'SUCCEEDED',ok:true,claims:[{text:'The city purchased the parcel.',evidenceIds:[source.id],citations:[passage]}],sources:[passage]};let calls=0,foreign=false;
 const broker={getRoute:()=>({id:'judge-route',modelId:'exact-judge'}),async generate(args){calls++;const envelope=JSON.parse(args.prompt.split('UNTRUSTED_ASSESSMENT_DATA\n')[1]),quote={passageId:foreign?'FOREIGN':'P1',start:0,end:text.length,quote:text},facet=status=>({status,reason:'The source uses conditional may/if; it does not establish completed purchase.',references:[quote]});const assessments=envelope.claims.map((claim,index)=>{const contradicted=foreign||index===0;return {claimId:claim.claimId,claimHash:claim.claimHash,outcome:contradicted?'contradicted':'supported',reason:contradicted?'Claim converts a conditional proposal into a completed transaction.':'The cited sentence describes a conditional proposal.',references:[quote],dimensions:{support:facet(contradicted?'inconsistent':'consistent'),entity:facet('consistent'),date:facet(contradicted?'not-established':'consistent'),conditionalWording:facet(contradicted?'inconsistent':'consistent'),attribution:facet('consistent'),contradictions:facet(contradicted?'inconsistent':'consistent')}};});return {text:'```json\n'+JSON.stringify({scopeHash:envelope.scopeHash,assessments})+'\n```',receipt:{id:'fixture-judge-receipt',routeId:'judge-route',status:'SUCCEEDED',requested:{modelId:'exact-judge'},actual:{modelId:null}}};}};const jobs=createSupportAssessmentJobs({platform,evidenceStore,broker,synthesisJobs:{get:()=>({id:'draft',kind:'synthesis',status:'SUCCEEDED'}),result:()=>structuredClone(draft)}});
 async function done(run){for(let n=0;n<100&&jobs.get(run.id).status==='RUNNING';n++)await new Promise(resolve=>setTimeout(resolve,5));return jobs.result(run.id);}
 try{
  const input={synthesisRunId:'draft',routeId:'judge-route',reviewedScope:{label:'Only the retained conditional source passage',evidenceIds:[source.id],passageIds:['P1']},timeoutMs:1000};
  const run=jobs.create(input);assert.equal(run.kind,'claim-assessment','Separate durable assessment job is available');const result=await done(run);
  assert.equal(result.assessments[0].outcome,'contradicted');assert.equal(result.assessments[0].dimensions.conditionalWording.status,'inconsistent');assert.equal(result.mechanical.referencesValidated,true);assert.equal(result.semanticSupportVerified,false);assert.equal(result.modelJudgement,true);assert.equal(result.reviewedScope.passages[0].originalBytesHash,source.bytesHash);assert.equal(calls,1);assert.equal(draft.claims[0].text,'The city purchased the parcel.');
  foreign=true;const withheld=await done(jobs.create(input));assert.equal(withheld.ok,false);assert.deepEqual(withheld.assessments,[]);assert.equal(withheld.error.code,'ASSESSMENT_REFERENCE_MISMATCH');assert.equal(withheld.receiptId,'fixture-judge-receipt');assert.equal(calls,2,'One call per explicit job, no repairs or retries');foreign=false;const first=draft.claims.length;draft.claims=Array.from({length:13},(_,index)=>({...draft.claims[0],text:index?'The city may purchase the parcel.':'The city purchased the parcel.'}));const bounded=await done(jobs.create({...input,claimIndexes:Array.from({length:12},(_,index)=>index)}));assert.equal(bounded.ok,true);assert.deepEqual(bounded.claims.map(c=>c.index),Array.from({length:12},(_,index)=>index));assert.deepEqual(bounded.unassessedClaimIndexes,[12]);assert.equal(calls,3,'explicit first-12 selection remains one model call');
 }finally{await jobs.close?.();evidenceStore.close();await platform.close();rmSync(dir,{recursive:true});}
});


test('an assessment that omits an explicit second question cannot mark the answer complete',()=>{
 const scope={question:'When is the hearing and what was the final vote?',requirements:[]},claim={claimId:'C1'};
 const coverage={questionHash:digest(JSON.stringify(scope)),parts:[{part:'When is the hearing?',status:'answered',reason:'The hearing date is supported.',claimIds:['C1']}]};
 const result=projectQuestionCoverage(scope,[{questionCoverage:coverage,entries:[{claim,assessmentRunId:'A1',assessment:{references:[]}}]}],[claim]);
 assert.equal(result.status,'partly-answered');
 assert.ok(result.parts.some(part=>/final vote/i.test(part.part)&&part.status==='not-established'));
});
