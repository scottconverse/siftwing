import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createModelBroker} from '../packages/broker/index.ts';
import {reasoningBudgetDefaults} from '../packages/broker/limits.ts';
export function fakePlatform(){const rows=new Map();return {save(kind,item){rows.set(kind+item.id,structuredClone(item));return item;},get(kind,id){if(!rows.has(kind+id))throw Error('not found');return structuredClone(rows.get(kind+id));},all(kind){return [...rows.entries()].filter(([key])=>key.startsWith(kind)).map(([,v])=>structuredClone(v));}};}
export function fixtureFetch(routes,calls=[]){return async(url,opts={})=>{const path=new URL(url).pathname;calls.push({path,...opts,body:opts.body?JSON.parse(opts.body):undefined});const value=routes[path];return new Response(JSON.stringify(typeof value==='function'?await value(opts):value),{status:200,headers:{'content-type':'application/json'}});};}
const testHardware=async()=>({logicalCores:4,availableRamBytes:128*1024**3,availableVirtualBytes:128*1024**3,gpus:[{id:'fixture-gpu',vendor:'amd',name:'Radeon8060S',usableMemoryBytes:128*1024**3,freeMemoryBytes:100*1024**3}]});
test('reasoning budget defaults apply only to exact1017 and preserve explicit caller caps',()=>{
 const broker={getRoute:id=>({family:'ollama',modelId:id==='exact'?'deepseek-v4.1-flash:1017-cloud':'other'})};
 assert.equal(reasoningBudgetDefaults({routeId:'exact'},broker).maxTokens,16384);
 assert.equal(reasoningBudgetDefaults({routeId:'other'},broker).maxTokens,undefined);
 assert.equal(reasoningBudgetDefaults({routeId:'exact',maxTokens:800},broker).maxTokens,800);
});

