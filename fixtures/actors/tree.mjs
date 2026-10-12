import { Actor } from 'apify';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
await Actor.main(async()=>{
 const dir=process.env.CRAWLEE_STORAGE_DIR;
 const child=spawn(process.execPath,['-e',`const fs=require('fs');setInterval(()=>fs.writeFileSync(process.argv[1],String(Date.now())),100)`,join(dir,'child-heartbeat')],{windowsHide:true,stdio:'ignore'});
 const timer=setInterval(()=>writeFileSync(join(dir,'parent-heartbeat'),String(Date.now())),100);
 console.log('TREE_READY '+JSON.stringify({parentPid:process.pid,childPid:child.pid}));
 await new Promise(r=>setTimeout(r,30000));
 clearInterval(timer);child.kill();await Actor.pushData({generated:true,text:'late tree write'});
});
