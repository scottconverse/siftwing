// Reuses Wigolo-derived ensureAsset and verified ZIP publication. Wagalo Windows
// install/uninstall supplies fail-before-success metadata and preserve-data scope.
import {acquireOwnedLock} from './owned-lock.mjs';
import {provisionInstalledLifecycle,removeInstalledLifecycle,manageInstalledLifecycle} from './lifecycle.mjs';
import {ensureAsset,validateAssetSource,hashAssetFile} from './assets.mjs';
import {checkZipInstallPaths} from './zip-paths.mjs';
import {mkdir,readFile,writeFile,rename,open,lstat,unlink,rm,readdir} from 'node:fs/promises';
import {resolve,join,dirname,isAbsolute,relative} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath,pathToFileURL} from 'node:url';
const execute=promisify(execFile),here=dirname(fileURLToPath(import.meta.url));
const roles=['node','python','application','documents'];
const selectedRoles=manifest=>manifest?.browser?.enabled===true?[...roles,'browser']:[...roles];
const fail=(code,message)=>Object.assign(Error(message),{code});
const hash=b=>createHash('sha256').update(b).digest('hex');
const present=async p=>{try{return await lstat(p);}catch(e){if(e.code==='ENOENT')return null;throw e;}};
function safeRelative(p){if(typeof p!=='string'||!p||p.length>300||isAbsolute(p)||p.includes('\\')||p.split('/').some(s=>!s||s==='.'||s==='..'||/[:<>"|?*\x00-\x1f]/.test(s)))throw fail('INVALID_RELEASE_PATH','Release paths must be bounded relative slash paths');return p;}
async function noReparse(p){for(let at=resolve(p);;at=dirname(at)){const item=await present(at);if(item?.isSymbolicLink())throw fail('REPARSE_PATH_DENIED','Installer paths cannot traverse symbolic links');if(dirname(at)===at)break;}}
async function atomic(p,value){const tmp=p+'.'+randomUUID()+'.tmp';await writeFile(tmp,JSON.stringify(value,null,2)+'\n',{flag:'wx'});await rename(tmp,p);}
// Explicit development dependencies outlive the active/rollback release pair.
async function retainedReleases(root){
 const file=join(root,'retained-releases.json');await noReparse(file);const item=await present(file);if(!item)return [];
 if(!item.isFile()||item.size>16384)throw fail('INVALID_RETAINED_RELEASES','Invalid retained release declaration');
 let value;try{value=JSON.parse(await readFile(file,'utf8'));}catch{throw fail('INVALID_RETAINED_RELEASES','Invalid retained release declaration');}
 if(value?.owner!=='siftwing'||value.schemaVersion!==1||Object.keys(value).some(key=>!['owner','schemaVersion','versions'].includes(key))||!Array.isArray(value.versions)||value.versions.length>32||value.versions.some(version=>typeof version!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(version)))throw fail('INVALID_RETAINED_RELEASES','Retained releases require bounded version names');
 return [...new Set(value.versions)];
}
export function releaseReadiness(manifest){
 const gaps=[];if(manifest?.schemaVersion!==1||manifest?.platform!=='win32'||manifest?.architecture!=='x64')gaps.push('Windows x64 schemaVersion 1 manifest required');
 if(!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(manifest?.version??''))gaps.push('Bounded release version required');
 const localReview=manifest?.qualification==='developer-reviewed-local-install';
 if(manifest?.qualification!=='reviewed-release'&&!localReview)gaps.push('Release archives have not been reviewed and qualified');
 for(const role of selectedRoles(manifest)){const asset=manifest?.assets?.[role];if(!asset){gaps.push('Missing reviewed '+role+' ZIP pin');continue;}try{const source=validateAssetSource(asset);if(localReview&&source.type!=='local-archive'||!Number.isSafeInteger(asset.bytes)||asset.bytes<1||asset.bytes>10*1024**3||!/^[a-f0-9]{64}$/.test(asset.sha256)||!/^[a-z][a-z0-9-]{0,80}$/.test(asset.id)||asset.format!=='zip'||asset.maxEntries!==undefined&&(!Number.isSafeInteger(asset.maxEntries)||asset.maxEntries<1||asset.maxEntries>50000))throw Error();}catch{gaps.push('Invalid '+role+' ZIP pin');}}
 for(const field of ['nodeExecutable','pythonExecutable','serverEntry','documentArtifacts','documentArtifactManifest'])try{safeRelative(manifest?.layout?.[field]);}catch{gaps.push('Missing or invalid layout.'+field);}
 if(!/^[a-f0-9]{64}$/.test(manifest?.documentArtifactManifestSha256??''))gaps.push('Reviewed document per-file manifest hash required');
 if(manifest?.baseline?.device!=='cpu'||manifest?.baseline?.cpuWorkers!==1||manifest?.baseline?.optionalEngines!==false)gaps.push('Explicit single-worker CPU baseline without optional engines required');
 const browser=manifest?.browser;
 if(browser!==undefined&&(!browser||typeof browser!=='object'||Array.isArray(browser)||![true,false].includes(browser.enabled)||Object.keys(browser).some(key=>!['enabled','executable'].includes(key))))gaps.push('Browser role requires strict explicit enabled boolean');
 if(browser?.enabled===true){
  try{const path=safeRelative(manifest?.layout?.browserExecutable);if(!path.startsWith('browser/')||!path.toLowerCase().endsWith('.exe'))throw Error();}catch{gaps.push('Missing or invalid layout.browserExecutable beneath browser role');}
  const pin=browser.executable;if(!pin||typeof pin!=='object'||Array.isArray(pin)||Object.keys(pin).some(key=>!['bytes','sha256'].includes(key))||!Number.isSafeInteger(pin.bytes)||pin.bytes<1||pin.bytes>1024**3||!/^[a-f0-9]{64}$/.test(pin.sha256??''))gaps.push('Reviewed browser executable file bytes and SHA256 required');
 }else if(browser?.executable!==undefined||manifest?.assets?.browser!==undefined||manifest?.layout?.browserExecutable!==undefined)gaps.push('Browser assets, layout and executable pin require explicit browser.enabled true');
 return {ready:gaps.length===0,shippingReady:gaps.length===0&&manifest?.qualification==='reviewed-release',scope:localReview?'operator-local-install':'release',gaps,qualification:manifest?.qualification??'unknown'};
}
async function extract(archive,sha256,destination,{maxEntries=5000,timeoutMs=600000,signal}={}){
 try{await execute(process.platform==='win32'?'powershell.exe':'pwsh',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',join(here,'Expand-VerifiedRuntime.ps1'),'-Archive',archive,'-Sha256',sha256,'-Destination',destination,'-MaxEntries',String(maxEntries)],{windowsHide:true,timeout:timeoutMs,signal,maxBuffer:1000000});}
 catch(error){if(error.killed&&!signal?.aborted)throw fail('INSTALL_EXTRACTION_TIMEOUT','Verified runtime extraction exceeded the configured '+timeoutMs+'ms allowance');throw error;}
}
async function validateFiles(stage,manifest){
 for(const field of ['nodeExecutable','pythonExecutable','serverEntry','documentArtifactManifest']){const file=join(stage,...safeRelative(manifest.layout[field]).split('/')),item=await present(file);if(!item?.isFile()||item.isSymbolicLink())throw fail('RELEASE_FILE_MISSING',field+' is missing from the verified release');}
 const manifestFile=join(stage,manifest.layout.documentArtifactManifest),bytes=await readFile(manifestFile);if(bytes.length>1000000||hash(bytes)!==manifest.documentArtifactManifestSha256)throw fail('DOCUMENT_MANIFEST_MISMATCH','Document file manifest differs from its reviewed hash');
 const ledger=JSON.parse(bytes);if(!Array.isArray(ledger.files)||ledger.files.length<1||ledger.files.length>5000)throw fail('DOCUMENT_MANIFEST_INVALID','Invalid document file ledger');
 for(const entry of ledger.files){const file=join(stage,manifest.layout.documentArtifacts,...safeRelative(entry.path).split('/')),item=await present(file);if(!item?.isFile()||item.isSymbolicLink()||item.size!==entry.bytes||!/^[a-f0-9]{64}$/.test(entry.sha256)||await hashAssetFile(file)!==entry.sha256)throw fail('DOCUMENT_ARTIFACT_MISMATCH','A baseline document artifact failed verification');}
 if(manifest.browser?.enabled===true){const file=join(stage,...safeRelative(manifest.layout.browserExecutable).split('/'));await noReparse(file);const item=await present(file),pin=manifest.browser.executable;if(!item?.isFile()||item.isSymbolicLink()||item.size!==pin.bytes||await hashAssetFile(file)!==pin.sha256)throw fail('BROWSER_EXECUTABLE_MISMATCH','Managed browser executable failed its reviewed file size/SHA256 verification');}
}
const legacyLauncher=`# Manual start only; no startup registration or global environment changes.\n$ErrorActionPreference='Stop'\n$root=Split-Path -Parent $PSScriptRoot\n$current=Get-Content -LiteralPath (Join-Path $root 'current.json') -Raw | ConvertFrom-Json\n$config=Get-Content -LiteralPath (Join-Path $root 'config.json') -Raw | ConvertFrom-Json\n$release=Join-Path $root ('releases/'+$current.version)\n$env:SIFTWING_DATA_DIR=Join-Path $root 'data'\n$env:SIFTWING_PORT=[string]$config.port\n$env:SIFTWING_ACTOR_ROOT=Join-Path $release 'application/fixtures/actors'\n$env:SIFTWING_DOCUMENT_PYTHON=Join-Path $release $current.layout.pythonExecutable\n$env:SIFTWING_DOCUMENT_ARTIFACTS=Join-Path $release $current.layout.documentArtifacts\n$env:OMP_NUM_THREADS='1';$env:MKL_NUM_THREADS='1';$env:OPENBLAS_NUM_THREADS='1'\n$env:HF_HUB_OFFLINE='1'\n& (Join-Path $release $current.layout.nodeExecutable) (Join-Path $release $current.layout.serverEntry)\nexit $LASTEXITCODE\n`;
const launcher=legacyLauncher.replace("$env:HF_HUB_OFFLINE='1'\n","$env:HF_HUB_OFFLINE='1'\nif($current.browser.enabled -eq $true){$env:SIFTWING_BROWSER_EXECUTABLE=Join-Path $release $current.layout.browserExecutable}else{$env:SIFTWING_BROWSER_EXECUTABLE=$null}\n");
const recognizedLauncher=value=>hash(value)===hash(launcher)||hash(value)===hash(legacyLauncher);
export async function manageWindowsInstall({mode='plan',manifest,installRoot,signal,offline=false,timeoutMs=600000,port=4310,fetchImpl=fetch,extractImpl=extract}={}){
 if(!['plan','install','upgrade','rollback','uninstall'].includes(mode)||typeof installRoot!=='string'||!isAbsolute(installRoot)||!Number.isSafeInteger(port)||port<1024||port>65535)throw fail('INVALID_INSTALL_OPTIONS','Explicit absolute installRoot, supported mode and user port required');
 const root=resolve(installRoot);if(dirname(root)===root)throw fail('UNSAFE_INSTALL_ROOT','A drive root cannot be an install root');await noReparse(root);signal?.throwIfAborted();
 const readiness=releaseReadiness(manifest);if(mode==='plan')return {...readiness,mode,root,managedRoles:selectedRoles(manifest),automaticStart:false,dataPreserved:true};
 if(!['uninstall','rollback'].includes(mode)&&!readiness.ready)throw fail('RELEASE_NOT_READY',readiness.gaps.join('; '));
 if(mode==='install'||mode==='upgrade')for(const role of selectedRoles(manifest)){
  const source=validateAssetSource(manifest.assets[role]);
  if(source.type==='local-archive')await checkZipInstallPaths(source.path,root,manifest.version,role);
 }
 const marker=join(root,'siftwing-install.json'),priorItem=await present(root);let identity=null;
 if(priorItem){if(!priorItem.isDirectory())throw fail('UNOWNED_INSTALL_ROOT','Install root is not a directory');try{identity=JSON.parse(await readFile(marker,'utf8'));}catch{}if(identity?.owner!=='siftwing'||identity?.schemaVersion!==1)throw fail('UNOWNED_INSTALL_ROOT','Existing root has no Siftwing ownership marker');}
 else if(['uninstall','upgrade','rollback'].includes(mode))throw fail('INSTALL_NOT_FOUND','An owned installation is required');
 if(!priorItem){await mkdir(root,{recursive:true});await atomic(marker,{owner:'siftwing',schemaVersion:1});}
 const lock=await acquireOwnedLock(join(root,'installer.lock'),'siftwing-installer');let stage;
 try{
  const retained=await retainedReleases(root);
  const currentFile=join(root,'current.json');let previous=null;try{previous=JSON.parse(await readFile(currentFile,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
  if(mode==='install'&&previous)throw fail('ALREADY_INSTALLED','Use upgrade to replace an active release');
  if(['upgrade','rollback','uninstall'].includes(mode)&&(await manageInstalledLifecycle({mode:'status',root})).state==='RUNNING')throw fail('INSTALL_SERVICE_RUNNING','Stop the owned installed service with bin/siftwing.ps1 stop before changing releases');
  if(mode==='rollback'){
   if(!previous?.receiptId)throw fail('ROLLBACK_UNAVAILABLE','There is no prior active release');
   let receipt;try{receipt=JSON.parse(await readFile(join(root,'receipts',previous.receiptId+'.json'),'utf8'));}catch{throw fail('ROLLBACK_UNAVAILABLE','Prior release receipt is unavailable');}
   const target=receipt.previous;
   if(!target?.version||!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(target.version)||!(await present(join(root,'releases',target.version)))?.isDirectory())throw fail('ROLLBACK_UNAVAILABLE','Prior release files are unavailable');
   const receiptId='rollback-'+randomUUID();await atomic(join(root,'receipts',receiptId+'.json'),{owner:'siftwing',operation:'rollback',previous,current:target,createdAt:new Date().toISOString(),dataPreserved:true});
   await atomic(currentFile,{...target,receiptId,activatedAt:new Date().toISOString()});
   return {status:'ROLLED_BACK',previousVersion:previous.version,currentVersion:target.version,dataPreserved:true};
  }
  if(mode==='uninstall'){
   await removeInstalledLifecycle(root);const file=join(root,'bin','Start-Siftwing.ps1');if(await present(file)){if(!recognizedLauncher(await readFile(file)))throw fail('LAUNCHER_MODIFIED','Modified launcher requires manual review');await unlink(file);}
   if(previous){await mkdir(join(root,'receipts'),{recursive:true});await atomic(join(root,'receipts','deactivated-'+randomUUID()+'.json'),{owner:'siftwing',operation:'uninstall',previous,createdAt:new Date().toISOString(),dataPreserved:true,binaryFilesRetained:retained.length>0,retainedReleases:retained});await unlink(currentFile);}
   for(const name of ['bin','cache','releases']){const target=join(root,name);await noReparse(target);if(!await present(target))continue;if(name==='releases'&&retained.length){for(const entry of await readdir(target,{withFileTypes:true})){if(retained.includes(entry.name))continue;const child=join(target,entry.name);await noReparse(child);await rm(child,{recursive:true});}}else await rm(target,{recursive:true});}
   return {status:'DEACTIVATED',dataPreserved:true,configPreserved:true,cachePreserved:false,binaryFilesRetained:retained.length>0,retainedReleases:retained,processesStopped:false,automaticStart:false};
  }
  await mkdir(join(root,'cache'),{recursive:true});await mkdir(join(root,'releases'),{recursive:true});stage=join(root,'releases','.staging-'+randomUUID());await mkdir(stage);
  for(const role of selectedRoles(manifest)){signal?.throwIfAborted();const pin=manifest.assets[role],cache=join(root,'cache',pin.id+'.asset');if(offline&&pin.source?.type!=='local-archive'&&!await present(cache))throw fail('OFFLINE_ASSET_MISSING','Verified cached '+role+' archive required');const asset=await ensureAsset(pin,{cacheDir:join(root,'cache'),signal,timeoutMs,fetchImpl:offline?async()=>{throw fail('OFFLINE_ASSET_INVALID','Offline cache failed verification');}:fetchImpl});await checkZipInstallPaths(asset.path,root,manifest.version,role);await extractImpl(asset.path,pin.sha256,join(stage,role),{maxEntries:pin.maxEntries??5000,timeoutMs,signal});}
  await validateFiles(stage,manifest);signal?.throwIfAborted();
  const destination=join(root,'releases',manifest.version);if(await present(destination))throw fail('RELEASE_EXISTS','Release version already exists; do not overwrite immutable bytes');await rename(stage,destination);stage=null;
  await mkdir(join(root,'data'),{recursive:true});await mkdir(join(root,'bin'),{recursive:true});await mkdir(join(root,'receipts'),{recursive:true});
  if(!await present(join(root,'config.json')))await atomic(join(root,'config.json'),{schemaVersion:1,port,cpuWorkers:1,optionalEngines:false});
  const launcherPath=join(root,'bin','Start-Siftwing.ps1');if(await present(launcherPath)&&!recognizedLauncher(await readFile(launcherPath)))throw fail('LAUNCHER_MODIFIED','Modified launcher requires manual review');await writeFile(launcherPath,launcher);await provisionInstalledLifecycle(root);
  const activated={version:manifest.version,layout:manifest.layout,browser:manifest.browser?.enabled===true?manifest.browser:{enabled:false},manifestSha256:hash(JSON.stringify(manifest)),activatedAt:new Date().toISOString(),runtimeExecuted:false,ocrExecuted:false};
  const receiptId='install-'+randomUUID(),receipt={owner:'siftwing',operation:mode,previous,current:activated,dataPreserved:true,automaticStart:false,shippingReady:readiness.shippingReady,reviewScope:readiness.scope,releaseQualification:manifest.qualification,qualification:'verified-archives-and-files-not-runtime-execution',state:'prepared-until-current-pointer-confirms'};await atomic(join(root,'receipts',receiptId+'.json'),receipt);await atomic(currentFile,{...activated,receiptId});
  if(mode==='upgrade'){
   const releases=join(root,'releases'),keep=new Set([manifest.version,previous?.version,...retained]);
   for(const entry of await readdir(releases,{withFileTypes:true}))if(entry.isDirectory()&&!entry.isSymbolicLink()&&!keep.has(entry.name)&&/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(entry.name)){const target=join(releases,entry.name);if(relative(releases,target).startsWith('..'))throw fail('UNSAFE_RELEASE_PRUNE','Release cleanup escaped its owned root');await noReparse(target);await rm(target,{recursive:true});}
  }
  return {status:'INSTALLED_NOT_STARTED',...receipt,state:'activated'};
 }finally{if(stage){if(dirname(stage)!==join(root,'releases')||!stage.startsWith(join(root,'releases','.staging-')))throw fail('UNSAFE_STAGE_CLEANUP','Stage cleanup scope changed');await rm(stage,{recursive:true});}await lock.release();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{const [mode,manifestPath,installRoot,offlineFlag]=process.argv.slice(2);if(!mode||!installRoot||offlineFlag&&!['--offline'].includes(offlineFlag))throw fail('INVALID_INSTALL_OPTIONS','Usage: windows.mjs plan|install|upgrade|rollback|uninstall manifest.json installRoot [--offline]');const manifest=['uninstall','rollback'].includes(mode)?null:JSON.parse(await readFile(resolve(manifestPath),'utf8'));console.log(JSON.stringify(await manageWindowsInstall({mode,manifest,installRoot,offline:offlineFlag==='--offline'}),null,2));}catch(error){console.error(JSON.stringify({ok:false,code:error.code??'INSTALL_FAILED',message:error.message}));process.exitCode=1;}
}
