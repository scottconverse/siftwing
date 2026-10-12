# Installed user-scope lifecycle verification — 2026-10-12

## Current-source native offline installation transaction

One fresh owned scratch transaction passed on 2026-10-12, using the current installer/cache/owned-lock source and two previously reviewed real application archives. It installed the older payload, rejected a deliberately invalid next Node checksum without changing the active pointer or seeded data, upgraded to the newer payload under a distinct scratch release identifier, then uninstalled while stopped. Configuration, evidence and log bytes remained identical after each transition. Uninstall removed activation and known launch helpers while preserving both immutable releases, three receipts and all five cached archives; cache filenames, sizes and streaming SHA-256 values were compared before and after uninstall.

Receipt: `../outputs/Siftwing-current-install-transaction-2026-10-12.json`, SHA-256 `7655034b28a61abaa74f22e307a980df01e6cc51c5e527aecb9957ccf6967804`. Owned session47953 exited0, started22:26:46.822Z/finished22:29:43.062Z; no correction/retry. Current source hashes are recorded in the receipt. No runtime/service launch, model, OCR, provider, network dispatch, package build or user installation mutation occurred. Scratch state is deactivated; installer lock and current pointer are absent. Immutable scratch releases and cache are retained as evidence.

The release identifiers were explicitly synthetic transaction labels. This proves current-source installer behavior with real verified payloads, not packaged-final installer execution, clean-machine installation, abnormal-host recovery or full interrupted-transfer/install recovery. Existing immutable ZIPs predate the owned-lock source fix. These remaining boundaries keep A6.1 open.

Latest source-only installer/cache recovery addition: both installer and asset-cache locks now reuse the existing lifecycle PID ownership pattern through `packages/installer/owned-lock.mjs`. Recovery requires matching bounded ownership metadata and a definitively absent PID; live, malformed, legacy empty, unknown and unconfirmed locks remain intact. An exclusive recovery guard serializes stale-owner replacement, and release checks its token before removing a lock. An abandoned recovery guard fails closed for explicit review. No orphan staging directory is automatically removed.

One real spawned-child interruption regression verifies both lock roles, one winner under competing stale recovery, live/unknown refusal and exact preservation of partial-download metadata, configuration and evidence. The affected asset, Windows transaction and lock tests passed natively: seven passes, zero failures; the changed final ownership check passed once after the resource-cleanup adjustment. Initial restricted asset/transaction failures were EPERM on rename and were preserved, then the same checks ran natively. Root review found one concurrency blocker, corrected with the guard; the final cleanup adjustment was correction two. These source checks do not establish actual crashed-download resume, complete interrupted installation or native upgrade/uninstall qualification. Existing package candidates predate this source addition; no new package was built.

The installer now provisions `bin/siftwing.ps1`, backed by the installation's checksum-pinned Node executable. Its managed `start`, `status`, `stop`, and `restart` commands work independently of the caller's current directory. Other arguments dispatch to the existing packaged CLI. No global PATH, Windows service, scheduled task, autostart registration, model setting, or unrelated application is changed.

