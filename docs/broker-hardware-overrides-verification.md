# Runtime hardware policy consumption

`createModelBroker` now accepts `hardwareOverrides = {}` alongside its existing injectable `hardwareProbe`. It clones and freezes the supplied overrides at construction. Existing explicit load preflight resolves fresh observations using those same overrides. No override rewrites a frozen route, native loaded context, chosen model, effort, load arguments or automatic residency behavior. Context/model-class fields remain visible policy preferences; they are not silently applied provider parameters.

The existing source-backed inference scheduler accepts an optional per-operation `hardwareReceipt`. This can be a receipt value, explicit null, or an async resolver receiving `{signal}`. A resolver executes after that lane is acquired, inside the existing deadline/cancellation lifecycle, before the actual worker. Its returned snapshot is retained before cancellation is checked, so an available resolved policy survives a cancellation race. The queue does not release its lane until the resolver/worker physically settles. Existing single-lane exclusivity and the imported Wigolo `ConcurrencySlots` remain unchanged.

Local loopback LM Studio/Ollama generation and explicit residency operations request fresh hardware resolution at dispatch. Their coordinator receipt includes detected/effective policy, immutable overrides and the fresh observation. Hosted APIs, OAuth gateway, subscription CLI and remote LM Studio/Ollama endpoints explicitly receive null hardware and coordinator-only receipts. A local gateway address does not prove that its upstream model runs on this host. Existing remote model-server load preflight continues to require measurements on that remote worker.

Server factories must pass both `hardwareOverrides` and `hardwareProbe` to the broker. Injecting an independent scheduler is supported; that scheduler must support this per-operation receipt contract if fresh receipt projection is desired. No global scheduler hardware snapshot is changed by broker configuration. GPU path verification remains false.

The single `tests/broker-hardware-overrides.test.mjs` fixture uses real Platform persistence, the real scheduler and broker, injected observations and tiny HTTP responses. It verifies override snapshot isolation, fresh local preflight/dispatch receipts, unchanged exact native route context, gateway exclusion from local hardware claims, and cancellation that preserves single-lane settlement before the next operation begins. No live probes, network, provider/model, OCR or installs ran.

Command: `node --test tests/broker-hardware-overrides.test.mjs`.

- The first fixture read used an incorrect top-level preflight receipt shape and failed at 271.9722 ms. The existing API stores that policy at `preflight.memory.hardware`; the fixture was corrected before implementation.
- Behavioral RED: effective policy remained `generic` rather than the explicit `nvidia-16gb`, 0 passes/1 failure/0 skips, 301.9308 ms.
- GREEN after implementation: 1 pass/0 failures/0 skips, 507.4128 ms.
- Syntax checks passed for broker and scheduler.

The final resolver ordering retains the returned hardware snapshot before the scheduler checks cancellation. The same fixture additionally asserted the retained hardware in the cancelled receipt: final GREEN 1 pass/0 failures/0 skips, 316.8245 ms. No live hardware execution is claimed. Box B remains untested/deferred.
