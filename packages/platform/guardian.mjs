import { spawn } from 'node:child_process';
// The IPC channel closes on supervisor death. Terminate this trusted native
// Actor's process tree rather than relying on stale/reusable persisted PIDs.
process.on('disconnect',()=>{
 if(process.platform==='win32')spawn('taskkill',['/PID',String(process.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});
 else {try{process.kill(-process.pid,'SIGKILL');}catch{process.exit(1);}}
});
// Monitor parent death without keeping a completed Actor alive.
process.channel?.unref();
