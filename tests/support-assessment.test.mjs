import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {Platform} from '../packages/platform/index.mjs';
import {createEvidenceStore} from '../packages/evidence/index.ts';
import {createSupportAssessmentJobs} from '../packages/synthesis/support-jobs.ts';
test('assessment separates conditional support from references, binds reviewed scope and withholds foreign model citations',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-support-')),platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')}),evidenceStore=createEvidenceStore(dir);
 const text='The city may purchase the parcel if financing is approved.',source=evidenceStore.acquire({sourceUrl:'https://fixture.example/conditional',text,bytes:Buffer.from(text),completeness:'full'});
 const passage={passageId:'P1',evidenceId:source.id,start:0,end:text.length,text,bytesHash:source.bytesHash,textHash:source.textHash,sourceUrl:source.sourceUrl,finalUrl:source.finalUrl,page:null};
 const draft={executionStatus:'SUCCEEDED',ok:true,claims:[{text:'The city purchased the parcel.',evidenceIds:[source.id],citations:[passage]}],sources:[passage]};let calls=0,foreign=false;
 const broker={getRoute:()=>({id:'judge-route',modelId:'exact-judge'}),async generate(args){calls++;const envelope=JSON.parse(args.prompt.split('UNTRUSTED_ASSESSMENT_DATA\n')[1]);const claim=envelope.claims[0];const quote={passageId:foreign?'FOREIGN':'P1',start:0,end:text.length,quote:text};const facet=status=>({status,reason:'The source uses conditional may/if; it does not establish completed purchase.',references:[quote]});return {text:JSON.stringify({scopeHash:envelope.scopeHash,assessments:[{claimId:claim.claimId,claimHash:claim.claimHash,outcome:'contradicted',reason:'Claim converts a conditional proposal into a completed transaction.',references:[quote],dimensions:{support:facet('inconsistent'),entity:facet('consistent'),date:facet('not-established'),conditionalWording:facet('inconsistent'),attribution:facet('consistent'),contradictions:facet('inconsistent')}}]}),receipt:{id:'fixture-judge-receipt',routeId:'judge-route',status:'SUCCEEDED',requested:{modelId:'exact-judge'},actual:{modelId:null}}};}};
 const jobs=createSupportAssessmentJobs({platform,evidenceStore,broker,synthesisJobs:{get:()=>({id:'draft',kind:'synthesis',status:'SUCCEEDED'}),result:()=>structuredClone(draft)}});
 async function done(run){for(let n=0;n<100&&jobs.get(run.id).status==='RUNNING';n++)await new Promise(resolve=>setTimeout(resolve,5));return jobs.result(run.id);}
 try{
  const input={synthesisRunId:'draft',routeId:'judge-route',reviewedScope:{label:'Only the retained conditional source passage',evidenceIds:[source.id],passageIds:['P1']},timeoutMs:1000};
  const run=jobs.create(input);assert.equal(run.kind,'claim-assessment','Separate durable assessment job is available');const result=await done(run);
  assert.equal(result.assessments[0].outcome,'contradicted');assert.equal(result.assessments[0].dimensions.conditionalWording.status,'inconsistent');assert.equal(result.mechanical.referencesValidated,true);assert.equal(result.semanticSupportVerified,false);assert.equal(result.modelJudgement,true);assert.equal(result.reviewedScope.passages[0].originalBytesHash,source.bytesHash);assert.equal(calls,1);assert.equal(draft.claims[0].text,'The city purchased the parcel.');
  foreign=true;const withheld=await done(jobs.create(input));assert.equal(withheld.ok,false);assert.deepEqual(withheld.assessments,[]);assert.equal(withheld.error.code,'ASSESSMENT_REFERENCE_MISMATCH');assert.equal(withheld.receiptId,'fixture-judge-receipt');assert.equal(calls,2,'One call per explicit job, no repairs or retries');
 }finally{await jobs.close?.();evidenceStore.close();await platform.close();rmSync(dir,{recursive:true});}
});
