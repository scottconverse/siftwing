import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {Platform} from '../packages/platform/index.mjs';
import {createEvidenceStore} from '../packages/evidence/index.ts';
import {createSupportAssessmentJobs} from '../packages/synthesis/support-jobs.ts';
import {createSupportAdmission} from '../packages/synthesis/support-admission.ts';
test('offline answer admits only current unanimous supported candidates and withholds conflicting or stale assessments without dispatch',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-admission-')),platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')}),evidenceStore=createEvidenceStore(dir);
 const text='The city may purchase the parcel if financing is approved.',source=evidenceStore.acquire({sourceUrl:'https://fixture.example/conditional',text,bytes:Buffer.from(text),completeness:'full'});
 const passage={passageId:'P1',evidenceId:source.id,start:0,end:text.length,text,bytesHash:source.bytesHash,textHash:source.textHash,sourceUrl:source.sourceUrl,finalUrl:source.finalUrl,page:null};
 const draft={executionStatus:'SUCCEEDED',ok:true,status:'PARTIAL',claims:[{text,evidenceIds:[source.id],citations:[passage]}],sources:[passage],omissions:[{reason:'OTHER_PAGES_UNREVIEWED'}]};let calls=0;
 const synthesisJobs={get:()=>({id:'draft',kind:'synthesis',status:'SUCCEEDED'}),result:()=>structuredClone(draft)};
 const broker={getRoute:()=>({id:'judge-route',modelId:'exact-judge'}),async generate(args){calls++;const s=JSON.parse(args.prompt.split('UNTRUSTED_ASSESSMENT_DATA\n')[1]),c=s.claims[0],r={passageId:'P1',start:0,end:text.length,quote:text};const f=status=>({status,reason:'Fixture native judgement',references:[r]});return {text:JSON.stringify({scopeHash:s.scopeHash,assessments:[{claimId:c.claimId,claimHash:c.claimHash,outcome:calls===1?'supported':'contradicted',reason:'Fixture supported or conflicting verdict',references:[r],dimensions:{support:f(calls===1?'consistent':'inconsistent'),entity:f('consistent'),date:f('not-applicable'),conditionalWording:f('consistent'),attribution:f('consistent'),contradictions:f(calls===1?'consistent':'inconsistent')}}]}),receipt:{id:'receipt-'+calls,routeId:'judge-route',status:'SUCCEEDED',requested:{modelId:'exact-judge'}}};}};
 const supportJobs=createSupportAssessmentJobs({platform,evidenceStore,broker,synthesisJobs}),admission=createSupportAdmission({platform,evidenceStore,synthesisJobs,supportJobs});
 async function done(run){for(let n=0;n<100&&supportJobs.get(run.id).status==='RUNNING';n++)await new Promise(resolve=>setTimeout(resolve,5));assert.equal(supportJobs.get(run.id).status,'SUCCEEDED');return run.id;}
 try{
  const input={synthesisRunId:'draft',routeId:'judge-route',reviewedScope:{label:'Only retained P1',evidenceIds:[source.id],passageIds:['P1']},timeoutMs:1000},first=await done(supportJobs.create(input));
  const accepted=admission.read({synthesisRunId:'draft',assessmentRunIds:[first]});assert.equal(accepted.claims.length,1);assert.equal(accepted.status,'PARTIAL');assert.equal(accepted.semanticSupportVerified,false);assert.equal(accepted.certifiedTruth,false);assert.equal(accepted.coverage.totalClaims,1);assert.equal(accepted.originalDraft.omissions[0].reason,'OTHER_PAGES_UNREVIEWED');assert.equal(calls,1);
  const second=await done(supportJobs.create(input)),conflict=admission.read({synthesisRunId:'draft',assessmentRunIds:[first,second]});assert.equal(conflict.answer,null);assert.equal(conflict.claims.length,0);assert.ok(conflict.withheld[0].reasons.includes('CONFLICTING_SELECTED_ASSESSMENTS'));
  const originalRead=evidenceStore.readBytes;evidenceStore.readBytes=()=>Buffer.from('changed retained bytes');const stale=admission.read({synthesisRunId:'draft',assessmentRunIds:[first]});assert.equal(stale.answer,null);assert.ok(stale.withheld[0].reasons.includes('ASSESSMENT_STALE_OR_INVALID'));evidenceStore.readBytes=originalRead;
  assert.equal(calls,2,'Offline reads never dispatch a provider or repair conflicting judgements');assert.equal(draft.claims[0].text,text);
 }finally{await supportJobs.close();evidenceStore.close();await platform.close();rmSync(dir,{recursive:true});}
});
