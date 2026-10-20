# Siftwing

Siftwing answers questions about public records and shows where each answer came from. It finds sources, reads the PDFs, and writes a short answer in which every sentence cites a saved passage. Press a citation number to open the passage on its page, with the line marked. Siftwing runs on your own computer, keeps the original files, and uses only the model you choose.

[Website](https://scottconverse.github.io/siftwing/) · [User manual](docs/USER-MANUAL.md) · [Operation reference](docs/reference/OPERATIONS.md) · [Contributing](CONTRIBUTING.md)

![The Siftwing Answer screen](site/assets/screens/answer.png)

## What it does

- **Ask** a question in plain words. Choose Quick, Normal or Thorough, and watch four steps: find sources, read PDFs, write the answer, done.
- **Check** each sentence. Citations open the passage with the line marked. The screen says which check the answer passed, lists sentences that failed the strict check, and lists what Siftwing could not do.
- **Keep** every source: original bytes, extracted text, full-text search, collections, and offline export to Markdown or JSON.
- **Read PDFs** page by page from the text layer, or from scanned pages with OCR that a person reviews before it can support answers.
- **Choose the model**: LM Studio, Ollama, an OpenAI-compatible gateway, a hosted API or a subscription app. Ask uses only the model you saved, and Siftwing never loads or swaps a model by itself.
- **Automate** with the HTTP API, MCP, the CLI and the Python SDK. All 109 operations are in every interface; MCP and the CLI add a few short names. Actors, tasks, schedules and webhooks repeat collection jobs.

## Quick start

For the local Windows build, run `Siftwing-Setup-0.1.0-dev.22.exe` from Windows Explorer, then open **Siftwing** from the Start Menu. The installer bundles XERJ and the existing Node, Python, PDF and OCR runtimes. The answer gateway remains a separate dependency. Upgrades preserve settings and retained research. The following commands are for a source checkout.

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
- [Requirements status](docs/REQUIREMENTS-STATUS.md), the [PRD](docs/PRD.md), and milestone acceptance notes in `docs/`.

## Local collection answers — stage 1

On Windows x64, Ask now offers **My saved collection — local search**. Choose an existing Library collection and the approved Codex OAuth gateway answer model, then ask a question. The bundled, checksum-pinned XERJ engine searches retained source text and eligible PDF page passages on loopback; no external reranker or new web acquisition is used. Selected passages go through the existing answer service, and citation buttons open the retained quotes. Search starts on demand and stops with Siftwing. Its index can be rebuilt without changing saved evidence.

Version `0.1.0-dev.22` adds bounded same-route model assessment to ordinary Ask before supported claims are shown. PDF text and reviewed OCR stay indexed locally through bundled XERJ with original page offsets. Automatic web discovery reuses Wigolo engines and follows retained source links; explicit original-paper and government-requirements questions withhold answers when the required original or official evidence is unavailable. The older research-page Write answer panel still creates a citation-checked draft without contextual assessment; its labels distinguish those checks. This integration remains incomplete. The fixed paper question still hit original-source timeouts, the council decision remains unestablished, and clean Windows qualification is blocked by the host Sandbox failure. See docs/COMPLETION-ACCEPTANCE.md for actual verification and installation evidence. Other model routes remain unqualified.

## Project status

Siftwing is early: version 0.1.0 development builds. Ask works end to end on Windows and was checked by hand on a real public PDF. The latest Windows compatibility check exercised all 109 operation catalogs through API, CLI and both MCP transports, including a fresh Normal PDF question started in the real Start Menu console, with the saved model and a working page citation. The dev.22 final suite ran once: 154 tests, 153 passed, zero failed and one existing environment-specific skip. These passing checks do not close the source-discovery or legacy-panel integration gaps listed below. This is not live qualification of every model provider or OCR engine.

Known limits:

- The strict word-for-word quote check runs only with one configured gateway route. Other models get a reference check. The Answer screen says which one ran.
- LM Studio, Ollama and hosted APIs are not yet tested for answers. The Codex and Gemini subscription apps are not yet available.
- Reading scanned pages on a CPU is slow: one test page took about 15 seconds.
- Discovery now uses more actual Wigolo engines, but coverage remains incomplete. The fixed completion sample still could not establish a council budget decision or acquire the needed Colorado DMV guidance. A paper answer lacked the original paper as its source. Keyword coverage and exact citations are not semantic verification. Ordinary Ask adds bounded model assessment, but a model judgement is not certified truth and does not establish that discovery found every relevant source.
- Longmont is the only city whose records system Siftwing searches directly.
- The single-file local Windows installer is unsigned. There is no public, signed install download yet.
- Siftwing is for one person on one computer. macOS is not supported.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Run `npm test` before you open a pull request. After you change an operation, run `npm run docs:operations`.

## License

Siftwing is licensed **AGPL-3.0-only**; see [LICENSE](LICENSE). It reuses selected code from Wagalo, Wigolo and Crawlee Cloud, and small parts of RapidOCR and Docling. Each reused file keeps its upstream license and is listed in [third-party/imports.json](third-party/imports.json).
