import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {Platform} from '../packages/platform/index.mjs';
import {createQuestionJobs} from '../packages/questions/jobs.ts';

test('Ask retains and forwards only an explicit guarded browser plan and awaits research cancellation',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-question-browser-')),platform=new Platform({dataDir:dir});
 const requests=[];let release,started;const settlement=new Promise(r=>release=r),ready=new Promise(r=>started=r);
 const research={create(args){requests.push(args);const id=randomUUID();platform.save('run',{id,kind:'research',status:args.browser?'RUNNING':'SUCCEEDED'});started();return platform.getRun(id);},get:id=>platform.getRun(id),result:()=>({evidenceIds:['Efixture']}),async cancel(id){await settlement;platform.save('run',{...platform.getRun(id),status:'ABORTED'});}};
 const forbidden=()=>{throw Error('Unexpected extraction, rendering or generation');};
 const jobs=createQuestionJobs({platform,research,documentJobs:{create:forbidden},synthesisJobs:{create(){const id=randomUUID();platform.save('run',{id,kind:'synthesis',status:'SUCCEEDED',outcome:'PARTIAL'});return platform.getRun(id);},get:id=>platform.getRun(id),result:()=>({ok:true,status:'PARTIAL',executionStatus:'SUCCEEDED',answer:'Unassessed fixture draft.',claims:[{text:'Unassessed.',evidenceIds:['Efixture'],citations:[]}],sources:[]}),async cancel(){}},evidenceStore:{get:forbidden},broker:{getRoute:id=>({id,family:'openai-compatible',endpoint:'http://127.0.0.1:8317',modelId:'codex-oauth-gpt-6.1-sol'})}});
 try{
  const base={question:'Inspect this public source',routeId:'frozen-route'};
  const browser={urls:['https://example.com/source'],maxRequests:7,maxTotalBytes:12345,maxResponseBytes:6789,timeoutMs:1500};
  const parent=jobs.create({...base,browser});await ready;
  assert.deepEqual(jobs.get(parent.id).input.browser,browser);
  assert.deepEqual(JSON.parse(readFileSync(join(parent.storage,'key_value_stores/default/INPUT.json'),'utf8')).browser,browser);
  assert.deepEqual(requests[0].browser,browser);
  let settled=false;const cancelling=jobs.cancel(parent.id).then(r=>{settled=true;return r;});
  await new Promise(r=>setTimeout(r,20));assert.equal(settled,false,'Ask must wait for its active child settlement');
  release();assert.equal((await cancelling).status,'ABORTED');assert.equal(research.get(requests.length&&jobs.get(parent.id).researchRunId).status,'ABORTED');
  for(const invalid of [{...browser,executablePath:'C:/fake.exe'},{...browser,profile:'user'},{...browser,urls:['http://127.0.0.1/private']},{...browser,urls:['http://user:password@example.com/']}])assert.throws(()=>jobs.create({...base,browser:invalid}));
  assert.equal(requests.length,1,'Invalid plans must fail before research dispatch');
  const omitted=jobs.create(base);while(jobs.get(omitted.id).status==='RUNNING')await new Promise(r=>setTimeout(r,5));
  const omittedResult=jobs.result(omitted.id);assert.equal(omittedResult.ok,false);assert.equal(omittedResult.answer,null);assert.deepEqual(omittedResult.claims,[]);
  assert.equal(requests.length,2,'The omitted browser plan still takes the normal production research path once');assert.equal(Object.hasOwn(jobs.get(omitted.id).input,'browser'),false);
 }finally{release();await jobs.close();await platform.close();rmSync(dir,{recursive:true,force:true});}
});
