import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createStrongerOcrAdapters } from '../packages/documents/stronger.ts';
import { createInferenceScheduler } from '../packages/hardware/scheduler.ts';
test('explicit stronger page preserves hashes and native cells, rejects model drift and never certifies OCR', async()=>{
 const scheduler=createInferenceScheduler(); const png=Buffer.from('89504e470d0a1a0a','hex');
 const page={page:2,originalBytesHash:'a'.repeat(64),pageImageHash:createHash('sha256').update(png).digest('hex'),bytes:png};
 let payload={model:'different-model',choices:[{finish_reason:'stop',message:{role:'assistant',content:'<div data-bbox="1 2 30 40" data-label="Table"><table><tr><td data-bbox="2 3 20 10">$17</td></tr></table></div>'}}]}; let request;
 const adapter=createStrongerOcrAdapters({scheduler,routes:[{id:'chandra',engine:'chandra',transport:'http',endpoint:'http://127.0.0.1:9000/v1',modelId:'operator-exact-model',resourceKey:'local-gpu',licenseAcceptanceRef:'operator-retained-receipt'}],fetchImpl:async(url,args)=>{request={url,args};return Response.json(payload);}});
 try{
  await assert.rejects(adapter.processPage('chandra',page),{code:'MODEL_IDENTITY_MISMATCH'});
  payload.model='operator-exact-model'; const result=await adapter.processPage('chandra',page);
  assert.equal(result.page,2);assert.equal(result.pageImageHash,page.pageImageHash);assert.equal(result.originalBytesHash,page.originalBytesHash);
  assert.equal(result.eligibleForSynthesis,false);assert.equal(result.criticalValuesVerified,false);
  assert.deepEqual(result.cells[0].bbox,[2,3,20,10]);assert.equal(result.cells[0].text,'$17');
  assert.equal(result.receipt.actual.modelId,'operator-exact-model');assert.equal(result.receipt.requested.modelId,'operator-exact-model');
  assert.equal(JSON.parse(request.args.body).model,'operator-exact-model');assert.equal(request.args.redirect,'error');
  assert.match(JSON.parse(request.args.body).messages[0].content[0].image_url.url,/^data:image\/png;base64,/);
  assert.equal(adapter.readiness('chandra').executionVerified,false);
  const paddle=createStrongerOcrAdapters({scheduler,routes:[{id:'paddle',engine:'paddle',transport:'http',endpoint:'http://127.0.0.1:9001',modelId:'configured-paddle-model',resourceKey:'local-gpu'}],fetchImpl:async(url,args)=>{request={url,args};return Response.json({errorCode:0,result:{layoutParsingResults:[{markdown:{text:'Native paragraph'},prunedResult:{parsing_res_list:[{block_content:'Native paragraph',block_label:'text',block_bbox:[1,2,30,40]}]}}]}});}});
  const fullPipeline=await paddle.processPage('paddle',page);
  assert.equal(request.url,'http://127.0.0.1:9001/layout-parsing');assert.equal(JSON.parse(request.args.body).useLayoutDetection,true);
  assert.equal(fullPipeline.receipt.actual.modelId,null);assert.equal(fullPipeline.receipt.modelBinding,'operator-declared-unverified');
  assert.deepEqual(fullPipeline.blocks[0].bbox,[1,2,30,40]);assert.equal(fullPipeline.eligibleForSynthesis,false);
  assert.equal(paddle.readiness('missing').status,'unconfigured');
 }finally{await scheduler.close();}
});
