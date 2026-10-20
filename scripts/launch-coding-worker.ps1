param(
    [Parameter(Mandatory = $true)][string]$BriefPath,
    [string]$OutputDirectory
)

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$dataRoot = Join-Path $root 'work/m4-data'
$model = 'deepseek-v4.1-flash:1017-cloud'
$endpoint = 'http://127.0.0.1:11434'
$reasoningEffort = 'low'
$codex = 'C:\Users\scott\scoop\shims\codex.exe'

if (-not (Test-Path -LiteralPath $codex -PathType Leaf)) { throw "Codex exe not found: $codex" }

$briefFull = (Resolve-Path -LiteralPath $BriefPath -ErrorAction Stop).Path
if (-not (Test-Path -LiteralPath $briefFull -PathType Leaf)) { throw "Brief not found: $BriefPath" }

if ([string]::IsNullOrWhiteSpace($OutputDirectory)) {
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $OutputDirectory = Join-Path $dataRoot "coding-workers/$stamp"
}
$outFull = [System.IO.Path]::GetFullPath($OutputDirectory)
$dataFull = [System.IO.Path]::GetFullPath($dataRoot)
$dataPrefix = $dataFull.TrimEnd([System.IO.Path]::DirectorySeparatorChar, [System.IO.Path]::AltDirectorySeparatorChar) + [System.IO.Path]::DirectorySeparatorChar
if (-not $outFull.StartsWith($dataPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw "OutputDirectory must be under $dataFull"
}

$ancestor = $outFull
while ($ancestor -and $ancestor.Length -ge $dataFull.Length) {
    if (Test-Path -LiteralPath $ancestor) {
        $item = Get-Item -LiteralPath $ancestor -Force
        if ($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) {
            throw "OutputDirectory ancestor is a reparse point: $ancestor"
        }
    }
    $parent = Split-Path -Parent $ancestor
    if (-not $parent -or $parent -eq $ancestor) { break }
    $ancestor = $parent
}

New-Item -ItemType Directory -Force -Path $outFull | Out-Null

$workerHome = Join-Path $root 'work/m4-data/model-routing/worker-home'
New-Item -ItemType Directory -Path $workerHome -Force | Out-Null
$workerModelsSrc = Join-Path $root 'scripts/coding-worker/models.json'
$workerModelsDst = Join-Path $workerHome 'models.json'
Copy-Item -Path $workerModelsSrc -Destination $workerModelsDst -Force
$workerProfileSrc = Join-Path $root 'scripts/coding-worker/profile.config.toml'
$workerProfileDst = Join-Path $workerHome 'siftwing-deepseek-worker.config.toml'
$workerProfileText = Get-Content -LiteralPath $workerProfileSrc -Raw
$workerModelsPathFwd = $workerModelsDst -replace '\\','/'
$workerProfileText = $workerProfileText.Replace('__MODEL_CATALOG__', $workerModelsPathFwd)
[System.IO.File]::WriteAllText($workerProfileDst, $workerProfileText, (New-Object System.Text.UTF8Encoding($false)))
$workerConfigDst = Join-Path $workerHome 'config.toml'
[System.IO.File]::WriteAllText($workerConfigDst, "project_doc_max_bytes = 0`n", (New-Object System.Text.UTF8Encoding($false)))
$tags = Invoke-RestMethod -Uri "$endpoint/api/tags" -Method Get -TimeoutSec 15
$found = @($tags.models | Where-Object { $_.name -eq $model -or $_.model -eq $model })
if ($found.Count -eq 0) { throw "Exact model not available: $model" }

$stdoutPath = Join-Path $outFull 'stdout.log'
$stderrPath = Join-Path $outFull 'stderr.log'
$lastPath = Join-Path $outFull 'last.txt'
$receiptPath = Join-Path $outFull 'receipt.json'

$psi = [System.Diagnostics.ProcessStartInfo]::new()
$psi.FileName = $codex
$psi.UseShellExecute = $false
$psi.RedirectStandardInput = $true
$psi.StandardInputEncoding = New-Object System.Text.UTF8Encoding($false)
$psi.StandardOutputEncoding = New-Object System.Text.UTF8Encoding($false)
$psi.StandardErrorEncoding = New-Object System.Text.UTF8Encoding($false)
$psi.RedirectStandardOutput = $true
$psi.RedirectStandardError = $true
$psi.CreateNoWindow = $true
$psi.WorkingDirectory = $root
$args = @(
    'exec', '-p', 'siftwing-deepseek-worker', '-m', $model,
    '-c', 'model_provider="ollama-code-worker"',
    '-c', "model_reasoning_effort=$reasoningEffort",
    '-c', 'developer_instructions="You are the designated implementation worker, not the coordinator. Implement the assigned brief directly. Never delegate, spawn coding workers or call launch-coding-worker.ps1. Parent coordinates and audits."',
    '--disable', 'apps', '--disable', 'memories', '--disable', 'multi_agent', '--disable', 'plugins',
    '--dangerously-bypass-approvals-and-sandbox', '--skip-git-repo-check',
    '--json', '-o', $lastPath, '-C', $root, '-'
)
foreach ($a in $args) { [void]$psi.ArgumentList.Add($a) }

$psi.Environment['CODEX_HOME'] = Join-Path $root 'work/m4-data/model-routing/worker-home'
$psi.Environment['TEMP'] = $outFull
$psi.Environment['TMP'] = $outFull

$start = (Get-Date).ToUniversalTime().ToString('o')
$proc = [System.Diagnostics.Process]::new()
$proc.StartInfo = $psi
[void]$proc.Start()
$pidValue = $proc.Id

$initialReceipt = [ordered]@{
    model = $model
    profile = 'siftwing-deepseek-worker'
    endpoint = $endpoint
    configuredContextWindow = 262144
    autoCompactTokenLimit = 200000
    requestedReasoningEffort = $reasoningEffort
        reasoningEffort = $reasoningEffort
    pid = $pidValue
    start = $start
    end = $null
    exitCode = $null
    timedOut = $false
    brief = $briefFull
    outputDirectory = $outFull
}
[System.IO.File]::WriteAllText($receiptPath, ($initialReceipt | ConvertTo-Json -Depth 5), [System.Text.UTF8Encoding]::new($false))

$stdoutTask = $proc.StandardOutput.ReadToEndAsync()
$stderrTask = $proc.StandardError.ReadToEndAsync()
$briefText = [System.IO.File]::ReadAllText($briefFull)
$proc.StandardInput.Write($briefText)
$proc.StandardInput.Close()

$timeoutMs = 5 * 60 * 1000
$exited = $false
$exitCode = $null
try {
    $exited = $proc.WaitForExit($timeoutMs)
    if (-not $exited) {
        try { $proc.Kill() } catch { }
        [void]$proc.WaitForExit(10000)
    }
    if ($proc.HasExited) { $exitCode = $proc.ExitCode }
}
finally {
    $stdout = $stdoutTask.GetAwaiter().GetResult()
    $stderr = $stderrTask.GetAwaiter().GetResult()
    [System.IO.File]::WriteAllText($stdoutPath, $stdout, [System.Text.UTF8Encoding]::new($false))
    [System.IO.File]::WriteAllText($stderrPath, $stderr, [System.Text.UTF8Encoding]::new($false))

    $end = (Get-Date).ToUniversalTime().ToString('o')
    $finalReceipt = [ordered]@{
        model = $model
        profile = 'siftwing-deepseek-worker'
        endpoint = $endpoint
        configuredContextWindow = 262144
        autoCompactTokenLimit = 200000
        requestedReasoningEffort = $reasoningEffort
        reasoningEffort = $reasoningEffort
        pid = $pidValue
        start = $start
        end = $end
        exitCode = $exitCode
        timedOut = (-not $exited)
        brief = $briefFull
        outputDirectory = $outFull
    }
    [System.IO.File]::WriteAllText($receiptPath, ($finalReceipt | ConvertTo-Json -Depth 5), [System.Text.UTF8Encoding]::new($false))
}

Write-Host "model:    $model"
Write-Host "endpoint: $endpoint"
Write-Host "exit:     $exitCode"

if (-not $exited) { throw "Coding worker timed out after 5 minutes (pid $pidValue)" }
exit $exitCode
