import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

test('opening a matched retained source requests its original passage offset', async () => {
  const elements = new Map();
  const requests = [];
  const source = 'Document preface. '.repeat(2000) + 'The juniper vote was recorded here.';
  const element = id => {
    if (!elements.has(id)) elements.set(id, { value: id === 'token' ? 'test-only' : '', dataset: {}, addEventListener(event, handler) { this.handler = handler; }, click() { this.handler?.({ preventDefault() {} }); }, scrollIntoView() {}, textContent: '', disabled: false });
    return elements.get(id);
  };
  const context = { document: { getElementById: element }, setInterval() {}, setTimeout,
    fetch: async (url, options) => {
      const args = JSON.parse(options.body); requests.push({ url, args });
      const start = args.offset ?? 0;
      return { ok: true, json: async () => ({ data: { evidenceId: args.evidenceId, start, end: start + 2000, text: source.slice(start, start + 2000) } }) };
    },
  };
  const scripts = readFileSync('apps/console.js', 'utf8') + '\n' + readFileSync('apps/research-console.js', 'utf8');
  runInNewContext(scripts, context);
  await runInNewContext(`inspectEvidence('Eretained', ${source.indexOf('juniper') - 10})`, context);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(requests[0].args.offset, source.indexOf('juniper') - 10, 'matched passage inspection must not reset to document prefix');
  assert.match(element('evidenceOutput').textContent, /juniper/);
});

test('console consumes fragment token, clears address, and offers only related completed PDF jobs',async()=>{
  const elements=new Map(),requests=[];
  const element=id=>{if(!elements.has(id))elements.set(id,{value:'',dataset:{},style:{},children:[],addEventListener(event,handler){this.handler=handler;},replaceChildren(...children){this.children=children;},append(...children){this.children.push(...children);},textContent:'',disabled:false});return elements.get(id);};
  const document={getElementById:element,createElement:tag=>({...element(`new-${Math.random()}`),tagName:tag.toUpperCase(),dataset:{}}),createTextNode:text=>({textContent:text})};
  const jobs=[{id:'text-job',status:'SUCCEEDED',outcome:'COMPLETE',evidenceId:'PDF1',input:{ocr:false}},{id:'ocr-job',status:'SUCCEEDED',outcome:'PARTIAL',evidenceId:'PDF1',input:{ocr:true}},{id:'other-job',status:'SUCCEEDED',outcome:'COMPLETE',evidenceId:'PDF2',input:{ocr:false}},{id:'running-job',status:'RUNNING',evidenceId:'PDF1',input:{ocr:false}}];
  const context={document,location:{hash:'#token=fixture%2Dtoken',pathname:'/',search:''},history:{replaceState(...args){requests.push(args);}},setInterval(){},setTimeout,
    fetch:async(url,options)=>({ok:true,json:async()=>({data:url.endsWith('/document_list')?jobs:{}})})};
  runInNewContext(readFileSync('apps/console.js','utf8')+'\n'+readFileSync('apps/research-console.js','utf8'),context);
  assert.equal(element('token').value,'fixture-token');assert.equal(requests[0][2],'/');
  await runInNewContext("researchPacket={evidenceIds:['PDF1']}; refreshM4Documents()",context);
  const offered=runInNewContext('[...m4DocumentChoices]',context);
  assert.deepEqual(Array.from(offered,([id,checked])=>[id,checked]),[['text-job',true],['ocr-job',false]]);
  assert.equal(JSON.stringify(runInNewContext("m4SynthesisArgs('run-1',[],'route-1')",context)),'{"researchRunId":"run-1","routeId":"route-1"}');
  assert.equal(JSON.stringify(runInNewContext("m4SynthesisArgs('run-1',['text-job'],'route-1')",context)),'{"researchRunId":"run-1","routeId":"route-1","documentRunIds":["text-job"],"maxCharsPerSource":12000}');
});
