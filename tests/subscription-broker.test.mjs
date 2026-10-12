import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,existsSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Platform} from '../packages/platform/index.mjs';
import {createModelBroker} from '../packages/broker/index.ts';
import {runJsonlWorker} from '../packages/subscriptions/worker.ts';
import {createHash} from 'node:crypto';
import {issueInternalGeminiQualification,GEMINI_SOURCE_COMMIT} from '../packages/subscriptions/gemini.ts';
import {executeOperation} from '../apps/operations.mjs';
function setup(t,mode='success'){
 const dataDir=mkdtempSync(join(tmpdir(),'siftwing-cli-broker-')),cwd=join(dataDir,'fixture');
 const{mkdirSync}=requireFs;mkdirSync(cwd);
 const script=join(cwd,'fake.mjs');writeFileSync(script,`import{writeFileSync}from'node:fs';import{spawn}from'node:child_process';let text='';process.stdin.on('data',b=>text+=b);process.stdin.on('end',()=>{const emit=e=>console.log(JSON.stringify(e));writeFileSync('pid',String(process.pid));const mode=${JSON.stringify(mode)};if(mode==='hang'){const child=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'ignore',windowsHide:true});writeFileSync('childPid',String(child.pid));setInterval(()=>{},1000);return;}emit({type:'system',subtype:'init',model:'claude-runtime-reported',tools:mode==='tools'?['Read']:[]});emit({type:'result',subtype:'success',is_error:false,result:'Fixture answer',usage:{input_tokens:4,output_tokens:2}});});`);
 const platform=new Platform({dataDir});let launches=0,network=0;
 const broker=createModelBroker({platform,fetchImpl:async()=>{network++;throw Error('No network fixture allowed');},hardwareProbe:async()=>{throw Error('No hardware probe allowed');},subscriptionWorker:request=>{launches++;return runJsonlWorker({...request,executable:process.execPath,argv:[script,...request.argv],cwd});}});
 t.after(async()=>{await broker.close();await platform.close();rmSync(dataDir,{recursive:true});});
 const register=(family='claude-cli',patch={})=>{let c;try{c=broker.addConnection({family,executablePath:process.execPath,label:'Fixture CLI',...patch});}catch{}assert.ok(c?.id,'Explicit subscription family registers without HTTP endpoint');return c;};
 return{platform,broker,register,cwd,dataDir,get launches(){return launches;},get network(){return network;}};
}
import * as requireFs from 'node:fs';
const args=route=>({routeId:route.id,prompt:'private-source-text',maxTokens:8,timeoutMs:2000});
async function waitPid(cwd){const start=Date.now();while(!existsSync(join(cwd,'childPid'))&&Date.now()-start<1500)await new Promise(r=>setTimeout(r,10));assert.ok(existsSync(join(cwd,'childPid')),'Owned worker started');}
function alive(pid){try{process.kill(pid,0);return true;}catch{return false;}}
test('subscription registry and inventory distinguish install readiness without HTTP origins or fake model catalogs',async t=>{
 const s=setup(t);for(const family of ['claude-cli','codex-cli','gemini-cli']){const c=s.register(family,{queueResourceId:'fixture-subscription'});assert.equal(c.kind,'subscription-cli');assert.equal(Object.hasOwn(c,'endpoint'),false);assert.equal(Object.hasOwn(c,'secretRef'),false);const inventory=await s.broker.inventory(c.id);assert.deepEqual(inventory.models,[]);assert.equal(inventory.readiness.generationVerified,false);assert.equal(inventory.readiness.authVerified,false);assert.equal(inventory.readiness.status,family==='claude-cli'?'RUNTIME_QUALIFICATION_REQUIRED':family==='gemini-cli'?'CLI_ENTRYPOINT_REQUIRED':'TOOLS_NOT_PROVEN_DISABLED');}
 assert.equal(s.launches,0);assert.equal(s.network,0);
});
test('CLI registration rejects HTTP/auth/GPU ambiguity and nonabsolute executable paths',t=>{
 const s=setup(t);s.register();for(const patch of [{endpoint:'https://api.anthropic.com'},{secretRef:'AUTH'},{gpuId:'local-gpu'},{executablePath:'claude'},{executablePath:''}])assert.throws(()=>s.broker.addConnection({family:'claude-cli',executablePath:process.execPath,label:'bad',...patch}));assert.equal(s.network,0);
});
test('manual exact Claude route is immutable and unsupported effort, model aliases and other CLI families are honest gates',async t=>{
 const s=setup(t),c=s.register();const route=await s.broker.freezeRoute({connectionId:c.id,modelId:'claude-fixture-exact'});assert.equal(route.kind,'subscription-cli');assert.equal(route.modelSource,'operator-selection');assert.equal(route.actualModelVerified,false);assert.equal(route.contextLength,null);assert.equal(route.instanceId,null);assert.equal(route.residencyGuarantee,'not-applicable');assert.ok(Object.isFrozen(route));
 await assert.rejects(s.broker.freezeRoute({connectionId:c.id,modelId:'sonnet'}),{code:'MODEL_REQUIRED'});
 await assert.rejects(s.broker.freezeRoute({connectionId:c.id,modelId:'claude-fixture-exact',effort:'xhigh'}),{code:'UNSUPPORTED_EFFORT'});
 for(const family of ['codex-cli','gemini-cli'])await assert.rejects(s.broker.freezeRoute({connectionId:s.register(family).id,modelId:'exact-id'}),{code:family==='gemini-cli'?'CLI_ENTRYPOINT_REQUIRED':'TOOLS_NOT_PROVEN_DISABLED'});
 const missing=s.register('claude-cli',{executablePath:join(s.dataDir,'absent.exe')});assert.equal((await s.broker.inventory(missing.id)).readiness.status,'EXECUTABLE_NOT_FOUND');await assert.rejects(s.broker.freezeRoute({connectionId:missing.id,modelId:'claude-fixture-exact'}),{code:'EXECUTABLE_NOT_FOUND'});
});
test('CLI residency actions reject before provider execution',async t=>{
 const s=setup(t),c=s.register();for(const fn of ['preflightLoad','load','unload'])await assert.rejects(s.broker[fn]({connectionId:c.id,...(fn==='unload'?{instanceId:'fake'}:{modelId:'exact'})}),{code:'RESIDENCY_NOT_APPLICABLE'});await assert.rejects(s.broker.freezeRoute({connectionId:c.id,modelId:'claude-fixture-exact',instanceId:'fake'}),{code:'RESIDENCY_NOT_APPLICABLE'});assert.equal(s.launches,0);
});
test('Claude fixture generation persists honest runtime receipt and survives actual SQLite reopen',async t=>{
 const s=setup(t),c=s.register(),route=await s.broker.freezeRoute({connectionId:c.id,modelId:'claude-fixture-exact'}),out=await s.broker.generate(args(route));assert.equal(out.text,'Fixture answer');assert.equal(out.receipt.status,'SUCCEEDED');assert.equal(out.receipt.actual.modelId,'claude-runtime-reported');assert.equal(out.receipt.actual.effort,null);assert.equal(out.receipt.hardware,null);assert.equal(out.receipt.limits.maxTokens.requested,8);assert.equal(out.receipt.limits.maxTokens.providerEnforced,false);assert.equal(out.receipt.capabilities.nativeTools,false);assert.equal(out.receipt.capabilities.toolsQualified,true);assert.equal(out.receipt.worker.physicalSettlement,true);assert.ok(!JSON.stringify(out.receipt).includes('private-source-text'));assert.equal(s.network,0);
 await s.broker.close();const reopened=new Platform({dataDir:s.dataDir}),broker=createModelBroker({platform:reopened});try{assert.equal(broker.getReceipt(out.receipt.id).status,'SUCCEEDED');assert.equal(broker.getRoute(route.id).modelId,'claude-fixture-exact');}finally{await broker.close();await reopened.close();}
});
test('native tool roster failure is durable and credential-safe',async t=>{
 const s=setup(t,'tools'),c=s.register(),route=await s.broker.freezeRoute({connectionId:c.id,modelId:'claude-fixture-exact'});await assert.rejects(s.broker.generate(args(route)),e=>{assert.equal(e.code,'TOOLS_NOT_DISABLED');const receipt=s.broker.getReceipt(e.receiptId);assert.equal(receipt.status,'FAILED');assert.equal(receipt.worker.physicalSettlement,true);assert.ok(!JSON.stringify(receipt).includes('private-source-text'));return true;});
});
test('broker timeout persists terminal receipt only after owned worker and descendant exit',async t=>{
 const s=setup(t,'hang'),c=s.register(),route=await s.broker.freezeRoute({connectionId:c.id,modelId:'claude-fixture-exact'});await assert.rejects(s.broker.generate({...args(route),timeoutMs:500}),e=>{assert.equal(e.code,'TIMEOUT');assert.equal(s.broker.getReceipt(e.receiptId).status,'TIMED-OUT');return true;});assert.equal(alive(Number(readFileSync(join(s.cwd,'pid'),'utf8'))),false);assert.equal(alive(Number(readFileSync(join(s.cwd,'childPid'),'utf8'))),false);
});
test('broker caller cancellation and close wait physical completion and persist ABORTED',async t=>{
 for(const mode of ['caller','close']){const s=setup(t,'hang'),c=s.register(),route=await s.broker.freezeRoute({connectionId:c.id,modelId:'claude-fixture-exact'}),ctrl=new AbortController(),pending=s.broker.generate(args(route),{signal:ctrl.signal}),rejected=assert.rejects(pending,e=>e.code==='ABORTED'&&s.broker.getReceipt(e.receiptId).status==='ABORTED');await waitPid(s.cwd);if(mode==='caller')ctrl.abort(new Error('secret reason'));else await s.broker.close();await rejected;assert.equal(alive(Number(readFileSync(join(s.cwd,'pid'),'utf8'))),false);assert.equal(alive(Number(readFileSync(join(s.cwd,'childPid'),'utf8'))),false);}
});
test('queued subscription cancellation does not start a second executable',async t=>{
 const s=setup(t,'hang'),c=s.register(),route=await s.broker.freezeRoute({connectionId:c.id,modelId:'claude-fixture-exact'}),firstCtrl=new AbortController(),secondCtrl=new AbortController();
 const first=s.broker.generate(args(route),{signal:firstCtrl.signal}),firstRejected=assert.rejects(first,{code:'ABORTED'});await waitPid(s.cwd);
 const second=s.broker.generate(args(route),{signal:secondCtrl.signal}),secondRejected=assert.rejects(second,e=>e.code==='ABORTED'&&s.broker.getReceipt(e.receiptId).status==='ABORTED');
 await new Promise(r=>setTimeout(r,30));secondCtrl.abort();await secondRejected;assert.equal(s.launches,1,'Cancelled queue item never starts a worker');firstCtrl.abort();await firstRejected;
});
test('changed registered executable invalidates frozen route and persists failure without starting',async t=>{
 const s=setup(t),c=s.register(),route=await s.broker.freezeRoute({connectionId:c.id,modelId:'claude-fixture-exact'});s.platform.save('modelConnection',{...c,executablePath:join(s.dataDir,'replacement.exe')});
 await assert.rejects(s.broker.generate(args(route)),e=>{assert.equal(e.code,'ROUTE_CHANGED');assert.equal(s.broker.getReceipt(e.receiptId).status,'FAILED');return true;});assert.equal(s.launches,0);assert.equal(s.network,0);
});

