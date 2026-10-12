import { test } from 'node:test';import assert from 'node:assert/strict';import {mkdtempSync,rmSync}from'node:fs';import{tmpdir}from'node:os';import{join,resolve}from'node:path';import{Platform}from'../packages/platform/index.mjs';import{createEvidenceStore}from'../packages/evidence/index.ts';import{createResearchService}from'../packages/research/index.ts';
async function fixture(discoveryFactory,fn){const dir=mkdtempSync(join(tmpdir(),'siftwing-outcomes-'));const platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});const evidence=createEvidenceStore(dir);const service=createResearchService({platform,evidenceStore:evidence,discovery:discoveryFactory(evidence)});try{await fn(service);}finally{await service.close();await platform.close();evidence.close();rmSync(dir,{recursive:true});}}
const wait=async(service,id)=>{for(let i=0;i<400;i++){if(!['READY','RUNNING'].includes(service.get(id).status))return service.result(id);await new Promise(r=>setTimeout(r,5));}throw Error('timeout');};
test('seed source evidence is retained but failed discovery prevents COMPLETE and preserves engine receipts',async()=>fixture(evidence=>({async search(){return{ok:false,code:'ALL_ENGINES_FAILED',engineOutcomes:[{engine:'fixture',kind:'error',error:'provider unavailable'}],coverage:{enginesFailed:['fixture']},items:[]};},async fetch({url},{runId}){const e=evidence.acquire({sourceUrl:url,bytes:Buffer.from('widget battery capacity 80 Wh'),text:'widget battery capacity 80 Wh',runId,completeness:'full'});return{ok:true,evidenceId:e.id};}}),async service=>{const run=service.create({question:'widget battery capacity',requirements:['widget battery capacity'],seedUrls:['https://example.org/report'],maxSearches:1,maxFetches:1});const packet=await wait(service,run.id);assert.equal(packet.evidenceIds.length,1,'seed URLs must actually be acquired');assert.equal(packet.outcome,'PARTIAL');assert.ok(packet.searchReceipts.some(r=>r.engineOutcomes[0].kind==='error'));assert.equal(packet.sources[0].sourceCompleteness,'full');assert.equal(packet.semanticSupportVerified,false);}));
test('partial source matching all requirements remains PARTIAL',async()=>fixture(evidence=>({async search(){return{ok:true,evidenceId:'Q1',items:[{citationId:'S1',title:'widget battery capacity',url:'https://example.org/report',snippet:'widget battery capacity',rank:1,rrf:1,engines:['fixture']}]};},async fetch({url},{runId}){const e=evidence.acquire({sourceUrl:url,bytes:Buffer.from('widget battery capacity 80 Wh'),text:'widget battery capacity 80 Wh',runId,completeness:'partial'});return{ok:true,evidenceId:e.id};}}),async service=>{const run=service.create({question:'widget battery capacity',requirements:['widget battery capacity'],maxSearches:1,maxFetches:1});assert.equal((await wait(service,run.id)).outcome,'PARTIAL');}));
test('repeated failing discovery does not evade the physical search-call budget',async()=>{
 let calls=0;
 await fixture(()=>({async search(){calls++;return{ok:false,code:'PROVIDER_UNAVAILABLE',message:'offline',items:[]};}}),async service=>{const run=service.create({question:'widget battery capacity',requirements:['widget battery capacity'],maxSearches:4,maxFetches:2,deadlineMs:100});await wait(service,run.id);assert.ok(calls<=4,`physical searches ${calls} exceeded configured budget`);});
});

test('explicit seed source is acquired before ranked alternatives consume the fetch budget', async () => {
 const fetched=[];
 await fixture(evidence=>({
  async search(){return{ok:true,items:[{citationId:'S1',title:'widget battery capacity widget battery capacity',url:'https://example.org/alternative',snippet:'widget battery capacity specifications report',rank:1,rrf:20,engines:['fixture']}]};},
  async fetch({url},{runId}){fetched.push(url);const text='widget battery capacity 80 Wh';const e=evidence.acquire({sourceUrl:url,bytes:Buffer.from(text),text,runId});return{ok:true,evidenceId:e.id};}
 }),async service=>{
  const run=service.create({question:'widget battery capacity',requirements:['widget battery capacity'],seedUrls:['https://example.org/requested'],maxSearches:1,maxFetches:1});
  const packet=await wait(service,run.id);
  assert.deepEqual(fetched,['https://example.org/requested'],'operator source selection takes acquisition priority');
  assert.equal(packet.sources[0].sourceUrl,'https://example.org/requested');
 });
});
