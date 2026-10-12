# Owned managed HTML renderer

`createBrowserRenderer({requestBytes,evidenceStore,executablePath,platform?})` in `packages/browser/index.ts` provides `readiness()`, `render(input,{signal?,runId?})`, and `close()`. This slice is backend code; parent owns dependency installation and discovery/API wiring. Constructor-only worker/containment fixture injections are for the focused local test, not shared client arguments.

Input is strict and bounded: `url`; `timeoutMs` 1,000–60,000 (default 20,000); `maxRequests` 1–100 (40); `maxTotalBytes` 1–20,000,000 (10,000,000); `maxResponseBytes` 1–2,000,000 (2,000,000). Credentials and nonpublic URLs are refused. Browser intercepted requests are serialized through the supplied parent bridge, limiting concurrent retained bytes. The bridge remains responsible for its own robots/redirect accounting and actual validated-IP connection. The renderer's request count explicitly measures browser interceptions, not hidden HTTP/robots hops.

## Reused sources

Wagalo commit `3e69fe8e9cd51acb47e88906526e7b783fa2fe51` supplies the actual Windows Job Object `containment.ts` implementation, copied with attribution, and the owned waiting fork/`launchServer` IPC pattern from `src/lib/wagalo/browser-worker.ts` and `bin/browser-worker.mjs`. The parent assigns the worker to containment before allowing browser launch. `browser-session.ts` supplies fresh context/capture/close ordering. Shared profiles, clearance cookies, stealth, challenge interaction and user-browser attachment are excluded.

Wigolo commit `da59eee72ee5e6c6a79a290e9c0f6d3720588711` supplies the actual `settlePage`/`toCompleteness`, full necessary hydration-probe predicates, and `abortRejection`. Imports point at the existing Siftwing logger/types or copied required helpers. All copied file source/target hashes and licenses are in `packages/browser/source-origins.json`. No browser pool, routing framework or solve ladder was copied.

Crawlee Cloud's `packages/runner/src/docker.ts::stopRun` was inspected for owned-run shutdown and abort-before-start behavior. The existing Siftwing Platform/evidence infrastructure retains that foundation; its container stack adds no useful component to this native renderer and was not copied. New code is the minimal guarded request IPC bridge and capture/provenance glue.

## Network and lifecycle boundaries

Each render creates a fresh owned browser server/context. All intercepted admitted GET requests are fulfilled exclusively from the supplied guarded `requestBytes` transport with `requireRobots:true`, bounded bytes/deadline and abort signal. No browser `route.continue`, `route.fetch`, cookie, authorization or credential headers are forwarded. Every browser URL is guarded before the bridge; the real bridge must retain public DNS checking, validated-IP pinning, manual guarded redirects and robots policy. When the bridge returns a different final URL, the browser receives a redirect to that URL, preserving the correct origin and relative resource URLs; the subsequent navigation is guarded again.

HEAD currently produces `BROWSER_HEAD_UNSUPPORTED` because the existing transport is GET-only. Other methods/non-HTTP schemes are denied. Service workers, WebSockets, downloads and popups are refused. A per-worker deny-all loopback HTTP proxy rejects all native HTTP and CONNECT traffic escaping interception. QUIC/background traffic is disabled and a WebRTC handling flag constrains nonproxied UDP, but **OS network isolation and complete non-HTTP egress isolation are not verified**. No assertion equates route interception or a proxy with an OS sandbox. Local/internal rendering is not implemented by a bypass flag; it requires a separately explicit server policy before addition.

The parent waits for actual owned worker exit on completion/cancellation, aborts unfinished guarded requests and waits for their settlement. On Windows, inability to attach the Job Object fails closed before launch. A grace timer terminates the tracked owned process group/job; this never targets user Chrome. Closing the service aborts only its owned operations. Worker stderr is ignored and exception outputs are sanitized; neither browser protocol endpoint nor credential values enter receipts.

Original HTTP response bytes are retained as distinct evidence with empty fact-bearing text. The rendered DOM is a separate evidence artifact with captured text. Results include original-response IDs/hashes, resource types, blocked/gap ledger, rendering completeness and containment receipt. Every general result is `PARTIAL` and `semanticSupportVerified:false`; stable DOM or Wigolo's `full` rendering label does not prove full source coverage or true facts. Failures preserve already retained original IDs/gaps and distinguish owned-worker/request settlement from unproven remote server execution termination.

## Runtime readiness

