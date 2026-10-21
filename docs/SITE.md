# Maintaining the Siftwing website

The landing page is static HTML/CSS/JavaScript in `site/`. It extends the application palette: navy ink, blue actions, yellow evidence highlights, white and paper surfaces. Typography uses system UI fonts and Georgia; no font service, analytics, build framework or runtime dependency is required. Existing product captures are labelled as recorded examples, not dev57 clean-Windows verification.

## Preview

From the source checkout, run `npm run site:preview`. Open `http://127.0.0.1:4321`. This serves the same static files that Pages deploys; there is no build step. Stop the preview with Ctrl+C. Optional port: `npm run site:preview -- --port 4322`.

## Deploy

The repository's Pages workflow uploads `site/` and deploys it with GitHub Actions. Enable Pages with build type **GitHub Actions**. The public project URL is `https://scottconverse.github.io/siftwing/`. Assets use relative paths so the project subpath works. A normal push changing `site/` deploys automatically; `workflow_dispatch` publishes a documentation-only commit whose CI was explicitly skipped.

Keep download links, version, checksum link, release status, README, manual and release notes consistent. Release assets must exist before public announcement. Never remove the unsigned-installer disclosure or describe skipped acceptance as passed. Do not rebuild the installer for a website-only change; identify its immutable build source separately from the publication tag.

When changing the page, view it at desktop, tablet and mobile widths, check Menu keyboard/Escape behavior, image loading, anchor navigation and release/documentation links. Respect reduced motion and visible keyboard focus. Screenshots must contain no tokens, credentials or personal data. Upstream notices and actual capabilities govern public claims.