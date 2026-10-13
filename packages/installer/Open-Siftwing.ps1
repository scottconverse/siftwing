#requires -Version 5.1
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$running=& (Join-Path $root 'bin/siftwing.ps1') start | ConvertFrom-Json
if($running.state -cne 'RUNNING'){throw 'SIFTWING_START_FAILED'}
$config=Get-Content -LiteralPath (Join-Path $root 'config.json') -Raw | ConvertFrom-Json
$token=(Get-Content -LiteralPath (Join-Path $root 'data/api-token') -Raw).Trim()
if($token.Length -lt 24){throw 'SIFTWING_TOKEN_INVALID'}
$url='http://127.0.0.1:'+([string]$config.port)+'/#token='+[uri]::EscapeDataString($token)
Start-Process -FilePath $url
