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

Scott's current bounded completion contract supersedes older generic process mandates. Complete authorized acceptance and delivery, execute serially with one candidate, and do not add reviews, tests or scope without a concrete need. Preserve product requirements, immutable evidence, recovery and unrelated work. Maintain the concise current state in docs/COMPLETION-ACCEPTANCE.md, including passed evidence, failed criteria, remaining work and owned processes. Do not read the obsolete integration handoff, execution log or requirements-status documents. Prior retry and stage limits carry forward.

## Coding worker for the current Siftwing completion task

Scott's current bounded contract selects Sol at medium for substantial implementation and coordination. Work is serial; do not launch workers without explicit authorization. Existing DeepSeek integrations retain the exact `deepseek-v4.1-flash:1017-cloud` tag through Ollama, with LOW reasoning, superseding the earlier off/none setting. This does not change global defaults, other model settings or other applications.

When a DeepSeek worker is explicitly requested, invoke `pwsh -File scripts/launch-coding-worker.ps1 -BriefPath <brief> -OutputDirectory <directory under work/m4-data>`. Tracked templates in scripts/coding-worker regenerate a task-owned isolated Codex home under work/m4-data/model-routing/worker-home. The profile is siftwing-deepseek-worker, provider ollama-code-worker, Responses endpoint http://127.0.0.1:11434/v1, context262144, compaction200000, reasoning low. Direct Ollama chat for this exact model uses `think:"low"`. Unrelated MCP servers, plugins, skills instructions, web search and legacy project-process instructions are excluded. Each brief must include the applicable product constraints and exact file scope.

The native freeform patch RPC currently returns an incompatible function payload. Do not advertise it as working. The Windows apply_patch.bat wrapper also loses multiline arguments. The verified transport is exec_command invoking C:/Users/scott/scoop/shims/codex.exe --codex-run-as-apply-patch with actual patch text in a single-quoted PowerShell here-string. Use narrow patches and read back edits; never claim completion from an exit code or model message alone.

The launcher pins the exact tag, checks availability, records PID/start/end/configuration, and limits each worker to five minutes. Give authorized workers small bounded briefs and explicit shell-call limits. Record and verify owned process exits; never stop by process name or pattern. Keep scratch under work/m4-data. Do not alter the application's saved answer model, global Codex settings, credentials or other apps. Do not silently change model or reasoning settings.