test('Ollama cloud freezes native remote mapping without residency and rejects changed mappings or returned models',async()=>{
 const tag={name:'deepseek-v4.1-flash:1017-cloud',remote_model:'deepseek-v4.1-flash:1017',remote_host:'https://ollama.com',digest:'remote-pin'},calls=[],routes={'/api/tags':{models:[tag]},'/api/ps':{models:[]},'/api/show':{capabilities:['completion','thinking'],model_info:{'x.context_length':1048576},thinking:{values:[false,'low','high'],default:'high'}},'/api/chat':{model:tag.remote_model,message:{content:'A cited candidate.'},done:true,prompt_eval_count:10,eval_count:5}};
 const broker=createModelBroker({platform:fakePlatform(),hardwareProbe:()=>{throw Error('Cloud inference must not probe local GPU memory');},fetchImpl:fixtureFetch(routes,calls)}),c=broker.addConnection({family:'ollama',endpoint:'http://127.0.0.1:11434',label:'Cloud'});
 const route=await broker.freezeRoute({connectionId:c.id,modelId:tag.name});assert.equal(route.effort,'low');assert.equal(route.kind,'ollama-cloud');assert.equal(route.contextLength,null);assert.equal(route.advertisedContextLength,1048576);
 const result=await broker.generate({routeId:route.id,prompt:'Use retained evidence',maxTokens:200,timeoutMs:1000});
 assert.equal(result.receipt.actual.modelId,tag.remote_model);assert.equal(result.receipt.requested.effort,'low');assert.equal(result.receipt.providerExecution.locality,'remote');assert.equal(result.receipt.hardware,null);assert.equal(calls.find(call=>call.path==='/api/chat').body.think,'low');
 assert.deepEqual(calls.find(call=>call.path==='/api/chat').body.options,{temperature:1,top_p:1,num_predict:200});
 routes['/api/chat']={model:tag.remote_model,message:{content:'',thinking:'private reasoning'},done:true,done_reason:'length',prompt_eval_count:10,eval_count:200};
 await assert.rejects(broker.generate({routeId:route.id,prompt:'limited response',maxTokens:200,timeoutMs:1000}),{code:'MODEL_OUTPUT_LIMIT'});
 assert.deepEqual(broker.listReceipts().at(-1).providerMetrics,{finishReason:'length',inputTokens:10,outputTokens:200,thinkingCharacters:17});
 routes['/api/chat'].message.content='{"claims":[';
 await assert.rejects(broker.generate({routeId:route.id,prompt:'truncated response',maxTokens:200,timeoutMs:1000}),{code:'MODEL_OUTPUT_LIMIT'});
 assert.ok(!JSON.stringify(broker.listReceipts()).includes('private reasoning'));
 const count=calls.filter(call=>call.path==='/api/chat').length;tag.remote_model='changed-model';await assert.rejects(broker.generate({routeId:route.id,prompt:'changed mapping',maxTokens:100,timeoutMs:1000}),{code:'ROUTE_CHANGED'});assert.equal(calls.filter(call=>call.path==='/api/chat').length,count);
 tag.remote_model=route.remoteModel;routes['/api/chat']={model:'other-model',message:{content:'Wrong route'},done:true};await assert.rejects(broker.generate({routeId:route.id,prompt:'wrong response',maxTokens:100,timeoutMs:1000}),{code:'MODEL_ROUTE_MISMATCH'});await broker.close();
});
test('Ollama inventory separates empty residency from downloaded capacity and preserves unknown effort',async()=>{
 const p=fakePlatform(),calls=[];const broker=createModelBroker({platform:p,fetchImpl:fixtureFetch({'/api/tags':{models:[{name:'reasoning-name:latest',digest:'d1'}]},'/api/ps':{models:[]},'/api/show':{capabilities:['completion'],model_info:{'x.context_length':32768}}},calls)});
 const connection=broker.addConnection({family:'ollama',endpoint:'http://127.0.0.1:11434',label:'My Ollama'});
 assert.ok(connection?.id,'explicit connection is durably registered');
 const inventory=await broker.inventory(connection.id);assert.equal(inventory.models[0].loaded,false);assert.equal(inventory.models[0].maxContextLength,32768);assert.deepEqual(inventory.models[0].instances,[]);assert.equal(inventory.models[0].effort,null);assert.ok(calls.every(c=>!['/api/chat','/api/generate'].includes(c.path)));
 const reopened=createModelBroker({platform:p});assert.equal(reopened.listConnections()[0].endpoint,connection.endpoint);
});
test('LM Studio inventory retains every exact loaded instance with its actual context and native effort values',async()=>{
 const broker=createModelBroker({platform:fakePlatform(),fetchImpl:fixtureFetch({'/api/v1/models':{models:[{type:'llm',key:'same-key',max_context_length:32768,loaded_instances:[{id:'inst-a',config:{context_length:4096}},{id:'inst-b',config:{context_length:8192}}],capabilities:{reasoning:{allowed_options:['off','xhigh'],default:'xhigh'}}},{type:'embedding',key:'embed',loaded_instances:[]}]}})});
 const c=broker.addConnection({family:'lmstudio',endpoint:'http://127.0.0.1:1234',label:'LM'});assert.ok(c?.id);const inventory=await broker.inventory(c.id);assert.equal(inventory.models.length,2);assert.equal(inventory.models[1].generation,false);assert.deepEqual(inventory.models[0].instances.map(i=>[i.id,i.contextLength]),[['inst-a',4096],['inst-b',8192]]);assert.deepEqual(inventory.models[0].effort,{parameter:'reasoning',values:['off','xhigh'],default:'xhigh'});assert.equal(inventory.residencyGuarantee,'preflight-only');
});

