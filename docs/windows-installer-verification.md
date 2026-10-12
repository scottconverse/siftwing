# Windows standalone installation orchestration

Implemented reviewable product entry points: packages/installer/Manage-Siftwing.ps1 and windows.mjs. Default release contract: packages/installer/windows-release.json. This is install/upgrade/deactivation orchestration, **not a shipping-ready clean-machine installer**. The current manifest reports ready:false and refuses install/upgrade before root creation, downloads or activation.

## Reuse and product behavior

Read Wagalo windows/Install.ps1, windows/Uninstall.ps1 and scripts/install-identity.mjs, Wigolo packaging/install.sh and installer utilities, the existing asset cache/ZIP extractor, document dependency/artifact records, and relevant PRD/acceptance requirements before implementation. Crawlee's VPS/DigitalOcean runner deployment scripts do not provide a native per-user Windows CPU document runtime; no transplant was useful.

The orchestrator directly calls the existing Wigolo-derived ensureAsset and Expand-VerifiedRuntime.ps1 implementations. The existing cache provides complete SHA256/byte verification, resumable interruption and exclusive cache locks; the existing extractor rejects unsafe paths, symlinks, collisions and oversized archives and publishes only new complete directories. Adapted Wagalo's private user install, failure-before-success metadata and preserve-data uninstall lifecycle. Excluded Wagalo's automatic model warmup, scheduled tasks, system PATH changes, global npm installation and Stop.ps1 behavior. Source-origin records include the inspected upstream files and canonical LF target hashes.

Reviewed release manifests require four HTTPS/checksum/byte-pinned ZIP archives: managed Node, relocatable isolated Python with baseline dependencies, application with locked production Node dependencies, and CPU document artifacts. Layout paths are bounded and relative. Releases are staged under an owned root, each archive verified/extracted, critical runtime/entrypoint files checked, and all document artifact bytes checked against the separately pinned per-file manifest. A prepared receipt is written before the atomic current pointer; that pointer confirms activation. Existing version directories are never overwritten. Failed upgrades leave the prior pointer active and preserve its version. Cache remains reusable for an offline upgrade.

The generated Start-Siftwing.ps1 is manual only. It selects the active managed Node/Python/application/assets paths, uses persistent root/data, keeps configuration when present, sets document thread limits and offline Hugging Face behavior, and invokes the existing server entry point. No runtime/model is executed during installation, and no automatic-start or stop operation is registered. Successful archive activation reports INSTALLED_NOT_STARTED, runtimeExecuted:false and ocrExecuted:false; this is deliberately distinct from runtime readiness.

Install roots require a Siftwing ownership marker if they already exist; drive roots, symbolic-link ancestors and modified owned launchers are refused. Only the owned staging directory is removed after failure. User data/configuration/cache and immutable prior versions are preserved. Installer and cache ownership locks fail closed; abrupt-death stale locks need explicit operator review, not automatic PID-based lock breaking.

## Usage

