# M6 acceptance

| Row | Status | Evidence |
| --- | --- | --- |
| M6-1 | PASS | Corrected `documentArtifactManifestSha256` to the current LF file hash `f4939011bf98aeaca0aa3b87e179d35fa2e2e94ac65677417eec0ce2ba4dfe54`; restored the five installer test files to `npm test`. Host run: 121 tests, 121 passed, 0 failed, exit 0. |
| M6-2 | PASS | ZIP central-directory path guard runs before local install folder creation and before downloaded ZIP extraction. Deep-root fixture returns `INSTALL_PATH_TOO_LONG`, identifies the longest path and 260-character limit, leaves root absent. Installer path and existing transaction tests: 2 passed, 0 failed. The real reviewed kit at a 137-character root failed in 3 seconds with `INSTALL_PATH_TOO_LONG` (longest Node path 289 characters, limit 260; exit 1); the scratch root and shortcut folder remained absent. |
| M6-3 | PASS (unit; installed check in M6-7) | `config.json` accepts `secretFiles.M4_GATEWAY` as an absolute filename. The lifecycle spawn environment trims file contents; an unreadable file leaves the inherited value intact and reports `SECRET_FILE_UNAVAILABLE` with path only in start JSON and lifecycle log. Synthetic present/missing/inherited tests and Node parsing of PowerShell-written no-BOM JSON: 1 passed, 0 failed. `Manage-Siftwing.ps1` parses and supports `-GatewayKeyFile` on install/upgrade. |
| M6-4 | PASS (browser fixture; installed check in M6-8) | Console reads `#token=` into the password field and immediately removes the fragment with `history.replaceState`; manual entry still works. Research page lists only SUCCEEDED COMPLETE/PARTIAL PDF jobs whose `evidenceId` belongs to the selected research packet, with OCR-off jobs checked and OCR-on unchecked, capped at four. Selected jobs send `documentRunIds` plus `maxCharsPerSource:12000`; none selected preserves the original `{researchRunId}` request exactly. Console tests: 2 passed, 0 failed. |
| M6-5 | PASS (fixtures; live shortcut check in M6-7/9) | Three explicit-folder `.lnk` shortcuts created and removed by the PowerShell manager; installer scripts copied beneath the owned root and retained on uninstall. Uninstall removes `bin`, `cache`, `releases` and active pointer while keeping data/config/receipts. Rollback toggles two retained versions without a manifest, initial install reports `ROLLBACK_UNAVAILABLE`, third upgrade prunes oldest release. Installer transaction and temporary-shortcut tests: 2 passed, 0 failed. Running-service refusal will be checked on the live install. |
| M6-6 | PASS | `evidence_search` alternates retained web and PDF passage hits until the caller's limit, then fills from whichever source has more. Fixture with five web hits, one PDF hit, limit two returns web #1 and PDF page #1. Test: 1 passed, 0 failed. |
| M6-7 | PENDING | |
| M6-8 | PENDING | |
| M6-9 | PENDING | |
| M6-10 | PENDING | |
| M6-11 | PENDING | |

The first restricted-shell suite run could not start native service/OCR child processes. The host-access run above completed successfully.
