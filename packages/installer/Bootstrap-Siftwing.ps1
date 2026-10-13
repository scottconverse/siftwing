#requires -Version 5.1
[CmdletBinding()]
param([ValidateSet('plan','bootstrap')][string]$Mode='plan',[string]$BootstrapRoot=(Join-Path $env:LOCALAPPDATA 'SiftwingBootstrap'),[string]$CachedArchive,[switch]$Offline,[ValidateRange(1,300)][int]$TimeoutSeconds=120)
# Reuses Wigolo checksum-first private runtime flow and the existing ZIP extractor.
# No Node/Pwsh dependency, PATH mutation, application activation or autostart.
$ErrorActionPreference='Stop'
$pin=@{id='node-windows-x64';version='24.21.0';url='https://nodejs.org/dist/v24.21.0/node-v24.21.0-win-x64.zip';bytes=37618919;sha256='158f7685b44de51f6c0df1d153526cbcd3e1bc739a8dfc607721cef75de9e541'}
function Assert-Regular([string]$Path){$item=Get-Item -Force -LiteralPath $Path;if($item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)){throw 'BOOTSTRAP_REGULAR_FILE_REQUIRED'}}
function Get-Digest([string]$Path){Assert-Regular $Path;$stream=[IO.File]::OpenRead($Path);$hasher=[Security.Cryptography.SHA256]::Create();try{return ([BitConverter]::ToString($hasher.ComputeHash($stream))).Replace('-','').ToLowerInvariant()}finally{$stream.Dispose();$hasher.Dispose()}}
function Assert-Archive([string]$Path){Assert-Regular $Path;if((Get-Item -Force -LiteralPath $Path).Length -ne $pin.bytes -or (Get-Digest $Path) -cne $pin.sha256){throw 'BOOTSTRAP_CHECKSUM_MISMATCH'}}
if($BootstrapRoot -notmatch '^(?:[A-Za-z]:[\\/]|\\\\[^\\]+\\[^\\]+\\)'){throw 'BOOTSTRAP_ABSOLUTE_ROOT_REQUIRED'}
$root=[IO.Path]::GetFullPath($BootstrapRoot).TrimEnd('\','/');if($root -eq [IO.Path]::GetPathRoot($root).TrimEnd('\','/')){throw 'BOOTSTRAP_DRIVE_ROOT_DENIED'}
for($at=$root;$at;$at=[IO.Path]::GetDirectoryName($at)){if(Test-Path -LiteralPath $at){$item=Get-Item -Force -LiteralPath $at;if(!$item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)){throw 'BOOTSTRAP_REPARSE_ROOT_DENIED'}}}
if($Mode -eq 'plan'){@{mode=$Mode;root=$root;pin=$pin;nodeRequired=$false;powershell7Required=$false;automaticStart=$false;applicationReady=$false}|ConvertTo-Json -Depth 5;exit 0}
$marker=Join-Path $root 'bootstrap-owner.json'
if(Test-Path -LiteralPath $root){Assert-Regular $marker;$owner=Get-Content -LiteralPath $marker -Raw|ConvertFrom-Json;if($owner.owner -cne 'siftwing-bootstrap' -or $owner.schemaVersion -ne 1){throw 'BOOTSTRAP_UNOWNED_ROOT'}}else{[void][IO.Directory]::CreateDirectory($root);[IO.File]::WriteAllText($marker,'{"owner":"siftwing-bootstrap","schemaVersion":1}')}
$lock=$null;$part=$null;$request=$null;$response=$null
try {
 $lock=[IO.File]::Open((Join-Path $root 'bootstrap.lock'),[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
 $cache=Join-Path $root ($pin.id+'.asset')
 if(Test-Path -LiteralPath $cache){Assert-Archive $cache}else{
  $part=Join-Path $root ('.download-'+[Guid]::NewGuid().ToString('N')+'.part')
  if($CachedArchive){$source=[IO.Path]::GetFullPath($CachedArchive);Assert-Archive $source;[IO.File]::Copy($source,$part,$false)}else{
   if($Offline){throw 'BOOTSTRAP_OFFLINE_CACHE_MISSING'}
   # TLS choice applies only to this PowerShell process; restore it afterward.
   $priorTls=[Net.ServicePointManager]::SecurityProtocol
   try {
    [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
    $request=[Net.HttpWebRequest]::Create($pin.url);$request.AllowAutoRedirect=$false;$request.Timeout=$TimeoutSeconds*1000;$request.ReadWriteTimeout=$TimeoutSeconds*1000;$request.Credentials=$null;$request.UseDefaultCredentials=$false
    $response=$request.GetResponse();if([int]$response.StatusCode -ne 200 -or $response.ContentLength -ge 0 -and $response.ContentLength -ne $pin.bytes){throw 'BOOTSTRAP_DOWNLOAD_HEADERS_INVALID'}
    $input=$response.GetResponseStream();$output=[IO.File]::Open($part,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None);$clock=[Diagnostics.Stopwatch]::StartNew();$buffer=New-Object byte[] 1048576;[long]$received=0
    try {while(($count=$input.Read($buffer,0,$buffer.Length)) -gt 0){$received+=$count;if($received -gt $pin.bytes -or $clock.Elapsed.TotalSeconds -gt $TimeoutSeconds){throw 'BOOTSTRAP_DOWNLOAD_LIMIT'};$output.Write($buffer,0,$count)};if($received -ne $pin.bytes){throw 'BOOTSTRAP_DOWNLOAD_INCOMPLETE'}}finally{$input.Dispose();$output.Dispose()}
   }finally{if($response){$response.Dispose()};if($request){$request.Abort()};[Net.ServicePointManager]::SecurityProtocol=$priorTls}
  }
  Assert-Archive $part;[IO.File]::Move($part,$cache);$part=$null
 }
 $runtime=Join-Path $root 'node-24.21.0';$receiptFile=Join-Path $root 'bootstrap-receipt.json';$node=Join-Path $runtime 'node-v24.21.0-win-x64/node.exe';$reused=Test-Path -LiteralPath $runtime
 if($reused){Assert-Regular $receiptFile;$receipt=Get-Content -LiteralPath $receiptFile -Raw|ConvertFrom-Json;if($receipt.archiveSha256 -cne $pin.sha256 -or (Get-Digest $node) -cne $receipt.nodeSha256){throw 'BOOTSTRAP_RUNTIME_CHANGED'}}else{
  $extraction=& (Join-Path $PSScriptRoot 'Expand-VerifiedRuntime.ps1') -Archive $cache -Sha256 $pin.sha256 -Destination $runtime
  $verified=$extraction|ConvertFrom-Json;if(!$verified.verified){throw 'BOOTSTRAP_EXTRACTION_FAILED'}
 }
 $version=& $node -p 'process.versions.node';if($LASTEXITCODE -ne 0 -or $version -cne $pin.version){throw 'BOOTSTRAP_RUNTIME_VERSION_MISMATCH'}
 $receipt=@{schemaVersion=1;owner='siftwing-bootstrap';archiveSha256=$pin.sha256;nodeSha256=(Get-Digest $node);nodeExecutable=$node;version=$version;reused=[bool]$reused;powershellVersion=$PSVersionTable.PSVersion.ToString();nodeRequired=$false;powershell7Required=$false;applicationActivated=$false;modelExecuted=$false}
 [IO.File]::WriteAllText($receiptFile,($receipt|ConvertTo-Json -Depth 4));$receipt|ConvertTo-Json -Depth 4
}finally{if($part -and [IO.File]::Exists($part)){[IO.File]::Delete($part)};if($lock){$lock.Dispose();[IO.File]::Delete((Join-Path $root 'bootstrap.lock'))}}
