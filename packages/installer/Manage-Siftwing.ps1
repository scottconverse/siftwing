#requires -Version 5.1
[CmdletBinding()]
param([ValidateSet('plan','install','upgrade','uninstall')][string]$Mode='plan',[string]$Manifest,[string]$InstallRoot=(Join-Path $env:LOCALAPPDATA 'Siftwing'),[string]$BootstrapNode,[string]$BootstrapRoot=(Join-Path $env:LOCALAPPDATA 'SiftwingBootstrap'),[string]$CachedNodeArchive,[string]$GatewayKeyFile,[switch]$Offline)
# Explicit executable or checksum-pinned private bootstrap. No PATH mutation, service registration,
# model warmup or app shutdown. Extracted managed Node is used by manual launcher.
$ErrorActionPreference='Stop'
if(!$Manifest){$Manifest=Join-Path $PSScriptRoot 'windows-release.json'}
if(!$BootstrapNode){
 if($Mode -ne 'uninstall'){
  $release=Get-Content -LiteralPath $Manifest -Raw|ConvertFrom-Json
  if($Mode -eq 'plan'){@{mode='plan';ready=$false;qualification=$release.qualification;gaps=@($release.readinessGaps);bootstrapAvailable=$true;preinstalledNodeRequired=$false;powershell7Required=$false;automaticStart=$false}|ConvertTo-Json -Depth 5;exit 0}
  if($release.qualification -cne 'reviewed-release' -and $release.qualification -cne 'developer-reviewed-local-install'){throw 'RELEASE_NOT_READY: product archives are not a reviewed release; bootstrap will not activate them'}
 }
 $bootstrapArgs=@{Mode='bootstrap';BootstrapRoot=$BootstrapRoot;Offline=$Offline}
 if($CachedNodeArchive){$bootstrapArgs.CachedArchive=$CachedNodeArchive}
 $bootstrapResult=& (Join-Path $PSScriptRoot 'Bootstrap-Siftwing.ps1') @bootstrapArgs|ConvertFrom-Json
 $BootstrapNode=$bootstrapResult.nodeExecutable
}
if($BootstrapNode -notmatch '^(?:[A-Za-z]:[\\/]|\\\\[^\\]+\\[^\\]+\\)'){throw 'An explicit absolute bootstrap Node executable is required'}
$bootstrapItem=Get-Item -LiteralPath $BootstrapNode
if($bootstrapItem.PSIsContainer -or ($bootstrapItem.Attributes -band [IO.FileAttributes]::ReparsePoint)){throw 'Bootstrap Node must be a regular executable'}
$version=& $BootstrapNode -p 'process.versions.node'
if($LASTEXITCODE -ne 0 -or $version -notmatch '^24\.(\d+)\.(\d+)$' -or [int]$Matches[1] -lt 21){throw 'Bootstrap Node must satisfy >=24.21.0 <25'}
$installerArgs=@((Join-Path $PSScriptRoot 'windows.mjs'),$Mode,$Manifest,[IO.Path]::GetFullPath($InstallRoot))
if($Offline){$installerArgs+='--offline'}
& $BootstrapNode @installerArgs
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
if($GatewayKeyFile -and $Mode -in @('install','upgrade')){
 $keyPath=[IO.Path]::GetFullPath($GatewayKeyFile)
 $keyItem=Get-Item -LiteralPath $keyPath
 if($keyItem.PSIsContainer -or ($keyItem.Attributes -band [IO.FileAttributes]::ReparsePoint)){throw 'Gateway key must be a regular file'}
 $configPath=Join-Path ([IO.Path]::GetFullPath($InstallRoot)) 'config.json'
 $config=Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json
 if(!$config.secretFiles){$config | Add-Member -NotePropertyName secretFiles -NotePropertyValue ([pscustomobject]@{}) -Force}
 $config.secretFiles | Add-Member -NotePropertyName M4_GATEWAY -NotePropertyValue $keyPath -Force
 [IO.File]::WriteAllText($configPath,($config|ConvertTo-Json -Depth 20)+"`n",(New-Object Text.UTF8Encoding $false))
}
exit 0
