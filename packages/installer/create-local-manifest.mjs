// Reviewable local pins for the same asset cache/extractor. Never self-qualifies.
import {readFile,writeFile,lstat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {hashAssetFile,validateAssetSource} from './assets.mjs';
const here=fileURLToPath(new URL('.',import.meta.url));
async function json(path){const item=await lstat(path);if(!item.isFile()||item.isSymbolicLink()||item.size>1000000)throw Error('Bounded regular JSON receipt required');return JSON.parse(await readFile(path,'utf8'));}
export async function createLocalManifest({applicationReceipt,baselineReceipt,nodeArchive,output,browserReceipt}={}){
 const base=await json(join(here,'windows-release.json')),app=await json(resolve(applicationReceipt)),baseline=await json(resolve(baselineReceipt));
 base.qualification='local-candidate-awaiting-review';base.assets.node={...base.assets.node,source:{type:'local-archive',path:resolve(nodeArchive)}};delete base.assets.node.url;
 for(const role of ['application','python','documents']){const record=(role==='application'?app:baseline)[role];if(!record)throw Error('Missing '+role+' build receipt');base.assets[role]={id:'siftwing-'+role+'-local',source:{type:'local-archive',path:resolve(record.path)},bytes:record.bytes,sha256:record.sha256,format:'zip',maxEntries:record.maxEntries};}
 if(browserReceipt){const record=(await json(resolve(browserReceipt))).browser;if(!record?.executable)throw Error('Missing browser build receipt/executable pin');base.assets.browser={id:'siftwing-browser-local',source:{type:'local-archive',path:resolve(record.path)},bytes:record.bytes,sha256:record.sha256,format:'zip',maxEntries:record.maxEntries};base.browser={enabled:true,executable:{bytes:record.executable.bytes,sha256:record.executable.sha256}};base.layout.browserExecutable=record.executable.path;}
 for(const [role,pin] of Object.entries(base.assets)){validateAssetSource(pin);const item=await lstat(pin.source.path);if(!item.isFile()||item.isSymbolicLink()||item.size!==pin.bytes||await hashAssetFile(pin.source.path)!==pin.sha256)throw Error('Actual '+role+' archive differs from pinned build receipt');}
 base.readinessGaps=['This exact local bundle requires developer review before scratch activation','This local installation qualification is not public shipping or clean-VM qualification'];
 base.localReview={required:true,qualificationAfterReview:'developer-reviewed-local-install',shippingReady:false,artifactScope:'exact pinned local archives only',createdAt:new Date().toISOString()};
 await writeFile(resolve(output),JSON.stringify(base,null,2)+'\n',{flag:'wx'});return {output:resolve(output),qualification:base.qualification,pinsVerified:Object.keys(base.assets).length,shippingReady:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const [applicationReceipt,baselineReceipt,nodeArchive,output,browserReceipt]=process.argv.slice(2);if(!output)throw Error('Usage: create-local-manifest.mjs application-receipt baseline-receipt node-archive output.json [browser-receipt]');console.log(JSON.stringify(await createLocalManifest({applicationReceipt,baselineReceipt,nodeArchive,output,browserReceipt})));}
