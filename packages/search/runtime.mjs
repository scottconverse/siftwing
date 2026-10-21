// Own the bundled engine; never discover, attach to, or stop another XERJ.
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {readFile,writeFile,mkdir,appendFile,open} from 'node:fs/promises';
import {createHash,randomInt} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {acquireOwnedLock} from '../installer/owned-lock.mjs';
const here=fileURLToPath(new URL('.',import.meta.url));
const fail=(message)=>Object.assign(Error(message),{code:'LOCAL_SEARCH_UNAVAILABLE'});
async function freePorts(){
 for(let attempt=0;attempt<12;attempt++){
  const sockets=[];
  try{
   // Keep the three server ports outside the usual Windows ephemeral range.
   // Otherwise the readiness HTTP client can consume the adjacent gRPC port.
   const first=createServer();sockets.push(first);await new Promise((ok,no)=>first.once('error',no).listen(randomInt(20000,40000),'127.0.0.1',ok));
   const port=first.address().port;if(port>65533)continue;
   for(const p of [port+1,port+2]){const s=createServer();sockets.push(s);await new Promise((ok,no)=>s.once('error',no).listen(p,'127.0.0.1',ok));}
   return port;
  }catch{}finally{await Promise.all(sockets.map(s=>new Promise(ok=>s.close(ok))));}
 }
 throw fail('Could not reserve local search ports');
}
export function createSearchRuntime({dataDir,mode='lexical'}){
 if(!['lexical','neural'].includes(mode))throw fail('Only local lexical or bundled neural search is allowed');
 const root=join(dataDir,mode==='neural'?'local-search-neural':'local-search');let starting,child,endpoint,closed=false,exit,lock,log;
 const journal=async entry=>appendFile(join(root,'processes.jsonl'),JSON.stringify({...entry,at:new Date().toISOString()})+'\n');
 async function stop(){
  if(child&&child.exitCode===null&&child.signalCode===null){child.kill();await Promise.race([exit,delay(5000).then(()=>{throw fail('Owned search process did not exit');})]);}
  if(child){let alive=false;try{process.kill(child.pid,0);alive=true;}catch(error){if(error.code!=='ESRCH')throw error;}if(alive)throw fail('Owned search PID remains alive');await journal({event:'exited',pid:child.pid,verifiedAbsent:true});child=null;}
  await log?.close();log=null;await lock?.release();lock=null;
 }
 async function start(signal){
  signal?.throwIfAborted();
  if(closed)throw fail('Local search is closed');
  const pin=JSON.parse(await readFile(join(here,'xerj-release.json'),'utf8'));
  if(process.platform!==pin.platform||process.arch!==pin.arch)throw fail('Bundled local search currently requires Windows x64');
  const exe=join(here,pin.executable),bytes=await readFile(exe);
  if(createHash('sha256').update(bytes).digest('hex')!==pin.sha256)throw fail('Bundled search executable does not match its release checksum');
  let modelDir;
  if(mode==='neural'){
   const model=JSON.parse(await readFile(join(here,'minilm-release.json'),'utf8'));modelDir=join(here,'vendor/minilm');
   for(const entry of model.files){if(!['config.json','tokenizer.json','model.safetensors','README.md'].includes(entry.name))throw fail('Invalid local embedding asset');const asset=await readFile(join(modelDir,entry.name));if(asset.length!==entry.size||createHash('sha256').update(asset).digest('hex')!==entry.sha256)throw fail('Bundled local embedding asset checksum mismatch');}
  }
  await mkdir(root,{recursive:true});lock=await acquireOwnedLock(join(root,'owner.lock'),'siftwing-local-search');
  try{
   const port=await freePorts();endpoint=`http://127.0.0.1:${port}`;
   const config=join(root,'xerj.toml');
   await writeFile(config,`[server]\nbind_address = "127.0.0.1"\ndata_dir = ${JSON.stringify(join(root,'index').replaceAll('\\','/'))}\n[rerank]\nenabled = false\n[embedding]\ndefault_endpoint = ""\n${modelDir?'local_model_dir = '+JSON.stringify(modelDir.replaceAll('\\','/'))+'\n':''}[cluster]\nenabled = false\n[limits]\nmax_process_memory_mb = 1024\n`);
   const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>!key.toUpperCase().startsWith('XERJ_')&&!key.toUpperCase().startsWith('SIFTWING_SECRET_')));
   env.XERJ_DISABLE_FEEDBACK='true';
   log=await open(join(root,'server.log'),'a');
   child=spawn(exe,['--config',config,'--insecure','--bind','127.0.0.1','--port',String(port),'--embed-mode',mode,'--no-auto-port','--disable-feedback'],{windowsHide:true,env,stdio:['ignore',log.fd,log.fd]});
   let spawnError;child.once('error',error=>{spawnError=error;});exit=new Promise(ok=>child.once('exit',ok));
   await journal({event:'started',pid:child.pid,ports:[port,port+1,port+2],executable:exe,dataDir:join(root,'index'),version:pin.version,mode});
   for(let i=0;i<100;i++){
    signal?.throwIfAborted();
    if(spawnError||child.exitCode!==null)throw fail('Bundled search failed to start; see local-search/server.log');
    try{const response=await fetch(endpoint+'/_cluster/health',{signal:signal?AbortSignal.any([signal,AbortSignal.timeout(300)]):AbortSignal.timeout(300)});if(response.ok){const settings=await fetch(endpoint+'/_xerj/rerank').then(r=>r.json());if(settings.enabled===true)throw fail('External reranking must remain disabled');return endpoint;}}catch(error){signal?.throwIfAborted();if(error.code==='LOCAL_SEARCH_UNAVAILABLE')throw error;}
    await delay(100,undefined,{signal});
   }
   throw fail('Bundled search startup timed out');
  }catch(error){await stop();throw error;}
 }
 return {
  async ready({signal}={}){signal?.throwIfAborted();if(closed)throw fail('Local search is closed');return starting??=start(signal).catch(error=>{starting=null;throw error;});},
  async close(){closed=true;await starting?.catch(()=>{});await stop();},
 };
}
