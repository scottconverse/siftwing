import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Platform } from '../packages/platform/index.mjs';
import { createEvidenceStore } from '../packages/evidence/index.ts';
import { withResearchStore } from '../packages/research/store.ts';
import { createResearchRun, markRequirement } from '../packages/research/research-state.ts';
import { deepResearch } from '../packages/research/collect.ts';
import { createResearchService } from '../packages/research/index.ts';
test('research collector does not fetch when all remaining fetch budget is reserved for another requirement', async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-research-budget-'));const platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});const evidenceStore=createEvidenceStore(dir);let calls=0;
 try{await withResearchStore({platform,evidenceStore},async()=>{
  const ledger=createResearchRun({question:'widget battery and screen',requirements:['widget battery','screen resolution'],maxSearches:1,maxFetches:1});
  ledger.tracks[0].fetchReservation=0;ledger.tracks[1].fetchReservation=1;
  const run=platform.getRun(ledger.id);platform.save('run',{...run,research:ledger});
  await deepResearch({runId:ledger.id},false,{search:async()=>({ok:true,evidenceId:'Q1',items:[{citationId:'S1',title:'widget battery',url:'https://example.org/widget',snippet:'widget battery',rrf:1,rank:1,engines:['fixture']}]}),fetch:async()=>{calls++;return {ok:false,code:'UNEXPECTED_FETCH',message:'reserved budget'};}});
  assert.equal(calls,0,'zero fetch allowance must cause no acquisition');
 });}finally{await platform.close();evidenceStore.close();rmSync(dir,{recursive:true});}
});
test('unexpected restart conservatively expires elapsed deadline without new network work',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-research-expired-'));const platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});const evidenceStore=createEvidenceStore(dir);let calls=0;
 const state=withResearchStore({platform,evidenceStore},()=>createResearchRun({question:'widget capacity',requirements:['widget capacity']}));
 platform.save('run',{...platform.getRun(state.id),question:'widget capacity',status:'RUNNING',remainingMs:10,activeBudgetStartedAt:new Date(Date.now()-1000).toISOString()});
 const service=createResearchService({platform,evidenceStore,discovery:{async search(){calls++;return{ok:false,code:'NO_RESULTS',items:[]};}}});
 try{await new Promise(r=>setTimeout(r,20));assert.equal(calls,0,'expired work must not dispatch a new search');assert.equal(service.get(state.id).status,'TIMED-OUT');}finally{await service.close();await platform.close();evidenceStore.close();rmSync(dir,{recursive:true});}
});
test('research refuses requirement support referencing absent retained evidence',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-research-ref-'));const platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});const evidenceStore=createEvidenceStore(dir);
 try{withResearchStore({platform,evidenceStore},()=>{const state=createResearchRun({question:'battery capacity',requirements:['battery capacity']});assert.throws(()=>markRequirement(state.id,'battery capacity','satisfied',['invented-id']),/INVALID_RESEARCH_EVIDENCE/);});}finally{await platform.close();evidenceStore.close();rmSync(dir,{recursive:true});}
});


test('queued candidates drain through persisted search closure',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-research-queue-'));const platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});const evidenceStore=createEvidenceStore(dir);
 const source={citationId:'S3',title:'alpha beta useful guide',url:'https://example.org/useful',snippet:'alpha beta guide',rrf:1,rank:1,engines:['fixture']};
 const acquire=url=>{const text=url.endsWith('/useful')?'alpha beta useful guide evidence':'alpha beta unrelated preview';const row=evidenceStore.acquire({sourceUrl:url,bytes:Buffer.from(text),text,completeness:'full'});return{ok:true,evidenceId:row.id,citationId:row.id,url,title:url.endsWith('/useful')?'alpha beta useful guide':'alpha beta unrelated preview',text,contentHash:row.textHash,warnings:[]};};
 const queue=(run)=>{const existing=platform.getRun(run.id);platform.save('run',{...existing,research:{...existing.research,searchesUsed:1,stopRecommended:true,stopReason:'search_budget_exhausted',collectorCheckpoint:{attempts:{},pendingAnchorQueries:[],documentEdges:[],remainingCandidates:[{query:'alpha beta useful guide',trackId:run.tracks[0].id,items:[source]}]}}});};
 const calls={search:0,fetch:0};
 try{await withResearchStore({platform,evidenceStore},async()=>{
  const run=createResearchRun({question:'alpha beta useful guide',requirements:['alpha beta useful guide'],maxSearches:1,maxFetches:2});queue(run);const fetched=[];const packet=await deepResearch({runId:run.id},false,{search:async()=>{calls.search++;throw Error('search budget closed');},fetch:async(url)=>{calls.fetch++;fetched.push(url);return acquire(url);}});
  assert.deepEqual(fetched,['https://example.org/useful'],'only the queued useful candidate is acquired');assert.equal(calls.search,0);assert.equal(packet.budget.searchesUsed,1);assert.equal(packet.budget.fetchesUsed,1);assert.equal(packet.sources[0].title,'alpha beta useful guide');
 });
 }finally{await platform.close();evidenceStore.close();rmSync(dir,{recursive:true});}
});

test('a redirected planned URL is not downloaded again when the next search returns its original address',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-research-redirect-')),platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')}),evidenceStore=createEvidenceStore(dir),fetched=[];
 const original='https://example.gov/lookup?id=123',final='https://example.gov/current?id=123',other='https://example.gov/other';let searches=0;
 const service=createResearchService({platform,evidenceStore,discovery:{async search(){searches++;return {ok:true,items:[{url:original,title:'Alpha beta renewal original facts',snippet:'Alpha beta renewal original facts',rrf:1,engines:['fixture']},...(searches>1?[{url:other,title:'Alpha beta renewal original facts',snippet:'Alpha beta renewal original facts',rrf:1,engines:['fixture']}]:[])]};},async fetch({url},{runId}){fetched.push(url);const text='Preview only. No substantive findings.';const row=evidenceStore.acquire({sourceUrl:url,finalUrl:url===original?final:url,bytes:Buffer.from(text),text,runId});return {ok:true,evidenceId:row.id};}}});
 try{const run=service.create({question:'Alpha beta renewal original facts',requirements:['Alpha beta renewal original facts'],executionPlan:{searches:['alpha beta renewal original','alpha beta original facts'],urls:[original]},maxSearches:2,maxFetches:2});const until=Date.now()+5000;while(service.get(run.id).status==='RUNNING'){if(Date.now()>until)throw Error('redirect fixture did not settle');await new Promise(r=>setTimeout(r,10));}assert.deepEqual(fetched,[original,other]);assert.equal(service.result(run.id).budget.fetchesUsed,2);assert.ok(service.result(run.id).sources.some(s=>s.sourceUrl===original&&s.finalUrl===final));}finally{await service.close();await platform.close();evidenceStore.close();rmSync(dir,{recursive:true});}
});
