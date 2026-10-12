// Adapted from Wigolo packaging/install.sh download/verify_sha256/install_runtime:
// pin first, verify the complete file before reuse, retain private runtime scope.
// Windows streaming, interrupted-download recovery and bounds are integration glue.
import {acquireOwnedLock} from './owned-lock.mjs';
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {mkdir,stat,lstat,readFile,writeFile,open,rename,unlink} from 'node:fs/promises';
import {join,resolve,isAbsolute,dirname} from 'node:path';
const fail=message=>Object.assign(new Error(message),{code:'ASSET_VERIFICATION_FAILED'});
const exists=async path=>{try{return await lstat(path);}catch(e){if(e.code==='ENOENT')return null;throw e;}};
async function digest(path){const hash=createHash('sha256'),stream=createReadStream(path),closed=new Promise(resolve=>stream.once('close',resolve));try{for await(const bytes of stream)hash.update(bytes);return hash.digest('hex');}finally{stream.destroy();await closed;}}
export {digest as hashAssetFile};
async function clear(path){if(await exists(path))await unlink(path);}
async function noReparse(path){for(let at=resolve(path);;at=dirname(at)){const item=await exists(at);if(item?.isSymbolicLink())throw fail('Asset paths cannot traverse reparse points');if(dirname(at)===at)break;}}
export function validateAssetSource(pin){
 if(pin?.source!==undefined){if(pin.url!==undefined||pin.source?.type!=='local-archive'||typeof pin.source.path!=='string'||!isAbsolute(pin.source.path)||/^[\\/]{2}/.test(pin.source.path)||pin.source.path.length>2000)throw fail('An explicit absolute local archive source without URL is required');return {type:'local-archive',path:resolve(pin.source.path)};}
 const url=new URL(pin?.url);if(url.protocol!=='https:'||url.username||url.password||url.hash)throw fail('Asset URL must be HTTPS without credentials or a fragment');return {type:'https',url:url.href};
}
export async function ensureAsset(pin,{cacheDir,fetchImpl=fetch,signal,timeoutMs=600000}={}){
 if(!pin||!/^[a-z][a-z0-9-]{0,80}$/.test(pin.id)||!/^[a-f0-9]{64}$/.test(pin.sha256)||!Number.isSafeInteger(pin.bytes)||pin.bytes<1||pin.bytes>10*1024**3||typeof cacheDir!=='string'||!cacheDir.trim())throw fail('An explicit asset ID, HTTPS URL, byte count, SHA256 and cache directory are required');
 const source=validateAssetSource(pin);
 if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>600000)throw fail('Invalid asset deadline');
 const scoped=AbortSignal.any([AbortSignal.timeout(timeoutMs),...(signal?[signal]:[])]);scoped.throwIfAborted();
 const directory=resolve(cacheDir);await noReparse(directory);await mkdir(directory,{recursive:true});
 const path=join(directory,pin.id+'.asset'),part=path+'.part',meta=path+'.json',lock=path+'.lock';
 for(const file of [path,part,meta,lock]){const item=await exists(file);if(item&&(!item.isFile()||item.isSymbolicLink()))throw fail('Asset cache entries must be regular files');}
 const ownership=await acquireOwnedLock(lock,'siftwing-asset-cache');
 try{
  if(await exists(path)){if((await stat(path)).size===pin.bytes&&await digest(path)===pin.sha256){scoped.throwIfAborted();return {path,verified:true,reused:true,sha256:pin.sha256,bytes:pin.bytes};}scoped.throwIfAborted();await clear(path);}
  if(source.type==='local-archive'){
   if([path,part,meta,lock].includes(source.path))throw fail('Local source cannot alias managed cache entries');
   await noReparse(source.path);const item=await exists(source.path);if(!item?.isFile()||item.isSymbolicLink()||item.size!==pin.bytes)throw fail('Local archive must be a regular file with the pinned byte count');
   await clear(part);await clear(meta);const input=createReadStream(source.path,{signal:scoped}),output=await open(part,'wx');let received=0;
   try{for await(const chunk of input){scoped.throwIfAborted();received+=chunk.length;if(received>pin.bytes)throw fail('Local archive exceeds pinned byte count');await output.write(chunk);}}catch(error){input.destroy();throw error;}finally{input.destroy();await output.close();}
   try{if(received!==pin.bytes||await digest(part)!==pin.sha256)throw fail('Local archive SHA256 differs from the pinned checksum');scoped.throwIfAborted();await rename(part,path);}catch(error){await clear(part);throw error;}
   return {path,verified:true,reused:false,sha256:pin.sha256,bytes:pin.bytes,sourceType:'local-archive'};
  }
  let prior=null;try{if((await stat(meta)).size<=8192)prior=JSON.parse(await readFile(meta,'utf8'));}catch{}
  let offset=(await exists(part))?.size??0;
  if(offset>pin.bytes||prior?.url!==pin.url||prior?.sha256!==pin.sha256||prior?.bytes!==pin.bytes){await clear(part);offset=0;prior=null;}
  if(offset===pin.bytes){if(await digest(part)===pin.sha256){scoped.throwIfAborted();await rename(part,path);await clear(meta);return {path,verified:true,reused:false,sha256:pin.sha256,bytes:pin.bytes};}scoped.throwIfAborted();await clear(part);offset=0;prior=null;}
  const headers={};if(offset){headers.Range=`bytes=${offset}-`;if(prior?.etag)headers['If-Range']=prior.etag;}
  const response=await fetchImpl(pin.url,{headers,redirect:'error',signal:scoped});
  if(!response.ok||!response.body){await response.body?.cancel();throw fail(`Asset download returned HTTP ${response.status}`);}
  const etag=response.headers.get('etag');
  if(response.status===206){const range=response.headers.get('content-range')?.match(/^bytes (\d+)-(\d+)\/(\d+)$/);if(!offset||!range||Number(range[1])!==offset||Number(range[2])!==pin.bytes-1||Number(range[3])!==pin.bytes||(prior?.etag&&etag!==prior.etag)){await response.body.cancel();throw fail('Asset resume range or validator differs from the pinned download');}}
  else if(response.status===200)offset=0;
  else{await response.body.cancel();throw fail('Asset download requires HTTP 200 or exact HTTP 206');}
  const contentLength=response.headers.get('content-length');if(contentLength!==null&&(!/^\d+$/.test(contentLength)||Number(contentLength)!==pin.bytes-offset)){await response.body.cancel();throw fail('Asset Content-Length differs from the pinned byte count');}
  await writeFile(meta,JSON.stringify({url:pin.url,sha256:pin.sha256,bytes:pin.bytes,etag:etag&&/^"[^"\r\n]+"$/.test(etag)?etag:null}));
  const output=await open(part,offset?'a':'w');let received=offset;
  try{for await(const chunk of response.body){scoped.throwIfAborted();received+=chunk.byteLength;if(received>pin.bytes)throw fail('Asset exceeds the pinned byte count');await output.write(chunk);}scoped.throwIfAborted();}
  catch(error){await response.body.cancel().catch(()=>{});if(error.code==='ASSET_VERIFICATION_FAILED'){await output.close();await clear(part);await clear(meta);}throw error;}
  finally{await output.close();}
  if(received!==pin.bytes)throw fail('Asset download is incomplete; retry to resume retained bytes');
  if(await digest(part)!==pin.sha256){await clear(part);await clear(meta);throw fail('Asset SHA256 differs from the pinned checksum');}
  scoped.throwIfAborted();await rename(part,path);await clear(meta);
  return {path,verified:true,reused:false,sha256:pin.sha256,bytes:pin.bytes};
 }finally{await ownership.release();}
}
