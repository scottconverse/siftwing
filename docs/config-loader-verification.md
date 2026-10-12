# Persistent policy loader

`packages/config/index.mjs` exports synchronous `loadSiftwingConfig({path, required=false})`. It reads only that passed file. The parent startup integration chooses an optional data-directory `siftwing.toml` or an explicit required `SIFTWING_CONFIG` path; this loader itself performs no path discovery, hardware observation, model activation or writes.

Example supported configuration:

```toml
[hardware]
profile = "nvidia-16gb"
model_class = "7–14B dense"
context_tokens = 16384
cpu_ocr_workers = 2
stronger_engine = "none"
resident_ocr = false

[discovery]
engine_order = ["mojeek", "duckduckgo", "wikipedia"]
```

Supported profile values are `generic`, `strix-halo-128` and `nvidia-16gb`. Stronger engine values are `none`, `paddle` and `chandra`; these are requested policy, not an availability claim or license acceptance. Context must be an integer from 1 through 131072. CPU worker count must be a positive safe integer; the existing hardware resolver separately checks observed logical-core capacity. Model class must be nonempty, at most 200 characters, without control characters. Resident OCR is a boolean. Explicit discovery order must contain one to three distinct names from the approved roster above. Omitted values stay omitted, preserving existing runtime defaults. Unknown fields or sections fail, including unsupported engine names such as `google`, `auto` and `all`.

The return value contains normalized `hardwareOverrides` and `discoveryEngineOrder`, plus `receipt` with `supplied`, `present`, `configured`, raw-byte SHA-256 `configHash`, byte length and copies of those normalized policies. It contains no local path or original source text. This is configuration evidence; it does not certify runtime admission, model residency, search availability or GPU correctness.

With no path, the result is empty. A nonexistent optional path produces `supplied:true,present:false`; the same required path throws `CONFIG_READ_FAILED`. Existing comment-only files have `present:true,configured:false` and a hash. Malformed TOML, invalid UTF-8 and unsupported policies throw `CONFIG_INVALID`. Inputs larger than 64 KiB throw `CONFIG_TOO_LARGE`. Direct symlinks/nonregular inputs and read failures produce `CONFIG_READ_FAILED`. Parser diagnostics are omitted from public errors because they can contain source values. The opened regular file is read into a bounded 65537-byte buffer, detecting growth beyond the limit. This does not promise an immutable filesystem snapshot against another process rewriting the same file during a read.

Source reuse came first: the parser import and guarded parse block were adapted from pinned Wigolo `src/cli/tui/config-writer-toml.ts#writeTomlConfig`, with attribution and original/target hashes in `packages/config/source-origins.json`. The dependency is exactly `@iarna/toml@2.2.5`, also used by Wigolo. Its published documentation states TOML 0.5.0 support and an ISC license; modern TOML 1.x support is not claimed. [Published parser documentation](https://www.npmjs.com/package/%40iarna/toml?activeTab=dependents). Parent owns dependency installation/license aggregation.

## Focused behavioral verification

Command for both phases: `node --test tests/config-loader.test.mjs` (PowerShell `Tee-Object` preserves native output in ignored `work/config-loader-RED.txt` and `work/config-loader-GREEN.txt`). The test first ran against the empty stub and failed with `AssertionError [ERR_ASSERTION]`: actual `{}` instead of the configured normalized hardware policy. RED: 1 test, 0 pass, 1 fail, 106.7614 ms; complete assertion/stack is retained in the RED log.

After implementation, GREEN: 1 test, 1 pass, 0 fail, 0 skipped, 409.7392 ms. That one scenario checks normalized policy, preserved order, raw hash, no path/source leakage, unchanged file contents, optional/required absence, invalid values/types/unknown fields/duplicate names/malformed TOML, invalid UTF-8, oversized file, nonregular file and comment-only policy. No aggregate suite, runtime startup, live configuration change, model/OCR/network workflow or hardware probe was run in this slice. Parent runtime wiring requires its own scoped verification.
