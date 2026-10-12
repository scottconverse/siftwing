# Managed browser asset candidate

The installer draft reuses the existing Wigolo-derived checksum/cache and verified ZIP extraction path for an explicitly enabled browser role. Its server-owned executable is bound to a byte count and SHA-256. This adds a private distribution to the managed release; it does not attach to or alter the user's Chrome/profile. Both the PowerShell launcher and managed runtime host select the enabled release path; disabled releases clear an inherited browser override within their own process.

One archive was built from the exact existing distribution used in the native browser checks. The local candidate is `work/windows-package/browser-local-20261012-1/siftwing-browser-local-candidate.zip`: **452,997,937 bytes**, SHA-256 **bd608aea725a632c7d23a42ed98c1fa58bf95667d29de90fc403f40203537d5f**, 309 entries, 452,900,525 expanded bytes. Its `chrome.exe` is4,508,160bytes, SHA-256 **9b07943f834485b43c9d54caea2951c78715f9f07070a80ab6658465ebd3e711**.

The producer retains distribution notices, emits per-file hashes, refuses user-profile files and verifies source bytes remained unchanged during packaging. Its source is the explicit existing Playwright-cache distribution, not a freshly downloaded official archive. Upstream archive equivalence and redistribution review remain pending. It is a **local candidate**, not a public shipping artifact.

`build-windows.py --roles browser --browser-dir PATH --output FRESH-DIRECTORY` creates the browser receipt. `create-local-manifest.mjs` accepts an optional final browser-receipt argument and verifies all resulting local archive pins. The generated manifest still requires explicit developer review before activation; it never self-certifies shipping readiness.

Browser inclusion is explicit in a release manifest. Omitted/disabled browser configuration retains the old four-asset behavior; the final browser-capable release must enable and qualify this asset. No model, OCR or browser was executed during archive production. Actual installed runtime checks are recorded separately when performed.

## Actual offline installation and managed rendering

One fresh owned scratch installation completed on2026-10-12. All five local assets passed the existing archive/staging verification, and the private executable matched its pinned bytes/hash. The current application ZIP is90,321,979bytes, SHA-256 `4611ff9dc931ad061bc386ff4743d7a0ba3a9afde44689f23d6ff457c29ccdc1`, 11,809entries. Node/Python/CPU document archives were reused unchanged; no remote asset download or dependency installation occurred.

The application producer first rejected absent Koffi binaries for other operating systems. It now records and excludes only locked platform-incompatible optional packages; missing required or applicable Windows x64 dependencies still fail. The resulting installed package inventory matched the lock and included the native Windows Koffi dependency. This is installed-byte/version qualification, not independent upstream tarball equivalence.

Managed host28512 started at `http://127.0.0.1:65292` and reported the private browser configuration present. One authenticated HTTP browser job `ca590fbb-ac5c-43bc-a26a-c5357bd0dd5e` then rendered `https://example.com/`, finishing SUCCEEDED/PARTIAL at18:22:04.791UTC. It retained577-byte original page response and1,963-byte script response separately from DOM evidence `E08dd1d05-6185-4aff-8e5d-20566472d9fd`, with zero recorded resource gaps. Its receipt reported actual Windows Job Object attachment, owned worker exit, and `fixture:false`. Semantic support and OS network isolation remain unverified. The catalog remains a configuration-only check; actual execution is proved by the job receipt.

The managed host stopped gracefully. Seeded config and retained evidence were byte-for-byte preserved. Qualification runner35176 exited0, with no OCR or model call. Receipt: `../outputs/Siftwing-browser-managed-install-2026-10-12.json`; owned installation: `work/windows-package/owned-browser-local-install-20261012-1`. The exact application archive includes current installer/browser implementation but predates this subsequent verification paragraph; no rebuild was made solely to include the report.

This is developer-reviewed local scratch qualification with `shippingReady:false`. Clean-machine installation, current upgrade/uninstall/recovery matrix, redistribution review, public assets and full product acceptance remain open. Earlier archives are preserved and are not upgraded by these results.
