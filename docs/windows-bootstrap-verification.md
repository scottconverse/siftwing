# Built-in Windows bootstrap, 2026-10-12

`packages/installer/Bootstrap-Siftwing.ps1` now provisions the officially pinned portable Node runtime without a preinstalled Node or PowerShell 7. It runs under built-in Windows PowerShell 5.1 and reuses the Wigolo-derived checksum-before-extraction flow and existing `Expand-VerifiedRuntime.ps1`. It has plan/bootstrap modes, a separate owned bootstrap root, exclusive lock, exact byte/SHA-256 verification, bounded HTTPS streaming and offline verified-cache reuse. It does not activate an application, change PATH, register services/autostart or execute models. The cache and runtime remain isolated in the bootstrap root.

`Manage-Siftwing.ps1` now supports PowerShell 5.1. For a reviewed release it can acquire that private bootstrap automatically, then invoke the existing Node lifecycle implementation. An explicit `BootstrapNode` remains supported. Without Node, plan reports readiness without downloads; an unreviewed install/upgrade fails before provisioning. The Node lifecycle now invokes Windows PowerShell rather than depending on `pwsh` for archive extraction.

Typical launch from the checked-out installer directory:

```powershell
powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File .\packages\installer\Manage-Siftwing.ps1 -Mode plan
```

For a future reviewed release, change Mode to install and pass its reviewed manifest. The committed candidate manifest still rejects activation. `-ExecutionPolicy Bypass` applies to the launch process only; no `Set-ExecutionPolicy`, registry or persisted policy change occurs. Domain-enforced policy can still block execution.

## One actual bounded native check

Actual interpreter: Windows PowerShell Desktop 5.1.26100.9444, CLR 4.0.30319.42000. Initial script launch failed with `running scripts is disabled on this system`, `FullyQualifiedErrorId: UnauthorizedAccess`. Retrying with the explicit process-only launch option passed that boundary.

The first extraction then demonstrated a real .NET Framework compatibility defect:

```text
Exception calling "CreateDirectory" with "1" argument(s): "The specified path,
file name, or both are too long. The fully qualified file name must be less than
260 characters, and the directory name must be less than 248 characters."
BOOTSTRAP_EXTRACTION_FAILED
```

The reused extractor now explicitly loads `System.IO.Compression` and uses extended Win32 paths for filesystem I/O after its original canonical path, traversal, reparse and archive-name checks. This removes the demonstrated legacy I/O length limit without changing a Windows long-path registry setting. Normalized paths remain the validation basis.

Final actual command used the existing verified cache, with no download or dependency on an installed Node executable:

```powershell
powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File packages/installer/Bootstrap-Siftwing.ps1 -Mode bootstrap -BootstrapRoot C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/work/windows-package/bootstrap-ps51-20261012-1 -CachedArchive C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/work/windows-package/cache/node-windows-x64.asset -Offline
```

It exited 0 in 6.6434805 seconds. Its receipt reports:

```json
{
  "version": "24.21.0",
  "powershellVersion": "5.1.26100.9444",
  "archiveSha256": "158f7685b44de51f6c0df1d153526cbcd3e1bc739a8dfc607721cef75de9e541",
  "nodeSha256": "ba4e6d110e8c1592a1ecd390f6b05f3da124b13871a5be62b341a07a853c6c32",
  "reused": false,
  "nodeRequired": false,
  "powershell7Required": false,
  "applicationActivated": false,
  "modelExecuted": false
}
```

Full owned receipt: `work/windows-package/bootstrap-ps51-20261012-1/bootstrap-receipt.json`. The extracted Node was used only to report `process.versions.node`, then exited. No owned process remains running. The online HTTPS branch was not exercised by this offline check; no clean-VM installation or application activation was claimed.

The same built-in interpreter also ran `Manage-Siftwing.ps1 -Mode plan` without `BootstrapNode`: exit 0, `preinstalledNodeRequired: false`, `powershell7Required: false`, `bootstrapAvailable: true`, `ready: false`. That integration exposed PowerShell5.1's empty `PSScriptRoot` during parameter-default evaluation; resolving the default manifest in the script body fixed the observed error. Plan created no installation or bootstrap directories and preserved the unreviewed release gate.

Unpublished application/Python/document URLs, full redistribution review and portable OCR execution qualification remain separate release gates. Existing large Python/model archives were not rebuilt for this bootstrap change.
