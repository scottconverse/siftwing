import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawn} from 'node:child_process';
import {Platform} from '../packages/platform/index.mjs';
import {createHttpService} from '../apps/server.mjs';
import {createModelBroker} from '../packages/broker/index.ts';
import {runJsonlWorker} from '../packages/subscriptions/worker.ts';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const token='subscription-transport-fixture-token-long-enough';
const cliFamilies=['claude-cli','codex-cli','gemini-cli'];
async function setup(t){
 const dataDir=mkdtempSync(join(tmpdir(),'siftwing-subscription-transport-'));
 const platform=new Platform({dataDir}),registrations=[];
 const broker={addConnection(args){registrations.push(args);return {id:'fixture_connection',...args,kind:'subscription-cli',readiness:{generationVerified:false,authVerified:false}};}};
 const service=await createHttpService({platform,token,broker});
 t.after(async()=>{await service.close();await platform.close();rmSync(dataDir,{recursive:true});});
 const op=async(args,credential=token)=>{const r=await fetch(service.url+'/v1/tools/model_connection_create',{method:'POST',headers:{authorization:'Bearer '+credential,'content-type':'application/json'},body:JSON.stringify(args)});return {status:r.status,body:await r.json()};};
 return {service,registrations,op};
}
test('HTTP accepts explicit subscription executable registration and rejects API fields before the broker boundary',async t=>{
 const f=await setup(t);
 for(const family of cliFamilies){const args={family,label:'Fixture only',executablePath:process.execPath,queueResourceId:'fixture-cli'};const r=await f.op(args);assert.equal(r.status,200,JSON.stringify(r.body));assert.deepEqual(f.registrations.at(-1),args);assert.equal(r.body.data.readiness.generationVerified,false);}
 const base={family:'claude-cli',label:'Fixture only',executablePath:process.execPath};
 const before=f.registrations.length;
 for(const patch of [{executablePath:undefined},{executablePath:''},{executablePath:'C:/'+ 'x'.repeat(2000)},{endpoint:'https://api.anthropic.com'},{secretRef:'FORGED_REF'},{gpuId:'local-gpu'},{autoDiscover:true}])assert.equal((await f.op({...base,...patch})).status,400);
 assert.equal((await f.op(base,'wrong')).status,401);
 assert.equal((await f.op({family:'openai',label:'Missing origin',secretRef:'FIXTURE_REF'})).status,400);
 assert.equal((await f.op({family:'lmstudio',label:'Forged executable',endpoint:'http://127.0.0.1:1234',executablePath:process.execPath})).status,400);
 assert.equal(f.registrations.length,before);
});
test('real MCP advertises distinct CLI families and sends the exact executable registration through the shared schema',async t=>{
 const f=await setup(t),client=new Client({name:'subscription-transport-fixture',version:'1'});
 await client.connect(new StreamableHTTPClientTransport(new URL(f.service.url+'/mcp/stream'),{requestInit:{headers:{authorization:'Bearer '+token}}}));t.after(()=>client.close());
 const registration=(await client.listTools()).tools.find(v=>v.name==='siftwing_model_connection_create');
 for(const family of cliFamilies)assert.ok(registration.inputSchema.properties.family.enum.includes(family));
 assert.equal(registration.inputSchema.properties.executablePath.minLength,1);
 const args={family:'claude-cli',label:'Fixture MCP',executablePath:process.execPath};
 const r=await client.callTool({name:'siftwing_model_connection_create',arguments:args});assert.equal(r.isError,false,JSON.stringify(r));assert.deepEqual(f.registrations,[args]);
 const invalid=await client.callTool({name:'siftwing_model_connection_create',arguments:{...args,secretRef:'FORGED_REF'}});assert.equal(invalid.isError,true);assert.equal(f.registrations.length,1);
});
test('CLI canonical model registration preserves the explicit CLI family and executable without discovery',async t=>{
 const f=await setup(t),args={family:'gemini-cli',label:'Fixture CLI',executablePath:process.execPath};
 const child=spawn(process.execPath,['apps/cli.mjs','model_connection_create',JSON.stringify(args)],{env:{...process.env,SIFTWING_URL:f.service.url,SIFTWING_TOKEN:token},windowsHide:true});let out='',err='';child.stdout.on('data',v=>out+=v);child.stderr.on('data',v=>err+=v);
 const code=await new Promise(resolve=>child.once('close',resolve));assert.equal(code,0,err);assert.equal(JSON.parse(out).data.family,'gemini-cli');assert.deepEqual(f.registrations,[args]);
});

