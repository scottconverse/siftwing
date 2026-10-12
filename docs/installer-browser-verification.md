# Optional managed browser release asset

The Windows installer now uses its existing `ensureAsset`, verified ZIP extraction, staging, file-validation and immutable release activation flow for an explicitly enabled browser role. This reuses the Wigolo-derived pinned asset/extraction implementation and Wagalo-derived preserve-data lifecycle; it adds no new downloader or browser installer.

The manifest contract is:

```json
{
  "browser": {
    "enabled": true,
    "executable": { "bytes": 4508160, "sha256": "reviewed-64-lowercase-hex-hash" }
  },
  "assets": {
    "browser": {
      "id": "reviewed-browser-asset",
      "source": { "type": "local-archive", "path": "absolute-reviewed-archive.zip" },
      "bytes": 123,
      "sha256": "reviewed-64-lowercase-hex-hash",
      "format": "zip",
      "maxEntries": 5000
    }
  },
  "layout": { "browserExecutable": "browser/chrome-win64/chrome.exe" }
}
```

This illustrative JSON shows the additional fields, not a runnable release pin. The existing required node/python/application/documents roles and baseline manifest fields still apply. Reviewed HTTPS assets remain supported through the existing asset contract; developer-reviewed local manifests require local archives.

`browser` must be absent or `{enabled:false}` to omit the role; assets, layout or executable pins supplied while disabled are rejected as ambiguous opt-in. When enabled, the browser object and executable pin permit only the documented fields. The executable path must be a safe relative `.exe` beneath the browser role, and the pin requires exact bytes (1–1 GiB) plus SHA256. The ZIP follows the same source/archive pin validation as existing roles. Old manifests remain accepted with the original four-role plan and no browser archive acquisition or launch.

After the entire archive is verified and safely extracted, staging verifies the browser executable's actual size and SHA256 before release publication/current-pointer activation. Reparse paths and missing/nonregular files fail closed. A failed browser pin leaves the prior current pointer intact. Archive hashing covers the remaining extracted distribution files; the additional executable pin binds the server entry path explicitly. This does not certify the browser's license, runtime compatibility or behavior.

`current.json` records the enabled flag and executable pin. The manual launcher sets only its process's `SIFTWING_BROWSER_EXECUTABLE` to the managed release path when enabled, otherwise clears an inherited value so an unmanaged browser path is not silently used. Parent separately added the equivalent set/delete behavior to `runtime-host.mjs`, since managed `siftwing.ps1 start` delegates to that host rather than the manual launcher. There are no global environment, PATH, user Chrome/profile/config, startup, model or document-engine changes. Recognized exact prior launcher bytes can migrate to the new launcher; arbitrary modified launchers still require review.

## Focused verification

One meaningful case creates a tiny inert local ZIP and invokes the real verified extractor into a temporary owned fixture installation. No executable in the fixture is real or executed. It checks legacy four-role planning without root mutation, enabled-role extraction, tampered executable pin rejection before activation, unchanged prior pointer, preserved custom config/data, retained browser pin/layout, inherited-environment clearing in launcher source, and rejection of missing/ambiguous opt-in fields.

- RED: `node --test tests/installer-browser.test.mjs`: 1 failed with **Missing expected rejection** of the tampered executable pin, 0 passed/0 skipped; 4260.5233 ms. `work/installer-browser-RED.txt`.
- GREEN: same command: 1 passed, 0 failed, 0 cancelled, 0 skipped; 4701.8561 ms. `work/installer-browser-GREEN.txt`.
- `node --check packages/installer/windows.mjs` passes.

No actual product installation/upgrade, real browser archive acquisition, network request, browser/OCR/model launch or global/user configuration mutation was performed by this agent. Parent owns the subsequent real offline scratch install and managed-host catalog/config qualification; passing this fixture is not a shipping or clean-machine qualification.

Provenance stays in `packages/installer/source-origins.json`, with canonical LF target hashes refreshed only for `windows.mjs`. The source-first change directly extends the existing selected-primary-project-derived code rather than introducing a separate installer framework.
