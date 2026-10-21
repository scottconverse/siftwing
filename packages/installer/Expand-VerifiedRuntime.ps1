param([Parameter(Mandatory)][string]$Archive,[Parameter(Mandatory)][string]$Sha256,[Parameter(Mandatory)][string]$Destination,[long]$MaxExpandedBytes=2147483648,[int]$MaxEntries=5000)
# Wigolo install_runtime's checksum-before-extraction and private runtime scope,
# with Windows ZIP path validation and atomic new-version publication as glue.
$ErrorActionPreference='Stop'
# Windows PowerShell 5.1 does not load ZipArchive's assembly by default.
Add-Type -AssemblyName System.IO.Compression
# Extended Win32 paths avoid .NET Framework's legacy 260-character I/O limit.
function Get-IOPath([string]$Path){if($env:OS -eq 'Windows_NT'){if($Path.StartsWith('\\')){return '\\?\UNC\'+$Path.Substring(2)};return '\\?\'+$Path};return $Path}
$stage=$null;$zip=$null;$stream=$null
try {
 if($Sha256 -cnotmatch '^[a-f0-9]{64}$' -or $MaxExpandedBytes -lt 1 -or $MaxExpandedBytes -gt 2147483648 -or $MaxEntries -lt 1 -or $MaxEntries -gt 50000){throw 'INVALID_RUNTIME_PIN'}
 $archivePath=[IO.Path]::GetFullPath($Archive);$destinationPath=[IO.Path]::GetFullPath($Destination)
 if(Test-Path -LiteralPath $destinationPath){throw 'RUNTIME_DESTINATION_EXISTS'}
 $archiveItem=Get-Item -Force -LiteralPath $archivePath
 if($archiveItem.PSIsContainer -or ($archiveItem.Attributes -band [IO.FileAttributes]::ReparsePoint)){throw 'INVALID_RUNTIME_ARCHIVE'}
 $stream=[IO.FileStream]::new((Get-IOPath $archivePath),[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::Read,1048576,[IO.FileOptions]::SequentialScan)
 $hasher=[Security.Cryptography.SHA256]::Create()
 try {$actual=([BitConverter]::ToString($hasher.ComputeHash($stream))).Replace('-','').ToLowerInvariant()} finally {$hasher.Dispose()}
 if($actual -cne $Sha256){throw 'RUNTIME_CHECKSUM_MISMATCH'}
 $stream.Position=0
 $zip=[IO.Compression.ZipArchive]::new($stream,[IO.Compression.ZipArchiveMode]::Read,$true)
 if($zip.Entries.Count -lt 1 -or $zip.Entries.Count -gt $MaxEntries){throw 'RUNTIME_ENTRY_LIMIT'}
 $names=[Collections.Generic.Dictionary[string,bool]]::new([StringComparer]::OrdinalIgnoreCase)
 [long]$expanded=0
 foreach($entry in $zip.Entries){
  $name=$entry.FullName.Replace('\','/');$directory=$name.EndsWith('/');$name=$name.TrimEnd('/')
  if(!$name -or $name.StartsWith('/') -or [IO.Path]::IsPathRooted($name)){throw 'RUNTIME_UNSAFE_PATH'}
  foreach($segment in $name.Split('/')){if(!$segment -or $segment -in @('.','..') -or $segment -match '[<>:"|?*\x00-\x1f]' -or $segment.EndsWith('.') -or $segment.EndsWith(' ') -or $segment -match '^(?i:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)'){throw 'RUNTIME_UNSAFE_PATH'}}
  if((($entry.ExternalAttributes -shr 16) -band 61440) -eq 40960){throw 'RUNTIME_SYMLINK_DENIED'}
  if($names.ContainsKey($name)){throw 'RUNTIME_DUPLICATE_PATH'}
  $names.Add($name,$directory)
  $expanded+=$entry.Length
  if($entry.Length -gt 536870912 -or $expanded -gt $MaxExpandedBytes){throw 'RUNTIME_EXPANDED_BYTE_LIMIT'}
 }
 foreach($name in $names.Keys){$parts=$name.Split('/');for($i=1;$i -lt $parts.Length;$i++){$parentName=($parts[0..($i-1)] -join '/');if($names.ContainsKey($parentName) -and !$names[$parentName]){throw 'RUNTIME_FILE_DIRECTORY_COLLISION'}}}
 $parent=[IO.Path]::GetDirectoryName($destinationPath)
 if(!$parent){throw 'INVALID_RUNTIME_DESTINATION'}
 $ancestor=$parent
 while($ancestor){if(Test-Path -LiteralPath $ancestor){$item=Get-Item -Force -LiteralPath $ancestor;if(!$item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)){throw 'RUNTIME_REPARSE_PARENT_DENIED'}};$ancestor=[IO.Path]::GetDirectoryName($ancestor)}
 [void][IO.Directory]::CreateDirectory((Get-IOPath $parent))
 $stage=[IO.Path]::Combine($parent,'.siftwing-stage-'+[Guid]::NewGuid().ToString('N'))
 [void][IO.Directory]::CreateDirectory((Get-IOPath $stage))
 foreach($entry in $zip.Entries){
  $relative=$entry.FullName.Replace('\','/');$target=[IO.Path]::GetFullPath([IO.Path]::Combine($stage,$relative))
  if(!$target.StartsWith($stage+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)){throw 'RUNTIME_UNSAFE_PATH'}
  if($relative.EndsWith('/')){[void][IO.Directory]::CreateDirectory((Get-IOPath $target));continue}
  [void][IO.Directory]::CreateDirectory((Get-IOPath ([IO.Path]::GetDirectoryName($target))))
  $inputStream=$entry.Open();$outputStream=[IO.File]::Open((Get-IOPath $target),[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
  try {
   $buffer=[byte[]]::new(1048576);[long]$written=0
   while(($count=$inputStream.Read($buffer,0,$buffer.Length)) -gt 0){$written+=$count;if($written -gt $entry.Length -or $written -gt 536870912){throw 'RUNTIME_ENTRY_LENGTH_MISMATCH'};$outputStream.Write($buffer,0,$count)}
   if($written -ne $entry.Length){throw 'RUNTIME_ENTRY_LENGTH_MISMATCH'}
  } finally {$inputStream.Dispose();$outputStream.Dispose()}
 }
 $zip.Dispose();$zip=$null;$stream.Dispose();$stream=$null
 [IO.Directory]::Move((Get-IOPath $stage),(Get-IOPath $destinationPath));$stage=$null
 @{verified=$true;destination=$destinationPath;sha256=$actual;expandedBytes=$expanded;executed=$false}|ConvertTo-Json -Compress
} catch {Write-Error $_ -ErrorAction Continue;exit 1}
finally {
 if($zip){$zip.Dispose()};if($stream){$stream.Dispose()}
 if($stage -and [IO.Directory]::Exists((Get-IOPath $stage))){
  $resolvedStage=[IO.Path]::GetFullPath($stage)
  if([IO.Path]::GetDirectoryName($resolvedStage) -ne $parent -or ![IO.Path]::GetFileName($resolvedStage).StartsWith('.siftwing-stage-')){throw 'UNSAFE_STAGE_CLEANUP'}
  [IO.Directory]::Delete((Get-IOPath $resolvedStage),$true)
 }
}
