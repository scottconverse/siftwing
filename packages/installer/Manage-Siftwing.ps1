#requires -Version 5.1
[CmdletBinding()]
param([ValidateSet('plan','install','upgrade','rollback','uninstall')][string]$Mode='plan',[string]$Manifest,[string]$InstallRoot=(Join-Path $env:LOCALAPPDATA 'Siftwing'),[string]$BootstrapNode,[string]$BootstrapRoot=(Join-Path $env:LOCALAPPDATA 'SiftwingBootstrap'),[string]$CachedNodeArchive,[string]$GatewayKeyFile,[string]$ShortcutFolder=(Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Siftwing'),[switch]$Offline)
# Explicit executable or checksum-pinned private bootstrap. No PATH mutation, service registration,
# model warmup or app shutdown. Extracted managed Node is used by manual launcher.
$ErrorActionPreference='Stop'
if(!$Manifest){$Manifest=Join-Path $PSScriptRoot 'windows-release.json'}
if(!$BootstrapNode){
 if($Mode -notin @('uninstall','rollback')){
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
$bootstrapItem=Get-Item -Force -LiteralPath $BootstrapNode
if($bootstrapItem.PSIsContainer -or ($bootstrapItem.Attributes -band [IO.FileAttributes]::ReparsePoint)){throw 'Bootstrap Node must be a regular executable'}
$version=& $BootstrapNode -p 'process.versions.node'
if($LASTEXITCODE -ne 0 -or $version -notmatch '^24\.(\d+)\.(\d+)$' -or [int]$Matches[1] -lt 21){throw 'Bootstrap Node must satisfy >=24.21.0 <25'}
$installerArgs=@((Join-Path $PSScriptRoot 'windows.mjs'),$Mode,$Manifest,[IO.Path]::GetFullPath($InstallRoot))
if($Offline){$installerArgs+='--offline'}
& $BootstrapNode @installerArgs
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
$resolvedRoot=[IO.Path]::GetFullPath($InstallRoot)
if($GatewayKeyFile -and $Mode -in @('install','upgrade')){
 $keyPath=[IO.Path]::GetFullPath($GatewayKeyFile)
 $keyItem=Get-Item -Force -LiteralPath $keyPath
 if($keyItem.PSIsContainer -or ($keyItem.Attributes -band [IO.FileAttributes]::ReparsePoint)){throw 'Gateway key must be a regular file'}
 $configPath=Join-Path $resolvedRoot 'config.json'
 $config=Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json
 if(!$config.secretFiles){$config | Add-Member -NotePropertyName secretFiles -NotePropertyValue ([pscustomobject]@{}) -Force}
 $config.secretFiles | Add-Member -NotePropertyName M4_GATEWAY -NotePropertyValue $keyPath -Force
 [IO.File]::WriteAllText($configPath,($config|ConvertTo-Json -Depth 20)+"`n",(New-Object Text.UTF8Encoding $false))
}
if($Mode -in @('install','upgrade')){
 $installer=Join-Path $resolvedRoot 'installer'
 [void][IO.Directory]::CreateDirectory($installer)
 foreach($name in @('Manage-Siftwing.ps1','Bootstrap-Siftwing.ps1','Expand-VerifiedRuntime.ps1','Open-Siftwing.ps1','Uninstall-Siftwing.ps1','windows.mjs','zip-paths.mjs','assets.mjs','owned-lock.mjs','lifecycle.mjs','runtime-host.mjs','windows-release.json')){
  $source=Join-Path $PSScriptRoot $name;$target=Join-Path $installer $name
  if(!(Test-Path -LiteralPath $source)){throw "INSTALLER_SCRIPT_MISSING: $name"}
  if(!(Test-Path -LiteralPath $target) -or [Convert]::ToBase64String([IO.File]::ReadAllBytes($source)) -cne [Convert]::ToBase64String([IO.File]::ReadAllBytes($target))){Copy-Item -LiteralPath $source -Destination $target}
 }
 [void][IO.Directory]::CreateDirectory([IO.Path]::GetFullPath($ShortcutFolder))
 $shell=New-Object -ComObject WScript.Shell
 $target=Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
 if(!(Test-Path -LiteralPath $target)){throw 'WINDOWS_POWERSHELL_MISSING: Start Menu launcher cannot be created'}
 $entries=@(
  @{Name='Siftwing';Script=(Join-Path $installer 'Open-Siftwing.ps1');Extra=''},
  @{Name='Stop Siftwing';Script=(Join-Path $resolvedRoot 'bin/siftwing.ps1');Extra=' stop'},
  @{Name='Uninstall Siftwing';Script=(Join-Path $installer 'Uninstall-Siftwing.ps1');Extra=(' -InstallRoot "'+$resolvedRoot+'" -BootstrapRoot "'+([IO.Path]::GetFullPath($BootstrapRoot))+'" -ShortcutFolder "'+([IO.Path]::GetFullPath($ShortcutFolder))+'"')}
 )
 foreach($entry in $entries){
  $link=$shell.CreateShortcut((Join-Path $ShortcutFolder ($entry.Name+'.lnk')))
  $link.TargetPath=$target;$link.Arguments='-NoProfile -ExecutionPolicy Bypass -File "'+$entry.Script+'"'+$entry.Extra
  $link.WorkingDirectory=$resolvedRoot;$link.WindowStyle=7;$link.Save()
 }
}
if($Mode -eq 'uninstall' -and (Test-Path -LiteralPath $ShortcutFolder)){
 $shell=New-Object -ComObject WScript.Shell
 foreach($name in @('Siftwing','Stop Siftwing','Uninstall Siftwing')){
  $linkPath=Join-Path $ShortcutFolder ($name+'.lnk')
  if(Test-Path -LiteralPath $linkPath){
   $link=$shell.CreateShortcut($linkPath)
   if($link.WorkingDirectory -ceq $resolvedRoot -and $link.Arguments.Contains($resolvedRoot)){[IO.File]::Delete($linkPath)}
  }
 }
}
exit 0
