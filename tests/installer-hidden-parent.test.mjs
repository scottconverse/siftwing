import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';

// %LOCALAPPDATA% sits under the hidden AppData folder; Get-Item needs -Force to see it.
test('Windows PowerShell bootstrap accepts a root beneath a hidden folder',{skip:process.platform!=='win32'},async()=>{
 const temp=await mkdtemp(join(tmpdir(),'siftwing-hidden-'));
 try{
  const hidden=join(temp,'Hidden');await mkdir(hidden);execFileSync('attrib.exe',['+h',hidden]);
  const out=execFileSync('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File','packages/installer/Bootstrap-Siftwing.ps1','-Mode','plan','-BootstrapRoot',join(hidden,'SiftwingBootstrap')],{encoding:'utf8'});
  assert.equal(JSON.parse(out).mode,'plan');
 }finally{execFileSync('attrib.exe',['-h',join(temp,'Hidden')]);await rm(temp,{recursive:true,force:true});}
});
