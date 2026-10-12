import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {Platform} from '../packages/platform/index.mjs';
import {createStrongerQualificationStore} from '../packages/documents/stronger-qualification.ts';
import {createStrongerOcrAdapters} from '../packages/documents/stronger.ts';

test('retained native budget failure stays historical evidence rather than current executor qualification',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-ocr-qualification-')),platform=new Platform({dataDir:dir});
 const context={boxId:'fixture-box-a',environmentHash:'a'.repeat(64),resourceEnvelope:{maxRssBytes:4294967296,minAvailableBytes:17179869184,timeoutMs:300000}};
 const query={engine:'paddle',transport:'native',modelId:'PaddleOCR-VL-1.6-0.9B'};
 const bytes=Buffer.from(JSON.stringify({status:'native-attempt-resource-blocked',executionVerified:false,outputProduced:false,actualFailureStage:'initialize-full-pipeline',exitCode:91,observedPeakRssBytes:4362166272,maxRssBytes:4294967296,minAvailableBytes:17179869184,timeoutMs:300000,privateDiagnostic:'secret/path must not appear'}));
 try{
  const store=createStrongerQualificationStore({platform,context});
  assert.equal(store.read(query).status,'NOT_ATTEMPTED');
  const recorded=store.record({...query,context,attemptedAt:'2026-10-12T12:00:00Z'},bytes);
  assert.equal(recorded.status,'RESOURCE_BLOCKED');assert.equal(recorded.provenance,'operator-recorded-historical-receipt');
  const current=store.read(query);assert.equal(current.applicability,'current-context-match');assert.equal(current.currentExecutorQualified,false);assert.equal(current.executionVerified,false);assert.equal(current.selected,false);assert.equal(current.unavailableOnThisBox,null);
  assert.equal(JSON.stringify(current).includes('secret/path'),false);
  const adapter=createStrongerOcrAdapters({routes:[{id:'native',...query,resourceKey:'declared-gpu'}],qualifications:store});
  assert.equal(adapter.readiness('native').qualification.status,'RESOURCE_BLOCKED');assert.equal(adapter.readiness('native').status,'native-executor-not-qualified');
  const changed=createStrongerQualificationStore({platform,context:{...context,boxId:'fixture-box-b'}}).read(query);assert.equal(changed.applicability,'historical-only');assert.equal(changed.status,'RESOURCE_BLOCKED');
  const envelopeChanged=createStrongerQualificationStore({platform,context:{...context,resourceEnvelope:{...context.resourceEnvelope,maxRssBytes:8589934592}}}).read(query);assert.equal(envelopeChanged.applicability,'historical-only');
  assert.equal(store.read({...query,modelId:'different-exact-model'}).status,'NOT_ATTEMPTED');
  const unknown=store.record({...query,context:{...context,boxId:null,environmentHash:null}},bytes);assert.equal(unknown.attemptedAt,null);assert.equal(unknown.applicability,'historical-only');
  assert.throws(()=>store.record({...query,context,attemptedAt:'2026-10-12T12:00:00Z'},Buffer.from(JSON.stringify({...JSON.parse(bytes),observedPeakRssBytes:1}))));
  const row=platform.all('ocrQualification').at(-1);platform.save('ocrQualification',{...row,receiptBase64:Buffer.from('{}').toString('base64')});
  assert.equal(store.read(query).status,'RECEIPT_INVALID');assert.equal(store.read(query).currentExecutorQualified,false);
 }finally{await platform.close();rmSync(dir,{recursive:true,force:true});}
});

