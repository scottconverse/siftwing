# Offline local bundle installation

Assets may now specify `source: { "type": "local-archive", "path": "C:/absolute/archive.zip" }` with the same exact byte count, SHA-256, asset ID and ZIP bounds. A simultaneous URL is rejected; no invented HTTPS endpoint is needed. The reused `ensureAsset` streams the local source into its existing exclusive cache, verifies the actual bytes, then uses the same extractor and immutable release activation. Document file validation also reuses the streaming hash helper to avoid loading large weights into Node memory.

Direct UNC/network-share sources and URL syntax are rejected. Source and cache reparse ancestors are rejected. An OS-mounted/mapped drive is still a filesystem path; this code does not prove its underlying storage is physically local. The operator must supply local-disk archives for a truly network-free bundle. Offline mode prevents HTTP dispatch; it is not a network sandbox for mounted filesystems.

The default candidate still fails before install mutation. Exact local bundles can receive `developer-reviewed-local-install` qualification after review. That scope requires all four roles to use local sources, reports `shippingReady: false`, and does not imply public release, complete redistribution review or clean-VM acceptance. The producer `create-local-manifest.mjs` measures all four actual archives against the build receipts and emits `local-candidate-awaiting-review`; it never grants itself review.

The generated manual launcher explicitly sets `SIFTWING_ACTOR_ROOT` to the packaged `application/fixtures/actors`, avoiding caller-current-directory dependence. The actual scratch check must invoke this generated PowerShell script from an unrelated owned working directory, rather than importing the server from the application directory. Its cleanup will terminate only its owned launcher process tree; that is physical check cleanup, not evidence of graceful product shutdown.

The existing focused transaction test was changed to exercise actual local fixture ZIPs without a fetch implementation, rather than creating another harness. RED: `Explicit reviewed local archives must work without dummy URLs`, `false !== true`; one failure, duration208.2956ms. GREEN: install, failed-upgrade preservation, offline upgrade, unreviewed-candidate refusal and retained-data/config uninstall; one pass, zero failures, duration4096.0983ms. Fixture executables were not executed. One actual reviewed bundle scratch activation and launcher check subsequently passed as recorded below.

## Actual offline installation and generated-launcher check

The single final application rebuild after runtime freeze produced `work/windows-package/application-local-final-20261012-1/siftwing-application-win-x64.zip`: 73,630,137 bytes, SHA-256 `ac462fea7459a2dfb843c6e2bf344a05149cef10d7e9105835ca20a90824f492`, 11,546 entries. It includes the frozen CPU worker receipt hooks, stronger-document wrapper, retained research fixes, bootstrap, local-source installer and explicit packaged Actor root. The existing Python/document archives were reused unchanged. Post-check report prose is newer than this application snapshot; no additional application rebuild was performed.

`create-local-manifest.mjs` used the new private bootstrapped Node to remeasure all four archives and emitted the unqualified `work/windows-package/local-bundle-review-20261012-1.json`. Root reviewed the exact source, byte/hash pins, layout and single-worker CPU/no-optional-engine scope, then created the separate `local-bundle-reviewed-20261012-1.json` with `developer-reviewed-local-install` qualification. The original candidate and committed default manifest remained unready.

One actual invocation used that reviewed copy:

```powershell
& work/windows-package/bootstrap-ps51-20261012-1/node-24.21.0/node-v24.21.0-win-x64/node.exe work/windows-package/verify-owned-local-install.mjs work/windows-package/local-bundle-reviewed-20261012-1.json C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/work/windows-package/owned-local-install-20261012-1
```

It used the shared installer/cache/extractor entirely offline, retained seeded existing config/evidence, and invoked the actual generated `bin/Start-Siftwing.ps1` through built-in Windows PowerShell5.1 from `unrelated-launch-cwd`. It did not import the server from its application directory. HTTP health, console, document catalog and trusted fixture Actor registration each returned 200. Health advertised 83 operations. Actor registration validated the packaged fixture root; the Actor was not executed.

Terminal output, exit0:

```text
Owned launcher process tree physically closed (forced check cleanup)
{"launcher":"actual generated Start-Siftwing.ps1","cwd":"C:\\Users\\scott\\Documents\\Codex\\2026-10-11\\lo\\siftwing\\work\\windows-package\\owned-local-install-20261012-1\\unrelated-launch-cwd","healthStatus":200,"consoleStatus":200,"documentCatalogStatus":200,"actorRegistrationStatus":200,"capabilityCount":83,"configPreserved":true,"evidencePreserved":true,"ocrExecuted":false,"modelExecuted":false,"shippingReady":false,"reviewQualification":"developer-reviewed-local-install"}
```

Receipts retained inside that owned root: `install-check-receipt.json`, `installed-launch-receipt.json`, `launcher-output.txt`, the immutable release and activation receipt/current pointer. The install receipt records file verification before launch; the separate launch receipt records observed service behavior. Only the spawned scratch launcher process tree was forcibly terminated after the check, and its parent close was awaited. No owned process remains. Existing user services, models, PATH, startup configuration and user installations were untouched. This is an actual local-bundle installation/launcher observation, not a clean-VM/public-release certification, graceful-shutdown test or OCR/model run.

Relevant assertion RED, before local-source implementation:

```text
✖ standalone install and upgrade activate only verified complete releases; uninstall preserves user work (87.8846ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 208.2956

✖ failing tests:
test at tests\installer-windows.test.mjs:4:1
✖ standalone install and upgrade activate only verified complete releases; uninstall preserves user work (87.8846ms)
  AssertionError [ERR_ASSERTION]: Explicit reviewed local archives must work without dummy URLs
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

Focused GREEN:

```text
✔ standalone install and upgrade activate only verified complete releases; uninstall preserves user work (3959.8341ms)
ℹ tests 1
ℹ suites 0
ℹ pass 1
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 4096.0983
```
