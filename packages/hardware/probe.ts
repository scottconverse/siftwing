import os from 'node:os';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
const execute=promisify(execFile);
// Read-only inventory. The 32-bit AdapterRAM field is deliberately not used.
const windowsScript=String.raw`$ErrorActionPreference='Stop'; $system=Get-CimInstance Win32_ComputerSystem; $operating=Get-CimInstance Win32_OperatingSystem; $controllers=@(Get-CimInstance Win32_VideoController); $memories=@(); foreach($key in Get-ChildItem 'HKLM:\SYSTEM\CurrentControlSet\Control\Video' -ErrorAction SilentlyContinue){ foreach($sub in Get-ChildItem $key.PSPath -ErrorAction SilentlyContinue){ if($sub.PSChildName -match '^000[0-9]$'){ $value=Get-ItemProperty $sub.PSPath -ErrorAction SilentlyContinue; if($value.DriverDesc){ $memories+=@{name=$value.DriverDesc;bytes=$value.'HardwareInformation.qwMemorySize'} } } } }; @{ramBytes=$system.TotalPhysicalMemory;availableRamBytes=[long]$operating.FreePhysicalMemory*1024;availableVirtualBytes=[long]$operating.FreeVirtualMemory*1024;controllers=@($controllers|Select-Object Name,PNPDeviceID,DriverVersion,Status);memories=$memories}|ConvertTo-Json -Depth 5 -Compress`;
export async function probeHardware({commandRunner=execute}: any={}) {
  const observation:any={platform:process.platform,os:os.release(),logicalCores:os.availableParallelism(),ramBytes:os.totalmem(),availableRamBytes:os.freemem(),availableVirtualBytes:null,gpus:[],runtimes:[],warnings:[],observedAt:new Date().toISOString(),gpuPathVerified:false};
  if(process.platform==='win32') {
    try {
      const {stdout}=await commandRunner('powershell.exe',['-NoProfile','-NonInteractive','-Command',windowsScript],{timeout:15000,maxBuffer:1024*1024,windowsHide:true});
      const data=JSON.parse(String(stdout)); Object.assign(observation,{ramBytes:data.ramBytes,availableRamBytes:data.availableRamBytes,availableVirtualBytes:data.availableVirtualBytes});
      for(const gpu of data.controllers??[]) {
        const candidates=[...new Set((data.memories??[]).filter((row:any)=>row.name===gpu.Name&&Number.isSafeInteger(row.bytes)&&row.bytes>0).map((row:any)=>row.bytes))];
        observation.gpus.push({id:'gpu-'+createHash('sha256').update(gpu.PNPDeviceID??gpu.Name).digest('hex').slice(0,12),name:gpu.Name,vendor:/NVIDIA/i.test(gpu.Name)?'nvidia':/AMD|Radeon/i.test(gpu.Name)?'amd':'unknown',driverVersion:gpu.DriverVersion,status:gpu.Status,usableMemoryBytes:candidates.length===1?candidates[0]:null,freeMemoryBytes:null,memorySource:candidates.length===1?'windows_active_adapter_matching_driver_registry':'unknown',memoryConfidence:'driver_reported_not_runtime_verified'});
      }
    } catch(error:any) { observation.warnings.push({code:'WINDOWS_GPU_PROBE_UNAVAILABLE',message:error.code??error.name}); }
  }
  // NVIDIA telemetry is optional and bounded. Missing utility is not a zero-capacity GPU.
  try {
    const {stdout}=await commandRunner('nvidia-smi',['--query-gpu=name,uuid,memory.total,memory.free,driver_version','--format=csv,noheader,nounits'],{timeout:5000,maxBuffer:128*1024,windowsHide:true});
    for(const line of String(stdout).trim().split('\n')) {
      const [name,uuid,total,free,driverVersion]=line.split(',').map(value=>value.trim());
      if(!uuid||!Number.isFinite(Number(total))||!Number.isFinite(Number(free))) continue;
      const existing=observation.gpus.find((gpu:any)=>gpu.vendor==='nvidia'&&gpu.name===name);
      const record={id:'gpu-'+createHash('sha256').update(uuid).digest('hex').slice(0,12),name,vendor:'nvidia',usableMemoryBytes:Number(total)*1024**2,freeMemoryBytes:Number(free)*1024**2,driverVersion,memorySource:'nvidia-smi',memoryConfidence:'driver_reported_not_runtime_verified'};
      if(existing) Object.assign(existing,record); else observation.gpus.push(record);
    }
  } catch { /* optional utility absent or unavailable */ }
  for(const executable of ['ollama','lms']) { try { const {stdout}=await commandRunner(process.platform==='win32'?'where.exe':'which',[executable],{timeout:3000,maxBuffer:16384,windowsHide:true}); observation.runtimes.push({name:executable,commandOnPath:Boolean(String(stdout).trim()),installed:String(stdout).trim()?true:'unknown',running:'unknown'}); } catch { observation.runtimes.push({name:executable,commandOnPath:false,installed:'unknown',running:'unknown'}); } }
  return observation;
}
