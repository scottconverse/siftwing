# Document hardware-policy consumption

`createDocuments` accepts `hardwareOverrides` and an optional injected `hardwareProbe`; the default probe and profile resolver are the existing shared hardware modules. Legacy explicit `cpuWorkers` is mapped to the same `cpuOcrWorkers` override, and conflicting values are rejected. Unsupported profiles, fields and worker counts fail constructor validation using Node's core count before dispatch. Constructor/catalog inspection performs no CIM/GPU/runtime probe.

The first actual document request takes a fresh hardware observation, resolves detected and effective profiles and freezes the validated CPU pool capacity. The default is half the observed logical cores, rounded down with minimum1; a validated override replaces it. Each job resolves fresh policy, and a queued job refreshes its observation after obtaining a slot. A later worker-count change is rejected as `DOCUMENT_CPU_POLICY_CHANGED` rather than reconfiguring an active pool. Fresh available RAM feeds the existing 16GiB document memory admission policy; the worker's existing own memory enforcement remains intact.

Worker-success and worker-failure document receipts include `hardware`, actual `cpuWorkers`, `threadsPerWorker:1`, baseline CPU device and verification scope. Policy/probe/memory failures for valid retained PDF requests are saved as FAILED documents before worker dispatch and exposed on the thrown error with their document ID and receipt. If no valid observation was available, profiles remain null with UNAVAILABLE status; they are not fabricated as generic. Invalid input/missing evidence retain the existing pre-job rejection boundary, so they do not manufacture an executed document receipt.

Effective stronger-engine preference and resident-OCR policy appear in the hardware receipt. They do not change the CPU baseline, select a stronger pipeline, or load/unload/swap models. `gpuPathVerified:false` remains explicit even under an overridden Strix policy. Existing Python/artifact selection, worker environment, thread/offline settings, native inference journal, original PDF/page ledger and review behavior are preserved.

## Focused evidence, 2026-10-12

One fixture uses real document service/evidence/storage and injected hardware observation plus a minimal result-writing worker. It never spawns Python, loads weights, runs OCR/renders PDF, probes the machine or contacts a provider.

RED: **1 test, 0 passed, 1 failed**, duration **172.14ms**. The prior document constructor ignored the invalid hardware profile rather than rejecting it. Output: `../outputs/Siftwing-document-hardware-red.txt`.

An initial sandbox execution of the implementation encountered `EPERM: operation not permitted, rename` in the sandbox temporary document's atomic `document.json.tmp` → `document.json` save. That execution failed1 case, duration215.7158ms; it did not qualify the implementation. The identical fixture was then executed natively with the same injected dependencies, avoiding that filesystem boundary. A subsequent substantive queued-observation adjustment was verified natively again.

Final GREEN: **1 test, 1 passed, 0 failed, 0 skipped**, duration **251.3265ms**. Command: `node --test tests/documents-hardware-policy.test.mjs`. Complete final output: `../outputs/Siftwing-document-hardware-green.txt`. The fixture demonstrates a two-worker override limiting three simultaneous jobs, fresh observations, separate detected generic/effective Strix profiles with unknown GPU memory, CPU-only execution, stronger preference without loading, receipt retention on worker failure, and low-memory denial without another dispatch. It does not measure real hardware capacity, actual OCR concurrency/performance or GPU execution.

The document service's canonical LF glue hash is recorded in `packages/documents/source-origins.json`. Parent server/config wiring is separately owned; this focused proof does not claim a packaged application or observed UI workflow. Probe cancellation is cooperative: service close waits for outstanding work, and checks the abort signal before any later dispatch; it cannot physically kill an arbitrary injected noncooperative probe.
