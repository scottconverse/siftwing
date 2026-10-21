# Siftwing

A local research workspace for public records, web sources and PDFs. Ask a question, retain the originals, and open the passage behind each citation. Siftwing exposes missing evidence and withheld claims alongside the answer.

[Website](https://scottconverse.github.io/siftwing/) · [Download dev57](https://github.com/scottconverse/siftwing/releases/tag/v0.1.0-dev.57) · [User manual](docs/USER-MANUAL.md) · [Documentation](docs/README.md) · [Contribute](CONTRIBUTING.md)

![An actual Siftwing cited-answer workflow](site/assets/screens/answer.png)

## Install on Windows

Download **Siftwing-Setup-0.1.0-dev.57.exe** and its SHA256 file from the [dev57 release](https://github.com/scottconverse/siftwing/releases/tag/v0.1.0-dev.57). The Windows x64 installer includes the app, Node, Python, PDF/OCR and local search runtimes. Your answer model, gateway or subscription client is a separate dependency.

The installer is **unsigned**. Review the release notes and your Windows security policy before running it. The previously approved Smart App Control exception was guest-only; disabling host security is not an installation recommendation.

Open **Siftwing** from the Start Menu. Use **Settings → Connection** to connect with the app's local access key, then **Settings → Answer model** to select a documented model route. Ask uses that saved route. Follow the [installation and model setup guide](docs/USER-MANUAL.md#install-on-windows) for details, upgrades, backup/restore and uninstall.

## What it does

- Discover and retain public web sources through bounded search, guarded acquisition and existing browser/PDF recovery paths.
- Read PDFs page by page, with optional OCR. Human review is optional; uncertain, conflicting or rejected scanned text is withheld.
- Draft and assess cited answers, distinguish coverage of each question part, and show omissions. Model assessment does not certify truth or exhaustive source coverage.
- Keep original files and extracted text in a local library; search retained sources and eligible PDF passages, and export Markdown or JSON. Saved-collection Ask uses the qualified gateway route.
- Run existing Actors, saved Tasks, schedules and change comparisons. Actors execute trusted local code; they are not security isolation.
- Use the same shared operations through the browser console, HTTP API, CLI, MCP or Python SDK.

Data is retained locally. Remote model routes send passages to the selected provider and may incur provider charges. The exact DeepSeek1017 cloud tag uses remote inference through Ollama.

## Release status

**0.1.0-dev.57 is a development prerelease.** It ships the help corrections and existing acquisition fixes. Host upgrade, actual Start Menu behavior, package/source identity, retained model/answer readback and preservation of configuration plus **3,977 existing data files** passed. Required CI passed with documented skips; unchanged installed PDF/OCR/model/workflow/recovery evidence is reused.

**Scott explicitly instructed: “skip the sandbox, finish.” The final independent clean-Windows model setup → cited answer → reopen → upgrade → uninstall lifecycle remains unverified. It is not a pass.** The release reuses the existing installer without rebuilding or rerunning tests. See the [release notes](docs/releases/0.1.0-dev.57.md) and [acceptance record](docs/COMPLETION-ACCEPTANCE.md).

Exact recorded configurations include the gateway, DeepSeek1017 LOW, native Claude, pinned native Codex and one explicit LM Studio profile. This does not qualify every picker entry or prove current account sign-in. Gemini setup and API-key routes remain owner-deferred. Source acquisition can leave essential information not established. Windows x64 is the packaged target; macOS is unsupported, and Linux source use has no qualified native XERJ build.

## Run from source

Use Node 24.21 or later within Node 24, npm and Git:

```sh
git clone https://github.com/scottconverse/siftwing.git
cd siftwing
npm ci
npm start
```

Open `http://127.0.0.1:4310` and connect with the access key from `.siftwing/api-token`. Source PDF/OCR use needs a configured Python document environment; see the [manual](docs/USER-MANUAL.md).

Windows source checkouts need two large search assets pinned to the [dev56 release](https://github.com/scottconverse/siftwing/releases/tag/v0.1.0-dev.56). **These dependency pins intentionally remain dev56; the app release is dev57.** The installer already includes them. Download from the release, or use GitHub CLI:

```powershell
gh release download v0.1.0-dev.56 --repo scottconverse/siftwing --pattern xerj.exe --dir packages/search/vendor
gh release download v0.1.0-dev.56 --repo scottconverse/siftwing --pattern model.safetensors --dir packages/search/vendor/minilm
Get-FileHash packages/search/vendor/xerj.exe -Algorithm SHA256
Get-FileHash packages/search/vendor/minilm/model.safetensors -Algorithm SHA256
```

Expected XERJ SHA256: `69b3fd6b50da7c6dc6b05139c368a966cd866c8264777139fbc37af92d61abd6`. MiniLM: `53aa51172d142c89d9012cce15ae4d6cc0ca6895895114379cacb4fab128d9db`. Exact pins are in `packages/search/{xerj,minilm}-release.json`. Git LFS is not required.

## Documentation and contributions

[Documentation index](docs/README.md) · [Operation reference](docs/reference/OPERATIONS.md) · [CLI](docs/CLI.md) · [Python SDK](sdks/python/README.md) · [Wigolo coverage](docs/WIGOLO-COVERAGE.md) · [Website maintenance](docs/SITE.md)

Contributions follow [CONTRIBUTING.md](CONTRIBUTING.md). Siftwing is **AGPL-3.0-only**; see [LICENSE](LICENSE). Selected Wagalo, Wigolo, Crawlee Cloud, RapidOCR and Docling code retains its upstream notices in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [third-party/imports.json](third-party/imports.json).