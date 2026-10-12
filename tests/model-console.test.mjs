import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
function setup(inventory,handlers={}) {
  const elements=new Map(),requests=[];
  const element=id=>{if(!elements.has(id))elements.set(id,{id,value:id==='modelConnections'?'connection_1':id==='token'?'fixture-token':'',textContent:'',children:[],dataset:{},disabled:false,handlers:{},append(...items){this.children.push(...items);},replaceChildren(...items){this.children=items;this.value=items[0]?.value??'';},addEventListener(name,handler){this.handlers[name]=handler;},async click(){await this.handlers.click?.({preventDefault(){}});},dispatch(name){return this.handlers[name]?.();}});return elements.get(id);};
  const context=vm.createContext({document:{getElementById:element,createElement:tag=>({tag,value:'',textContent:'',children:[],append(...items){this.children.push(...items);}})},setInterval(){},fetch:async(url,options)=>{const args=JSON.parse(options.body);requests.push({name:url.split('/').at(-1),args});const name=url.split('/').at(-1);let data;if(handlers[name])data=await handlers[name](args);else if(name==='model_inventory')data=typeof inventory==='function'?await inventory(args):inventory;else if(name==='model_connections_list')data=[{id:'connection_1',family:'lmstudio',label:'Fixture server',endpoint:'http://127.0.0.1:9999'}];else if(name==='model_route_create')data={id:'route_1',...args,contextLength:inventory.models?.find(model=>model.id===args.modelId)?.instances.find(instance=>instance.id===args.instanceId)?.contextLength??32768,residencyGuarantee:'preflight-only'};else if(name==='model_generate')data={text:'fixture response',receipt:{id:'receipt_1',status:'SUCCEEDED',requested:{modelId:'fixture',contextLength:32768,effort:'native'},actual:{modelId:null,contextLength:null,effort:null}}};else if(name==='model_connection_create')data={id:'connection_1',...args};else if(name==='model_receipts_list')data=[];else data={};return{ok:true,json:async()=>({data})};}});
  vm.runInContext(readFileSync('apps/console.js','utf8')+'\n'+readFileSync('apps/model-console.js','utf8')+'\nconnected=true;',context);
  return{context,element,requests,run:code=>vm.runInContext(code,context)};
}
const catalog=()=>({connectionId:'connection_1',checkedAt:'2026-10-11T00:00:00Z',residencyGuarantee:'preflight-only',models:[{id:'unloaded',label:'Downloaded only',generation:true,instances:[],loaded:false,effort:null},{id:'loaded',label:'Loaded generation',generation:true,loaded:true,instances:[{id:'instance-a',contextLength:32768},{id:'instance-b',contextLength:8192}],effort:{parameter:'reasoning',values:['off','native-high'],default:'off'}}]});
test('model picker renders downloaded versus exact resident instances/context and only advertised effort values',async()=>{
  const fixture=setup(catalog());await fixture.run('refreshModelInventory()');
  assert.equal(fixture.element('modelChoices').children.length,2);assert.match(fixture.element('modelInventorySummary').textContent,/Downloaded.*2.*resident.*2/i);
  fixture.element('modelChoices').value='loaded';await fixture.run('selectModel()');
  assert.match(fixture.element('modelInstances').children[0].textContent,/instance-a.*32768/);assert.match(fixture.element('modelInstances').children[1].textContent,/instance-b.*8192/);
  assert.deepEqual(fixture.element('modelEffort').children.map(option=>option.value),['__provider_default__','"off"','"native-high"']);
  assert.equal(fixture.element('modelFreeze').disabled,false);assert.equal(fixture.requests.filter(request=>request.name==='model_generate').length,0);
});
test('unloaded, non-generation and unknown loaded context cannot freeze; boolean effort stays native boolean',async()=>{
  const inventory={...catalog(),models:[{id:'unknown',generation:true,instances:[{id:'missing-context',contextLength:null}],effort:null},{id:'embedding',generation:false,instances:[{id:'embed',contextLength:500}]},{id:'downloaded',generation:true,instances:[]},{id:'boolean',generation:true,instances:[{id:'resident-bool',contextLength:4096}],effort:{parameter:'think',values:[true,false],default:false}}]};
  const fixture=setup(inventory);await fixture.run('refreshModelInventory()');
  assert.match(fixture.element('modelStatus').textContent,/unknown/);assert.equal(fixture.element('modelFreeze').disabled,true);assert.equal(fixture.element('modelEffort').disabled,true);
  for(const id of ['embedding','downloaded']){fixture.element('modelChoices').value=id;fixture.run('selectModel()');await fixture.element('modelFreeze').click();assert.equal(fixture.element('modelFreeze').disabled,true);}
  assert.equal(fixture.requests.filter(request=>request.name==='model_route_create').length,0);
  fixture.element('modelChoices').value='boolean';fixture.run('selectModel()');fixture.element('modelEffort').value='false';await fixture.element('modelFreeze').click();
  const request=fixture.requests.find(request=>request.name==='model_route_create');assert.equal(request.args.effort,false);assert.equal(typeof request.args.effort,'boolean');assert.equal(request.args.instanceId,'resident-bool');assert.equal(request.args.requireResidency,'preflight-only');
});
test('frozen-route generation is explicit and receipts keep requested settings apart from unknown actual attributes',async()=>{
  const fixture=setup(catalog());await fixture.run('refreshModelInventory()');fixture.element('modelChoices').value='loaded';fixture.run('selectModel()');await fixture.element('modelFreeze').click();
  assert.equal(fixture.requests.some(request=>request.name==='model_generate'),false);fixture.element('modelPrompt').value='Fixture only';fixture.element('modelMaxTokens').value='64';await fixture.element('modelGenerate').click();
  assert.match(fixture.element('modelText').textContent,/fixture response/);assert.match(fixture.element('modelStatus').textContent,/actual context unknown.*actual effort unknown/);assert.equal(JSON.parse(fixture.element('modelInvocationReceipt').textContent).requested.contextLength,32768);
  fixture.element('modelInstances').value='instance-b';fixture.element('modelInstances').dispatch('change');assert.equal(fixture.element('modelGenerate').disabled,true);
  await fixture.element('modelGenerate').click();assert.equal(fixture.requests.filter(request=>request.name==='model_generate').length,1);
});
test('connection registration submits only explicit origin/family/label and secret reference, and never probes or loads',async()=>{
  const fixture=setup(catalog());fixture.element('modelFamily').value='ollama';fixture.element('modelEndpoint').value='http://127.0.0.1:11434';fixture.element('modelLabel').value='My provider';fixture.element('modelSecretRef').value='OLLAMA_TOKEN';await fixture.element('modelRegister').click();
  assert.deepEqual(fixture.requests[0].args,{family:'ollama',endpoint:'http://127.0.0.1:11434',label:'My provider',secretRef:'OLLAMA_TOKEN'});assert.deepEqual(fixture.requests.map(request=>request.name),['model_connection_create','model_connections_list']);
  fixture.element('modelSecretRef').value='Bearer actual value';await fixture.element('modelRegister').click();assert.equal(fixture.requests.length,2);
});
test('late frozen route cannot reactivate generation after the operator changes the selected instance',async()=>{
  let release;const fixture=setup(catalog(),{model_route_create:args=>new Promise(resolve=>{release=()=>resolve({id:'route_1',...args,contextLength:32768});})});
  await fixture.run('refreshModelInventory()');fixture.element('modelChoices').value='loaded';fixture.run('selectModel()');const freezing=fixture.element('modelFreeze').click();await new Promise(resolve=>setImmediate(resolve));
  fixture.element('modelInstances').value='instance-b';fixture.element('modelInstances').dispatch('change');release();await freezing;
  assert.equal(fixture.element('modelGenerate').disabled,true);assert.match(fixture.element('modelStatus').textContent,/selection changed/i);
});
test('explicit unloaded flag and failed inventory keep freeze unavailable instead of trusting stale instances',async()=>{
  let fail=false;const inventory={...catalog(),models:[{id:'stale',loaded:false,generation:true,instances:[{id:'stale-instance',contextLength:4096}]}]};
  const fixture=setup(async()=>{if(fail)throw new Error('Fixture provider unavailable');return inventory;});await fixture.run('refreshModelInventory()');
  assert.equal(fixture.element('modelFreeze').disabled,true);assert.match(fixture.element('modelStatus').textContent,/not resident/i);
  fail=true;await assert.rejects(fixture.run('refreshModelInventory()'),/Fixture provider unavailable/);assert.equal(fixture.element('modelFreeze').disabled,true);assert.equal(fixture.element('modelGenerate').disabled,true);assert.match(fixture.element('modelStatus').textContent,/Inventory failed/);
});