test('HTTP MCP and CLI use the real broker and bounded owned worker with durable subscription receipts',async t=>{
 const dataDir=mkdtempSync(join(tmpdir(),'siftwing-subscription-parity-')),script=join(dataDir,'fixture-provider.mjs');
 writeFileSync(script,"process.stdin.resume();process.stdin.on('end',()=>{console.log(JSON.stringify({type:'system',subtype:'init',model:'fixture-runtime-model',tools:[]}));console.log(JSON.stringify({type:'result',subtype:'success',is_error:false,result:'Owned worker fixture answer',usage:{input_tokens:3,output_tokens:2}}));});");
 const platform=new Platform({dataDir});let launches=0;
 const broker=createModelBroker({platform,fetchImpl:()=>{throw Error('Must not call a provider API');},hardwareProbe:()=>{throw Error('Must not probe local model hardware');},subscriptionWorker:request=>{launches++;return runJsonlWorker({...request,executable:process.execPath,argv:[script,...request.argv]});}});
 const service=await createHttpService({platform,token,broker});
 t.after(async()=>{await service.close();await broker.close();await platform.close();rmSync(dataDir,{recursive:true});});
 const op=async(name,args)=>{const r=await fetch(service.url+'/v1/tools/'+name,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(args)}),body=await r.json();assert.equal(r.status,200,JSON.stringify(body));return body.data;};
 const connection=await op('model_connection_create',{family:'claude-cli',label:'Owned fixture only',executablePath:process.execPath});
 const inventory=await op('model_inventory',{connectionId:connection.id});assert.deepEqual(inventory.models,[]);assert.equal(inventory.readiness.authVerified,false);assert.equal(launches,0);
 const route=await op('model_route_create',{connectionId:connection.id,modelId:'claude-fixture-exact'});
 const args={routeId:route.id,prompt:'Fixture only',maxTokens:8,timeoutMs:2000};
 const verify=output=>{assert.equal(output.text,'Owned worker fixture answer');assert.equal(output.receipt.status,'SUCCEEDED');assert.equal(output.receipt.requested.modelId,'claude-fixture-exact');assert.equal(output.receipt.actual.modelId,'fixture-runtime-model');assert.equal(output.receipt.actual.effort,null);assert.equal(output.receipt.limits.maxTokens.providerEnforced,false);assert.equal(output.receipt.worker.physicalSettlement,true);assert.equal(broker.getReceipt(output.receipt.id).status,'SUCCEEDED');};
 verify(await op('model_generate',args));
 const client=new Client({name:'subscription-parity-fixture',version:'1'});await client.connect(new StreamableHTTPClientTransport(new URL(service.url+'/mcp/stream'),{requestInit:{headers:{authorization:'Bearer '+token}}}));t.after(()=>client.close());
 const mcp=await client.callTool({name:'siftwing_model_generate',arguments:args});assert.equal(mcp.isError,false,JSON.stringify(mcp));verify(mcp.structuredContent.data);
 const child=spawn(process.execPath,['apps/cli.mjs','model_generate',JSON.stringify(args)],{env:{...process.env,SIFTWING_URL:service.url,SIFTWING_TOKEN:token},windowsHide:true});let out='',err='';child.stdout.on('data',v=>out+=v);child.stderr.on('data',v=>err+=v);assert.equal(await new Promise(resolve=>child.once('close',resolve)),0,err);verify(JSON.parse(out).data);
 assert.equal(launches,3);assert.equal(broker.listReceipts().length,3);
});
