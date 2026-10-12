# DSH and Mission Control integration assessment

Read-only assessment, 2026-10-12, Windows account scott. Scope: original A1.1, A7.1, A8.1 and A9.1. Read current Siftwing REQUIREMENTS-STATUS.md, PRD.md and source-assessment/interface evidence first. Historical memory supplied bounded discovery pointers only; current filesystem/native probes supersede its versions and contracts. No registration, configuration edit, service/model launch, restart, process kill, installer, model generation or OCR execution occurred. The only new file is this report.

## Evidence levels and reachability

**Installed/source inspected:** package metadata, structural Cordis configuration, Desktop ASAR package/runtime manifests and selected bundled source, installed Mission Control source, and selected Wagalo/Wigolo source. No credential, token, .env, browser storage, session content or model auth file was opened. Configuration output was restricted to structural keys, plugin IDs, registered model identifiers and non-secret settings. Raw configuration was not copied into this repository.

**Native reachability measured:** native netstat -ano -p tcp showed loopback listeners on 3080 (PID 59656), 3090 (PID 51468) and 4310 (PID 46272), with no targeted 3085 or 8765 listener rows at this snapshot. These identify sockets, not verified process ownership or service build. A native HEAD to http://127.0.0.1:4310/ returned 401 Unauthorized: a responding authenticated HTTP surface, not application health or tool execution. No credentials were supplied. The parent separately reported a successful console browser reload; this agent did not inspect that UI.

**Probe limitations:** sandbox Get-NetTCPConnection with SilentlyContinue initially emitted no rows. Repeating with ErrorAction Stop exposed “Access to a CIM resource was not available to the client.” Sandbox netstat also emitted no target rows. Those empties were false negatives relative to the native probe and are not service-absence evidence. Native probes used require_escalated solely for read-only namespace visibility. 3705 is the parent's execution-session ID, not a network port.

**Not verified:** authenticated DSH/Mission Control catalogs or health, current selected/resident models, visible picker behavior, exact live DSH home/environment, real DSH agent invocation, evidence appearance in a session, model/effort reaching Siftwing, monitoring startup/cancel/recovery events, or coexistence calls. No original acceptance row is closed.

## Actual installed homes and versions

| Surface | Current observed installation or config | Evidence and limits |
|---|---|---|
| Web runtime candidate | C:/Users/scott/.dsh-stock/profiles/node_modules/@deepseek-ai/dsh/package.json | Installed package 0.2.1-alpha.2. Listener 3080 exists; its process identity/home was not read from command lines. |
| Web configuration | C:/Users/scott/.dsh-stock/cordis.patch.yml and profiles/web/cordis.patch.yml | Non-empty home/profile patches, MCP siblings, native CLI provider and model registry. Installed Mission Control defaults to this home. |
| Desktop executable | C:/Users/scott/AppData/Local/Programs/DeepSeek Harness/DeepSeek Harness.exe; resources/app.asar | ASAR package @deepseek-ai/dsh-desktop 0.2.0-rc.2 and bundled desktop runtime 0.2.0-rc.2, host protocol 4, manifest Node 24.18.1, pnpm 11.7.0, win32/x64. Manifest values are not an observed running Node process version. |
| Desktop application data | C:/Users/scott/AppData/Roaming/@deepseek-ai/dsh-desktop | Electron app-data directories present. Browser/storage/auth contents were not read. |
| Desktop harness default | C:/Users/scott/.dsh/profiles/desktop | Bundled main.js resolves explicit configured home, then nonblank DSH_HOME, then ~/.dsh; profile directory exists. Actual inherited environment not verified. Separate profile is observed; separate root home is not established. |
| Other .dsh profiles | C:/Users/scott/.dsh/profiles/web and desktop | Both package.json dependency maps are empty. Web patch parses as an empty list; Desktop patch is a single insert. These cannot be treated as the richer current Web install. Some listed package links are unreadable; an enumerated name alone is not a working dependency. |
| Installed Mission Control | C:/Users/scott/.dsh-stock/mission-control/mission-control.mjs | Actual 298467-byte source, default DSH_HOME ~/.dsh-stock and configurable HALO_MC_DIR; loopback port 3090. No package.json version; SHA identifies this build. |
| Historical canonical Mission Control | C:/Users/scott/Desktop/Code/dsh-halo-research/stack/mission-control/mission-control.mjs | Different 239111-byte source. Its legacy home/API contracts differ from installed source. Do not overwrite installed build from this older source. |

Bounded discovery also found dsh-halo-dev, dsh-bench-lab, dsh-phase1-lab, _dsh_headless_smoke and Halo research checkouts under Desktop/Code; their existence does not designate a deployed target. Discovery did not recurse across C:. No machine B inspection occurred.

