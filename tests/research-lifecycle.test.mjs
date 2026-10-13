import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Platform } from '../packages/platform/index.mjs';
import { createEvidenceStore } from '../packages/evidence/index.ts';
import { createResearchService } from '../packages/research/index.ts';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function waitFor(fn){for(let i=0;i<300;i++){const result=fn();if(result)return result;await delay(10);}throw Error('wait expired');}
test('research resumes after shutdown with prior acquired evidence and physical pause/cancel',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-research-life-'));const evidence=createEvidenceStore(dir);
 let platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});let blocked=true;let entering=0;let aborted=0;const fetched=[];
 const discovery={async search(){return {ok:true,evidenceId:'Q1',items:['a','b'].map((key,index)=>({citationId:key,title:'widget battery screen resolution evidence',snippet:'widget battery screen resolution',url:`https://example.org/${key}`,rrf:1,rank:index+1,engines:['fixture']}))};},async fetch(args,{signal,runId}){if(args.url.endsWith('/b')&&blocked){entering++;await new Promise((resolve,reject)=>{signal.addEventListener('abort',()=>{aborted++;reject(signal.reason);},{once:true});});}signal.throwIfAborted();fetched.push(args.url);const text=args.url.endsWith('/a')?'The widget battery capacity is 80 Wh.':'The screen resolution is 1920 by 1080.';const e=evidence.acquire({sourceUrl:args.url,bytes:Buffer.from(text),text,runId});return {ok:true,evidenceId:e.id,url:args.url,title:'Report',text,warnings:[]};}};
 let service=createResearchService({platform,discovery,evidenceStore:evidence});
 try{
  const run=service.create({question:'widget battery and screen resolution',requirements:['widget battery capacity','screen resolution'],maxSearches:6,maxFetches:6});
  await waitFor(()=>entering===1);await service.pause(run.id);assert.equal(aborted,1);assert.equal(service.get(run.id).status,'PAUSED');assert.equal(service.result(run.id).evidenceIds.length,1);
  assert.ok(Object.values(service.get(run.id).research.collectorCheckpoint?.attempts??{}).some(n=>n>0),'query attempts must be durably checkpointed');
  await service.resume(run.id);await waitFor(()=>entering===2);await service.close();assert.equal(aborted,2);await platform.close();
  blocked=false;platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});service=createResearchService({platform,discovery,evidenceStore:evidence});
  await waitFor(()=>service.get(run.id).status==='SUCCEEDED');const packet=service.result(run.id);
  assert.equal(packet.evidenceIds.length,2);assert.equal(fetched.filter(url=>url.endsWith('/a')).length,1,'completed acquisition must not be repeated');
  assert.equal(packet.requirements[0].status,'candidate_supported','resume must assess retained pre-shutdown evidence');
  const next=service.create({question:'widget battery and screen resolution',requirements:['widget battery','screen resolution'],maxSearches:5,maxFetches:5});blocked=true;await waitFor(()=>entering===3);await platform.abortRun(next.id);assert.equal(service.get(next.id).status,'CANCELLED');assert.equal(aborted,3);
 }finally{await service.close();await platform.close();evidence.close();rmSync(dir,{recursive:true});}
});
test('research active deadline budget persists across pause and resume',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-research-deadline-'));const evidence=createEvidenceStore(dir);const platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});let entered=0;let aborted=0;
 const discovery={async search(){return{ok:true,items:[{citationId:'S1',title:'widget battery',url:'https://example.org/source',snippet:'widget battery',rrf:1,rank:1,engines:['fixture']}]};},async fetch(args,{signal}){entered++;await new Promise((r,reject)=>signal.addEventListener('abort',()=>{aborted++;reject(signal.reason);},{once:true}));}};
 const service=createResearchService({platform,discovery,evidenceStore:evidence});
 try{const run=service.create({question:'widget battery',requirements:['widget battery'],deadlineMs:3000,maxSearches:4,maxFetches:4});await waitFor(()=>entered===1);await delay(40);await service.pause(run.id);const left=service.get(run.id).remainingMs;assert.ok(left>0&&left<2970,'pause retains a reduced active-time budget');await service.resume(run.id);await waitFor(()=>service.get(run.id).status==='TIMED-OUT');assert.equal(aborted,2);assert.equal(service.result(run.id).outcome,'FAILED');assert.equal(service.get(run.id).remainingMs,0);}finally{await service.close();await platform.close();evidence.close();rmSync(dir,{recursive:true});}
});
test('direct Platform close physically interrupts active research before closing its shared database',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-platform-research-close-'));const evidence=createEvidenceStore(dir);const platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});let entered=0;let aborted=0;
 const discovery={async search(){return{ok:true,items:[{citationId:'S1',title:'widget battery',url:'https://example.org/source',snippet:'widget battery',rrf:1,rank:1,engines:['fixture']}]};},async fetch(args,{signal}){entered++;await new Promise((resolve,reject)=>{const abort=()=>{aborted++;reject(signal.reason??Error('fixture cleanup'));};signal.addEventListener('abort',abort,{once:true});});}};
 const service=createResearchService({platform,discovery,evidenceStore:evidence});
 // Capture the still-real close decision before closing SQLite so RED cleanup
 // can abort the real request safely rather than leaking its pending work.
 let activeAtDatabaseClose;
 const originalClose=platform.db.close.bind(platform.db);
 platform.db.close=()=>{activeAtDatabaseClose=entered-aborted;if(activeAtDatabaseClose!==0)throw Error('TEST_ACTIVE_RESEARCH_AT_DATABASE_CLOSE');originalClose();};
 try{service.create({question:'widget battery',requirements:['widget battery']});await waitFor(()=>entered===1);let closeError;try{await platform.close();}catch(error){closeError=error;}
  assert.equal(activeAtDatabaseClose,0,'database close must wait for physical research interruption');
  assert.equal(closeError,undefined);assert.equal(aborted,1);await platform.close();await service.close();
 }finally{await service.close();if(activeAtDatabaseClose!==0){platform.closed=false;platform.db.close=originalClose;await platform.close();}else await platform.close();evidence.close();rmSync(dir,{recursive:true});}
});
