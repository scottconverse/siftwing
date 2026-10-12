# DSH Web adapter and registration verification

2026-10-12. This slice reuses the installed native DSH MCP client and existing Siftwing stdio proxy, adds an opt-in exact frozen-route provider, and stages a narrow user-profile registration. No Desktop/MC source, model default, Wigolo, Reddit/Redlib configuration or shared app was edited. Source origins and exact raw hashes are in packages/integrations/dsh/source-origins.json.

## Product adapter

`packages/integrations/dsh/index.mjs` exports `buildRegistration`, `appendRegistration`, `createServiceCaller`, `SiftwingAdapter`, and native Cordis `name/inject/apply`. Native plugin registration is:

- `mcp-siftwing`: installed @deepseek-ai/dsh-mcp-client, stdio, explicit external Node >=24.21, existing apps/mcp.mjs, explicit cwd, service URL and private dataDir. Authority comes from the private api-token file; no key value is stored in Cordis YAML.
- `siftwing-frozen-routes`: product-owned file plugin, opt-in provider `siftwing`, explicit immutable frozenRouteIds. Picker ID is the route ID, and label preserves its exact requested provider model. Unknown actual model/context/effort remains unknown. No catalog inventing, provider fallback, model load, automatic freeze or default rewrite.

The provider implements the installed LlmAdapter protocol inspected from native Halo cli-provider.mjs and the installed DSH LLM type/runtime source. It is text-only and refuses non-text inputs, host tool schemas and DSH effort overrides before model dispatch. Use the separate native MCP tools with the current DSH agent model for tool-enabled work. This picker is not a replacement coding-agent implementation. The plain-text adapter dispatches existing model_generate and leaves its durable invocation receipt in Siftwing. No actual generation through this adapter was attempted.

The service caller accepts HTTP loopback only, rejects credentials in URLs and redirects, validates operation spelling, reads the private token internally, bounds the deadline and propagates cancellation. It never logs authority. No new dependency was installed. YAML staging uses the already installed yaml2.9.1 outside the product; original typed YAML bytes are preserved rather than reserialized.

## Runtime and stage

Native process identity probe identified listener PID59656 as C:/Program Files/nodejs/node.exe launching the existing dsh-halo-research/stack/stock-dsh/.../bin.js web --no-open entry. Installed Start-StockDSH.ps1 explicitly sets DSH_HOME=C:/Users/scott/.dsh-stock; this is launch-contract evidence, not a direct read of the current process environment.

The existing authenticated Chrome tab200045711 at http://127.0.0.1:3080 was inspected using normal browser UI. It showed Halo fast-first, DeepSeek V4.1 Flash (Ollama Cloud), reasoning Off, and the native Plugins page. No message, generation, login or setting change was performed. The Plugins view showed its normal installed dsh-xai row; this is UI reachability, not complete Cordis inventory or Siftwing host activation proof.

Private staging directory: C:/Users/scott/.dsh-stock/siftwing-stage-2026-10-12. It contains cordis.patch.original.yml, cordis.patch.staged.yml and receipt.json. Raw before SHA256: 82a02d3d8141a62f72842a4ea3c2ed66d7b0412098e651fa820313dbee258ae1. Candidate SHA256: 70298bee9b2e73b718a3e1c6c9bbd63779123d9d05153725c0de698e433a8a62. Prefix bytes and all pre-existing parsed entries are identical. Baseline and candidate each have exactly eight TAG_RESOLVE_FAILED warnings for existing !!js platform expressions; no expressions were evaluated and no parse errors occurred. Private config backup was not copied into the public repository. Registration is staged, not permanently promoted.

The candidate uses the parent-owned temporary service4312 and one existing frozen route. A persistent registration must point to the operator's established service owner, private data directory and existing route IDs. Do not leave a temporary qualification address presented as an always-available dependency. Promotion must check the current target hash still equals the baseline; rollback must check the applied hash before restoring the exact backup, protecting concurrent edits. No unknown/shared process should be restarted.

## Real read-only qualification

