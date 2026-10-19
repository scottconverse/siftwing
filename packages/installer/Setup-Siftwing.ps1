#requires -Version 5.1
[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
try {
 # A packaged parent can redirect AppData even when its environment looks normal.
 Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class SiftwingPackageIdentity {
 [DllImport("kernel32.dll", CharSet=CharSet.Unicode)]
 public static extern int GetCurrentPackageFullName(ref uint length, IntPtr name);
}
'@
 [uint32]$length=0
 $identity=[SiftwingPackageIdentity]::GetCurrentPackageFullName([ref]$length,[IntPtr]::Zero)
 if($identity -ne 15700){throw 'PACKAGED_PROCESS: close setup and open it from Windows Explorer, outside Codex.'}
 $root=Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Siftwing'
 $manifest=Get-Content -LiteralPath (Join-Path $PSScriptRoot 'manifest.json') -Raw | ConvertFrom-Json
 foreach($asset in $manifest.assets.PSObject.Properties){
  $name=$asset.Value.source.path
  if(!$name -or [IO.Path]::GetFileName($name) -cne $name -or $name -match '[:\\/]'){throw 'INVALID_PAYLOAD: archive must be a filename'}
  $asset.Value.source.path=Join-Path $PSScriptRoot $name
 }
 $resolved=Join-Path $PSScriptRoot 'resolved-manifest.json'
 [IO.File]::WriteAllText($resolved,($manifest|ConvertTo-Json -Depth 30),(New-Object Text.UTF8Encoding $false))
 $mode='install'
 if(Test-Path -LiteralPath (Join-Path $root 'current.json')){$mode='upgrade'}
 # Invoke in a child so Manage-Siftwing's exit cannot bypass setup error handling.
 $shell=Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
 & $shell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'Manage-Siftwing.ps1') -Mode $mode -Manifest $resolved -InstallRoot $root -CachedNodeArchive $manifest.assets.node.source.path -Offline
 if($LASTEXITCODE -ne 0){throw "INSTALL_FAILED: installer returned $LASTEXITCODE"}
 $current=Get-Content -LiteralPath (Join-Path $root 'current.json') -Raw | ConvertFrom-Json
 if($current.version -cne $manifest.version){throw 'INSTALL_FAILED: activated version differs from setup'}
 exit 0
} catch {
 [Console]::Error.WriteLine($_.Exception.Message)
 exit 1
}
