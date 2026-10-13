import {mkdir,copyFile,readFile,writeFile,lstat} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';
import {createLocalManifest} from './create-local-manifest.mjs';
import {hashAssetFile} from './assets.mjs';

const repo=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const scripts=['Manage-Siftwing.ps1','Bootstrap-Siftwing.ps1','Expand-VerifiedRuntime.ps1','Open-Siftwing.ps1','Uninstall-Siftwing.ps1','windows.mjs','zip-paths.mjs','assets.mjs','owned-lock.mjs','lifecycle.mjs','runtime-host.mjs','windows-release.json','Install-Siftwing.cmd'];
const fail=message=>{throw Error(message);};
async function run(file,args){await new Promise((done,reject)=>{const child=spawn(file,args,{cwd:repo,stdio:'inherit',windowsHide:true});child.once('error',reject);child.once('exit',(code,signal)=>code===0?done():reject(Error(`${file} exited ${code??signal}`)));});}
export async function makeReleaseKit(output){
 const kit=resolve(output),parent=dirname(kit);
 if(!kit.startsWith(join(repo,'work','m6-kit')+'\\'))fail('Kit output must be a fresh child of work/m6-kit');
 await mkdir(parent,{recursive:true});
 const python=join(repo,'work','documents-venv','Scripts','python.exe'),embed=join(repo,'work','windows-package','cache','python-embed-31210-x64.asset');
 await run(python,[join(repo,'packages','installer','build-windows.py'),'--repo',repo,'--output',kit,'--python-embed',embed]);
 const nodeArchive=join(kit,'node-windows-x64.zip');await copyFile(join(repo,'work','windows-package','cache','node-windows-x64.asset'),nodeArchive);
 const receipt=join(kit,'build-receipt.json'),manifestPath=join(kit,'manifest.json');
 await createLocalManifest({applicationReceipt:receipt,baselineReceipt:receipt,nodeArchive,output:manifestPath});
 const manifest=JSON.parse(await readFile(manifestPath,'utf8'));
 for(const role of ['node','python','application','documents']){
  const pin=manifest.assets[role],item=await lstat(pin.source.path);
  if(!item.isFile()||item.isSymbolicLink()||item.size!==pin.bytes||await hashAssetFile(pin.source.path)!==pin.sha256)fail(`Reviewed ${role} ZIP no longer matches its pin`);
 }
 manifest.qualification='developer-reviewed-local-install';
 await writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n');
 for(const name of scripts)await copyFile(join(repo,'packages','installer',name),join(kit,name));
 const command='powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Manage-Siftwing.ps1" -Mode install -Manifest "%~dp0manifest.json" -CachedNodeArchive "%~dp0node-windows-x64.zip" -Offline %*\r\n';
 await writeFile(join(kit,'Install-Siftwing.cmd'),command);
 return {kit,qualification:manifest.qualification,pinsVerified:4,version:manifest.version};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const output=process.argv[2];if(!output)fail('Usage: make-release-kit.mjs work/m6-kit/<fresh-name>');console.log(JSON.stringify(await makeReleaseKit(output)));}