test('Gemini shared operations preserve qualification route identity and durable broker output',async t=>{
 const dataDir=mkdtempSync(join(tmpdir(),'siftwing-gemini-broker-')),entry=join(dataDir,'entry.mjs'),settings=join(dataDir,'settings.json');
 writeFileSync(entry,'// owned protocol fixture, not an installed Gemini CLI\n');writeFileSync(settings,'{}');
 const sha=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
 const profile={sourceCommit:GEMINI_SOURCE_COMMIT,cliVersion:'fixture-only',modelId:'gemini-fixture-exact',executablePath:process.execPath,executablePathSha256:sha(process.execPath),cliEntryPath:entry,cliEntryPathSha256:sha(entry),settingsPath:settings,settingsPathSha256:sha(settings),runtimeReceiptId:'synthetic-broker-fixture',proofs:['EMPTY_TOOL_REGISTRY','MCP_DISABLED','EXTENSIONS_DISABLED','HOOKS_DISABLED','CLI_GOOGLE_LOGIN','NO_MODEL_FALLBACK','LITERAL_INPUT'],env:{GEMINI_CLI_SYSTEM_SETTINGS_PATH:settings}};
 let qualified,launches=0;
 const platform=new Platform({dataDir});
 const broker=createModelBroker({platform,geminiQualificationResolver:()=>qualified,hardwareProbe:async()=>{throw Error('No hardware probe');},fetchImpl:async()=>{throw Error('No network');},subscriptionWorker:async request=>{
  launches++;assert.equal(request.executable,process.execPath);assert.equal(request.argv[0],entry);assert.ok(request.input.startsWith('Siftwing generation request'));assert.equal(request.env.GEMINI_CLI_SYSTEM_SETTINGS_PATH,settings);
  request.onEvent({type:'init',model:profile.modelId});request.onEvent({type:'message',role:'assistant',content:'Fixture answer'});request.onEvent({type:'result',status:'success',stats:{tool_calls:0,models:{[profile.modelId]:{input_tokens:7,output_tokens:3}}}});
  return {exitCode:0,stdoutBytes:300,stderrBytes:0,physicalSettlement:true};
 }});platform.broker=broker;
 t.after(async()=>{await broker.close();await platform.close();rmSync(dataDir,{recursive:true});});
 const op=(name,args)=>executeOperation(platform,name,args);
 const connection=await op('model_connection_create',{family:'gemini-cli',executablePath:process.execPath,cliEntryPath:entry,label:'Fixture Gemini'});
 assert.equal(connection.cliEntryPath,entry);assert.equal((await op('model_inventory',{connectionId:connection.id})).readiness.status,'PROFILE_QUALIFICATION_REQUIRED');
 await assert.rejects(op('model_route_create',{connectionId:connection.id,modelId:profile.modelId}),{code:'PROFILE_QUALIFICATION_REQUIRED'});assert.equal(launches,0);
 for(const family of ['claude-cli','ollama'])await assert.rejects(op('model_connection_create',{family,label:'invalid',executablePath:process.execPath,cliEntryPath:entry,endpoint:'http://127.0.0.1:11434'}));
 qualified=issueInternalGeminiQualification(profile);
 const route=await op('model_route_create',{connectionId:connection.id,modelId:profile.modelId});assert.equal(route.cliEntryPath,entry);assert.match(route.geminiQualificationBinding,/^[a-f0-9]{64}$/);
 const out=await op('model_generate',{routeId:route.id,prompt:'fixture request',maxTokens:8,timeoutMs:2000});assert.equal(out.text,'Fixture answer');assert.equal(out.receipt.actual.modelId,profile.modelId);assert.equal(out.receipt.usage.inputTokens,7);assert.equal(out.receipt.status,'SUCCEEDED');assert.equal(launches,1);
 qualified=issueInternalGeminiQualification({...profile,env:{...profile.env,SIFTWING_FIXTURE_PROFILE:'changed'}});
 await assert.rejects(op('model_generate',{routeId:route.id,prompt:'fixture request',maxTokens:8,timeoutMs:2000}),e=>e.code==='ROUTE_CHANGED'&&broker.getReceipt(e.receiptId).status==='FAILED');assert.equal(launches,1);
 await broker.close();await platform.close();
 const reopened=new Platform({dataDir});try{assert.equal(reopened.get('modelConnection',connection.id).cliEntryPath,entry);assert.equal(reopened.get('modelInvocation',out.receipt.id).actual.modelId,profile.modelId);}finally{await reopened.close();}
});