Example (replace the root with the intended installation):

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File '<install-root>/bin/siftwing.ps1' start
powershell.exe -NoProfile -ExecutionPolicy Bypass -File '<install-root>/bin/siftwing.ps1' status
powershell.exe -NoProfile -ExecutionPolicy Bypass -File '<install-root>/bin/siftwing.ps1' stop
powershell.exe -NoProfile -ExecutionPolicy Bypass -File '<install-root>/bin/siftwing.ps1' restart
```

`Bypass` is a process-scoped script-launch option, not a persistent policy change. The detached host runs hidden, with owned configuration, data, Actor root, Python and document asset paths. It starts the existing `startService()` and settles `service.close()` before `platform.close()` on an authenticated private named-pipe stop request. The control file has a random instance generation and nonce; normal command output omits the nonce. Installation files remain accessible according to the signed-in user's Windows folder permissions; this is not isolation from other programs running as that user.

A manager lock prevents competing operations. A live PID must confirm its generation and private control authentication before it can be managed. An unconfirmed live process causes failure, never a PID-based kill. A dead interrupted host is reported `INTERRUPTED`; an explicit subsequent start retains an interruption receipt with `replayed:false`. It does not automatically replay jobs. Abnormal process recovery is implemented but was not exercised in the native check below.

Upgrade and uninstall require the managed service to be stopped. The installer checks previously recorded hashes before replacing or removing its known lifecycle helpers. Uninstall preserves evidence, configuration, logs, receipts, and immutable releases. The legacy `Start-Siftwing.ps1` remains a foreground launcher; the managed shim does not take over an independently launched legacy service. Stop that foreground host through its existing shutdown path before replacing its release.

## Behavioral evidence

The one owned native check used the existing installation at `work/windows-package/owned-local-install-20261012-1`, installed Node, built-in Windows PowerShell 5.1, and the generated shim from `work/windows-package/unrelated-launch-cwd`. It did not dispatch a provider, model, OCR worker, acquisition, or Actor run. The ignored check script is `work/windows-package/check-owned-lifecycle.mjs`.

Before implementation, the same check failed its behavior assertion (exit 1):

```text
AssertionError [ERR_ASSERTION]: Owned installation must receive its usable CLI shim
false !== true
at file:///.../work/windows-package/check-owned-lifecycle.mjs:3:48
code: ERR_ASSERTION
actual: false
expected: true
operator: strictEqual
Node.js v24.21.0
```

After implementation, owned exec session `48165` completed with exit 0:

```json
{"start":"RUNNING","statusMatched":true,"gracefulStop":true,"restart":true,"finalState":"STOPPED","configPreserved":true,"evidencePreserved":true,"noModelOrOcr":true}
```

That check started the actual installed HTTP service, confirmed matching control identity, obtained HTTP health 200, stopped it through the existing close methods, restarted with a new generation, and gracefully stopped again. Existing configuration and retained evidence bytes matched their original values. Final saved state was `STOPPED`, `graceful:true`, generation `60155819-8408-4119-bd4f-8a03d004b952`; PID 13724 was confirmed absent before the command returned. No owned daemon remained. No forced process-tree cleanup was used in this check.

This is an **idle-service** graceful shutdown and restart measurement. Physical settlement of in-flight document/model jobs and deliberate crash recovery were not measured here. The earlier offline installation check in `offline-local-install-verification.md` used forced launcher-tree cleanup; it is separate evidence and does not establish graceful shutdown.

The native observation corresponds to the helper revision recorded in the owned installation's `bin/lifecycle-files.json`. Subsequent source-only integration added installer provisioning/removal, stopped-service guards, child-directory reparse rejection, all-file validation before provisioning writes, and owned-token precedence. The parent's combined suite passed the installer transaction case asserting shim creation/removal and preserved user work. That aggregate suite had one unrelated stale gateway catalog expectation, corrected in a focused hosted check; see DRAFT-CONVERGENCE-2026-10-12.md for exact scope. The native lifecycle check was not repeated.

## Packaging boundary

No large application ZIP was rebuilt. The installed application archive remains SHA256 `ac462fea7459a2dfb843c6e2bf344a05149cef10d7e9105835ca20a90824f492`, which predates this lifecycle source addition. The scratch check provisioned only the new owned helper files outside its immutable release. A future reviewed bundle must include the current installer glue before normal installation can ship these commands. This does not establish a clean-machine/clean-VM release or change any manifest to shipping-ready.

Implementation: `packages/installer/lifecycle.mjs`, `runtime-host.mjs`, and their narrow provisioning calls in `windows.mjs`. New control glue reuses existing service/platform shutdown and CLI contracts; existing Wigolo/Wagalo installer adaptations remain recorded in `packages/installer/source-origins.json` with canonical LF target hashes.

## Installed in-flight Actor shutdown — measured 2026-10-12

A subsequent single substantive check used `tests/installer-inflight-check.mjs` with the same owned installation and its already-packaged `fixtures/actors/tree.mjs`. No archive or application runtime changes were needed. Current lifecycle helpers were provisioned separately with their hashes recorded in `bin/lifecycle-files.json`.

The check launched the generated managed shim from an unrelated current directory, registered the existing trusted Actor fixture, and waited for its `TREE_READY` log plus actual parent and child heartbeat files. It verified both PIDs alive and the durable run `RUNNING` before requesting managed stop. It then required the host and both Actor PIDs to be absent, required both heartbeat files to remain unchanged, read the retained run directly from the closed service's SQLite database, and compared configuration and retained evidence bytes with their original values. The run's late dataset output was absent.

Owned exec session `74316` completed **exit 0** with this result:

```json
{"runId":"36ab2d9e-da10-4071-9df6-b6b0db34d293","actorId":"0c9fd24e-ca28-463e-93db-efecfc2c65d4","servicePid":39864,"actorParentPid":56288,"actorChildPid":66368,"observedBeforeStop":"RUNNING","serviceStop":"STOPPED","serviceGracefulClose":true,"actorCancellationMechanism":"existing Windows supervisor taskkill /T /F","parentAbsent":true,"childAbsent":true,"heartbeatsStopped":true,"retainedStatus":"ABORTED","retainedFinishedAt":"2026-10-12T16:48:39.549Z","configPreserved":true,"evidencePreserved":true,"noModelOrOcr":true}
```

The complete receipt is retained in the owned root's `receipts/installed-inflight-shutdown.json`. The check completed with no owned service or Actor process remaining and no external forced service cleanup. **Service shutdown used its graceful close path; cancellation of the Actor process tree used the existing Windows supervisor's forced `taskkill /T /F` mechanism.** This proves physical settlement and persisted cancellation for this actual in-flight Actor tree, not cooperative Actor cleanup. It does not qualify in-flight OCR/model shutdown, deliberate crash recovery, or a clean-machine release. No provider/model/OCR call, full suite, global setting change, or large ZIP rebuild occurred.

The reusable manual check is explicit about its scratch root and is not included in ordinary `*.test.mjs` discovery; running it intentionally starts one installed service and Actor. This is an acceptance check of already-implemented behavior, so no new implementation or contrived failing baseline was introduced.
