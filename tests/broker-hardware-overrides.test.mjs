import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {Platform} from '../packages/platform/index.mjs';
import {createModelBroker} from '../packages/broker/index.ts';
import {createInferenceScheduler} from '../packages/hardware/index.ts';

test('local broker consumes immutable overrides in fresh preflight/queue receipts without rewriting routes or remote locality',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-policy-')),platform=new Platform({dataDir:dir});
 const scheduler=createInferenceScheduler({hardwareReceipt:{stale:true}});let probes=0;
 const overrides={profile:'nvidia-16gb',contextTokens:2048,cpuOcrWorkers:2};
 const observation=()=>({logicalCores:4,availableRamBytes:128*1024**3,availableVirtualBytes:128*1024**3,gpus:[{id:'unknown-gpu',vendor:'amd',name:'unknown',usableMemoryBytes:null}],createdAt:String(++probes)});
 const fetchImpl=async(url,opts)=>{const path=new URL(url).pathname;const body=opts.body&&JSON.parse(opts.body);let value;
  if(path==='/api/v1/models')value={models:[{type:'llm',key:'selected',size_bytes:1024,max_context_length:32768,loaded_instances:[{id:'selected-instance',config:{context_length:8192}}]}]};
  else if(path==='/api/v1/chat'){assert.equal(body.model,'selected-instance');value={model_instance_id:'selected-instance',output:[{type:'message',content:'Fixture answer'}]};}
  else if(path==='/v1/models')value={data:[{id:'exact-alias'}]};
  else if(path==='/v1/chat/completions')value={model:'exact-alias',choices:[{message:{content:'Remote fixture answer'},finish_reason:'stop'}]};
  else throw Error('Unexpected fixture URL '+path);return new Response(JSON.stringify(value),{headers:{'content-type':'application/json'}});
 };
 const broker=createModelBroker({platform,scheduler,hardwareOverrides:overrides,hardwareProbe:async()=>observation(),fetchImpl,secretResolver:async()=> 'fixture-key'});
 try{
  overrides.profile='generic';overrides.contextTokens=9999;
  const c=broker.addConnection({family:'lmstudio',endpoint:'http://127.0.0.1:1234',label:'local fixture'});
  const preflight=await broker.preflightLoad({connectionId:c.id,modelId:'selected',runtimeOverheadBytes:0,kvCacheBytes:0});
  assert.equal(preflight.memory.hardware.effectiveProfile,'nvidia-16gb');assert.equal(preflight.memory.hardware.limits.contextTokens,2048);
  const route=await broker.freezeRoute({connectionId:c.id,modelId:'selected'});
  const generated=await broker.generate({routeId:route.id,prompt:'Fixture only',maxTokens:4,timeoutMs:1000});
  assert.equal(generated.receipt.hardware.hardware.detectedProfile,'generic');assert.equal(generated.receipt.hardware.hardware.effectiveProfile,'nvidia-16gb');assert.equal(generated.receipt.hardware.hardware.limits.cpuOcrWorkers,2);assert.equal(generated.receipt.hardware.hardware.observation.createdAt,'2');assert.equal(generated.receipt.requested.contextLength,8192);assert.equal(route.contextLength,8192);
  const remote=broker.addConnection({family:'openai-compatible',endpoint:'http://127.0.0.1:8317',label:'gateway fixture',secretRef:'FIXTURE'}),remoteRoute=await broker.freezeRoute({connectionId:remote.id,modelId:'exact-alias'});
  const other=await broker.generate({routeId:remoteRoute.id,prompt:'Fixture only',maxTokens:4,timeoutMs:1000});assert.equal(probes,2);assert.equal(other.receipt.hardware,null);assert.equal(other.receipt.coordinator.hardware,null);
  let started,release;const ready=new Promise(r=>started=r),hold=new Promise(r=>release=r),controller=new AbortController();let secondStarted=false;
  const first=scheduler.run({modelId:'first',gpuId:'same',signal:controller.signal,hardwareReceipt:async()=>({fresh:true})},async()=>{started();await hold;});await ready;
  const second=scheduler.run({modelId:'second',gpuId:'same',hardwareReceipt:null},async()=>{secondStarted=true;});controller.abort();await new Promise(r=>setTimeout(r,10));assert.equal(secondStarted,false);release();await assert.rejects(first,error=>{assert.equal(error.code,'ABORTED');assert.deepEqual(error.receipt.hardware,{fresh:true});return true;});assert.equal((await second).receipt.hardware,null);
 }finally{await broker.close();await scheduler.close();await platform.close();rmSync(dir,{recursive:true,force:true});}
});

