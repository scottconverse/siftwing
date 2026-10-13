import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,existsSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {manageWindowsInstall} from '../packages/installer/windows.mjs';

test('deep root and ZIP entry fail with INSTALL_PATH_TOO_LONG before install folders exist',async()=>{
 const temp=mkdtempSync(join(tmpdir(),'siftwing-path-')),archive=join(temp,'small.zip'),root=join(temp,'a'.repeat(100));
 try{
  execFileSync('python',['-c','import zipfile,sys\nwith zipfile.ZipFile(sys.argv[1],"w") as z:z.writestr("nested/"+"b"*140+"/file.txt","x")',archive]);
  const bytes=readFileSync(archive),digest=createHash('sha256').update(bytes).digest('hex');
  const pin=role=>({id:'fixture-'+role,source:{type:'local-archive',path:archive},bytes:bytes.length,sha256:digest,format:'zip'});
  const manifest={schemaVersion:1,version:'test',qualification:'developer-reviewed-local-install',platform:'win32',architecture:'x64',assets:Object.fromEntries(['node','python','application','documents'].map(role=>[role,pin(role)])),baseline:{device:'cpu',cpuWorkers:1,optionalEngines:false},layout:{nodeExecutable:'node/node.exe',pythonExecutable:'python/python.exe',serverEntry:'application/apps/server.mjs',documentArtifacts:'documents',documentArtifactManifest:'application/manifest.json'},documentArtifactManifestSha256:'a'.repeat(64)};
  await assert.rejects(manageWindowsInstall({mode:'install',manifest,installRoot:root,offline:true}),error=>error.code==='INSTALL_PATH_TOO_LONG'&&error.message.includes('260')&&error.message.includes(root));
  assert.equal(existsSync(root),false);
 }finally{rmSync(temp,{recursive:true});}
});
