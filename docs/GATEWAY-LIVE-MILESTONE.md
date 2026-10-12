# Existing OAuth gateway: real Siftwing workflow — 2026-10-12

The existing gateway was reused without installation, configuration changes, new OAuth sign-ins or shared-service restarts. Its authenticated catalog returned 120 routes. Short direct requests answered on the Codex and Claude aliases, reporting `gpt-6.1-sol` and `claude-sonnet-5-5` respectively. LM Studio and Ollama aliases are catalogued; their generation was not tested in this slice.

The broker's explicit `openai-compatible` connection reuses the existing Wagalo bounded HTTP transport, Wigolo-derived OpenAI response parser, shared scheduler and durable receipts. Only a server-side secret reference is retained. Gateway aliases and reported model identifiers remain separate; unknown upstream context, effort, residency, locality and billing are not inferred from a localhost address or alias name.

## One actual workflow

Exact command: `node work/gateway-real-flow.mjs`, run from the repository through native Windows execution. The simple runner uses the default `createHttpService` factory and authenticated HTTP operations, with no mocked research, broker, evidence or synthesis components. Its temporary service uses a separate ignored data directory and closes after the run. The existing console and gateway remain running.

The first restricted invocation encountered measured localhost `EACCES` before any generation request. The identical native invocation made one generation attempt, with no retry or fallback.

| Observed item | Result |
|---|---|
| Research | `R8383dc16-f8d0-4f09-9042-07890ddf20dc`, execution `SUCCEEDED`, outcome `PARTIAL` |
| Actual acquired source | `https://example.com/` |
| Retained evidence | `E41359942-0c1f-4a5e-ab9f-863169071fc9` |
| Synthesis | `4507b001-8592-480f-9d66-e2871ac0f85c`, execution `SUCCEEDED`, outcome `PARTIAL` |
| Durable invocation | `1006040a-faa5-4f70-846b-5411e4c49a6a`, `SUCCEEDED` |
| Requested route | `codex-oauth-gpt-6.1-sol` |
| Provider-reported model | `gpt-6.1-sol` |
| Generation duration | 10201 ms |
| Reported usage | 1525 input tokens, 122 output tokens |
| Citation linkage | Two claims reference `P1`, UTF-16 offsets `[0,156)`; both exact retained slices and text hashes match |
| Original bytes SHA-256 | `25ddf2c883e0d1958ea971d279a7e4f0fd446724ee3db7db19dadabd4a62e484` |

The answer says the domain is intended for documentation examples without permission and warns against relying on it as a testing or monitoring service. It is a small source acquisition and citation check, not a quality benchmark.

The research packet records unsuccessful discovery: DuckDuckGo returned no results and Mojeek returned a challenge. Explicit seed acquisition supplied the usable source; it did not hide those failures or turn the outcome into complete coverage. Citation matching does not certify semantic support, and this HTML run establishes no document-page accuracy: `semanticSupportVerified:false`, `pageVerification:false`.

Full local receipts remain outside the public tree in `../outputs/Siftwing-gateway-real-2026-10-12T06-36-42.771Z.json` and `../outputs/gateway-direct-receipts.json`. The runner and retained data are in ignored `work/`. Credential contents stayed in memory, were not printed and were not copied into receipts or source.

## Verification scope

The focused affected broker/parser/picker regressions passed 33 tests with no failures, cancellation or skips in 463.7213 ms; exact baseline, behavioral failures and final logs are in [gateway-verification.md](gateway-verification.md). A single static check reported 234 public files checked, zero credential-pattern findings and passing syntax checks, with Node's existing experimental `stripTypeScriptTypes` warning. `git diff --check` passed with existing CRLF normalization warnings. The provenance helper verified 13 draft source entries and canonical document/installer target hashes, with 64 imports in the manifest. These checks preceded this final milestone document.

This is an unpublished integration draft. No full candidate suite, public push or release ran. The gateway's cloud generation does not close the original local/no-paid acceptance, OCR, clean installation, DSH, Mission Control or two-machine requirements. The selected local Qwen remains unloaded because its measured file size plus the required memory reserve exceeds fresh available capacity.