Required pinned product dependencies: `playwright-core` 1.62.1, `koffi` 3.2.1 on Windows. The former matches the observed bundled version; Wagalo's source declared Koffi `^3.2.1`. Parent subsequently installed the exact pins. `readiness` only reports configured dependency/executable presence, never a verified browser launch. No browser is downloaded or autodiscovered by this module, and no user Chrome profile is used.

Previously inspected existing executable: `C:/Users/scott/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe`; parent subsequently qualified one actual launch with the pinned Playwright, as recorded below. Playwright's default sandbox-specific Chromium 1234 path was absent. A caller must provide the explicit server-owned executable path; shared rendering clients cannot choose arbitrary files.

## Focused verification

One test reuses an owned tiny Node IPC peer without Playwright, network or browser descendants. It exercises the actual parent renderer/guarded bridge, real evidence store, original versus rendered artifacts, byte-budget refusal, and abort during a pending bridge request. Cancellation only settles after the child process has exited. Its injected attachment receipt is explicitly fixture-only; it does not qualify Windows browser descendants, Chromium interception, proxy behavior or real rendering.

- RED: `node --test tests/browser-renderer.test.mjs`: 1 failed with `NOT_IMPLEMENTED`, 0 passed/0 skipped; 145.0941 ms. `work/browser-renderer-RED.txt`.
- Final GREEN after request/shutdown guards: 1 passed, 0 failed, 0 cancelled, 0 skipped; 508.7849 ms. `work/browser-renderer-final-GREEN.txt`.
- `node --check` passes for parent `index.ts` and `worker.mjs`. Importing reused `settle.ts` succeeds without starting a browser.

No real browser, network, model, OCR, package installation or configuration mutation was performed by this agent. Parent subsequently ran one actual native renderer qualification on 12 October 2026 using the existing cached Chromium and real `guardedBrowserRequest`: `https://example.com/`, retaining a 577-byte document response and 1,963-byte `s.js` response separately from the DOM. Output was PARTIAL with zero gaps, `JOB_OBJECT_ATTACHED`, `workerExited:true`, `fixture:false`, and `trackedPids:[]` after close; root process PID 53604 exited 0. Receipt: `../outputs/Siftwing-browser-native-2026-10-12T17-59-59-419Z.json`. This establishes one owned native launch/capture/cleanup through the guarded bridge. It does not qualify native cancellation, adversarial subrequest coverage, every site, shared HTTP job dispatch or OS network isolation.

## Durable browser jobs

`createBrowserJobs({platform,renderer})` in `packages/browser/jobs.ts` reuses the existing `documents/jobs.ts` and `synthesis/jobs.ts` lifecycle: shared Platform rows, `INPUT.json`/atomic `OUTPUT.json`, terminal-state confirmation, interrupted recovery quarantine, repeated close, and cancellation settlement. Methods are `create`, `get`, `list`, `result`, async `cancel`, and async `close`. Run kind is `browser`; progress stages are queued/browser/finished/interrupted. No separate database, queue, browser policy or executable registry was added.

Creation accepts only `browserRenderSchema` inputs; arbitrary executable, profile and browser arguments are rejected. It persists a run immediately and invokes the existing renderer with the job ID and owned abort signal. Successful output is always PARTIAL and semantic support unverified. Failed/cancelled output preserves original-response and physical-settlement receipts. Cancellation and shutdown await the renderer before marking ABORTED or returning; they never dispatch another render. The wrapper does not close the injected shared renderer. Parent must close jobs before renderer and its bridge/evidence dependencies.

On restart, interrupted browser rows become FAILED/INTERRUPTED with no automatic replay. A retained prior OUTPUT alone cannot confirm success: `result` withholds its rendered evidence ID/text unless the durable run is SUCCEEDED, while retaining an explicitly unconfirmed artifact for audit. Results and run state survive normal restarts.

One focused lifecycle case uses real Platform storage and an injected tiny renderer: persistent PARTIAL output, a delayed cancellation whose settlement must finish before ABORTED, a restarted interrupted row with retained OUTPUT withheld and no replay, and rejection of client executable arguments. RED was NOT_IMPLEMENTED (1 failed, 200.8217 ms; `work/browser-jobs-RED.txt`). GREEN: `node --test tests/browser-jobs.test.mjs`, 1 passed, 0 failed, 0 cancelled, 0 skipped; 224.0752 ms; `work/browser-jobs-GREEN.txt`. `node --check packages/browser/jobs.ts` passes. This adds no actual browser/network/provider/OCR qualification.
