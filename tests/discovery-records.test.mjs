import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync}from'node:fs';
import {tmpdir}from'node:os';
import {join}from'node:path';
import {createDiscovery}from'../packages/discovery/service.ts';
import {createEvidenceStore}from'../packages/evidence/index.ts';
import {executeOperation}from'../apps/operations.mjs';

test('records search uses actual configured catalog and strict bounded POST, retains native provenance and downloads only selected IDs under robots',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-records-')),evidence=createEvidenceStore(dir),calls=[];let blocked=false,empty=false,invalid=false;
 const d=createDiscovery({dataDir:dir,evidenceStore:evidence,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async(url,opts)=>{
  calls.push({path:url.pathname+url.search,method:opts.method??'GET',body:opts.body});
  if(url.pathname==='/robots.txt')return new Response('User-agent: *\nAllow: /');
  if(url.pathname.endsWith('obpa-config.json'))return Response.json({api:{url:'../../api'}});
  if(url.pathname.endsWith('/DocumentType'))return Response.json({Data:[{ID:111,Name:'CCO - Council Proceedings'}]});
  if(url.pathname.endsWith('/CustomQuery'))return Response.json({Data:[{ID:'113',Name:'Council Minutes',Type:'DocumentType'}]});
  if(url.pathname.endsWith('/FullTextSearch')){if(invalid)return new Response('<html>Access denied</html>',{headers:{'content-type':'text/html'}});return Response.json({Data:empty?[]:[{ID:'123',Name:'Council proceeding',Summary:'Native fulltext hit',DisplayColumnValues:[{Value:'10/01/2026',RawValue:'2026-10-01'}]}],DisplayColumns:[{Heading:'Document Date',DataType:'Date'}],Truncated:!empty});}
  if(url.pathname.includes('/Document/')){if(blocked)return new Response('',{status:302,headers:{location:'http://127.0.0.1/private'}});return new Response('%PDF-1.7\nNative fixture bytes',{headers:{'content-type':'application/pdf'}});}
  throw Error('unexpected path');
 }});
 try{
  assert.equal(typeof d.recordsSearch,'function','native records search must exist');
  const shared=await executeOperation({discovery:d},'public_records_catalog',{}).catch(e=>({error:e.message}));assert.equal(shared.ok,true,'shared records catalog operation must dispatch');
  const found=await d.recordsSearch({query:'YMCA',docTypeId:111,maxResults:1});
  assert.equal(found.status,'TRUNCATED');assert.equal(found.outcome,'PARTIAL');assert.equal(found.items[0].documentId,'123');assert.equal(found.items[0].dates[0].rawValue,'2026-10-01');assert.equal(found.items[0].pageCount,null);assert.ok(found.responseEvidenceId);
  const sent=calls.find(c=>c.path.endsWith('/FullTextSearch'));assert.equal(sent.method,'POST');assert.deepEqual(JSON.parse(sent.body),{SearchText:'YMCA',FromDate:null,ToDate:null,DocTypeID:111,Keywords:[],QueryLimit:1});assert.ok(found.request.sha256);
  const pdf=await d.recordsDownload({snapshotId:found.snapshotId,documentId:'123'});assert.equal(pdf.text,'');assert.equal(evidence.readBytes(pdf.evidenceId).subarray(0,4).toString(),'%PDF');assert.equal(pdf.recordsProvenance.searchSnapshotId,found.snapshotId);
  assert.ok(pdf.downloadSnapshotId,'download must persist the selected search-to-original evidence link');
  const restored=createDiscovery({dataDir:dir,evidenceStore:evidence,testTransport:async()=>{throw Error('offline provenance must not dispatch');}});
  try{const retained=restored.recordsGet({snapshotId:pdf.downloadSnapshotId});assert.equal(retained.kind,'records-download');assert.equal(retained.evidenceId,pdf.evidenceId);assert.equal(retained.recordsProvenance.searchResponseEvidenceId,found.responseEvidenceId);}finally{restored.close();}
  const count=calls.length;await assert.rejects(()=>d.recordsSearch({query:'YMCA',docTypeId:111,endpoint:'https://evil.example'}));await assert.rejects(()=>d.recordsDownload({snapshotId:found.snapshotId,documentId:'999'}),/selected|result/i);assert.equal(calls.length,count);
  blocked=true;await assert.rejects(()=>d.recordsDownload({snapshotId:found.snapshotId,documentId:'123',forceRefresh:true}),/redirect|private/i);assert.ok(!calls.some(c=>c.path==='/private'));
  empty=true;const none=await d.recordsSearch({query:'not present',docTypeId:111});assert.equal(none.status,'EMPTY');assert.equal(none.ok,true);
  invalid=true;const fail=await d.recordsSearch({query:'blocked response',docTypeId:111});assert.equal(fail.status,'FAILED');assert.equal(fail.ok,false);assert.ok(fail.responseEvidenceId);assert.equal(d.recordsGet({snapshotId:found.snapshotId}).items[0].documentId,'123');
 }finally{d.close();evidence.close();rmSync(dir,{recursive:true});}
});
