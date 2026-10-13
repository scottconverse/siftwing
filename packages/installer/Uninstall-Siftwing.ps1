#requires -Version 5.1
param([string]$InstallRoot=(Split-Path -Parent $PSScriptRoot),[string]$BootstrapRoot=(Join-Path $env:LOCALAPPDATA 'SiftwingBootstrap'),[string]$ShortcutFolder=(Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Siftwing'))
$ErrorActionPreference='Stop'
if(Test-Path -LiteralPath (Join-Path $InstallRoot 'current.json')){
 $stopped=& (Join-Path $InstallRoot 'bin/siftwing.ps1') stop | ConvertFrom-Json
 if($stopped.state -cne 'STOPPED'){throw 'SIFTWING_STOP_FAILED'}
}
& (Join-Path $InstallRoot 'installer/Manage-Siftwing.ps1') -Mode uninstall -InstallRoot $InstallRoot -BootstrapRoot $BootstrapRoot -ShortcutFolder $ShortcutFolder -Offline
exit $LASTEXITCODE