At 2026-10-12T15:36:18.633Z, `node work/dsh-native-readonly.mjs` connected the real Siftwing stdio MCP proxy to the parent-owned fresh service4312 using its explicitly authorized private token-file authority. Catalog:76 tools. The actual installed DSH createMcpToolDefinition adapter wrapped and executed `mcp__siftwing__siftwing_status_read`; sanitized status returned successfully. The picker read the existing route a3c220cc-3454-4319-bc2e-8e46e5465e9f and displayed exact requested model codex-oauth-gpt-6.1-sol with no invented reasoning/context. Generation attempts:0. Receipt: ../outputs/Siftwing-dsh-native-readonly.json.

This proves the installed native result wrapper, live MCP catalog/call and read-only route binding **outside a DSH Web agent session**. It does not prove host-loaded catalog, visible Siftwing picker row, selected route dispatch, session evidence rendering, coexistence execution or A1/A7/A8/A9 acceptance. These remain explicit integration gates.

## Test evidence

Baseline: `node --test tests/mcp-names.test.mjs`; full output work/dsh-baseline.txt.

```
ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 8487.175
```

A following optional type-source read used a nonexistent lib/index.d.ts path and returned Get-Content Cannot find path; the baseline tests themselves passed. Installed type files were subsequently located at lib/types/index.d.ts. An earlier config inspection found no repo yaml module and no Python yaml module; installed DSH yaml2.9.1 was located and used, without installation. Ordinary sandbox CIM probe reported Access to a CIM resource was not available to the client; the identity probe was repeated natively. These inspection errors are retained separately from passing tests.

RED: `node --test packages/integrations/dsh/dsh.test.mjs`; full output work/dsh-red.txt. Meaningful assertion: Picker must use immutable frozen route ID rather than invent a model alias; actual undefined versus expected route_fixture. Complete assertion stack is retained in the log.

```
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 101.7628
```

Initial GREEN: same command; work/dsh-green.txt.

```
ℹ tests 1
ℹ suites 0
ℹ pass 1
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 92.5332
```

Final affected run: `node --test packages/integrations/dsh/dsh.test.mjs tests/mcp-names.test.mjs`; work/dsh-final-green.txt.

```
ℹ tests 5
ℹ suites 0
ℹ pass 5
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1679.6804
```

No test warnings/errors in GREEN. Fixture tests reject tool-enabled dispatch before model_generate, retain exact route identity, keep unknown context/effort absent, verify text stream and original-byte sibling preservation, and refuse duplicate registration. The existing actual MCP tests cover prefixed/raw calls, bearer rejection and cancellation. Native source/interface inspection added stream and imageRequestPricing entry points required by the installed host. `node --check packages/integrations/dsh/index.mjs` passed without output. No broad suite, OCR, provider generation or model downloads ran.

## Automatic approval review

A proposed authenticated RPC inspection using DSH's documented launch-token-from-runtime-log flow was rejected before execution by automatic approval review. Its stated reason was extraction/reuse of a live authentication token from an unintended source, classified as credential probing not authorized by inspection. No token was read, no script for that rejected action was created, and no retry or indirect bypass occurred. Normal already-authenticated browser UI and expressly authorized Siftwing token-file authority were used instead. This rejection does not invalidate the completed product staging/read-only call, but direct authenticated DSH RPC qualification remains unperformed.

No commit, push, persistent privileged helper, service restart or native default change was performed. Product files are frozen pending parent-owned promotion decision and installed-host verification.
## Final live promotion boundary

The parent approved one reversible qualification, but automatic approval review rejected promotion before the command executed. The stated reason: adding MCP/provider registration to the live authenticated DSH profile expands access to Siftwing's private service/data, and Scott had not explicitly authorized that exact live-target access change. No config promotion, temporary promotion file, restore or retry occurred. Explicit human authorization is required to apply mcp-siftwing and siftwing-frozen-routes to C:/Users/scott/.dsh-stock/profiles/web/cordis.patch.yml before host catalog/picker qualification.

Final readback hash of the actual profile remains exactly 82a02d3d8141a62f72842a4ea3c2ed66d7b0412098e651fa820313dbee258ae1, matching the pre-change backup. The DSH browser was returned to its existing New Session view, still showing Halo fast-first, DeepSeek V4.1 Flash (Ollama Cloud), reasoning Off. No session was created or prompt submitted. The parent-owned temporary Siftwing service4312 can stop safely: no installed DSH registration depends on it. Private staged files remain for review; their temporary service URL must be replaced/validated before future persistent promotion.
