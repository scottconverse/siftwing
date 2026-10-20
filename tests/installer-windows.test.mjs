import test from 'node:test';import assert from 'node:assert/strict';import {mkdirSync,mkdtempSync,writeFileSync,readFileSync,existsSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join,resolve,sep} from 'node:path';import {execFileSync} from 'node:child_process';import {createHash} from 'node:crypto';
import {manageWindowsInstall,releaseReadiness} from '../packages/installer/windows.mjs';
import {manageInstalledLifecycle} from '../packages/installer/lifecycle.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');

test('stopped lifecycle ignores its recycled PID without contacting or stopping the new owner',async()=>{
 const root=mkdtempSync(join(tmpdir(),'siftwing-stopped-pid-'));
 try{writeFileSync(join(root,'siftwing-install.json'),JSON.stringify({owner:'siftwing',schemaVersion:1}));writeFileSync(join(root,'lifecycle-state.json'),JSON.stringify({owner:'siftwing-lifecycle',state:'STOPPED',pid:process.pid,generation:'00000000-0000-4000-8000-000000000001',nonce:'a'.repeat(64),version:'prior'}));
 for(const mode of ['status','stop']){const result=await manageInstalledLifecycle({mode,root});assert.equal(result.state,'STOPPED');assert.equal(result.pid,null);}assert.equal(process.kill(process.pid,0),true);
 }finally{rmSync(root,{recursive:true});}
});
test('standalone install and upgrade activate only verified complete releases; uninstall preserves user work',async()=>{
 const temp=mkdtempSync(join(tmpdir(),'siftwing-installer-transaction-')),root=join(temp,'owned-install'),zip=join(temp,'tiny.zip'),artifact='fixture document asset',ledger=JSON.stringify({files:[{path:'models/model.dat',bytes:Buffer.byteLength(artifact),sha256:sha(artifact)}]});
 execFileSync('python',['-c','import zipfile,json,sys\nwith zipfile.ZipFile(sys.argv[1],"w") as z:\n for name,text in json.loads(sys.argv[2]).items(): z.writestr(name,text)',zip,JSON.stringify({'node.exe':'never executed','python.exe':'never executed','apps/server.mjs':'never executed','manifest.json':ledger,'models/model.dat':artifact})]);
 const bytes=readFileSync(zip),pin=role=>({id:'fixture-'+role,source:{type:'local-archive',path:zip},bytes:bytes.length,sha256:sha(bytes),format:'zip'}),manifest={schemaVersion:1,version:'fixture-v1',qualification:'developer-reviewed-local-install',platform:'win32',architecture:'x64',assets:Object.fromEntries(['node','python','application','documents'].map(role=>[role,pin(role)])),baseline:{device:'cpu',cpuWorkers:1,optionalEngines:false},layout:{nodeExecutable:'node/node.exe',pythonExecutable:'python/python.exe',serverEntry:'application/apps/server.mjs',documentArtifacts:'documents',documentArtifactManifest:'application/manifest.json'},documentArtifactManifestSha256:sha(ledger)};
 try{
  assert.equal(releaseReadiness(manifest).ready,true,'Explicit reviewed local archives must work without dummy URLs');assert.equal(releaseReadiness(manifest).shippingReady,false);await assert.rejects(manageWindowsInstall({mode:'install',manifest:{...manifest,qualification:'local-candidate-awaiting-review'},installRoot:root,offline:true}),/reviewed/);assert.equal(existsSync(root),false);
  const invalid={...manifest,assets:{...manifest.assets,python:null}};await assert.rejects(manageWindowsInstall({mode:'install',manifest:invalid,installRoot:root}),/Missing reviewed python/);assert.equal(existsSync(root),false,'missing pins fail before root mutation');
  const installed=await manageWindowsInstall({mode:'install',manifest,installRoot:root,offline:true,fetchImpl:()=>{throw Error('local archive must not dispatch HTTP');}});assert.equal(installed.status,'INSTALLED_NOT_STARTED');assert.equal(installed.current.runtimeExecuted,false);assert.equal(existsSync(join(root,'bin','siftwing.ps1')),true,'installed product must provide its local CLI shim');assert.equal(existsSync(join(root,'bin','lifecycle-files.json')),true);await assert.rejects(manageWindowsInstall({mode:'rollback',installRoot:root}),error=>error.code==='ROLLBACK_UNAVAILABLE');writeFileSync(join(root,'data','evidence.txt'),'retained evidence');writeFileSync(join(root,'config.json'),'custom config preserved');
  const next={...manifest,version:'fixture-v2',assets:{...manifest.assets,python:{...pin('python'),id:'fixture-new-python',sha256:'0'.repeat(64)}}};await assert.rejects(manageWindowsInstall({mode:'upgrade',manifest:next,installRoot:root,offline:true,fetchImpl:()=>{throw Error('local archive must not dispatch HTTP');}}),/SHA256/);assert.equal(JSON.parse(readFileSync(join(root,'current.json'))).version,'fixture-v1','failed upgrade cannot activate partial release');assert.equal(existsSync(join(root,'releases','fixture-v2')),false);
  const upgraded=await manageWindowsInstall({mode:'upgrade',manifest:{...manifest,version:'fixture-v2'},installRoot:root,offline:true,fetchImpl:()=>{throw Error('offline must not dispatch');}});assert.equal(upgraded.previous.version,'fixture-v1');assert.equal(upgraded.current.version,'fixture-v2');assert.equal(readFileSync(join(root,'config.json'),'utf8'),'custom config preserved');
  assert.equal((await manageWindowsInstall({mode:'rollback',installRoot:root})).currentVersion,'fixture-v1');assert.equal((await manageWindowsInstall({mode:'rollback',installRoot:root})).currentVersion,'fixture-v2');
  await manageWindowsInstall({mode:'upgrade',manifest:{...manifest,version:'fixture-v3'},installRoot:root,offline:true});assert.equal(existsSync(join(root,'releases','fixture-v1')),false,'third version prunes oldest');assert.equal(existsSync(join(root,'releases','fixture-v2')),true);assert.equal(existsSync(join(root,'releases','fixture-v3')),true);
  assert.equal((await manageWindowsInstall({mode:'rollback',installRoot:root})).currentVersion,'fixture-v2');assert.equal((await manageWindowsInstall({mode:'rollback',installRoot:root})).currentVersion,'fixture-v3');
  // Explicitly retained development dependencies must survive subsequent cleanup.
  writeFileSync(join(root,'retained-releases.json'),JSON.stringify({owner:'siftwing',schemaVersion:1,versions:['../escape']}));
  await assert.rejects(manageWindowsInstall({mode:'uninstall',installRoot:root}),error=>error.code==='INVALID_RETAINED_RELEASES');
  assert.equal(existsSync(join(root,'current.json')),true,'invalid retention fails before deactivation');
  writeFileSync(join(root,'retained-releases.json'),JSON.stringify({owner:'siftwing',schemaVersion:1,versions:['fixture-v2']}));
  await manageWindowsInstall({mode:'upgrade',manifest:{...manifest,version:'fixture-v4'},installRoot:root,offline:true});
  assert.equal(existsSync(join(root,'releases','fixture-v2')),true,'development dependency is retained beyond rollback pair');
  const pinnedRemoval=await manageWindowsInstall({mode:'uninstall',installRoot:root});
  assert.equal(pinnedRemoval.binaryFilesRetained,true);assert.deepEqual(pinnedRemoval.retainedReleases,['fixture-v2']);
  assert.equal(existsSync(join(root,'releases','fixture-v2','application','apps','server.mjs')),true);
  assert.equal(existsSync(join(root,'releases','fixture-v3')),false);assert.equal(existsSync(join(root,'releases','fixture-v4')),false);
  rmSync(join(root,'retained-releases.json'));
  const removed=await manageWindowsInstall({mode:'uninstall',installRoot:root});assert.equal(removed.status,'DEACTIVATED');assert.equal(removed.processesStopped,false);assert.equal(removed.binaryFilesRetained,false);assert.equal(removed.cachePreserved,false);assert.equal(existsSync(join(root,'current.json')),false);assert.equal(existsSync(join(root,'bin')),false);assert.equal(existsSync(join(root,'cache')),false);assert.equal(existsSync(join(root,'releases')),false);assert.equal(readFileSync(join(root,'data','evidence.txt'),'utf8'),'retained evidence');assert.equal(readFileSync(join(root,'config.json'),'utf8'),'custom config preserved');assert.equal(existsSync(join(root,'receipts')),true);
 }finally{rmSync(temp,{recursive:true});}
});
test('PowerShell manager creates three shortcuts in explicit test folder and removes them on uninstall',{skip:process.platform!=='win32'},()=>{
 const scratch=resolve('work/m6-data');mkdirSync(scratch,{recursive:true});const temp=mkdtempSync(join(scratch,'shortcuts-')),root=join(temp,'install'),shortcuts=join(temp,'Start Menu'),zip=join(temp,'tiny.zip'),manifestPath=join(temp,'manifest.json');
 try{
  const artifact='fixture',ledger=JSON.stringify({files:[{path:'model.dat',bytes:artifact.length,sha256:sha(artifact)}]});
  execFileSync('python',['-c','import zipfile,json,sys\nwith zipfile.ZipFile(sys.argv[1],"w") as z:\n for name,text in json.loads(sys.argv[2]).items():z.writestr(name,text)',zip,JSON.stringify({'node.exe':'never executed','python.exe':'never executed','apps/server.mjs':'never executed','manifest.json':ledger,'model.dat':artifact})]);
  const bytes=readFileSync(zip),pin=role=>({id:'fixture-'+role,source:{type:'local-archive',path:zip},bytes:bytes.length,sha256:sha(bytes),format:'zip'});
  writeFileSync(manifestPath,JSON.stringify({schemaVersion:1,version:'fixture-shortcut',qualification:'developer-reviewed-local-install',platform:'win32',architecture:'x64',assets:Object.fromEntries(['node','python','application','documents'].map(role=>[role,pin(role)])),baseline:{device:'cpu',cpuWorkers:1,optionalEngines:false},layout:{nodeExecutable:'node/node.exe',pythonExecutable:'python/python.exe',serverEntry:'application/apps/server.mjs',documentArtifacts:'documents',documentArtifactManifest:'application/manifest.json'},documentArtifactManifestSha256:sha(ledger)}));
  const run=mode=>execFileSync('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File','packages/installer/Manage-Siftwing.ps1','-Mode',mode,'-Manifest',manifestPath,'-InstallRoot',root,'-BootstrapRoot',join(temp,'bootstrap'),'-BootstrapNode',process.execPath,'-ShortcutFolder',shortcuts,'-Offline'],{encoding:'utf8'});
  run('install');for(const name of ['Siftwing','Stop Siftwing','Uninstall Siftwing'])assert.equal(existsSync(join(shortcuts,name+'.lnk')),true,name);
  assert.equal(existsSync(join(root,'installer','Manage-Siftwing.ps1')),true);
  run('uninstall');for(const name of ['Siftwing','Stop Siftwing','Uninstall Siftwing'])assert.equal(existsSync(join(shortcuts,name+'.lnk')),false,name);
  assert.equal(existsSync(join(root,'installer','Manage-Siftwing.ps1')),true);
  run('install');for(const name of ['Siftwing','Stop Siftwing','Uninstall Siftwing'])assert.equal(existsSync(join(shortcuts,name+'.lnk')),true,'reinstall '+name);
  const linkPath=join(shortcuts,'Siftwing.lnk').replaceAll("'","''");const target=execFileSync('powershell.exe',['-NoProfile','-Command',`$l=(New-Object -ComObject WScript.Shell).CreateShortcut('${linkPath}');$l.TargetPath`],{encoding:'utf8'}).trim();assert.equal(existsSync(target),true,'Start Menu target must exist after reinstall');
 }finally{assert.ok(temp.startsWith(scratch+sep));rmSync(temp,{recursive:true});}
});
