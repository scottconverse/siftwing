import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {Platform} from '../packages/platform/index.mjs';
import {createModelBroker} from '../packages/broker/index.ts';
import {createSynthesisService} from '../packages/synthesis/service.ts';
import {createSynthesisJobs} from '../packages/synthesis/jobs.ts';
import {M4_MODEL,M4_ENDPOINT} from '../packages/synthesis/m4.ts';
import {executeOperation} from '../apps/operations.mjs';

test('M4 gateway down, 401, prompt budget, malformed output and timeout are named and preserve M3',async()=>{
 const root=resolve('work/m4-data');mkdirSync(root,{recursive:true});const platform=new Platform({dataDir:mkdtempSync(join(root,'failures-'))});
 let mode='good',dispatches=0;const ephemeralCredential=randomUUID();
 const broker=createModelBroker({platform,secretResolver:async()=>ephemeralCredential,hardwareProbe:async()=>{throw Error('M4 must not probe hardware');},fetchImpl:async(url,options)=>{
  dispatches++;
  if(mode==='down')throw TypeError('fetch failed');
  if(mode==='401')return new Response('{}',{status:401});
  if(mode==='timeout')return new Promise((_,reject)=>{options.signal.addEventListener('abort',()=>reject(options.signal.reason),{once:true});});
  return new Response(JSON.stringify(options.method==='GET'?{data:[{id:M4_MODEL}]}:{model:'gpt-6.1-sol',choices:[{message:{role:'assistant',content:mode==='malformed'?'This is not claim JSON.':JSON.stringify({claims:[{text:'Council meets on Tuesdays.',quote:'Council meets on Tuesdays.',passageId:'P1'}]})},finish_reason:'stop'}],usage:{prompt_tokens:50,completion_tokens:10}}));
 }});platform.broker=broker;
 const source={id:'E1',text:'Council meets on Tuesdays.',sourceUrl:'https://example.org/council',finalUrl:'https://example.org/council',sourceCompleteness:'full'};
 const run={id:'R1',kind:'research',status:'SUCCEEDED'};
 const packet={executionStatus:'SUCCEEDED',question:'When?',outcome:'COMPLETE',evidenceIds:['E1'],passages:[{evidenceId:'E1',start:0,end:source.text.length,text:source.text}],accessGaps:[],contradictions:[],requirements:[]};
 const research={get:()=>run,result:()=>packet,close(){}};platform.research=research;
 const synthesis=createSynthesisService({m4:true,research,evidenceStore:{get:()=>source},broker});
 const jobs=createSynthesisJobs({platform,synthesis,research,broker});platform.synthesisJobs=jobs;
 try {
  const connection=broker.addConnection({family:'openai-compatible',endpoint:M4_ENDPOINT,label:'M4 test gateway',secretRef:'M4_GATEWAY'});
  const route=await broker.freezeRoute({connectionId:connection.id,modelId:M4_MODEL});
  const before=JSON.stringify({run,packet,source});
  for(const [failureMode,expected,extra] of [['down','GATEWAY_UNAVAILABLE',{}],['401','GATEWAY_UNAUTHORIZED',{}],['budget','PROMPT_BUDGET',{maxPromptChars:100}],['malformed','MALFORMED_MODEL_OUTPUT',{}],['timeout','TIMEOUT',{timeoutMs:100}]]) {
   mode=failureMode;const beforeDispatch=dispatches;
   const created=await executeOperation(platform,'synthesis_create',{researchRunId:'R1',routeId:route.id,...extra});
   assert.ok(created.id,JSON.stringify(created));
   const deadline=Date.now()+3000;while(jobs.get(created.id).status==='RUNNING'&&Date.now()<deadline)await new Promise(r=>setTimeout(r,10));
   const result=jobs.result(created.id);
   assert.equal(result.ok,false);assert.equal(result.error.code,expected);assert.ok(['FAILED','TIMED-OUT'].includes(result.executionStatus));
   assert.deepEqual(result.claims,[]);assert.equal(JSON.stringify({run,packet,source}),before);
   if(failureMode==='budget')assert.equal(dispatches,beforeDispatch);
   assert.ok(!JSON.stringify(result).includes(ephemeralCredential));assert.ok(!JSON.stringify(platform.all('modelInvocation')).includes(ephemeralCredential));
   console.log(JSON.stringify({case:failureMode,status:result.executionStatus,failure:result.error.code,researchChanged:false,dispatched:dispatches-beforeDispatch}));
  }
  mode='401';platform.db.prepare('DELETE FROM entities WHERE kind=?').run('modelRoute');
  const first=await executeOperation(platform,'synthesis_create',{researchRunId:'R1'});
  assert.equal(first.ok,false);assert.equal(first.status,'FAILED');assert.equal(first.error.code,'GATEWAY_UNAUTHORIZED');
  console.log(JSON.stringify({case:'401 during first route registration',status:first.status,failure:first.error.code,crashed:false}));
 } finally {await jobs.close();await synthesis.close();await broker.close();await platform.close();}
});
