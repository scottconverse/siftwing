# Managed browser: one native Windows qualification

On 2026-10-12, one owned Chromium render of `https://example.com/` completed through Siftwing's existing guarded public HTTP bridge. The bridge uses Wagalo's validated-IP reader and Wigolo's robots/politeness controls; no user browser or profile was attached.

The actual page response (577 bytes) and its script response (1,963 bytes) were retained as separate original-byte evidence. The rendered DOM was retained separately as `E97ae6c66-b145-4ca2-b517-7a5c1e2348ac`. The general result was **PARTIAL**, with no recorded resource gaps, and `semanticSupportVerified:false`. Wigolo's DOM settling diagnostic is not a claim of complete source coverage or factual accuracy.

The reused Windows containment code returned `JOB_OBJECT_ATTACHED` before launch. Completion awaited owned worker exit, then the renderer/discovery/evidence stores closed; tracked PID roster was empty. Runner PID53604 exited0. This is one real launch/interception/completion check, not native cancellation, crash recovery, OS network isolation or arbitrary site compatibility qualification.

The explicit existing executable was `C:/Users/scott/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe`, with pinned `playwright-core@1.62.1` and `koffi@3.2.1`. No browser download, model, OCR or global configuration change occurred. Readiness remains a configuration-only check; it does not retroactively certify every launch.

Detailed receipt is outside the public repository at `../outputs/Siftwing-browser-native-2026-10-12T17-59-59-419Z.json`; original artifacts are in its ignored `dataDir`. Source SHA-256 was `25ddf2c883e0d1958ea971d279a7e4f0fd446724ee3db7db19dadabd4a62e484`; script SHA-256 was `535ef2c3425a9d1214bcd1a8d5430d904444135e48a4f113ba1e6f6e29925b0a`; rendered DOM SHA-256 was `3027b2aa4c5ba8bf08787582426c1bc532c65421c5de8ef0a18b462df10dfd62`.

Shared browser job controls are subsequent wiring. This direct-render receipt does not by itself prove a successful browser job through HTTP/MCP, installed agent access or console execution.