## MCP/catalog contract and siblings

The installed Web dependency is actually readable in the pnpm store:
C:/Users/scott/.dsh-stock/profiles/node_modules/.pnpm/@deepseek-ai+dsh-mcp-client_086d9d508776e8c056d9aa30d115af11/node_modules/@deepseek-ai/dsh-mcp-client/lib/index.js, version 0.2.1-alpha.2. Direct profile-root aliases were not all readable, so the dependency store source was inspected. Desktop bundles the corresponding 0.2.0-rc.2 module in ASAR.

Both inspected bridges implement stdio and streamable-http. HTTP fields are serverName, url, headers, toolCallTimeoutMs and failOnStartupError; stdio fields add command, args, cwd and env, with credential-shaped parent environment scrubbing before explicit extra env. Public DSH tool names derive from (serverName, rawName) as mcp__<serverName>__<rawName>; names normalize to at most 64 allowed characters, with an identity hash for lossy normalization. Wire names remain the raw MCP names.

Siftwing already has canonical SDK-backed MCP_TOOLS and stdio proxy in apps/mcp-adapter.mjs and apps/mcp.mjs, adapted from Wagalo. Spec public verbs are siftwing_search, siftwing_extract, siftwing_research, siftwing_job_status and siftwing_cancel; other operations retain siftwing_ prefixes. Consequently DSH serverName siftwing would expose mcp__siftwing__siftwing_search etc.; direct unqualified spec names cannot be assumed to appear in DSH's agent catalog.

The current home patch registers mcp-wigolo with serverName wigolo, transport stdio, toolCallTimeoutMs 180000, **disabled true**. reference_memory MCP is present and not disabled; chrome-browser integration is present and not disabled. These are configured states, not readiness. Siftwing markers were not found in the inspected home/profile patches.

Fast-first's actual installed tool-catalog.mjs registers a tools/execute hook using research-fallback.mjs. It explicitly keeps stock tool assembly intact; the historical claim that it strips all mcp__ tools is superseded by current source. The hook runs automatic Wigolo fallback and Reddit RSS/Redlib adapters over existing web_fetch/web_search behavior. research-fallback.mjs references Desktop/Code/wigolo/dist/index.js and the installed reddit-search parser. No invocation occurred. The module is useful coexistence evidence, not proof those dependencies are currently callable. Preserve this hook, existing presets and siblings; do not enable/disable Wigolo as part of Siftwing registration without a separate justified change.

Cordis patches contain !!js platform expressions. Structural parsing emitted unresolved-tag warnings and did not evaluate those expressions. It is not the merged runtime configuration; do not rewrite it via a generic YAML roundtrip or infer active platform-gated fibers from this parse.

## Picker and route contract

Web's inspected agent-default-model config selects provider ollama, model deepseek-v4.1-flash:cloud and reasoningEffort off. The llm-pi-ai config has eight provider entries: lmstudio, ollama, lmstudio-brain, lmstudio-qwen38, lmstudio-library, ollama-local, web-fast and web-fallback. Registered examples include halo-coder-q4km, halo-brain-35b, halo/qwen3.8-27b-q6 and the cloud DeepSeek identifier. These are declared catalog choices, not actual residency, download readiness or generation receipts.

Desktop's bundled model-selection client maintains provider/model/reasoningEffort selection, a modelSelection session projection, and reacts to llm/adapters-updated and settings/document-updated. It resolves session/subagent binding through modelDirectories. This is source-level picker machinery. It does not automatically synchronize Siftwing broker route IDs. The thin integration must explicitly carry an existing frozen Siftwing routeId into research/synthesis operations, retain requested/actual receipts, and avoid changing DSH's current defaults. Picker display alone will not prove correct dispatch.

Desktop's bundled Node 24.18.1 is below Siftwing's >=24.21.0 <25 engine requirement. Do not run Siftwing's platform/server inside that bundled runtime. A remote HTTP connector or stdio proxy launched with the verified external Node runtime can preserve the existing Desktop build. No executable was started to qualify that path here.

## Installed Mission Control contracts

Installed source defaults to ~/.dsh-stock, not legacy ~/.dsh. It uses DSH_ORIGIN http://127.0.0.1:3080. It obtains an authenticated launch URL, exchanges it for a cookie, keeps authority private, and POSTs /api/<endpoint> with a client-request envelope and payload {args}. Important installed methods include agentPresets/list, pluginInventory/list and session/list. Do not reuse the old unauthenticated workspace.list/session.list envelope merely because it appears in the historical canonical file.

The installed monitor connects an authenticated WebSocket to /api/remote.mux and opens session/control. Carrier frames have streamId and type item; inner baseline snapshots replace jobs/queues, and jobs updates are session-scoped. It clears maps on reconnect, uses backoff/watchdog and reports stale/down state. The older canonical file instead uses /api/events.mux plus session/jobs and session/queue; that contract is not the installed one.

