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

For the local Windows build, run `Siftwing-Setup-0.1.0-dev.21.exe` from Windows Explorer, then open **Siftwing** from the Start Menu. The installer bundles XERJ and the existing Node, Python, PDF and OCR runtimes. The answer gateway remains a separate dependency. Upgrades preserve settings and retained research. The following commands are for a source checkout.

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

Version `0.1.0-dev.21` is a local Windows development build with XERJ bundled. PDF text and reviewed OCR are indexed with their original page offsets. The preceding dev.20 build verified real Start Menu launch and saved-model restoration. The completion checks verify normal-default PDF and reviewed-scan answers on the updated code; see docs/COMPLETION-ACCEPTANCE.md for current installer and remaining quality limits. Automatic web discovery now uses the imported Wigolo coordinator and engine adapters with bounded requests. JavaScript shells can use an isolated installed Edge or Chrome renderer. Candidate checks require local context, requested years and decision wording; answer admission also preserves qualifications and decision polarity. Other model routes remain unqualified. A fact present only in the question does not satisfy the strict quote check.

## Project status

Siftwing is early: version 0.1.0 development builds. Ask works end to end on Windows and was checked by hand on a real public PDF. The latest Windows compatibility check exercised all 109 operation catalogs through API, CLI and both MCP transports, plus representative installed calls and a bounded online research job. The completion regression run had 146 tests: 141 passed, four failed, and one older environment-specific test was skipped. The four failures were corrected; 20 affected checks and 13 collector checks then passed without another full suite. This is not live qualification of every model provider or OCR engine.

Known limits:

- The strict word-for-word quote check runs only with one configured gateway route. Other models get a reference check. The Answer screen says which one ran.
- LM Studio, Ollama and hosted APIs are not yet tested for answers. The Codex and Gemini subscription apps are not yet available.
- Reading scanned pages on a CPU is slow: one test page took about 15 seconds.
- Discovery now uses more actual Wigolo engines, but coverage remains incomplete. The fixed completion sample still could not establish a council budget decision or acquire the needed Colorado DMV guidance. A paper answer lacked the original paper as its source. Keyword coverage and exact citations are not semantic verification.
- Longmont is the only city whose records system Siftwing searches directly.
- The single-file local Windows installer is unsigned. There is no public, signed install download yet.
- Siftwing is for one person on one computer. macOS is not supported.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Run `npm test` before you open a pull request. After you change an operation, run `npm run docs:operations`.

## License

Siftwing is licensed **AGPL-3.0-only**; see [LICENSE](LICENSE). It reuses selected code from Wagalo, Wigolo and Crawlee Cloud, and small parts of RapidOCR and Docling. Each reused file keeps its upstream license and is listed in [third-party/imports.json](third-party/imports.json).
