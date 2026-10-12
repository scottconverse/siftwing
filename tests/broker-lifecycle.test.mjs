import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createModelBroker} from '../packages/broker/index.ts';

function platform(){const rows=new Map();return {save(kind,v){rows.set(kind+v.id,structuredClone(v));return v;},get(kind,id){return structuredClone(rows.get(kind+id));},all(kind){return [...rows.entries()].filter(([k])=>k.startsWith(kind)).map(([,v])=>structuredClone(v));}};}
function fixture(options={}){const broker=createModelBroker({platform:platform(),...options});const c=broker.addConnection({family:'lmstudio',endpoint:'http://127.0.0.1:1234',label:'fixture'});return {broker,c};}
const directScheduler={async run(args,worker){return {result:await worker({signal:args.signal,receipt:{}}),receipt:{}};}};
function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};}

test('closed broker rejects load, unload and standalone admission before service calls',async()=>{
 let calls=0;const {broker,c}=fixture({scheduler:directScheduler,fetchImpl:async()=>{calls++;return new Response(JSON.stringify({instance_id:'i',status:'loaded'}));},hardwareProbe:async()=>({})});await broker.close();
 for(const invoke of [()=>broker.load({connectionId:c.id,modelId:'m'}),()=>broker.unload({connectionId:c.id,instanceId:'i'}),()=>broker.preflightLoad({connectionId:c.id,modelId:'m'})])await assert.rejects(invoke(),{code:'BROKER_CLOSED'});
 assert.equal(calls,0);
});

test('close aborts and physically awaits active unload without closing caller scheduler or cancelling unrelated work',async()=>{
 const entered=deferred(),held=deferred(),unrelated=deferred(),unrelatedSignal=new AbortController();let mutationSignal,closedScheduler=0;
 const scheduler={...directScheduler,async close(){closedScheduler++;}};
 const unrelatedCall=scheduler.run({signal:unrelatedSignal.signal},async()=>{await unrelated.promise;return 'caller work';});
 const {broker,c}=fixture({scheduler,fetchImpl:async(url,opts)=>{mutationSignal=opts.signal;entered.resolve();await held.promise;return new Response(JSON.stringify({instance_id:'i'}));}});
 const action=broker.unload({connectionId:c.id,instanceId:'i'});const outcome=action.then(value=>({value}),error=>({error}));await entered.promise;
 let finished=false;const closing=broker.close().then(()=>finished=true);await new Promise(r=>setImmediate(r));
 assert.equal(mutationSignal.aborted,true,'own residency request receives shutdown cancellation');assert.equal(finished,false,'close waits for physical operation settlement');assert.equal(closedScheduler,0);assert.equal(unrelatedSignal.signal.aborted,false);
 held.resolve();await closing;assert.equal((await outcome).error?.code,'ABORTED');unrelated.resolve();assert.equal((await unrelatedCall).result,'caller work');await broker.close();assert.equal(closedScheduler,0);
});

test('close during queued load admission waits for probe then prevents every mutation',async()=>{
 const entered=deferred(),held=deferred();let calls=0;
 const {broker,c}=fixture({scheduler:directScheduler,hardwareProbe:async()=>{entered.resolve();await held.promise;return {};},fetchImpl:async()=>{calls++;return new Response(JSON.stringify({instance_id:'i',status:'loaded'}));}});
 const action=broker.load({connectionId:c.id,modelId:'m'});const outcome=action.then(value=>({value}),error=>({error}));await entered.promise;let finished=false;const closing=broker.close().then(()=>finished=true);await new Promise(r=>setImmediate(r));assert.equal(finished,false,'unsettled admission is still broker work');held.resolve();await closing;assert.equal((await outcome).error?.code,'ABORTED');assert.equal(calls,0);
});