Built-in Windows PowerShell5.1 is supported. An explicit existing Node >=24.21.0 <25 remains optional; the reviewed-release path can provision the pinned private Node bootstrap without Node or PowerShell7. See [actual bootstrap qualification](windows-bootstrap-verification.md). The script does not discover or mutate global runtime defaults.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File packages/installer/Manage-Siftwing.ps1 -Mode plan -BootstrapNode <absolute-qualified-node.exe>
powershell.exe -NoProfile -ExecutionPolicy Bypass -File packages/installer/Manage-Siftwing.ps1 -Mode install -Manifest <reviewed-release.json> -InstallRoot <owned-user-root> -BootstrapNode <absolute-qualified-node.exe>
powershell.exe -NoProfile -ExecutionPolicy Bypass -File packages/installer/Manage-Siftwing.ps1 -Mode upgrade -Manifest <reviewed-release.json> -InstallRoot <owned-user-root> -BootstrapNode <absolute-qualified-node.exe> -Offline
powershell.exe -NoProfile -ExecutionPolicy Bypass -File packages/installer/Manage-Siftwing.ps1 -Mode uninstall -InstallRoot <owned-user-root> -BootstrapNode <absolute-qualified-node.exe>
```

Uninstall is currently **deactivation**, reported DEACTIVATED: remove the hash-confirmed owned launcher and active pointer, retain a deactivation receipt and all evidence/config/cache/binary versions. It does not stop an active process and explicitly reports processesStopped:false and binaryFilesRetained:true. This provides a reversible remove-from-use operation; physical binary removal, active-process ownership checks and a complete uninstall acceptance claim remain shipping work. No user installation or deactivation was performed here.

## Exact shipping blockers

- Python ZIP pin missing: a reviewed relocatable Windows CPU interpreter plus exact dependency bytes. The existing work/documents-venv cannot be assumed relocatable, and requirements-lock.txt is versions-only, not a wheel hash lock.
- Application ZIP pin missing: package/release bytes including locked production Node dependencies and required license notices. No unlocked npm install fallback is implemented.
- Document ZIP pin missing: the actual CPU artifact files have a per-file manifest, whose raw SHA256 is now pinned in windows-release.json, but no reviewed release ZIP URL/count/checksum is available.
- Overall release qualification is candidate-missing-reviewed-archives. The Node 24.21.0 pin is reused from the earlier official checksum/HEAD inspection; actual managed runtime/archive execution remains unqualified.
- The private Node bootstrap now runs under built-in PowerShell5.1 and passed one actual offline official-cache check; the online branch and full clean-machine A6.1 installation remain unverified.
- The reused ZIP extractor caps each archive at 5000 entries, 2 GiB expanded total and 512 MiB per entry. Actual package bundles must fit these limits or undergo a separately reviewed bounded extractor update. No unsafe bypass is provided.
- Runtime version/import/CPU document execution, interrupted process-death recovery, rendered-browser package assets and final clean install/upgrade/full removal remain unverified.
- Paddle and Chandra are excluded; explicit opt-in and applicable weights-license acceptance are required before provisioning them.

Default manifest plan executed read-only and reported four gates: unreviewed release qualification plus missing Python, application and documents archives. It performed no downloads or install-root mutation. The plan does not silently ignore readinessGaps recorded in the manifest.

## One transaction regression

Command: node --test tests/installer-windows.test.mjs, native execution. Only tiny temporary ZIP fixtures were generated with Python's zipfile and processed by the real existing ZIP extractor. Executable files contain fixture text and are never run. There is no real network: synthetic Response bytes stand in for the four archive bodies. No dependency/runtime/model installation or service operation occurs.

The single regression exercises: missing pins fail before root mutation, reviewed file activation, failed checksum upgrade preserving the active release, offline verified-cache upgrade without dispatch, preserved configuration/evidence, and reversible deactivation. The test introduced after the orchestrator caught a readiness defect: unused archive-root fields were incorrectly required. Removed that unused constraint and retained actual pin/path validation. A final review moved activation after receipt preparation; reran the same regression only.

### Behavioral RED (complete)

```text
✖ standalone install and upgrade activate only verified complete releases; uninstall preserves user work (60.7377ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 144.4251

✖ failing tests:

test at tests\installer-windows.test.mjs:4:1
✖ standalone install and upgrade activate only verified complete releases; uninstall preserves user work (60.7377ms)
  AssertionError [ERR_ASSERTION]: Valid reviewed ZIP pins do not require unused archive-root fields
  
  false !== true
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/installer-windows.test.mjs:9:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: 'strictEqual',
    diff: 'simple'
  }
```

### First GREEN (complete)

```text
✔ standalone install and upgrade activate only verified complete releases; uninstall preserves user work (4875.6897ms)
ℹ tests 1
ℹ suites 0
ℹ pass 1
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 4982.2568
```

### Final transaction GREEN (complete)

```text
✔ standalone install and upgrade activate only verified complete releases; uninstall preserves user work (4618.3964ms)
ℹ tests 1
ℹ suites 0
ℹ pass 1
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 4723.9482
```

These observations establish the staged-file lifecycle against owned temporary fixtures. They do not establish a working default release, real Python imports, CPU inference, a shipped installer or original A6 acceptance.
