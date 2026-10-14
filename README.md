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

You need Node 24.21 or later (within Node 24), npm and Git, on Windows or Linux.

```bash
git clone https://github.com/scottconverse/siftwing.git
cd siftwing
npm ci
npm start
```

Open `http://127.0.0.1:4310`. Paste the access key from `.siftwing/api-token` into **Settings, Connection** and press **Connect**. Then choose a model in **Settings, Answer model**, and ask a question in **Ask**.

PDF reading needs the Python document environment. Windows users can build an install kit with Start Menu shortcuts. Both are explained in the [user manual](docs/USER-MANUAL.md).

## Documentation

- [User manual](docs/USER-MANUAL.md): using every screen, then the technical reference (architecture, HTTP API, MCP, CLI, Python SDK, configuration, installer).
- [Operation reference](docs/reference/OPERATIONS.md): every operation and its arguments, generated from the code.
- [CLI notes](docs/CLI.md) and [Python SDK](sdks/python/README.md).
- [Requirements status](docs/REQUIREMENTS-STATUS.md), the [PRD](docs/PRD.md), and milestone acceptance notes in `docs/`.

## Project status

Siftwing is early: version 0.1.0 development builds. Ask works end to end on Windows and was checked by hand on a real public PDF. Every change runs the main test set on Windows and Linux; slower model and scanned-page tests run by hand.

Known limits:

- The strict word-for-word quote check runs only with one configured gateway route. Other models get a reference check. The Answer screen says which one ran.
- LM Studio, Ollama and hosted APIs are not yet tested for answers. The Codex and Gemini subscription apps are not yet available.
- Reading scanned pages on a CPU is slow: one test page took about 15 seconds.
- Finding sources is still weak: a 26-question research test found 18 of 28 known sources and downloaded 13.
- Longmont is the only city whose records system Siftwing searches directly.
- There is no public, signed install download yet. Install kits are built from source.
- Siftwing is for one person on one computer. macOS is not supported.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Run `npm test` before you open a pull request. After you change an operation, run `npm run docs:operations`.

## License

Siftwing is licensed **AGPL-3.0-only**; see [LICENSE](LICENSE). It reuses selected code from Wagalo, Wigolo and Crawlee Cloud, and small parts of RapidOCR and Docling. Each reused file keeps its upstream license and is listed in [third-party/imports.json](third-party/imports.json).
