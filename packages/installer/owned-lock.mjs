// Adapt existing lifecycle.mjs PID ownership checks to installer/cache locks.
// Unknown legacy locks remain untouched; no staging/data cleanup occurs here.
import {open,lstat,readFile,unlink} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
const denied=message=>Object.assign(Error(message),{code:'OWNED_LOCK_REFUSED'});
async function readLock(path,owner){
 const stat=await lstat(path);
 if(!stat.isFile()||stat.isSymbolicLink()||stat.size>4096)throw denied('Regular bounded ownership lock required');
 let value;try{value=JSON.parse(await readFile(path,'utf8'));}catch{throw denied('Malformed or legacy ownership lock; preserved');}
 if(value.owner!==owner||value.schemaVersion!==1||!Number.isSafeInteger(value.pid)||value.pid<1||typeof value.token!=='string'||!/^[a-f0-9-]{36}$/.test(value.token)||Object.keys(value).some(k=>!['owner','schemaVersion','pid','token'].includes(k)))throw denied('Unknown ownership lock; preserved');
 return value;
}
function alive(pid){try{process.kill(pid,0);return true;}catch(error){if(error.code==='ESRCH')return false;throw denied('Cannot definitively establish lock owner absence');}}
export async function acquireOwnedLock(path,owner){
 if(typeof owner!=='string'||!owner.startsWith('siftwing-'))throw denied('Explicit Siftwing lock owner required');
 try{await lstat(path+'.recovery');throw denied('Recovery guard present; preserved for owner review');}catch(error){if(error.code!=='ENOENT')throw error;}
 let handle;
 try{handle=await open(path,'wx');}catch(error){
  if(error.code!=='EEXIST')throw error;
  // Serialize stale-owner inspection/deletion. An interrupted recovery guard
  // remains fail-closed for explicit operator review, never recursively cleared.
  const guardPath=path+'.recovery';let guard;
  try{guard=await open(guardPath,'wx');}catch(error){if(error.code==='EEXIST')throw denied('Recovery guard present; preserved for owner review');throw error;}
  try{
   const prior=await readLock(path,owner);
   if(alive(prior.pid))throw denied('Ownership lock belongs to a live process; preserved');
   const current=await readLock(path,owner);
   if(current.token!==prior.token||current.pid!==prior.pid)throw denied('Ownership lock changed; preserved');
   await unlink(path);
   handle=await open(path,'wx');
   // Publish ownership while still holding the recovery guard.
   const token=randomUUID();await handle.writeFile(JSON.stringify({owner,schemaVersion:1,pid:process.pid,token}));await handle.sync();
   await guard.close();await unlink(guardPath);guard=null;
   return releaseHandle(path,owner,handle,token);
  }catch(error){if(handle)await handle.close();throw error;}finally{if(guard){await guard.close();await unlink(guardPath);}}
 }
 const token=randomUUID();
 try{await handle.writeFile(JSON.stringify({owner,schemaVersion:1,pid:process.pid,token}));await handle.sync();}catch(error){await handle.close();throw error;}
 return releaseHandle(path,owner,handle,token);
}
function releaseHandle(path,owner,handle,token){let closed=false;return {async release(){if(closed)return;closed=true;await handle.close();let current;try{current=await readLock(path,owner);}catch(error){if(error.code==='ENOENT')return;throw error;}if(current.token!==token||current.pid!==process.pid)throw denied('Replacement ownership lock preserved');await unlink(path);}};}
