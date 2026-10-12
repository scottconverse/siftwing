import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
const available=existsSync(new URL('./index.mjs',import.meta.url));
const mod=available?await import('./index.mjs'):{};
test('DSH opt-in picker preserves exact frozen route and blocks tool-enabled dispatch while registration preserves siblings',async()=>{
 const route={id:'route_fixture',modelId:'exact-native-id',family:'openai-compatible',kind:'gateway',effort:null,contextLength:null};let calls=[];
 const Adapter=mod.SiftwingAdapter??class{async listModels(){return []}};
 const adapter=new Adapter({frozenRouteIds:['route_fixture'],call:async(name,args)=>{calls.push({name,args});if(name==='model_route_get')return route;return {text:'bounded text',receipt:{id:'receipt_fixture'}};}});
 const models=await adapter.listModels('siftwing');assert.equal(models[0]?.id,'route_fixture','Picker must use immutable frozen route ID rather than invent a model alias');
 assert.equal(models[0].context,undefined);assert.equal(models[0].reasoning,undefined);assert.match(models[0].description,/text-only/i);
 const prepared=await adapter.prepareCall('siftwing','route_fixture');await assert.rejects(async()=>{for await(const event of prepared.stream({tools:[{name:'host_tool'}],messages:[],maxTokens:12})){}},/tools/i);assert.equal(calls.filter(c=>c.name==='model_generate').length,0);
 const events=[];for await(const e of prepared.stream({tools:[],messages:[{role:'user',content:[{type:'text',text:'Fixture prompt'}]}],maxTokens:12}))events.push(e);assert.equal(events.find(e=>e.type==='text-delta').text,'bounded text');assert.equal(calls.at(-1).args.routeId,'route_fixture');
 const entry=mod.buildRegistration({nodePath:'C:/node/node.exe',repoPath:'C:/Siftwing',dataDir:'C:/private/data',url:'http://127.0.0.1:4312',frozenRouteIds:['route_fixture']});assert.equal(entry.insert[0].config.serverName,'siftwing');assert.equal(entry.insert[0].config.env.SIFTWING_DATA_DIR,'C:/private/data');assert.equal('SIFTWING_TOKEN'in entry.insert[0].config.env,false);
 const original='- id: existing\n  disabled: !!js process.platform === "win32"\n';const staged=mod.appendRegistration(original,entry);assert.equal(staged.slice(0,original.length),original);assert.match(staged,/mcp-siftwing/);assert.throws(()=>mod.appendRegistration(staged,entry),/already/);
});
