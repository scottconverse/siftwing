import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, copyFile, appendFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { Platform } from '../packages/platform/index.mjs';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

function treeFromRun(run){const m=(run.logs??'').match(/TREE_READY (\{[^\n]+\})/);if(m&&['parent-heartbeat','child-heartbeat'].every(f=>existsSync(join(run.storage,f))))return JSON.parse(m[1]);}
async function treeReady(p,id){for(let i=0;i<100;i++){const tree=treeFromRun(p.getRun(id));if(tree)return tree;await new Promise(r=>setTimeout(r,100));}throw new Error('live Actor child never became ready');}
function alive(pid){try{process.kill(pid,0);return true;}catch(e){if(e.code==='ESRCH')return false;throw e;}}
async function stopped(pids){for(let i=0;i<100;i++){if(pids.every(pid=>!alive(pid)))return;await new Promise(r=>setTimeout(r,100));}assert.deepEqual(pids.map(alive),pids.map(()=>false));}

test('Actor registry is persistent across restart', async () => {
 const dir = await mkdtemp(join(tmpdir(),'siftwing-platform-'));
 let p = new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});
 try {
   assert.equal(typeof p.createActor,'function');
   const actor=p.createActor({name:'collector',entrypoint:'collector.mjs'});
   await p.close(); p=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});
   assert.equal(p.listActors()[0].id,actor.id);
 } finally {await p.close?.();await rm(dir,{recursive:true,force:true});}
});

test('Actor run refuses changed source revision',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-revision-'));await copyFile('fixtures/actors/collector.mjs',join(dir,'collector.mjs'));const p=new Platform({dataDir:join(dir,'data'),actorRoot:dir});
 try{const a=p.createActor({name:'pinned',entrypoint:'collector.mjs'});assert.match(a.sourceHash??'',/^[a-f0-9]{64}$/);await appendFile(join(dir,'collector.mjs'),'\n// changed\n');await assert.rejects(()=>p.runActor(a.id),/revision/);}finally{await p.close();await rm(dir,{recursive:true,force:true});}
});

test('native Actor registration rejects unsupported runtime settings and secrets',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-native-options-'));const p=new Platform({dataDir:dir});
 try{
  for(const option of [{memoryMbytes:1024},{image:'test/image'},{envVars:{EXAMPLE:'value'}}])assert.throws(()=>p.createActor({name:'unsupported',entrypoint:'collector.mjs',defaultRunOptions:option}),/Unrecognized key/);
  assert.throws(()=>p.createActor({name:'unsupported',entrypoint:'collector.mjs',proxyPassword:'not-a-real-secret'}),/Unrecognized key/);
  const actor=p.createActor({name:'supported',entrypoint:'collector.mjs',title:'Supported native Actor',defaultRunOptions:{timeoutSecs:5}});
  assert.equal(actor.defaultRunOptions.timeoutSecs,5);assert.equal(p.listActors().length,1);
 }finally{await p.close();await rm(dir,{recursive:true,force:true});}
});

test('a pending webhook survives restart and retries the same delivery to a real receiver',async()=>{
 const received=[];let fail=true;const server=createServer(async(req,res)=>{let body='';for await(const b of req)body+=b;received.push({id:req.headers['x-siftwing-delivery-id'],body:JSON.parse(body)});res.writeHead(fail?503:200);res.end();});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const dir=await mkdtemp(join(tmpdir(),'siftwing-retry-'));let p=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});
 try{const a=p.createActor({name:'webhook',entrypoint:'collector.mjs'});p.createWebhook({requestUrl:`http://127.0.0.1:${server.address().port}/hook`,eventTypes:['ACTOR.RUN.SUCCEEDED']});const run=await p.runActor(a.id);assert.equal((await wait(p,run.id)).status,'SUCCEEDED');await p.deliverWebhooks();assert.equal(received.length,1);await p.close();p=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});fail=false;await new Promise(r=>setTimeout(r,2100));await p.deliverWebhooks();assert.equal(received.length,2);assert.equal(received[0].id,received[1].id);assert.equal(p.getWebhookDeliveries()[0].status,'DELIVERED');
 }finally{await p.close();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true});}
});

test('forced supervisor death stops live Actor and its child, restart marks interrupted run',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-crash-'));const child=spawn(process.execPath,['fixtures/actors/supervisor.mjs',dir],{stdio:['ignore','pipe','pipe','ipc'],windowsHide:true});let run;
 try{
  run=await new Promise((resolveRun,reject)=>{child.once('message',resolveRun);child.once('error',reject);setTimeout(()=>reject(new Error('supervisor not ready')),10000).unref();});
  let tree;
  for(let i=0;i<100;i++){const observer=new DatabaseSync(join(dir,'platform.sqlite'),{readOnly:true});const saved=JSON.parse(observer.prepare('SELECT body FROM entities WHERE id=?').get(run.id).body);observer.close();tree=treeFromRun(saved);if(tree)break;await new Promise(r=>setTimeout(r,100));}
  assert.ok(tree,'live Actor child ready with heartbeat');assert.ok(alive(tree.parentPid)&&alive(tree.childPid));
  child.kill('SIGKILL');await new Promise(r=>child.once('exit',r));await stopped([tree.parentPid,tree.childPid]);
  const heartbeat=readFileSync(join(run.storage,'child-heartbeat'),'utf8');await new Promise(r=>setTimeout(r,300));assert.equal(readFileSync(join(run.storage,'child-heartbeat'),'utf8'),heartbeat);
  const p=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});try{assert.equal(p.getRun(run.id).status,'FAILED');assert.deepEqual(p.getDataset(run.id),[]);}finally{await p.close();}
 }
 finally{if(child.exitCode===null)child.kill('SIGKILL');await rm(dir,{recursive:true,force:true});}
});

