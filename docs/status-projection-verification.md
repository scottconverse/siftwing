# Read-only monitoring projection

The durable stronger-OCR controller is now projected as `document-enhancement` with its `ocr` stage, rather than unknown. Its aggregate outcome remains PARTIAL while artifact review state stays separate. The original question/document interruption and privacy checks remain covered. Focused baseline: 1 passed, 96.6377 ms; added controller case RED: 1 failed, 151.249 ms; final focused check: 1 passed, 0 failed/cancelled/skipped/todo, 97.4075 ms. This source update does not activate Mission Control or claim physical worker liveness.

The shared status_read operation projects the existing Platform's persisted jobs for a host monitor. packages/diagnostics/status.mjs reuses the Crawlee-derived Platform roster and Wagalo-derived durable research/document/synthesis records. Glue is required because the installed Mission Control observes DSH sessions, not Siftwing jobs. No Mission Control files or settings were changed in this slice.

Returned fields are enumerated states, kinds, stages, bounded IDs, source timestamps, aggregate counts and interruption flags. Source URLs, question/prompt text, authority, endpoints, errors, paths and model route details are omitted. Up to 200 recent jobs can be returned. Aggregates cover the persisted roster; attached controller availability is configuration only. Reading this operation dispatches no hardware probe, search, document or model job. Platform.listRuns currently materializes the complete historical roster before projection; pagination for very large histories remains future storage work.

Service reachability at response time does not prove a persisted worker is physically live. That remains explicitly unverified. classifyStatusSample preserves source observation timestamps, marks disconnected or old samples stale, and withholds current active-job counts after disconnection. No cached running job is shown as currently active. Without a valid previous sample the state is down.

One focused regression covers interrupted and partial jobs, truncation, suppression of source/authority values, zero dispatch, and current/stale/down semantics. No new fixture harness or provider calls.

Command: node --test tests/status-projection.test.mjs

RED: 1 test, 0 pass, 1 fail, duration 106.1624 ms. Required status module did not exist (ERR_MODULE_NOT_FOUND).

GREEN: 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo, duration 102.5458 ms.

Required follow-up: install a thin polling panel into the actual Mission Control with backups and preserved siblings; verify visible startup, active work, degraded dependencies, failure, cancellation, shutdown and recovery. This projection does not close A9, and it does not simulate a DSH event stream.
