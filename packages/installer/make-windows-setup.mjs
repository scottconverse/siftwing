// Reuse reviewed runtime archives; package current application separately first.
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {resolve,join,basename,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createLocalManifest} from './create-local-manifest.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const [appReceipt,baselineReceipt,nodeArchive,compiler,outputArg]=process.argv.slice(2);
if(!outputArg)throw Error('Usage: node make-windows-setup.mjs application-receipt baseline-receipt node-archive ISCC.exe output-directory');
const output=resolve(outputArg),payload=join(output,'payload');
await mkdir(output,{recursive:true});await mkdir(payload);
const manifestPath=join(payload,'manifest.json');
// This hashes all input archives against existing build receipts before copying.
await createLocalManifest({applicationReceipt:appReceipt,baselineReceipt,nodeArchive,output:manifestPath});
const manifest=JSON.parse(await readFile(manifestPath,'utf8'));
for(const pin of Object.values(manifest.assets)){
 const name=basename(pin.source.path);await copyFile(pin.source.path,join(payload,name));pin.source.path=name;
}
manifest.qualification='developer-reviewed-local-install';
manifest.readinessGaps=['Unsigned local Windows installer; public release and clean-VM qualification not claimed'];
manifest.localReview.required=false;
await writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n');
for(const name of ['Setup-Siftwing.ps1','Manage-Siftwing.ps1','Bootstrap-Siftwing.ps1','Expand-VerifiedRuntime.ps1','Open-Siftwing.ps1','Uninstall-Siftwing.ps1','windows.mjs','zip-paths.mjs','assets.mjs','owned-lock.mjs','lifecycle.mjs','runtime-host.mjs','windows-release.json','runtime-pins.json'])await copyFile(join(here,name),join(payload,name));
const result=spawnSync(resolve(compiler),['/Qp',`/DPayloadDir=${payload}`,`/DProductVersion=${manifest.version}`,`/DOutputDir=${output}`,join(here,'Siftwing.iss')],{stdio:'inherit',windowsHide:true});
if(result.error)throw result.error;
if(result.status!==0)throw Error('SETUP_COMPILER_FAILED: '+result.status);
console.log(JSON.stringify({installer:join(output,`Siftwing-Setup-${manifest.version}.exe`),version:manifest.version,bundledLocalSearch:true}));
