import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Platform} from '../packages/platform/index.mjs';
import {createModelBroker} from '../packages/broker/index.ts';
import {executeOperation as dispatch} from '../apps/operations.mjs';
test('explicit authenticated gateway preserves exact catalog alias and reported identity with unknown upstream capabilities',async()=>{
 const dataDir=mkdtempSync(join(tmpdir(),'siftwing-gateway-')),platform=new Platform({dataDir}),calls=[];
 const broker=createModelBroker({platform,secretResolver:async ref=>{assert.equal(ref,'GATEWAY_KEY');return'fixture-private-key';},hardwareProbe:async()=>{throw Error('No hardware inference');},fetchImpl:async(url,options)=>{calls.push({url,options});assert.equal(options.headers.authorization,'Bearer fixture-private-key');assert.equal(options.redirect,'error');return new Response(JSON.stringify(options.method==='GET'?{data:[{id:'codex-oauth-exact',capabilities:{effort:{supported:true,xhigh:{supported:true}}},max_input_tokens:999999}]}:{model:'upstream-reported-exact',choices:[{message:{role:'assistant',content:'Fixture gateway text'},finish_reason:'stop'}],usage:{prompt_tokens:5,completion_tokens:3}}));}});platform.broker=broker;
 try{
  let connection;try{connection=await dispatch(platform,'model_connection_create',{family:'openai-compatible',endpoint:'http://127.0.0.1:8317/v1',label:'Gateway',secretRef:'GATEWAY_KEY'});}catch{}
  assert.ok(connection?.id,'Explicit OpenAI-compatible gateway registers through shared schema');
  assert.equal(connection.kind,'gateway');assert.equal(connection.locality,'unknown');assert.equal(connection.billing,'unknown');assert.ok(!JSON.stringify(connection).includes('fixture-private-key'));
  const catalog=await broker.inventory(connection.id);assert.equal(catalog.kind,'gateway');assert.equal(catalog.models[0].id,'codex-oauth-exact');assert.equal(catalog.models[0].effort,null);assert.equal(catalog.models[0].maxContextLength,null);assert.deepEqual(catalog.models[0].instances,[]);
  await assert.rejects(broker.freezeRoute({connectionId:connection.id,modelId:'codex-oauth-exact',effort:'xhigh'}),{code:'UNSUPPORTED_EFFORT'});await assert.rejects(broker.load({connectionId:connection.id,modelId:'codex-oauth-exact'}),{code:'RESIDENCY_NOT_APPLICABLE'});
  const route=await broker.freezeRoute({connectionId:connection.id,modelId:'codex-oauth-exact'}),out=await broker.generate({routeId:route.id,prompt:'Fixture only',maxTokens:32,timeoutMs:1000});assert.equal(route.kind,'gateway');assert.equal(out.text,'Fixture gateway text');assert.equal(out.receipt.requested.modelId,'codex-oauth-exact');assert.equal(out.receipt.actual.modelId,'upstream-reported-exact');assert.equal(out.receipt.actual.effort,null);assert.equal(out.receipt.hardware,null);assert.equal(out.receipt.providerExecution.locality,'unknown');assert.equal(out.receipt.capabilities.reasoningVerified,false);
  const request=calls.at(-1);assert.equal(request.url,'http://127.0.0.1:8317/v1/chat/completions');const body=JSON.parse(request.options.body);assert.equal(body.model,'codex-oauth-exact');assert.equal(body.max_tokens,32);assert.equal(body.reasoning_effort,undefined);assert.equal(body.tools,undefined);assert.equal(broker.getReceipt(out.receipt.id).status,'SUCCEEDED');
 }finally{await broker.close();await platform.close();rmSync(dataDir,{recursive:true});}
});
