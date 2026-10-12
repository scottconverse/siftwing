# Owned browser runtime dependencies

The draft renderer uses repository-local `playwright-core`1.62.1 and `koffi`3.2.1. Exact versions, upstream repositories and licenses were checked through the official npm registry before installation. Playwright is Apache-2.0, upstream Microsoft/playwright; Koffi is MIT, upstream Koromix/koffi. Package-lock records the exact dependency integrity values. License texts are retained under `third-party/licenses`.

The local install completed with three packages added and no audit findings. npm warned that Koffi's install script had not been allowlisted. Direct import nevertheless returned Koffi3.2.1 successfully, so no script approval or global npm change was made. This establishes module loading, not Windows Job Object API behavior or browser containment.

No browser was downloaded or launched during dependency installation. The Playwright default executable points to an absent sandbox-cache Chromium1234 path. An existing explicit user-cache Chromium1243 executable was found at `C:/Users/scott/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe`,4,508,160 bytes. It is a candidate for one owned-process qualification; launch/protocol compatibility is unverified at this stage. No user Chrome profile or shared browser process is used by the renderer design.

Existing installer/application archives predate these source dependencies and browser code. They are not claimed to contain or qualify this renderer. Browser assets and executable configuration still require final installer treatment and measured native qualification before the feature can be called ready.

Subsequent qualification: one actual owned render using that Chromium1243 executable passed on this machine, with guarded document/script interception, separate retained DOM, Windows Job Object attachment and awaited worker completion. See BROWSER-NATIVE-MILESTONE.md. The installation-stage candidate note above is historical; this single pass does not certify all sites, native cancellation, OS network isolation or installed bundles.
