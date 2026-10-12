import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {Platform} from '../packages/platform/index.mjs';
import {createHttpService} from '../apps/server.mjs';

test('startup TOML policy reaches shared service consumers and changes only after restart',async()=>{
 const dataDir=mkdtempSync(join(tmpdir(),'siftwing-config-runtime-')),path=join(dataDir,'siftwing.toml');
 const platform=new Platform({dataDir,actorRoot:resolve('fixtures/actors')}),token='owned-configuration-runtime-fixture-token';let service,probes=0;
 const hardwareProbe=async()=>{probes++;return{logicalCores:4,gpus:[],availableRamBytes:32*1024**3,availableVirtualBytes:32*1024**3};};
 const call=async(name,args={})=>{const r=await fetch(service.url+'/v1/tools/'+name,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(args)});assert.equal(r.status,200);return(await r.json()).data;};
 try{
  writeFileSync(path,'[hardware]\nprofile="nvidia-16gb"\ncontext_tokens=4096\ncpu_ocr_workers=1\nresident_ocr=false\n[discovery]\nengine_order=["mojeek","duckduckgo"]\n');
  service=await createHttpService({platform,token,configPath:path,configRequired:true,hardwareProbe});
  assert.equal(probes,0,'startup configuration must not run a model or physical hardware probe');
  const configuration=await call('config_read');assert.equal(configuration.present,true);assert.equal(configuration.hardwareOverrides.profile,'nvidia-16gb');assert.ok(configuration.configHash);assert.equal('path' in configuration,false);
  assert.deepEqual(platform.discovery.catalog().defaultEngineOrder,['mojeek','duckduckgo']);
  assert.equal((await call('document_catalog')).baseline.cpuWorkers,1);
  const doctor=await call('doctor');assert.equal(doctor.hardware.detectedProfile,'generic');assert.equal(doctor.hardware.effectiveProfile,'nvidia-16gb');assert.equal(doctor.hardware.limits.contextTokens,4096);assert.equal(doctor.configuration.configHash,configuration.configHash);
  const temporary=await call('hardware_doctor',{overrides:{profile:'generic'}});assert.equal(temporary.effectiveProfile,'generic');assert.equal(temporary.limits.contextTokens,4096);assert.equal((await call('config_read')).hardwareOverrides.profile,'nvidia-16gb');
  writeFileSync(path,'[hardware]\nprofile="generic"\ncpu_ocr_workers=2\n[discovery]\nengine_order=["wikipedia"]\n');
  assert.equal((await call('config_read')).configHash,configuration.configHash,'live file edit cannot silently replace active policy');
  await service.close();service=undefined;assert.equal(platform.runtimeConfiguration,undefined);
  service=await createHttpService({platform,token,configPath:path,configRequired:true,hardwareProbe});
  assert.equal((await call('config_read')).hardwareOverrides.profile,'generic');assert.equal((await call('document_catalog')).baseline.cpuWorkers,2);assert.deepEqual(platform.discovery.catalog().defaultEngineOrder,['wikipedia']);
  await service.close();service=undefined;writeFileSync(path,'[discovery]\nengine_order=["google"]\n');
  await assert.rejects(createHttpService({platform,token,configPath:path,configRequired:true,hardwareProbe}),{code:'CONFIG_INVALID'});assert.equal(platform.discovery,undefined);assert.equal(platform.broker,undefined);
 }finally{await service?.close();await platform.close();rmSync(dataDir,{recursive:true});}
});
