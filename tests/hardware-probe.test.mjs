import {test} from 'node:test';
import assert from 'node:assert/strict';
import {probeHardware} from '../packages/hardware/index.ts';
test('readonly Windows probe matches active driver memory, preserves conflicts as unknown and does not infer running models', async () => {
  const calls=[];
  const result=await probeHardware({commandRunner:async(command,args)=>{calls.push({command,args}); if(command==='powershell.exe') return {stdout:JSON.stringify({ramBytes:64*1024**3,availableRamBytes:20*1024**3,availableVirtualBytes:15*1024**3,controllers:[{Name:'AMD Radeon 8060S',PNPDeviceID:'test',AdapterRAM:4293918720}],memories:[{name:'AMD Radeon 8060S',bytes:64*1024**3},{name:'AMD Radeon 8060S',bytes:96*1024**3}]})}; throw Object.assign(new Error('absent'),{code:'ENOENT'});}});
  if(process.platform==='win32') {assert.equal(result.gpus[0].usableMemoryBytes,null);assert.equal(result.availableVirtualBytes,15*1024**3);}
  assert.equal(result.gpuPathVerified,false);assert.equal(result.runtimes[0].running,'unknown');assert.equal(result.runtimes[0].installed,'unknown');
  assert.ok(calls.every(call=>!call.args.includes('load')&&!call.args.includes('run')));
});
