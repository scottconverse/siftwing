import{test}from'node:test';import assert from'node:assert/strict';import{mkdtempSync,rmSync,readFileSync,writeFileSync}from'node:fs';import{join}from'node:path';import{tmpdir}from'node:os';
import{createDocuments}from'../packages/documents/service.ts';import{createEvidenceStore}from'../packages/evidence/index.ts';
test('document dispatcher consumes fresh profile policy, bounded CPU pool and truthful failure receipts without inference',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'documents-policy-')),evidence=createEvidenceStore(dir);let service,probes=0,workers=0,fail=false,releases=[];
 const observation={logicalCores:8,availableRamBytes:32*1024**3,gpus:[{id:'fixturegpu',name:'Radeon8060S',vendor:'amd',usableMemoryBytes:null}],source:'injected fixture'};
 const source=evidence.acquire({sourceUrl:'https://example.org/fixture.pdf',contentType:'application/pdf',bytes:Buffer.from('%PDF-1.7 fixture only'),text:''});
 const runWorker=async(_python,_script,requestPath)=>{workers++;const request=JSON.parse(readFileSync(requestPath));if(fail)throw Object.assign(Error('fixture worker failed'),{code:'FIXTURE_WORKER_FAILED'});await new Promise(r=>releases.push(r));writeFileSync(join(request.outputDir,'result.json'),JSON.stringify({ok:true,status:'PARTIAL',text:'',ledger:{pages:[]},passages:[],receipt:{device:'cpu',modelCalls:[],modelCallsComplete:false}}));};
 try{
  assert.throws(()=>createDocuments({dataDir:dir,evidenceStore:evidence,hardwareOverrides:{profile:'invalid'}}),'invalid policy rejected before worker dispatch');
  service=createDocuments({dataDir:dir,evidenceStore:evidence,hardwareOverrides:{cpuOcrWorkers:2,profile:'strix-halo-128',residentOcr:true,strongerEngine:'paddle'},hardwareProbe:async()=>{probes++;return observation;},runWorker});
  const a=service.process({evidenceId:source.id}),b=service.process({evidenceId:source.id}),c=service.process({evidenceId:source.id});
  for(let i=0;i<100&&workers<2;i++)await new Promise(r=>setTimeout(r,2));assert.equal(workers,2);assert.equal(probes,3,'each job takes fresh observation even when queued');assert.equal(service.catalog().baseline.cpuWorkers,2);
  releases.shift()();const first=await a;for(let i=0;i<100&&workers<3;i++)await new Promise(r=>setTimeout(r,2));assert.equal(workers,3);releases.splice(0).forEach(r=>r());await Promise.all([b,c]);
  assert.equal(first.receipt.hardware.detectedProfile,'generic');assert.equal(first.receipt.hardware.effectiveProfile,'strix-halo-128');assert.equal(first.receipt.hardware.gpuPathVerified,false);assert.equal(first.receipt.device,'cpu');assert.equal(first.receipt.cpuWorkers,2);assert.equal(first.receipt.hardware.limits.strongerEngine,'paddle');assert.equal(first.receipt.hardware.limits.autoLoad,false);
  fail=true;let failed;try{await service.process({evidenceId:source.id});}catch(error){failed=error;}const retained=service.get(failed.documentId);assert.equal(retained.receipt.hardware.effectiveProfile,'strix-halo-128');assert.equal(retained.error.code,'FIXTURE_WORKER_FAILED');
  observation.availableRamBytes=1024;await assert.rejects(service.process({evidenceId:source.id}),error=>{assert.equal(service.get(error.documentId).receipt.hardware.gpuPathVerified,false);return error.code==='MEMORY_PRESSURE';});assert.equal(workers,4,'memory admission failure dispatches no worker');
 }finally{releases.splice(0).forEach(r=>r());await service?.close();evidence.close();rmSync(dir,{recursive:true});}
});
