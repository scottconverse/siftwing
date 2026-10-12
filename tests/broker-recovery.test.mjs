import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {Platform} from '../packages/platform/index.mjs';
import {createModelBroker} from '../packages/broker/index.ts';
test('reopened interrupted invocation becomes a durable failure without replay or inventing provider output',async t=>{
 const directory=mkdtempSync(join(tmpdir(),'siftwing-broker-recovery-'));let platform,broker;let requests=0;
 t.after(async()=>{await broker?.close();await platform?.close();rmSync(directory,{recursive:true});});
 platform=new Platform({dataDir:directory,actorRoot:resolve('fixtures/actors')});
 const pending={id:'interrupted-fixture',status:'RUNNING',routeId:'route-fixture',requested:{modelId:'exact-fixture'},actual:{modelId:null},usage:{outputTokens:null},hardware:null,error:null,createdAt:'2026-10-01T00:00:00.000Z'};
 const finished={...pending,id:'finished-fixture',status:'SUCCEEDED',actual:{modelId:'actual-fixture'},finishedAt:'2026-10-01T00:00:01.000Z'};
 platform.save('modelInvocation',pending);platform.save('modelInvocation',finished);await platform.close();
 platform=new Platform({dataDir:directory,actorRoot:resolve('fixtures/actors')});broker=createModelBroker({platform,fetchImpl:async()=>{requests++;throw Error('must not replay');}});
 const recovered=broker.getReceipt(pending.id);assert.equal(recovered.status,'FAILED');assert.equal(recovered.error.code,'INTERRUPTED');assert.deepEqual(recovered.requested,pending.requested);assert.deepEqual(recovered.actual,pending.actual);assert.deepEqual(recovered.usage,pending.usage);assert.equal(recovered.hardware,null);assert.ok(Number.isFinite(Date.parse(recovered.finishedAt)));assert.equal(recovered.recovery.replayed,false);assert.deepEqual(broker.getReceipt(finished.id),finished);assert.equal(requests,0);
 await broker.close();await platform.close();platform=new Platform({dataDir:directory,actorRoot:resolve('fixtures/actors')});broker=createModelBroker({platform});assert.deepEqual(broker.getReceipt(pending.id),recovered);
});
test('a second live broker leaves work owned by the same platform object running',async t=>{
 const directory=mkdtempSync(join(tmpdir(),'siftwing-broker-owner-'));const platform=new Platform({dataDir:directory,actorRoot:resolve('fixtures/actors')}),broker=createModelBroker({platform});
 t.after(async()=>{await broker.close();await platform.close();rmSync(directory,{recursive:true});});
 const pending={id:'owned-fixture',status:'RUNNING'};platform.save('modelInvocation',pending);
 const sibling=createModelBroker({platform});assert.deepEqual(sibling.getReceipt(pending.id),pending);
 await sibling.close();assert.deepEqual(broker.getReceipt(pending.id),pending);
 await broker.close();const replacement=createModelBroker({platform});assert.equal(replacement.getReceipt(pending.id).status,'FAILED');await replacement.close();
});
