import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createEvidenceStore} from '../packages/evidence/index.ts';
import {createDiscovery} from '../packages/discovery/service.ts';
import {Platform} from '../packages/platform/index.mjs';
import {createResearchService} from '../packages/research/index.ts';
import {questionRequestSchema} from '../packages/questions/jobs.ts';

test('explicit attachment bytes are guarded, cache-checked and durably propagated through ordinary/native research',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-download-budget-')),evidence=createEvidenceStore(dir),pdf=Buffer.alloc(3_000_000,32);pdf.write('%PDF-1.7');let calls=0;
 const discovery=createDiscovery({dataDir:dir,evidenceStore:evidence,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async(url,init)=>{
  calls++;
  if(url.pathname==='/robots.txt')return new Response('User-agent: *\nAllow: /');
  if(url.pathname.endsWith('obpa-config.json'))return Response.json({api:{url:'../../api'}});
  if(url.pathname.endsWith('/DocumentType'))return Response.json({Data:[{ID:711,Name:'CCO - Council Proceedings'}]});
  if(url.pathname.endsWith('/CustomQuery'))return Response.json({Data:[]});
  if(url.pathname.endsWith('/FullTextSearch'))return Response.json({Data:[{ID:2682787,Name:'2/18/1975 - Regular Session'}],Truncated:true});
  if(init.headers?.['if-none-match'])return new Response(null,{status:304});
  return new Response(pdf,{headers:{'content-type':'application/pdf',etag:'"retained"'}});
 }});
 let platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')}),research;
 const url='https://example.com/attachment.pdf';
 const settled=async(id)=>{for(let i=0;i<300;i++){if(!['READY','RUNNING'].includes(research.get(id).status))return research.result(id);await new Promise(r=>setTimeout(r,5));}throw Error('research did not settle');};
 try{
  await assert.rejects(discovery.fetch({url}),{code:'BODY_LIMIT'});
  const retained=await discovery.fetch({url,maxDownloadBytes:3_000_000});
  assert.equal(evidence.readBytes(retained.evidenceId).length,3_000_000);
  assert.deepEqual(retained.acquisition,{failureKind:null,extractionMethod:'retained-pdf',status:200,robotsChecked:true,maxDownloadBytes:3_000_000,retainedBytes:3_000_000});
  const before=calls;await assert.rejects(discovery.fetch({url}),{code:'BODY_LIMIT'});assert.equal(calls,before,'fresh cache cannot bypass a smaller byte budget');
  await assert.rejects(discovery.fetch({url,forceRefresh:true,maxDownloadBytes:2_000_000}),{code:'BODY_LIMIT'});
  assert.equal((await discovery.fetch({url,maxDownloadBytes:3_000_000})).acquisition.status,200,'denied 304 must not change retained validation receipt');
  const count=calls;await assert.rejects(discovery.fetch({url,maxDownloadBytes:20_000_001}));assert.equal(calls,count,'overspecified budget fails before dispatch');
  research=createResearchService({platform,evidenceStore:evidence,discovery:{...discovery,search:async()=>({ok:false,items:[],code:'FIXTURE_SEARCH_GAP'})}});
  assert.throws(()=>research.create({question:'attachment',maxDownloadBytes:20_000_001}),/INVALID_MAXDOWNLOADBYTES/);
  const ordinary=await settled(research.create({question:'attachment',seedUrls:[url],maxSearches:1,maxFetches:1,maxDownloadBytes:3_000_000}).id);
  assert.equal(ordinary.evidenceIds[0],retained.evidenceId);assert.equal(ordinary.sources[0].acquisition.retainedBytes,3_000_000);
  const nativeRun=research.create({question:'Find Longmont council proceedings mentioning "budget"',maxSearches:1,maxFetches:1,maxDownloadBytes:3_000_000});
  const native=await settled(nativeRun.id);assert.equal(native.evidenceIds.length,1);assert.deepEqual(native.passages,[]);assert.equal(native.outcome,'PARTIAL');assert.equal(native.budget.maxDownloadBytes,3_000_000);assert.equal(native.budget.fetchesUsed,1);
  const source=native.sources[0];assert.equal(source.acquisition.maxDownloadBytes,3_000_000);assert.equal(source.acquisition.retainedBytes,3_000_000);
  const download=discovery.recordsGet({snapshotId:source.recordsProvenance.downloadSnapshotId});assert.equal(download.acquisition.retainedBytes,3_000_000);
  const terminalCalls=calls;await research.close();research=createResearchService({platform,evidenceStore:evidence,discovery});assert.deepEqual(research.result(nativeRun.id),native);assert.equal(calls,terminalCalls);
  await research.close();let started;const searching=new Promise(r=>{started=r;});
  const ordinaryDiscovery={...discovery,search:async()=>({ok:false,items:[],code:'FIXTURE_SEARCH_GAP'})};
  research=createResearchService({platform,evidenceStore:evidence,discovery:{...ordinaryDiscovery,search:async(_args,{signal})=>new Promise((_resolve,reject)=>{signal.addEventListener('abort',()=>reject(signal.reason),{once:true});started();})}});
  const paused=research.create({question:'attachment',seedUrls:[url],maxSearches:2,maxFetches:1,maxDownloadBytes:3_000_000});await searching;await research.pause(paused.id);await research.close();await platform.close();
  platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});research=createResearchService({platform,evidenceStore:evidence,discovery:ordinaryDiscovery});
  assert.equal(research.get(paused.id).status,'PAUSED');assert.equal(research.get(paused.id).maxDownloadBytes,3_000_000);await research.resume(paused.id);
  const resumed=await settled(paused.id);assert.equal(resumed.evidenceIds[0],retained.evidenceId,'resume must use persisted 3MB cap rather than default');assert.equal(resumed.budget.maxDownloadBytes,3_000_000);assert.equal(calls,terminalCalls,'offline cache resume dispatches no transport');
  assert.equal(questionRequestSchema.parse({question:'attachment',routeId:'route'}).maxDownloadBytes,2_000_000);
  assert.equal(questionRequestSchema.parse({question:'attachment',routeId:'route',maxDownloadBytes:3_000_000}).maxDownloadBytes,3_000_000);
  assert.throws(()=>questionRequestSchema.parse({question:'attachment',routeId:'route',maxDownloadBytes:20_000_001}));
 }finally{await research?.close();discovery.close();await platform.close();evidence.close();rmSync(dir,{recursive:true});}
});
