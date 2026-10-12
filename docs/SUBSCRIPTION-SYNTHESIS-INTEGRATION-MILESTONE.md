# Subscription and synthesis integration draft — 2026-10-12

This is an unpublished implementation checkpoint. It adds shared subscription routing and strengthens retained synthesis/document outcomes using existing platform, broker, scheduler and Wagalo-derived worker code. It is not a working-complete installation or certification of the original acceptance matrix.

## Implemented behavior

- Explicit CLI families and executable registrations share the authenticated HTTP/CLI/MCP schema. API origins, API-secret references and GPU fields cannot be submitted as CLI registration fields. Read-only inventory reports installation/capability readiness without executing the CLI or claiming authentication.
- Claude's manually selected exact model route uses the existing durable broker and bounded worker. Each invocation requires an empty native tool roster and terminal successful text result. Actual provider-reported model ID remains separate from requested ID. Codex/Gemini generation stays gated. CLI token requests are explicitly unenforced; bytes and deadline are separate bounds.
- Synthesis uses exact retained passages and timestamps; unknown page provenance is explicitly withheld. Unresolved contradictions force a partial cited draft. Malformed/oversized metadata fails before dispatch rather than being silently truncated or echoed into a failure.
- Synthesis and document results cannot expose successful-looking retained output as a confirmed answer/page when the durable job is non-successful. Original output remains quarantined as an unconfirmed draft; error and receipt metadata remain inspectable. Recovery does not replay generation or OCR.
- Combined diagnostics recognizes all registered CLI families without exposing executable paths or provider credentials. Runtime support follows the declared `>=24.21.0 <25` range.

## Verification scope

All verification used small sequential fixtures or static inspection while Scott was gaming. No real subscription executable, model load, OCR inference, paid provider, login, installer download or global configuration ran. The running console service was not restarted; new backend behavior is fixture-tested, not observed through that older live service.

| Scope | Result | Evidence |
|---|---|---|
| Broker subscriptions and hosted regressions | 22 passed, 0 failed/cancelled/skipped | [Broker verification](subscription-broker-verification.md) |
| Shared registration and actual broker/owned-worker HTTP/MCP/CLI parity plus hosted transports | 8 passed, 0 failed/cancelled/skipped | [Transport verification](subscription-transports-verification.md) |
| Synthesis source/metadata/contradiction contract | 15 passed, 0 failed/cancelled/skipped | [Synthesis verification](synthesis-verification.md) |
| Synthesis result quarantine and adjacent transports | 8 passed, 0 failed/cancelled/skipped | [Quarantine verification](synthesis-result-quarantine-verification.md) |
| Document recovery, transport and configuration | 12 passed, 0 failed/cancelled/skipped | [Document verification](document-transports-verification.md) |
| Diagnostics registration/runtime compatibility | 10 passed, 0 failed/cancelled/skipped | [Diagnostics verification](diagnostics-verification.md) |

Counts overlap across focused commands and must not be summed as a full-suite count. Component reports contain exact commands, summaries, RED failures and scope limits. A new full candidate suite has not run; heavy tests remain deferred.

Static command `node scripts/check.mjs` completed with:

```text
Public tree: 225 files checked; 0 credential-pattern findings; syntax checks passed.
(node:50248) ExperimentalWarning: stripTypeScriptTypes is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
```

This scanner checks its documented credential patterns and JS/TS syntax, not all possible secret formats, semantic behavior or a release gate. The check preceded this milestone file and the final documentation edits.

The provenance helper `node work/merge-next-origins.mjs`, run from the parent workspace, verified:

```text
Verified 13 draft source entries and canonical document/installer target hashes; manifest has 64 imports.
```

`git diff --check` passed before the final documentation edits, with existing CRLF-to-LF normalization warnings. No commit, push or release occurred.

## Remaining obligations

Live signed-in generation and exact exposed effort qualification, verified executable identity, subscription billing/auth behavior, CLI picker integration, native token limits where required, verified document-page linkage, semantic critical-claim support and full packaged/two-Windows-machine acceptance remain open. Installer workflow, DSH Web/Desktop, Mission Control and coexistence requirements also remain open. The selected 27B model and larger OCR runs remain deferred during gaming; these implementation checks do not replace them.
