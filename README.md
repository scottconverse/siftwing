# Siftwing

Siftwing answers questions about public records and shows where each answer came from. It finds sources, reads the PDFs, and writes a short answer in which every sentence cites a saved passage. Press a citation number to open the passage on its page, with the line marked. Siftwing runs on your own computer, keeps the original files, and uses only the model you choose.

[Website](https://scottconverse.github.io/siftwing/) · [User manual](docs/USER-MANUAL.md) · [Operation reference](docs/reference/OPERATIONS.md) · [Contributing](CONTRIBUTING.md)

![The Siftwing Answer screen](site/assets/screens/answer.png)

## What it does

- **Ask** a question in plain words. Choose Quick, Normal or Thorough, and watch five steps: find sources, read PDFs, write the answer, check the answer, done.
- **Check** each sentence. Citations open the passage with the line marked. The screen says which check the answer passed, lists sentences that failed the strict check, and lists what Siftwing could not do.
- **Keep** every source: original bytes, extracted text, full-text search, collections, and offline export to Markdown or JSON.
- **Read PDFs** page by page from the text layer, or from scanned pages with OCR. Human review is optional: high-confidence text with qualified reading order and retained provenance may support answers automatically, labelled machine-read, not human-reviewed. Uncertain or conflicting text is withheld.
- **Use the verified answer route**: the separately installed OAuth gateway at `127.0.0.1:8317`, alias `codex-oauth-gpt-6.1-sol`. Other provider adapters remain experimental and are not qualified for answers. Ask uses the saved route and never loads or swaps a model by itself.
- **Automate** with the HTTP API, MCP, the CLI and the Python SDK. All 109 operations are in every interface; MCP and the CLI add a few short names. Actors, tasks, schedules and webhooks repeat collection jobs.

## Quick start

For the local Windows build, run the locally delivered, verified `Siftwing-Setup-<version>.exe` from Windows Explorer, then open **Siftwing** from the Start Menu. The installer bundles XERJ and the existing Node, Python, PDF and OCR runtimes. The answer gateway remains a separate dependency. Upgrades preserve settings and retained research. The following commands are for a source checkout.

You need Node 24.21 or later (within Node 24), npm and Git, on Windows or Linux.

```bash
git clone https://github.com/scottconverse/siftwing.git
cd siftwing
npm ci
npm start
```

Open `http://127.0.0.1:4310`. Paste the access key from `.siftwing/api-token` into **Settings, Connection** and press **Connect**. Then choose a model in **Settings, Answer model**, and ask a question in **Ask**.

Source installs need the Python document environment for PDF reading. The local Windows installer includes it and creates Start Menu shortcuts. See [CLI notes](docs/CLI.md) for the current installer and lifecycle details.

## Documentation

- [User manual](docs/USER-MANUAL.md): using every screen, then the technical reference (architecture, HTTP API, MCP, CLI, Python SDK, configuration, installer).
- [Operation reference](docs/reference/OPERATIONS.md): every operation and its arguments, generated from the code.
- [CLI notes](docs/CLI.md) and [Python SDK](sdks/python/README.md).
- [Current acceptance and remaining work](docs/COMPLETION-ACCEPTANCE.md), the [PRD](docs/PRD.md), and milestone acceptance notes in `docs/`.

## Current local Windows build

On Windows x64, Ask now offers **My saved collection — local search**. Choose an existing Library collection and the approved Codex OAuth gateway answer model, then ask a question. The bundled, checksum-pinned XERJ engine searches retained source text and eligible PDF page passages on loopback; no external reranker or new web acquisition is used. Selected passages go through the existing answer service, and citation buttons open the retained quotes. Search starts on demand and stops with Siftwing. Its index can be rebuilt without changing saved evidence.

Version `0.1.0-dev.25` adds optional human OCR review and explicit model qualification labels. Native baseline OCR requires exact cell reconstruction, confidence of at least 0.90 per cell, qualified reading order and validated page provenance; accepted text is labelled machine-read, not human-reviewed. Uncertain text and manual rejection remain withheld. The same admission proof is checked during generation and assessment. The Windows installer includes the app-local Microsoft C++ dependencies required by OCR and XERJ. Ordinary Ask and the research-page Write answer button apply bounded same-route model assessment. Only admitted sentences appear, with retained citations, withholding reasons and assessed JSON export; drafts and model receipts remain inspectable. PDF text and eligible OCR pass through local XERJ. The fixed original-paper question answers from its retained arXiv abstract. The council budget decision and required Colorado DMV guidance remain unestablished in the fixed sample; other model routes remain unqualified. Model judgement is not certified truth. See [the acceptance record](docs/COMPLETION-ACCEPTANCE.md) for evidence and limits.

## Project status

Current source candidate: **0.1.0-dev.30**, awaiting packaging and installed acceptance. It adds evidence-backed question coverage, faithful Ask and Write answer assessment, completed-PDF timeout recovery, actual Wigolo crawl and structured research, and bundled local semantic ranking. Gateway, exact DeepSeek1017 at LOW, native Claude, pinned native Codex and one explicit LM Studio instance have real assessed cited-answer evidence. Gemini, other hosted routes and independent clean-Windows first-user authentication remain incomplete. Dev27 is still the installed development candidate; prepared dev28 predates these source additions. Siftwing is not finished.

Follow-up source changes add one-hop same-origin link discovery, local semantic ranking to the existing Related sources Actor, and a bundled structured-research Actor using Wigolo's actual planner. Semantic ranking uses XERJ's in-process MiniLM with bundled, checksum-pinned files; it sends no text to an embedding service or external reranker. Scores rank related sources and do not certify factual support. Structured research accepts a question and schema, returns retained field locators and missing-field reasons, and uses model planning only through an explicit frozen route. These changes and the updated manual are ahead of the prepared dev28 installer; packaging and installed acceptance remain pending.

The current source candidate adds per-question coverage, corrected local passage ranking, and bounded website collection/watch/diffs through the existing Actor workflow. Real assessed answers have also been demonstrated through exact Ollama `deepseek-v4.1-flash:1017-cloud` with LOW reasoning and native Claude `claude-sonnet-5-5`. This is development evidence, not final route qualification or a new installed delivery. See the [Wigolo capability map](docs/WIGOLO-COVERAGE.md) and current acceptance record for remaining requirements; the dev25 installer below predates these changes.

Siftwing is a version 0.1.0 development build. Dev.25 was the previous verified local delivery and passed actual Start Menu launch, saved-model and automatically admitted scanned-page answer checks, including a highlighted page citation. A fresh Windows guest passed dev.25 install, Start Menu launch, native OCR through XERJ and the real gateway, then Start Menu uninstall with configuration and all 419 data files preserved. Earlier guest upgrade and authenticated model-reopen evidence remains valid. The unsigned installer required an explicitly approved Smart App Control change only in the disposable guest; stock Smart App Control trust is not established. API, CLI and both MCP transports retain the same 109 operations. The final suite recorded 153 passes, one existing skip and one Actor timeout; the exact timeout recheck passed. The subsequent OCR/assessment correction passed 15 affected checks. See the acceptance record for raw evidence. This is a verified local development build, not a signed public release.

Known limits:

- The strict word-for-word quote check runs only with one configured gateway route. Other models get a reference check. The Answer screen says which one ran.
- Dev25 qualified only the gateway. Current source has real assessed cited answers through exact DeepSeek1017 with LOW reasoning, native Claude and native Codex. Codex requires the qualified CLI `0.162.0-alpha.2` and explicit `gpt-6.1-sol` at medium; every invocation checks native ChatGPT account sign-in and an empty tool roster. Its CLI does not report a provider-returned model ID, so that field remains unknown. Native cancellation and missing-login checks pass; unsupported models fail before execution. These source changes still need final installed acceptance. Native LM Studio0.4.21 also produced an assessed cited answer using the already-downloaded halo/qwen3.8-27b-q4km model in an explicit16,384-token instance; cancellation, missing configured credentials and unavailable-model gates passed. This does not qualify other local models. Gemini and other hosted routes lack current live qualification.
- CPU OCR includes loading the document libraries and remains subject to the job time limits. Uncertain or conflicting text is withheld.
- Discovery now uses more actual Wigolo engines, but coverage remains incomplete. The fixed completion sample still could not establish a council budget decision or acquire the needed Colorado DMV guidance. The original-paper acceptance now cites the original arXiv abstract; some PDF reads still time out and are reported as omissions. Keyword coverage and exact citations are not semantic verification. Ordinary Ask adds bounded model assessment, but a model judgement is not certified truth and does not establish that discovery found every relevant source.
- Longmont is the only city whose records system Siftwing searches directly.
- The single-file local Windows installer is unsigned. There is no public, signed install download yet.
- Siftwing is for one person on one computer. macOS is not supported.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Run `npm test` before you open a pull request. After you change an operation, run `npm run docs:operations`.

## License

Siftwing is licensed **AGPL-3.0-only**; see [LICENSE](LICENSE). It reuses selected code from Wagalo, Wigolo and Crawlee Cloud, and small parts of RapidOCR and Docling. Each reused file keeps its upstream license and is listed in [third-party/imports.json](third-party/imports.json).