Mission Control currently observes DSH session jobs, not arbitrary Siftwing Platform jobs. A native Siftwing research/OCR run will not automatically appear there. Required minimal glue is a dedicated sanitized Siftwing status/job projection using existing doctor, run list/get and document progress/terminal records, with independent source timestamps, stale/reachable/degraded states and explicit recovered/interrupted status. Polling the authenticated Siftwing API can be the first implementation; do not invent a compatible DSH event stream or reuse MCP transport messages as monitoring events. Never expose source text, prompt content, auth values, private paths or full diagnostics exceptions in that projection.

## Minimal reuse plan and reversible promotion

1. Reuse the existing Wagalo-derived Siftwing MCP catalog/stdio proxy first. Prefer DSH's actual native MCP client over a new agent/tool runtime. Stdio proxy already connects to the single existing Platform HTTP owner, so no second DB/model instance is required. Set an explicit absolute external Node path, proxy path, cwd, SIFTWING_URL and data/token authority source after approved registration; do not inherit an ambiguous default directory. Streamable HTTP is also supported if secure header authority resolution is separately confirmed.
2. Reuse Wigolo src/cli/agents/utils.ts backup rotation/owned marker and sibling preservation concepts. Its agent installer roster has no DSH adapter. Generic write helpers are not a Cordis merge engine or sufficient atomic rollback: preserve typed insert/id semantics, !!js expressions and unrelated entries, stage/parse/hash/readback the narrow change, and retain the prior bytes in the user's configuration area rather than the public repo.
3. Integrate Web first in its verified current home. Verify real catalog discovery, model-visible tools, one real agent operation, retained evidence in session and explicit route/effort receipts. Recheck existing Wigolo/Reddit/Redlib behavior. Only then stage Desktop in its separately verified home/profile without changing Web defaults or creating another resident model.
4. Extend the actual installed-version Mission Control source using its existing safe authentication/cache/job freshness patterns. Add a Siftwing-specific read-only projection and visible panel preserving all existing entries; no new automatic model-load/start/stop actions. Source/installer matching must be established first because historical canonical and installed hashes differ.
5. Before any promotion, freeze a local baseline receipt of file paths, raw hashes, tool schemas/catalog names, current selections and health timestamps; exclude auth values. Back up the exact config/installed source, stage edits, compare sibling IDs/presets/defaults and source hashes, use the appropriate installer contract, and retain rollback bytes plus receipt. No backups or mutations were performed in this assessment.
6. A9 still requires visible startup, running research/OCR, degraded dependency, failure, cancel, shutdown and recovery evidence. Source inspection, listener presence, fixture tests and a configured card cannot close it.

## Baseline raw file hashes

| File | SHA256 |
|---|---|
| .dsh-stock/profiles/web/package.json | 5ddd7ef8b51c7e2adffd34fd7cfbb29cd6a746934071b3bd64f6a18cecdc7b95 |
| .dsh-stock/cordis.patch.yml | 144ee4465eb79dac9690b3e55172f2bce3e03374bcef04e3e1d47f7715c27128 |
| .dsh-stock/profiles/web/cordis.patch.yml | 82a02d3d8141a62f72842a4ea3c2ed66d7b0412098e651fa820313dbee258ae1 |
| .dsh/profiles/web/cordis.yml | c300dcf2ebc5f02062d6591268d29d3db6fe45e0cb138f5467276fe2ba06076e |
| .dsh/profiles/web/cordis.patch.yml | ef189a8c27db6d63930aa3046a3040482e952eafcb7487c644d508e8d461f027 |
| .dsh/profiles/desktop/cordis.patch.yml | b8f703b07cc797237e421ad7a8da1b9ab21d1a776d0eb86b5836a8890ff216d0 |
| .dsh-stock/mission-control/mission-control.mjs | d9311a9c8bee961c28086217e7f9e8fd7f1195fbdf09f85eaffc35d0b38cbf98 |
| Desktop/Code/dsh-halo-research/stack/mission-control/mission-control.mjs | 45d40a25c0a4efb06daa0c549d08e92bd7384508bf5d3b75754b74bd31cee1ee |

Hashes are raw bytes, not canonical Git LF hashes. They fingerprint this observation only and do not provide restore bytes.

Historical memory pointers used: MEMORY.md lines 875–879 and rollout_summaries/2026-09-11T00-51-41-TW9q-halo_dsh_takeover_version_compatibility_and_research_integra.md, thread 01a08df2-e63f-7eb2-bc40-dc699bcdf778. Their old versions, homes, MCP filtering and monitor contracts were not accepted as current. All four original integration rows remain OPEN.
