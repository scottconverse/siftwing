// Explicit manual owned-install check. Run with one absolute scratch install root.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {DatabaseSync} from 'node:sqlite';
import {provisionInstalledLifecycle} from '../packages/installer/lifecycle.mjs';
const root=resolve(process.argv[2]),execute=promisify(execFile),wait=ms=>new Promise(r=>setTimeout(r,ms));
const config=readFileSync(join(root,'config.json')),evidence=readFileSync(join(root,'data/retained-evidence.txt'));
const current=JSON.parse(readFileSync(join(root,'current.json'))),actorFile=join(root,'releases',current.version,'application/fixtures/actors/tree.mjs');
assert.equal(existsSync(actorFile),true,'Existing installed tree Actor fixture is required');
await provisionInstalledLifecycle(root);
const cwd=join(root,'unrelated-launch-cwd');mkdirSync(cwd,{recursive:true});
const ps=join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe');
async function control(command){const r=await execute(ps,['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',join(root,'bin/siftwing.ps1'),command],{cwd,windowsHide:true,timeout:60000,maxBuffer:100000});return JSON.parse(r.stdout);}
function absent(pid){try{process.kill(pid,0);return false;}catch(e){if(e.code==='ESRCH')return true;throw e;}}
let live=false,receipt;
try{
 const started=await control('start');live=true;assert.equal(started.state,'RUNNING');
 const token=readFileSync(join(root,'data/api-token'),'utf8').trim();
 async function op(name,args){const r=await fetch(started.url+'/v1/tools/'+name,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(10000)});const b=await r.json();assert.equal(r.ok,true,JSON.stringify(b));return b.data;}
 const actor=await op('actor_create',{name:'installed-shutdown-tree-'+Date.now(),entrypoint:'tree.mjs'}),initial=await op('actor_run',{actorId:actor.id,input:{},timeoutSecs:90});
 let run,tree;const deadline=Date.now()+20000;
 while(Date.now()<deadline){run=await op('run_get',{runId:initial.id});const match=run.logs?.match(/TREE_READY (\{[^\r\n]+\})/);if(match){tree=JSON.parse(match[1]);if(existsSync(join(run.storage,'child-heartbeat'))&&existsSync(join(run.storage,'parent-heartbeat')))break;}await wait(100);}
 assert.ok(tree,'Must observe actual Actor parent and spawned child before stop');assert.equal(run.status,'RUNNING');assert.equal(absent(tree.parentPid),false);assert.equal(absent(tree.childPid),false);
 const stopped=await control('stop');live=false;assert.equal(stopped.state,'STOPPED');assert.equal(stopped.graceful,true);assert.equal(absent(started.pid),true,'Managed host must settle');
 const settleDeadline=Date.now()+10000;while((!absent(tree.parentPid)||!absent(tree.childPid))&&Date.now()<settleDeadline)await wait(100);
 assert.equal(absent(tree.parentPid),true,'Actor parent must physically settle');assert.equal(absent(tree.childPid),true,'Actor spawned child must physically settle');
 const heartbeats=['parent-heartbeat','child-heartbeat'].map(n=>readFileSync(join(run.storage,n),'utf8'));await wait(500);assert.deepEqual(['parent-heartbeat','child-heartbeat'].map(n=>readFileSync(join(run.storage,n),'utf8')),heartbeats,'No heartbeat writes may continue after stop');
 const db=new DatabaseSync(join(root,'data/platform.sqlite'),{readOnly:true});let retained;try{retained=JSON.parse(db.prepare('SELECT body FROM entities WHERE kind=? AND id=?').get('run',run.id).body);}finally{db.close();}
 assert.equal(retained.status,'ABORTED','Completed close must retain Actor cancellation status');assert.ok(retained.finishedAt);assert.equal(existsSync(join(run.storage,'datasets/default/000000001.json')),false,'Cancelled Actor must not publish its late output');assert.deepEqual(readFileSync(join(root,'config.json')),config);assert.deepEqual(readFileSync(join(root,'data/retained-evidence.txt')),evidence);
 receipt={runId:run.id,actorId:actor.id,servicePid:started.pid,actorParentPid:tree.parentPid,actorChildPid:tree.childPid,observedBeforeStop:'RUNNING',serviceStop:'STOPPED',serviceGracefulClose:true,actorCancellationMechanism:'existing Windows supervisor taskkill /T /F',parentAbsent:true,childAbsent:true,heartbeatsStopped:true,retainedStatus:retained.status,retainedFinishedAt:retained.finishedAt,configPreserved:true,evidencePreserved:true,noModelOrOcr:true};
 writeFileSync(join(root,'receipts/installed-inflight-shutdown.json'),JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
}finally{if(live)await control('stop');}
