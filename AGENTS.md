# Siftwing development

Reuse code from Wagalo, Wigolo, and Crawlee Cloud before writing new implementations.
Read all three relevant sources for a capability; record the reused source or demonstrated gap.
New code should primarily adapt contracts, storage, transports, and worker boundaries.
Preserve upstream attribution and exact commit/path records in third-party/imports.json.
Do not import private Git history, secrets, personal runtime data, or unrelated code.
Build in coherent batches. Add regression coverage for meaningful defects and required behavior; avoid tests that only mirror implementation or add speculative requirements.
Distinguish source presence, unit tests, native runtime evidence, browser observations, and live provider evidence.
All product interfaces call shared services. Unsupported capabilities must be explicit.
Run the complete test suite and public-tree review before a public push.

Scott applied [Codex Project Operating Instructions](docs/PROJECT-OPERATING-INSTRUCTIONS.md) on 2026-10-12. Follow them throughout this project. Keep one compact [execution log](docs/EXECUTION-LOG.md), reuse existing evidence, and track each underlying defect's retries across sessions and agents. At most one review subagent is active by default; reviews are one pass plus one narrow recheck of original blockers. Implementation subagents need bounded file ownership and explicit acceptance criteria. The primary agent remains integration owner. Do not turn review suggestions into requirements or reopen passing checks without a relevant change or concrete counterexample.

Scott requires a durable handoff and automatic context compaction at 260,000 context tokens. Keep [the current handoff](docs/INTEGRATION-HANDOFF-2026-10-12.md) current before that boundary, and at coherent batch boundaries when a context meter is unavailable. Cumulative goal usage is not current context size. Use a documented compaction control when exposed; do not claim compaction occurred or a 260,000 threshold is configured without evidence. The runtime currently exposes no manual compaction tool or current-context token meter to this agent. After compaction, read this handoff and the latest execution-log batch before continuing; preserve the full objective, closed checks, retry counts, pending handles and owner decisions.
