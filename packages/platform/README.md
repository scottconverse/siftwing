# Native platform adapter

This first native execution backend uses Crawlee Cloud's imported Actor/webhook
schemas and webhook template implementation. `source-origins.json` identifies
the exact source revision. The full container runner is retained upstream for
the planned container backend; it cannot run natively without Docker. SQLite
and process supervision are the glue needed for the first Windows gate.

`Platform({dataDir, actorRoot, evidenceStore?})` registers trusted entrypoints,
pins their source hash, persists Tasks/runs, executes official Apify SDK Actors,
retains local datasets and KV records, polls cron schedules, and sends a durable
webhook outbox with stable delivery identifiers and five bounded retries.
The console/API service owns the scheduler tick and optional completion hook.
Native Actor registration accepts name, title, description, version metadata,
entrypoint, and `defaultRunOptions.timeoutSecs`. It rejects container images,
memory limits, environment overrides, proxy credentials and retry policies;
those capabilities are not implemented by this backend. The native schema
uses pick/extend of the imported Crawlee Cloud schema with strict validation.

Native Actors execute with the signed-in user's permissions. They are trusted
local code, not sandboxed containers. Entrypoint real paths must stay within the
configured Actor root. Pinning covers the entrypoint file, not its entire
dependency graph; complete packaged build manifests belong to the container
milestone. Source collection fixture is deliberately simple UTF-8 acquisition,
not general HTML extraction. Generated fixture rows are not source evidence.

On supervisor death the Actor's preloaded IPC guardian terminates its process
tree. On restart previously running work is marked failed/interrupted and
requires an explicit rerun, preserving prior storage. Queued READY work is
dispatched automatically; completed results persist.
The platform assumes one service instance per data directory; multi-service
ownership locks and cross-instance scheduler leadership are not implemented.
Schedules use explicit `overlapPolicy: "skip"`: if their prior scheduled run
is READY or RUNNING, a due interval is skipped and recorded. Disabling prevents
future dispatch and persists across restart, without aborting current work.
Schedule advancement and READY run creation share a SQLite transaction, so
restart after advancement but before launch dispatches the retained READY run.
Schedules skip missed intervals and fire once at the next poll. They do not
reconstruct historical intermediate states. Durable outbox delivery is at
least once: receivers should deduplicate `x-siftwing-delivery-id`.

Run `node --test tests/platform.test.mjs` using normal Windows process permissions.
The restricted tool sandbox can refuse process-tree termination, so that
execution environment is not valid for verifying abort or timeout guarantees.
Logs retain the last 1,000,000 characters and indicate truncation. Actor output
storage has no disk quota in this milestone; only trusted Actors should run.
