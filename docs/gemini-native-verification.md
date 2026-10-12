# Gemini subscription adapter boundary

Original Appendix E and A5.1 require Gemini adapter code; installing and signing into the CLI remain optional. This is an unpublished implementation checkpoint, not native generation qualification. The existing shared broker currently gates Gemini generation.

## Source review

One read-only subagent inspected the existing Wagalo-derived owned JSONL worker and all three upstream capabilities. Wagalo supplies the reused subprocess settlement boundary. Wigolo's Gemini handler installs MCP configuration rather than providing generation; it must not be invoked to mutate the operator's settings. Crawlee Cloud's Docker runner supplies no native Gemini protocol. New code is limited to Gemini protocol and launch-contract glue over the existing worker, queue and durable broker.

Official Gemini CLI revision inspected: `51617c1bcbcb038291125b092501b4342f4e7f77`. The [package manifest](https://github.com/google-gemini/gemini-cli/blob/51617c1bcbcb038291125b092501b4342f4e7f77/packages/cli/package.json) declares the JavaScript entrypoint `dist/index.js`; direct Node execution avoids a Windows shell shim.

The [core configuration](https://github.com/google-gemini/gemini-cli/blob/51617c1bcbcb038291125b092501b4342f4e7f77/packages/core/src/config/config.ts) supports an empty `tools.core` array. [CLI configuration](https://github.com/google-gemini/gemini-cli/blob/51617c1bcbcb038291125b092501b4342f4e7f77/packages/cli/src/config/config.ts) supplies separate MCP, extension, skill and hook controls. Their actual merged values and registry suppression require native qualification; finding settings in source does not prove a running process has them.

The [headless implementation](https://github.com/google-gemini/gemini-cli/blob/51617c1bcbcb038291125b092501b4342f4e7f77/packages/cli/src/nonInteractiveCli.ts) processes slash commands and file references before generation. Stdin is not inherently literal. The adapter must disclose and qualify escaping/prefix transformation, using the [upstream input parser](https://github.com/google-gemini/gemini-cli/blob/51617c1bcbcb038291125b092501b4342f4e7f77/packages/cli/src/ui/hooks/atCommandProcessor.ts) behavior. `--raw-output` is not an input-isolation switch.

The [model policy helper](https://github.com/google-gemini/gemini-cli/blob/51617c1bcbcb038291125b092501b4342f4e7f77/packages/core/src/availability/policyHelpers.ts) can downgrade explicitly requested Gemini 3 models. A concrete `--model` value alone does not establish no fallback. The legacy single-model branch offers a bounded candidate, subject to exact version/model qualification. Unqualified routes must fail before generation rather than silently select another model.

The [stream formatter](https://github.com/google-gemini/gemini-cli/blob/51617c1bcbcb038291125b092501b4342f4e7f77/packages/core/src/output/stream-json-formatter.ts) and [output types](https://github.com/google-gemini/gemini-cli/blob/51617c1bcbcb038291125b092501b4342f4e7f77/packages/core/src/output/types.ts) distinguish configured init model from final per-model statistics. Init has no native tool roster. Neither configured model nor absence of a tool event proves an empty registry. Preserve missing actual-model/usage evidence as unknown; reject reported alternate-model or tool use.

## Current local evidence and limits

PATH and five conventional launcher locations contained no Gemini executable. Usual `.gemini/oauth_creds.json` and `google_accounts.json` paths were absent; existing settings declare MCP configuration only. These bounded observations do not prove Gemini is absent everywhere or establish authentication. No credential values were read, copied or emitted. No installation, sign-in, provider generation, global configuration change or model load occurred.

Adapter implementation and focused protocol fixture work is pending. Trusted internal qualification must bind the actual entrypoint and supported model/profile; public request fields cannot turn on unverified execution. Native merged configuration, input neutralization, cached Google login, no fallback and exact actual model remain unverified. A5.1 and the original complete acceptance matrix stay OPEN.