function loadedFixture(calls=[],overrides={}){
 const routes={'/api/v1/models':{models:[{type:'llm',key:'disk-key',size_bytes:1024,max_context_length:32768,loaded_instances:[{id:'resident-instance',config:{context_length:8192}}],capabilities:{reasoning:{allowed_options:['off','xhigh'],default:'off'}}}]},'/api/v1/chat':{model_instance_id:'resident-instance',output:[{type:'message',content:'The answer is 42.'}],stats:{input_tokens:12,total_output_tokens:6}},...overrides};
 const platform=fakePlatform(),broker=createModelBroker({platform,hardwareProbe:testHardware,fetchImpl:fixtureFetch(routes,calls)});const c=broker.addConnection({family:'lmstudio',endpoint:'http://127.0.0.1:1234',label:'LM'});return {broker,platform,c,routes};
}
test('route freezes exact instance/context/effort and strict atomic mode rejects before inference',async()=>{
 const {broker,c}=loadedFixture();const route=await broker.freezeRoute({connectionId:c.id,modelId:'disk-key',instanceId:'resident-instance',effort:'xhigh'});
 assert.ok(route?.id,'selected route is durably frozen');assert.equal(route.contextLength,8192);assert.equal(route.effortParameter,'reasoning');assert.equal(route.effort,'xhigh');assert.ok(Object.isFrozen(route));
 await assert.rejects(broker.freezeRoute({connectionId:c.id,modelId:'disk-key',effort:'made-up'}),{code:'UNSUPPORTED_EFFORT'});
 await assert.rejects(broker.freezeRoute({connectionId:c.id,modelId:'disk-key',requireResidency:'atomic'}),{code:'RESIDENCY_GUARANTEE_UNAVAILABLE'});
});
test('generation uses exact native instance, bounded text payload and durable measured/unknown receipt',async()=>{
 const calls=[],{broker,c,platform}=loadedFixture(calls);const route=await broker.freezeRoute({connectionId:c.id,modelId:'disk-key',effort:'off'});assert.ok(route?.id);
 const result=await broker.generate({routeId:route.id,prompt:'What is 6 times 7?',maxTokens:64,timeoutMs:1000,evidenceIds:['E-retained']});assert.equal(result?.text,'The answer is 42.');
 const body=calls.find(c=>c.path==='/api/v1/chat').body;assert.deepEqual(body,{model:'resident-instance',input:'What is 6 times 7?',stream:false,store:false,integrations:[],temperature:0,max_output_tokens:64,reasoning:'off'});assert.equal(result.receipt.actual.instanceId,'resident-instance');assert.equal(result.receipt.actual.effort,null);assert.deepEqual(result.receipt.evidenceIds,['E-retained']);assert.equal(result.receipt.usage.inputTokens,12);assert.equal(result.receipt.usage.cacheTokens,null);assert.equal(platform.get('modelInvocation',result.receipt.id).status,'SUCCEEDED');
});
test('vanished resident route fails without generation or fallback and retains failed receipt',async()=>{
 const calls=[],{broker,c,routes,platform}=loadedFixture(calls);const route=await broker.freezeRoute({connectionId:c.id,modelId:'disk-key'});assert.ok(route?.id);routes['/api/v1/models'].models[0].loaded_instances=[];
 await assert.rejects(broker.generate({routeId:route.id,prompt:'hello',maxTokens:10,timeoutMs:1000}),{code:'RESIDENT_CHANGED'});assert.ok(calls.every(c=>c.path!=='/api/v1/chat'));const receipts=platform.all('modelInvocation');assert.equal(receipts.at(-1).status,'FAILED');assert.equal(receipts.at(-1).error.code,'RESIDENT_CHANGED');
});
test('equivalent native instance config key order does not invalidate a frozen route',async()=>{
 const {broker,c,routes}=loadedFixture();routes['/api/v1/models'].models[0].loaded_instances[0].config={context_length:8192,flash_attention:true};const route=await broker.freezeRoute({connectionId:c.id,modelId:'disk-key'});routes['/api/v1/models'].models[0].loaded_instances[0].config={flash_attention:true,context_length:8192};let result;try{result=await broker.generate({routeId:route.id,prompt:'hello',maxTokens:10,timeoutMs:1000});}catch{}
 assert.equal(result?.text,'The answer is 42.','same exact load settings remain usable after key reordering');
});
test('native adapter refuses malformed text instead of coercing objects into an answer',async()=>{
 const {broker,c}=loadedFixture([],{'/api/v1/chat':{model_instance_id:'resident-instance',output:[{type:'message',content:{secret:'cannot be prose'}}]}});const route=await broker.freezeRoute({connectionId:c.id,modelId:'disk-key'});
 await assert.rejects(broker.generate({routeId:route.id,prompt:'hello',maxTokens:10,timeoutMs:1000}),{code:'MODEL_PROTOCOL_ERROR'});
});
test('Ollama adapter refuses incomplete nonstreamed output and sends exact advertised boolean effort',async()=>{
 const calls=[];const p=fakePlatform();const broker=createModelBroker({platform:p,hardwareProbe:testHardware,fetchImpl:fixtureFetch({'/api/tags':{models:[{name:'q:latest',digest:'d'}]},'/api/ps':{models:[{name:'q:latest',digest:'d',context_length:4096}]},'/api/show':{capabilities:['completion'],thinking:{values:[true,false],default:true}},'/api/chat':{model:'q:latest',done:false,message:{content:'unfinished answer'}}},calls)});const c=broker.addConnection({family:'ollama',endpoint:'http://127.0.0.1:11434',label:'ollama'});const route=await broker.freezeRoute({connectionId:c.id,modelId:'q:latest',effort:false});
 await assert.rejects(broker.generate({routeId:route.id,prompt:'hello',maxTokens:16,timeoutMs:1000}),{code:'MODEL_INCOMPLETE_RESPONSE'});assert.equal(calls.at(-1).body.think,false);assert.equal(calls.at(-1).body.options.num_predict,16);assert.equal(calls.at(-1).body.options.num_ctx,undefined);assert.equal(calls.at(-1).body.keep_alive,undefined);
});
test('explicit LM Studio load/unload calls use documented native endpoints and cannot occur through inventory or freeze',async()=>{
 const calls=[],{broker,c,routes}=loadedFixture(calls);routes['/api/v1/models/load']={instance_id:'resident-instance',status:'loaded',load_config:{context_length:8192}};routes['/api/v1/models/unload']={instance_id:'resident-instance'};
 await broker.inventory(c.id);await broker.freezeRoute({connectionId:c.id,modelId:'disk-key'});assert.ok(calls.every(c=>!c.path.endsWith('/load')&&!c.path.endsWith('/unload')));
 const loaded=await broker.load({connectionId:c.id,modelId:'disk-key',contextLength:8192,runtimeOverheadBytes:1024,kvCacheBytes:1024});assert.equal(loaded?.action,'load');assert.deepEqual(calls.at(-1).body,{model:'disk-key',context_length:8192,echo_load_config:true});
 const unloaded=await broker.unload({connectionId:c.id,instanceId:'resident-instance'});assert.equal(unloaded?.action,'unload');assert.deepEqual(calls.at(-1).body,{instance_id:'resident-instance'});
});
test('explicit Ollama load/unload names exact model and keeps residency mutations out of generation',async()=>{
 const calls=[];const broker=createModelBroker({platform:fakePlatform(),hardwareProbe:testHardware,fetchImpl:fixtureFetch({'/api/tags':{models:[{name:'q:latest',size:1024}]},'/api/ps':{models:[]},'/api/show':{capabilities:['completion']},'/api/generate':{model:'q:latest',done:true}},calls)});const c=broker.addConnection({family:'ollama',endpoint:'http://127.0.0.1:11434',label:'O'});
 assert.equal((await broker.load({connectionId:c.id,modelId:'q:latest',contextLength:4096,runtimeOverheadBytes:1024,kvCacheBytes:1024}))?.action,'load');assert.deepEqual(calls.at(-1).body,{model:'q:latest',prompt:'',stream:false,options:{num_ctx:4096}});
 assert.equal((await broker.unload({connectionId:c.id,instanceId:'q:latest'}))?.action,'unload');assert.deepEqual(calls.at(-1).body,{model:'q:latest',prompt:'',stream:false,keep_alive:0});
});
test('explicit load with unknown memory allocation estimates is denied before any residency mutation',async()=>{
 const calls=[],{broker,c}=loadedFixture(calls,{'/api/v1/models/load':{instance_id:'resident-instance',status:'loaded'}});await assert.rejects(broker.load({connectionId:c.id,modelId:'disk-key'}),{code:'MODEL_LOAD_ADMISSION_DENIED'});assert.ok(calls.every(c=>!c.path.endsWith('/load')));
});
test('load preflight reports multiple exact resident instances as an explicit residency conflict',async()=>{
 const {broker,c,routes}=loadedFixture();routes['/api/v1/models'].models[0].loaded_instances.push({id:'second-instance',config:{context_length:4096}});
 let admission;try{admission=await broker.preflightLoad({connectionId:c.id,modelId:'disk-key',runtimeOverheadBytes:1024,kvCacheBytes:1024});}catch{}
 assert.equal(admission?.allowed,false,'conflicting instances yield an inspectable denial receipt');assert.equal(admission.decision,'explicit_swap_required');
});
test('broker close cancels its active generation and prevents a late provider answer being successful',async()=>{
 let entered,release,aborts=0;const started=new Promise(r=>entered=r),held=new Promise(r=>release=r);const base=loadedFixture();
 const broker=createModelBroker({platform:base.platform,scheduler:{async run(args,worker){return {result:await worker({signal:args.signal,receipt:{}}),receipt:{}};}},fetchImpl:async(url,opts)=>{if(new URL(url).pathname==='/api/v1/chat'){entered();opts.signal.addEventListener('abort',()=>aborts++,{once:true});await held;return new Response(JSON.stringify({model_instance_id:'resident-instance',output:[{type:'message',content:'too late'}]}));}return new Response(JSON.stringify(base.routes['/api/v1/models']));}});
 const route=await broker.freezeRoute({connectionId:base.c.id,modelId:'disk-key'});const call=broker.generate({routeId:route.id,prompt:'hello',maxTokens:10,timeoutMs:1000});const rejected=assert.rejects(call,{code:'ABORTED'});await started;const closing=broker.close();release();await closing;await rejected;assert.equal(aborts,1);assert.equal(broker.listReceipts().at(-1).status,'ABORTED');
});
