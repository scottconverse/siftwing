# Subscription CLI adapter assessment

## Follow-up contract gate — 2026-10-12

The earlier assessment below is historical; Claude generation plumbing has since been implemented and fixture-qualified. This follow-up addresses only the remaining Codex/Gemini generation-only boundary. One read-only subagent assessed Codex; root assessed Gemini. No executable/auth invocation, generation, package install, credential read or shared configuration edit occurred.

Codex remains `TOOLS_NOT_PROVEN_DISABLED`. The official [`rust-v0.162.0-alpha.2` tool plan](https://github.com/openai/codex/blob/rust-v0.162.0-alpha.2/codex-rs/core/src/tools/spec_plan.rs) matches the retained installed version string. Patch registration can depend on model capabilities and environment independently of shell suppression; clock and asynchronous user-input registration can also depend on advertised capabilities. The [matching configuration schema](https://github.com/openai/codex/blob/rust-v0.162.0-alpha.2/codex-rs/core/config.schema.json) exposes no general tool-policy/empty-tool-set control. This is a stronger source match, not proof that the installed binary is identical to that tag. Do not retry arbitrary flag combinations, equate read-only sandboxing with tool removal, or expose this route as text-only.

Gemini's documented [`tools.core` allowlist](https://geminicli.com/docs/reference/configuration/) and `--extensions none` remain candidates. Root inspected current official [CLI configuration](https://github.com/google-gemini/gemini-cli/blob/main/packages/cli/src/config/config.ts), [settings loading](https://github.com/google-gemini/gemini-cli/blob/main/packages/cli/src/config/settings.ts) and [core registration](https://github.com/google-gemini/gemini-cli/blob/main/packages/core/src/config/config.ts). An empty core allowlist does not itself establish suppression of separately discovered tools/MCP. The settings loader replaces file-based admin settings with remote/default admin settings, so a per-worker system file declaring `admin.mcp.enabled=false` cannot be assumed effective. Loading settings also invokes deprecated-setting migration; preserving CLI-owned credentials alone does not prove existing user settings remain unchanged. No local Gemini executable/version was newly qualified. Keep the adapter unavailable until a concrete version-compatible boundary is established; do not create guessed argv/config glue or silently switch billing/auth paths.

This closes the bounded contract investigation, not A5.1/A5.2. The next available native qualification uses the existing baseline CPU OCR runtime on the already-authored six-page owned corpus. It requires no subscription service or changes to the rejected provider contracts.

Read-only assessment, 2026-10-11 America/Denver (inspection ended approximately 23:39 MDT). No adapter was implemented. No login, credential inspection, authentication status command, settings edit, inference, model load, installation, download, paid call, or shared-app edit was performed. CLI invocations were strictly version/help. Official documentation and public source were read online.

## Decision

Claude Code is the strongest next implementation candidate: the installed executable and official contract expose an all-built-in-tools disable mechanism. It still needs boundary tests and an explicitly authorized live generation before being presented as working. Codex is installed, but a complete generation-only tool configuration has not been demonstrated; keep it capability-blocked rather than treating a read-only sandbox or shell toggle as no-tools. Gemini CLI was not found in the bounded installation locations checked; its documented/source-level empty built-in allowlist is promising, but local version compatibility and full tool-discovery suppression remain unverified.

The original spec Appendix E requires distinct subscription CLI routes, own sign-in, and generation workers receiving request/source text with built-in tools disabled where supported. The current PRD preserves connection → actual model → supported effort, capability negotiation and honest runtime receipts. CLI adapters must remain explicit provider families, not fake OpenAI endpoints. The inspected Wigolo and Wagalo sources supply no drop-in subscription generation worker.

## Actual reusable source

Reviewed source snapshots live under `../work/siftwing-research/`. Wigolo commit `da59eee72ee5e6c6a79a290e9c0f6d3720588711`, AGPL-3.0-only; Wagalo commit `3e69fe8e9cd51acb47e88906526e7b783fa2fe51`, AGPL-3.0-or-later. The source file hashes below are SHA256 of the actual local originals.

| Source import path | SHA256 | Actual behavior and reuse decision |
|---|---|---|
| Wigolo `src/cli/agents/claude-code.ts` | `8c45e7772935831f54f0ae7601269fdd2a1a6cfeaaead820583ee89cffdb083b` | MCP installation and instruction/skill setup, not Claude generation. Reuse handler identity/narrow executable-error classification only if helpful. Do not import its installation side effects. Its Unix `which claude` discovery needs Windows replacement. |
| Wigolo `src/cli/agents/codex.ts` | `572e1eb7adb354765360eded5bb1c2d007552f14bea3812eec60b1b08cdc09fb` | Writes an MCP config entry and AGENTS.md block. Not a generation adapter. `.codex` directory existence is not executable readiness. |
| Wigolo `src/cli/agents/gemini-cli.ts` | `34cbf23fa85d4621e011e667442dd2e84f53129b59440b035dbdf96d91916b24` | Writes MCP settings and GEMINI.md. Not a generation adapter. `.gemini` existence is not executable readiness. |
| Wigolo `src/integrations/cloud/llm/text-adapters.ts` | `4b773f306fed209a2466cc2644b43a91b5eaa4b0880b1326968b1e56aa39347f` | Real explicit-model text contract, cancellation and plain text extraction; already adapted for hosted API generation. Reuse contract/output validation concepts; API SDK calls do not reuse subscription sign-in. |
| Wagalo `src/lib/wagalo/execution.ts` | `2a51ebfb2393a86c5f9fc58018ce49caf780a03d48302931c3f13acc93508d31` | Existing deadline/AbortSignal composition reusable directly from retained vendor module where available. Promise rejection alone does not prove child termination. |
| Wagalo `src/lib/wagalo/containment.ts` | `b1c34e159cef022ac8e82ce29ad31601a25ad92c8ee952820f9e679c59ec7172` | Actual Windows Job Object/PID containment candidate, dependent on koffi and attach success. Do not claim containment on warning/fallback; use proven Siftwing child termination integration if preferable. |

Bounded searches in Wigolo integration code and Wagalo `src/lib`/`src` for subscription/generation command patterns found no such worker. The installation handlers were read in full. Wagalo execution/containment and the relevant text adapter contract were inspected. Their identity/license/hash records should accompany any later actual adaptation; this assessment copies no implementation code.

## Installed executable discovery

| CLI | Current observed discovery | Version/help evidence |
|---|---|---|
| Codex | PATH resolves `C:\Users\scott\scoop\shims\codex.exe` | `codex-cli 0.162.0-alpha.2`; top-level and `exec --help` captured. Shim hash `3553cd6e7df5a093d8cb8301cd8088a57e0971aba71ddbe0e67f7f44a15cdf68` identifies the wrapper, not a vendor payload digest. |
| Claude Code | Not on PATH. Actual current Store-cache executable: `C:\Users\scott\AppData\Local\Packages\Claude_pzs8sxrjxfjjc\LocalCache\Roaming\Claude\claude-code\2.1.295\d2e29494ec83\claude.exe` | `2.1.295 (Claude Code)`; actual executable SHA256 `a30012741c3d0b55e2a6c252dab3781134b75be95896ae89d40a93e10f83bcd6`. Older2.1.293 and Store npm copies also exist; do not select one by filename alone. |
| Gemini CLI | No executable found in PATH, user `.local/bin`/`.bun/bin`, normal Roaming npm, Scoop Node global modules, Store-cache npm scope, Local Programs, Program Files, or WindowsApps aliases | Missing-executable readiness after these bounded probes; not a claim that no Gemini file exists anywhere on C:. No version/help invocation possible for a discovered executable. ONLYOFFICE's `gemini.js` plugin is not Gemini CLI. |

Exact CLI output is retained outside the public repo in `../outputs/Siftwing-subscription-{claude,codex}-{version,help}.txt` and `../outputs/Siftwing-subscription-codex-exec-help.txt`. Codex exited successfully but emitted access-denied warnings while attempting stale arg0 cleanup/PATH aliases under its own temp directory. These were not generation failures and are not hidden. Claude help/version completed without those warnings. Version/help may have incidental CLI temp/cache behavior; no persistent user configuration was edited by this assessment.

Executable readiness must resolve an explicit file, record version/hash, and fail closed on ambiguity or unsupported version. It must not run `npx` downloads or install a missing CLI automatically. This assessment did not recheck account sign-in or entitlement; earlier audit files are historical evidence only.

## Exact generation controls and capability gates

### Claude Code

Installed help confirms `-p`/`--print`, `--model <model>`, `--output-format json`, `--no-session-persistence`, `--tools <tools...>` accepting an empty argument, `--strict-mcp-config`, `--disallowedTools`, and `--effort` levels `low`, `medium`, `high`, `xhigh`, `max`. A full model ID is preferable to rolling aliases. Effort support still depends on that model; help does not establish an account/model capability roster.

Documented candidate tool suppression: pass `--tools` with a real empty argv element, strict empty MCP configuration, and `--disallowedTools mcp__*`; `--disallowedTools '*'` is an additional all-tool deny. `--disable-slash-commands` and `--no-chrome` address other routes. `--restricted` suppresses user/project settings; managed settings still require qualification. Neither permission bypass nor an approval allowlist removes tools. The official CLI reference explains these distinctions. [Claude CLI reference](https://code.claude.com/docs/en/cli-reference)

Critical installed-version caveat: `--bare` help explicitly says OAuth/keychain are never read and Anthropic auth is API-key/helper only. Therefore do not use bare mode for a Claude subscription adapter. A later implementation must establish customization/hook suppression without replacing the subscription's own sign-in or copying credentials. Retained runtime output must prove no available tools and no tool-use events before the adapter earns generation-only qualification. Managed policy conflicts yield explicit unsupported capability. No candidate command was executed here.

### Codex

Installed help confirms `codex exec`, stdin prompt via `-`, `--model <MODEL>`, JSONL output `--json`, `--ephemeral`, `--ignore-user-config`, `--strict-config`, `--disable <FEATURE>` and TOML overrides `-c key=value`. `--ignore-user-config` retains auth in CODEX_HOME; it does not establish absence of project instructions/tools. Official config documents `model_reasoning_effort` as model/client-advertised strings, including examples `low`, `medium`, `high`, `xhigh`, `max`, `ultra`; these are not a universal model capability list. [Codex configuration](https://developers.openai.com/codex/config-reference)

Known partial suppression controls include `--disable shell_tool`, `-c web_search="disabled"`, and `-c tools.view_image=false`; app/MCP/subagent/hook features also need exclusion. `--sandbox read-only` still allows reading and is not tool disabling. No documented single all-tools-disable flag was established. Current official tool-plan source separately registers image, patch, clock, planner, collaboration and other tools under different conditions, so disabling shell alone is inadequate. This source is current-main evidence, not a binary-matched proof for0.162.0-alpha.2. [Official Codex tool plan](https://github.com/openai/codex/blob/main/codex-rs/core/src/tools/spec_plan.rs)

Gate Codex as `TOOLS_NOT_PROVEN_DISABLED` until an exhaustive version-specific configuration plus provider boundary fixture demonstrates an empty model-visible tool set. Do not disguise an agent capable of reading files, patching, searching or spawning agents as plain text generation. Unknown actual model/effort/context remains null in receipts.

### Gemini CLI

Official headless contract provides `-p`/`--prompt`, `--model`/`-m` and `--output-format json|stream-json`. There is no locally verified generic effort flag; keep effort disabled pending exact installed-version/model evidence. JSON/stream events can expose model/usage/tool events. [Headless reference](https://geminicli.com/docs/cli/headless/)

`tools.core: []` is an empty built-in allowlist candidate, unlike an auto-approval list. Official source preserves that empty array, and its `maybeRegister` routine registers a built-in only if the allowlist has a matching item; source also separately calls discovery, so MCP/extensions/discovery commands must be suppressed. No wildcard exclusion assumption is needed. [Configuration](https://geminicli.com/docs/reference/configuration/), [CLI config source](https://github.com/google-gemini/gemini-cli/blob/main/packages/cli/src/config/config.ts), [Core tool registration source](https://github.com/google-gemini/gemini-cli/blob/main/packages/core/src/config/config.ts)

A cached Google sign-in can support headless use; API-key/Vertex routes are different billing/auth paths. Do not copy OAuth credentials, install packages, trigger login, or silently change to an API-key fallback. [Authentication](https://geminicli.com/docs/get-started/authentication/)

Gate as `EXECUTABLE_NOT_FOUND`; tool disabling, credential-preserving isolated settings, exact model discovery and no silent fallback remain additional unverified capabilities. Public current-main source is not a qualification of an uninstalled version.

## Proposed implementation boundary, not implemented

Reuse the existing broker's immutable routes, durable invocation receipts, bounded text contracts, shared queue and Wagalo cancellation/containment foundations. New glue is needed for official CLI argv/stdio/error translation and Windows executable discovery. No new daemon, fallback provider or private endpoint is needed.

Qualification should first use fake executable fixtures: exact argv and empty arguments preserved without shell interpolation; prompt/source text only through stdin; stdout/stderr caps; safe stderr redaction; deadline abort waits for physical process exit; tool events fail explicitly; malformed output/partial results fail; reported model mismatch is retained honestly; missing executable/sign-in/entitlement is readiness, not success. Use an isolated work directory with no surrounding instruction files. Keep authentication owned by each CLI and never log environment values or credential files. Only explicit, separate live verification may establish subscription account readiness and exact-model generation later.

This deliverable is a document-only assessment. TDD RED/GREEN and UI checks are not applicable: no runtime behavior changed, shared app files are untouched, no dependencies were added, and no commit or push was performed. Static source, measured help/version, documented capability candidates and unverified end-to-end behavior are distinguished above.
