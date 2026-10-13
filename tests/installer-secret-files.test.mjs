import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {buildLifecycleSpawnEnv} from '../packages/installer/lifecycle.mjs';

test('secretFiles overrides inherited key, warns without disclosing it, and preserves inherited fallback',async()=>{
 const scratch=resolve('work/m6-data');mkdirSync(scratch,{recursive:true});const root=mkdtempSync(join(scratch,'secret-'));
 try{
  const key=join(root,'key.txt'),synthetic='fixture-only-key';writeFileSync(key,synthetic+'\n');
  const available=await buildLifecycleSpawnEnv({secretFiles:{M4_GATEWAY:key}},{SIFTWING_SECRET_M4_GATEWAY:'inherited'});
  assert.equal(available.env.SIFTWING_SECRET_M4_GATEWAY,synthetic);assert.deepEqual(available.warnings,[]);
  const missing=join(root,'missing.txt'),fallback=await buildLifecycleSpawnEnv({secretFiles:{M4_GATEWAY:missing}},{SIFTWING_SECRET_M4_GATEWAY:'inherited'});
  assert.equal(fallback.env.SIFTWING_SECRET_M4_GATEWAY,'inherited');assert.equal(fallback.warnings.length,1);assert.match(fallback.warnings[0],/SECRET_FILE_UNAVAILABLE/);assert.ok(!fallback.warnings[0].includes(synthetic));
  const noFallback=await buildLifecycleSpawnEnv({secretFiles:{M4_GATEWAY:missing}},{});
  assert.equal(noFallback.env.SIFTWING_SECRET_M4_GATEWAY,undefined);assert.equal(noFallback.warnings.length,1);
  const configPath=join(root,'config.json'),scriptPath=join(root,'write.ps1');writeFileSync(scriptPath,`param([string]$ConfigPath,[string]$KeyPath)\n$config=[pscustomobject]@{schemaVersion=1;port=4310;secretFiles=[pscustomobject]@{M4_GATEWAY=$KeyPath}}\n[IO.File]::WriteAllText($ConfigPath,($config|ConvertTo-Json -Depth 20)+"\`n",(New-Object Text.UTF8Encoding $false))\n`);
  execFileSync(process.platform==='win32'?'powershell.exe':'pwsh',['-NoProfile','-ExecutionPolicy','Bypass','-File',scriptPath,configPath,key]);
  const bytes=readFileSync(configPath);assert.notEqual(bytes[0],0xef,'PowerShell config must have no UTF-8 BOM');assert.equal(JSON.parse(bytes.toString('utf8')).secretFiles.M4_GATEWAY,key);
 }finally{rmSync(root,{recursive:true});}
});