test('abort and timeout stop live Actor and its child without late writes',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-stop-'));const p=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});
 try{const a=p.createActor({name:'slow',entrypoint:'tree.mjs'});
  const abort=await p.runActor(a.id);const first=await treeReady(p,abort.id);assert.ok(alive(first.parentPid)&&alive(first.childPid));await p.abortRun(abort.id);await stopped([first.parentPid,first.childPid]);assert.equal(p.getRun(abort.id).status,'ABORTED');
  const timed=await p.runActor(a.id,{timeoutSecs:3});const second=await treeReady(p,timed.id);assert.ok(alive(second.parentPid)&&alive(second.childPid));assert.equal((await wait(p,timed.id)).status,'TIMED-OUT');await stopped([second.parentPid,second.childPid]);
  assert.deepEqual(p.getDataset(abort.id),[]);assert.deepEqual(p.getDataset(timed.id),[]);
 }finally{await p.close();await rm(dir,{recursive:true,force:true});}
});

test('schedule fires once and webhook outbox retries after restart',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-schedule-'));let p=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});
 try{
 assert.equal(typeof p.createSchedule,'function');
 const a=p.createActor({name:'scheduled',entrypoint:'collector.mjs'});const t=p.createTask({name:'scheduled-task',actorId:a.id,input:{text:'scheduled'}});
 p.createWebhook({actorId:a.id,requestUrl:'http://127.0.0.1:1/hook',eventTypes:['ACTOR.RUN.SUCCEEDED']});
 const now=new Date('2030-01-01T00:00:00Z');p.createSchedule({name:'each-minute',taskId:t.id,cronExpression:'* * * * *',now:now.toISOString()});
 await p.tickSchedules(new Date('2030-01-01T00:01:01Z'));await p.tickSchedules(new Date('2030-01-01T00:01:02Z'));
 assert.equal(p.listRuns().length,1);assert.equal((await wait(p,p.listRuns()[0].id)).status,'SUCCEEDED');
 await p.deliverWebhooks();assert.equal(p.getWebhookDeliveries()[0].attempts,1);assert.equal(p.getWebhookDeliveries()[0].status,'PENDING');
 await p.close();p=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});assert.equal(p.getWebhookDeliveries()[0].attempts,1);
 }finally{await p.close();await rm(dir,{recursive:true,force:true});}
});

async function wait(p,id) {for(let i=0;i<150;i++){const run=p.getRun(id);if(!['READY','RUNNING'].includes(run.status))return run;await new Promise(r=>setTimeout(r,100));}throw new Error('run did not finish');}
test('schedule disables across restart, skips overlapping work and atomically retains pending dispatch',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-due-'));let p=new Platform({dataDir:dir});
 try{const a=p.createActor({name:'due',entrypoint:'collector.mjs'}),t=p.createTask({name:'due',actorId:a.id,input:{delayMs:10000}});const s=p.createSchedule({name:'due',taskId:t.id,cronExpression:'* * * * *',now:'2030-01-01T00:00:00Z'});
 assert.equal(s.overlapPolicy,'skip');p.updateSchedule(s.id,{isEnabled:false});await p.close();p=new Platform({dataDir:dir});await p.tickSchedules(new Date('2030-01-01T00:01:01Z'));assert.equal(p.listRuns().length,0);p.updateSchedule(s.id,{isEnabled:true});await p.tickSchedules(new Date('2030-01-01T00:01:01Z'));await p.tickSchedules(new Date('2030-01-01T00:02:01Z'));assert.equal(p.listRuns().length,1);assert.equal(p.listSchedules()[0].skippedOverlapCount,1);await p.abortRun(p.listRuns()[0].id);
 p.startPreparedRun=()=>{throw new Error('simulated crash after durable dispatch');};await assert.rejects(()=>p.tickSchedules(new Date('2030-01-01T00:03:01Z')),/simulated crash/);const ready=p.listRuns().find(r=>r.status==='READY');assert.ok(ready);await p.close();p=new Platform({dataDir:dir});assert.equal(p.getRun(ready.id).status,'RUNNING');await p.abortRun(ready.id);
 }finally{await p.close();await rm(dir,{recursive:true,force:true});}
});
test('real Apify Actor persists dataset, records and task after restart', async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-run-'));let p=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});
 try {
  assert.equal(typeof p.runActor,'function');
  const a=p.createActor({name:'collector',entrypoint:'collector.mjs'});
  const task=p.createTask({name:'saved',actorId:a.id,input:{text:'persistent evidence'}});
  const r=await p.runTask(task.id,{input:undefined,timeoutSecs:undefined});assert.equal((await wait(p,r.id)).status,'SUCCEEDED');
  assert.equal(p.getDataset(r.id)[0].text,'persistent evidence');assert.equal(p.getRecords(r.id).OUTPUT.collected,1);
  await p.close();p=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});
  assert.equal(p.getDataset(r.id).length,1);assert.equal(p.listTasks().length,1);
 }finally{await p.close();await rm(dir,{recursive:true,force:true});}
});
