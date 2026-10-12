# Installer asset-cache development slice

The asset cache adapts Wigolo's pinned download and SHA256 verification flow from `packaging/install.sh`. New glue handles Windows streaming, exclusive cache ownership and interrupted downloads. The origin manifest records the exact source commit and source/target hashes.

`runtime-pins.json` records a candidate Windows x64 Node 24.21.0 archive. Its SHA256 was read from the [official checksum document](https://nodejs.org/dist/v24.21.0/SHASUMS256.txt), and its 37,618,919-byte count was read from the official archive HEAD response. The restricted request failed DNS lookup; the read-only unrestricted request succeeded. No archive was downloaded or executed. Signature validation, actual download verification, extraction and bundled runtime execution remain unverified. Required Python, document dependency/artifact and browser pins remain explicit gaps.

Only tiny in-memory HTTP fixtures were used. No runtime, package or model was downloaded or installed by these tests. This is an installer component; the complete Windows installer, reviewed runtime pins, extraction, launchers, process ownership, interrupted-install recovery and clean-machine acceptance remain open.

## Recorded evidence

Relevant evidence-store baseline: 3 tests passed, 0 failed/skipped, 684.5053 ms (`Siftwing-assets-baseline.txt`). Initial assertion RED: 3 tests, 0 passed, 3 failed, 232.6271 ms (`Siftwing-assets-red.txt`): unverified output, accepted interruption and accepted invalid pins.

The first two implementation runs in restricted execution each passed 1 and failed 2 tests with `EPERM` renaming an owned temporary `.asset.part` file. Durations were 437.5274 and 356.1214 ms. Explicit stream-close settlement did not resolve that execution-context failure. The unchanged implementation passed all 3 tests in unrestricted execution, 317.3148 ms. These failures remain in `Siftwing-assets-green.txt` and `Siftwing-assets-green2.txt`; the successful probe is `Siftwing-assets-native-green.txt`. This is a narrowly observed temporary-file rename restriction, not evidence about other capabilities.

Final falsification command:

```powershell
node --test tests/installer-assets.test.mjs
```

Observed output (`Siftwing-assets-falsification.txt`, outside the public tree):

```text
tests 4
pass 4
fail 0
cancelled 0
skipped 0
todo 0
duration_ms 384.6261
```

An additional cancellation falsification produced assertion RED: 5 tests, 4 passed, 1 failed, 404.8303 ms (`Siftwing-assets-cancel-red.txt`), because cached verification returned success after cancellation. The fix checks cancellation after checksum verification before reuse or promotion. Final GREEN: 5 tests passed, 0 failed/cancelled/skipped/todo, 292.6995 ms (`Siftwing-assets-cancel-green.txt`). No existing assertion was weakened.

Checks cover complete verification before reuse, corrupted cache reacquisition, exact interrupted-byte recovery, malformed pins, oversized/wrong-checksum bodies, changed validators, incorrect resumed ranges and cancellation during cached verification. Real remote HTTP behavior and large downloads remain unverified. Abrupt-death stale-lock recovery is not implemented; the cache fails closed on an existing ownership lock.
