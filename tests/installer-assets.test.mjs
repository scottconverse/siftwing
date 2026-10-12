import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {ensureAsset} from '../packages/installer/assets.mjs';
const payload=Buffer.from('Pinned installer fixture bytes.');
const pin={id:'node-fixture',url:'https://example.com/pinned.zip',bytes:payload.length,sha256:createHash('sha256').update(payload).digest('hex')};
function setup(t){const directory=mkdtempSync(join(tmpdir(),'siftwing-assets-'));t.after(()=>rmSync(directory,{recursive:true}));return directory;}
test('pinned installer asset is verified before becoming reusable, and a modified cache never passes',async t=>{
 const directory=setup(t);let requests=0;
 const fetchImpl=async()=>{requests++;return new Response(payload,{headers:{'content-length':String(payload.length),etag:'"pin-v1"'}});};
 const result=await ensureAsset(pin,{cacheDir:directory,fetchImpl});
 assert.equal(result?.verified,true,'asset cannot be used without complete checksum verification');
 assert.deepEqual(readFileSync(result.path),payload);
 assert.equal((await ensureAsset(pin,{cacheDir:directory,fetchImpl})).reused,true);
 assert.equal(requests,1);
 const {writeFileSync}=await import('node:fs');writeFileSync(result.path,'corrupt');
 assert.equal((await ensureAsset(pin,{cacheDir:directory,fetchImpl})).reused,false);
 assert.equal(requests,2);
});
test('interrupted asset download resumes the exact pinned bytes with Range and validator before final verification',async t=>{
 const directory=setup(t);let first=true;const requests=[];
 const fetchImpl=async(_url,options)=>{requests.push(options);if(first){first=false;let emitted=false;return new Response(new ReadableStream({pull(controller){if(!emitted){emitted=true;controller.enqueue(payload.subarray(0,10));}else controller.error(new Error('fixture interruption'));}}),{headers:{etag:'"pin-v1"'}});}return new Response(payload.subarray(10),{status:206,headers:{etag:'"pin-v1"','content-range':`bytes 10-${payload.length-1}/${payload.length}`}});};
 let failed=false;try{await ensureAsset(pin,{cacheDir:directory,fetchImpl});}catch{failed=true;}
 assert.equal(failed,true,'interruption cannot return an installable asset');
 const recovered=await ensureAsset(pin,{cacheDir:directory,fetchImpl});
 assert.equal(recovered?.verified,true);
 assert.equal(requests[1].headers.Range,'bytes=10-');
 assert.equal(requests[1].headers['If-Range'],'"pin-v1"');
 assert.deepEqual(readFileSync(recovered.path),payload);
});
test('asset pins and downloads fail closed on missing hashes, traversal, excess bytes and wrong checksums',async t=>{
 const directory=setup(t);let requested=0;
 const fetchImpl=async()=>{requested++;return new Response(payload);};
 for(const invalid of [{...pin,id:'../escape'},{...pin,sha256:''},{...pin,url:'http://example.com/pinned.zip'},{...pin,bytes:0}]){
  let failed=false;try{await ensureAsset(invalid,{cacheDir:directory,fetchImpl});}catch{failed=true;}
  assert.equal(failed,true,'invalid pin must never reach download');
 }
 assert.equal(requested,0);
 for(const body of [Buffer.concat([payload,Buffer.from('extra')]),Buffer.alloc(payload.length,65)]){
  let failed=false;try{await ensureAsset(pin,{cacheDir:directory,fetchImpl:async()=>new Response(body)});}catch{failed=true;}
  assert.equal(failed,true);assert.equal(existsSync(join(directory,pin.id+'.asset')),false);
 }
});
test('resumed assets reject changed validators and incorrect ranges without publishing a final file',async t=>{
 for(const variant of ['validator','start','total']){
  const directory=setup(t);let first=true;
  const fetchImpl=async()=>{
   if(first){first=false;let emitted=false;return new Response(new ReadableStream({pull(controller){if(!emitted){emitted=true;controller.enqueue(payload.subarray(0,10));}else controller.error(new Error('fixture interruption'));}}),{headers:{etag:'"pin-v1"'}});}
   return new Response(payload.subarray(10),{status:206,headers:{etag:variant==='validator'?'"pin-v2"':'"pin-v1"','content-range':`bytes ${variant==='start'?9:10}-${payload.length-1}/${variant==='total'?payload.length+1:payload.length}`}});
  };
  await assert.rejects(ensureAsset(pin,{cacheDir:directory,fetchImpl}),/fixture interruption/);
  await assert.rejects(ensureAsset(pin,{cacheDir:directory,fetchImpl}),/range or validator/);
  assert.equal(existsSync(join(directory,pin.id+'.asset')),false);
 }
});
test('cancellation during cached verification cannot return an installable asset',async t=>{
 const directory=setup(t),fetchImpl=async()=>new Response(payload);
 await ensureAsset(pin,{cacheDir:directory,fetchImpl});
 const controller=new AbortController();
 const pending=ensureAsset(pin,{cacheDir:directory,fetchImpl,signal:controller.signal});
 queueMicrotask(()=>controller.abort(new Error('fixture cancelled')));
 await assert.rejects(pending,/fixture cancelled/);
});
