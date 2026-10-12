import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {pathToFileURL} from 'node:url';import {spawn} from 'node:child_process';import {once} from 'node:events';
import {acquireOwnedLock} from '../packages/installer/owned-lock.mjs';
test('dead child installer/cache ownership recovers while live and unknown locks preserve retained files',async()=>{
 const root=await mkdtemp(join(tmpdir(),'siftwing-lock-death-')),paths=[join(root,'installer.lock'),join(root,'asset.lock')],owners=['siftwing-installer','siftwing-asset-cache'];
 const retained=['asset.part','asset.json','config.json','evidence.txt'];for(const n of retained)await writeFile(join(root,n),'retained '+n);
 const module=pathToFileURL(resolve('packages/installer/owned-lock.mjs')).href;
 const code=`import {acquireOwnedLock} from ${JSON.stringify(module)};const paths=${JSON.stringify(paths)},owners=${JSON.stringify(owners)};for(let i=0;i<2;i++)await acquireOwnedLock(paths[i],owners[i]);process.send('ready');setInterval(()=>{},1000);`;
 const child=spawn(process.execPath,['--input-type=module','-e',code],{stdio:['ignore','ignore','pipe','ipc'],windowsHide:true});const closed=once(child,'close');
 try{
  await Promise.race([once(child,'message'),closed.then(()=>{throw Error('Child exited before ownership');}),new Promise((_,reject)=>{const timer=setTimeout(()=>reject(Error('Child ownership deadline')),10000);timer.unref();})]);
  for(let i=0;i<2;i++){const before=await readFile(paths[i],'utf8');await assert.rejects(acquireOwnedLock(paths[i],owners[i]),/live process/);assert.equal(await readFile(paths[i],'utf8'),before);}
  child.kill('SIGKILL');await closed;
  for(let i=0;i<2;i++){
   const results=await Promise.allSettled([acquireOwnedLock(paths[i],owners[i]),acquireOwnedLock(paths[i],owners[i])]);
   const winners=results.filter(r=>r.status==='fulfilled');assert.equal(winners.length,1,'Concurrent stale recovery must have one owner');
   const winnerBytes=await readFile(paths[i],'utf8');assert.equal(JSON.parse(winnerBytes).pid,process.pid);await assert.rejects(acquireOwnedLock(paths[i],owners[i]),/live process|guard/);assert.equal(await readFile(paths[i],'utf8'),winnerBytes);await winners[0].value.release();
  }
  for(const body of ['',JSON.stringify({owner:'unknown',schemaVersion:1,pid:child.pid,token:'00000000-0000-0000-0000-000000000000'})]){await writeFile(paths[0],body);await assert.rejects(acquireOwnedLock(paths[0],owners[0]),/legacy|Unknown/);assert.equal(await readFile(paths[0],'utf8'),body);}
  for(const n of retained)assert.equal(await readFile(join(root,n),'utf8'),'retained '+n);
 }finally{if(child.exitCode===null&&child.signalCode===null){child.kill('SIGKILL');await closed;}await rm(root,{recursive:true});}
});
