# Verified runtime extraction component

The PowerShell component adapts Wigolo's checksum-before-extraction and private runtime scope from `packaging/install.sh#install_runtime`. New Windows glue validates ZIP paths, entry counts and declared/actual expanded bytes, extracts into an owned staging folder and publishes a new version directory only after complete extraction. It rejects existing destinations and preserves their bytes. No extracted file is executed.

The archive is held open against concurrent Windows writes while SHA256 and extraction use the same handle. Paths reject traversal, rooted names, reserved Windows names, alternate stream syntax, case collisions, symlinks and file/directory conflicts. Existing reparse-point ancestors are rejected. Cleanup resolves and checks the exact owned staging path before recursive removal. Cross-process races and abrupt-process-death stage recovery remain unverified; this is not a complete installer or isolation sandbox.

## Exact evidence

Relevant cache baseline: `node --test tests/installer-assets.test.mjs`, 5 passed, 0 failed/cancelled/skipped/todo, 249.3203 ms (`Siftwing-runtime-extraction-baseline.txt`).

Assertion RED against the extraction stub: `node --test tests/installer-extraction.test.mjs`, 3 tests, 0 passed, 3 failed, 1887.9783 ms (`Siftwing-runtime-extraction-red.txt`). Failures established unverified success and unsafe/archive collision acceptance. No import failures were used as RED.

Initial implementation GREEN: 3 passed, 0 failed/cancelled/skipped/todo, 4773.1669 ms (`Siftwing-runtime-extraction-green.txt`). After review added bounded copying instead of unbounded `CopyTo`, combined final command:

```powershell
node --test tests/installer-extraction.test.mjs tests/installer-assets.test.mjs
```

Observed (`Siftwing-runtime-extraction-final.txt`):

```text
tests 8
pass 8
fail 0
cancelled 0
skipped 0
todo 0
duration_ms 5700.4231
```

All archives were tiny synthetic ZIPs generated using Python's standard library. Tests ran the actual PowerShell extraction script and inspected resulting files, retained prior version bytes and absence of partial staging folders after handled failures. No runtime downloads, executable launches, model loads or OCR occurred. Linux portability, installed runtime behavior and clean-machine acceptance remain unverified.
