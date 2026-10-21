# Siftwing

Ordinary web Ask uses Wigolo's imported planner through the model route you selected. An initial bounded planning request proposes complementary source searches. After acquiring evidence, Ask may use the same planner once to refine unused search slots. Both calls share the existing research deadline and never increase the search or fetch allowance. The research record retains the plan and model receipt. Suggested URLs remain untrusted acquisition leads. Eligible planned topic URLs keep Wigolo's original priority over discovered navigation pages, within the same authority, jurisdiction and guarded-download checks. Only fetched retained passages can support an answer. The retained-context refinement sees acquired passages, unused original queries and up to16unfetched search leads. It keeps useful query angles and proposed URLs, records reviewed evidence, and targets unresolved requested parts. Lead snippets cannot support answer claims. Eligible discovery leads are ranked using the already bundled local XERJ/MiniLM, inside the same research deadline. Planned intent is excluded from semantic scoring. If local ranking fails, the research record names its lexical fallback. Public-service modifiers prevent unrelated licensing categories from replacing the requested subject. Similarity selects acquisition candidates and does not verify facts. A discovered source gets an acquisition turn before a page's child navigation. Planned searches overlap in pairs without increasing the allowance; interrupted dispatches are recorded and not replayed. Newly refined URLs get an acquisition turn before old navigation. Retained anchor descriptions feed local ranking. If ranking fails, the run retains its named lexical fallback instead of repeatedly starting the engine. Substantive main content delivered over HTTP does not trigger rendering merely because scripts dominate the page bytes. Official-rule discovery includes legacy state government domains. DuckDuckGo source descriptions stay paired with their own organic result; sponsored rows cannot shift descriptions onto other URLs. Planning favors concise complementary topic queries. Alternative site scopes remain alternatives during bounded fallback searches. Ask also reuses up to four relevant saved-source URLs from its existing bounded Related sources recall, then rechecks them through guarded acquisition inside the same fetch budget; old saved text is not silently treated as a new download. Wigolo keyword recovery shares the original search allowance when all proposed queries are site-constrained and no unrestricted query has already run; it does not overwrite a complementary governing-rule query. Search results must respect a requested site scope, and a known different-state government page cannot replace the requested state authority. If planning is unavailable or malformed, Ask records the fallback and continues with Wigolo's keyword plan. Saved-collection Ask remains local and skips web planning. Answers distinguish eligibility restrictions from explicit required actions and retain exact citations and withheld reasons.

Government-policy research now searches for official evidence even when secondary guides match, and prioritizes official-source acquisition; a final bounded rule-citation bridge may fetch one secondary rule page solely to follow its original government source. Secondary policy text cannot support the answer, and explicitly selected source URLs retain acquisition priority. Answer assessment accounts separately for explicit question parts and exposes an omitted part as not established. Exact quote, fact, name and qualification checks remain required. Relevant same-origin links are recovered from retained original HTML, including links omitted from extracted text, and followed through the existing guarded research queue. Topic-specific checklists retain their headings and full steps within the source budget. Missing or blocked official evidence can still prevent an answer.

Siftwing answers questions about public records and shows where each answer came from. It finds sources, reads the PDFs, and writes a short answer in which every sentence cites a saved passage. Press a citation number to open the passage on its page, with the line marked. Siftwing runs on your own computer, keeps the original files, and uses only the model you choose.

[Website](https://scottconverse.github.io/siftwing/) · [User manual](docs/USER-MANUAL.md) · [Operation reference](docs/reference/OPERATIONS.md) · [Contributing](CONTRIBUTING.md)

![The Siftwing Answer screen](site/assets/screens/answer.png)

## What it does

- **Ask** a question in plain words. Choose Quick, Normal or Thorough, and watch five steps: find sources, read PDFs, write the answer, check the answer, done.
- **Check** each sentence. Citations open the passage with the line marked. The screen says which check the answer passed, lists sentences that failed the strict check, and lists what Siftwing could not do.
- **Keep** every source: original bytes, extracted text, local lexical/semantic collection search with eligible PDF page spans, and offline export to Markdown or JSON.
- **Read PDFs** page by page from the text layer, or from scanned pages with OCR. Human review is optional: high-confidence text with qualified reading order and retained provenance may support answers automatically, labelled machine-read, not human-reviewed. Uncertain or conflicting text is withheld.
- **Choose an answer model**: the separately installed OAuth gateway at `127.0.0.1:8317`, alias `codex-oauth-gpt-6.1-sol`, has installed first-user acceptance. Additional exact model profiles have the source qualification described below. Ask uses the saved route and never loads or swaps a model by itself.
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

Windows source checkouts also need the two large search assets attached to the [dev56 release](https://github.com/scottconverse/siftwing/releases/tag/v0.1.0-dev.56). They are release downloads rather than Git files; the Windows installer already includes them. From the repository root, use the signed-in GitHub CLI:

```powershell
gh release download v0.1.0-dev.56 --repo scottconverse/siftwing --pattern xerj.exe --dir packages/search/vendor
gh release download v0.1.0-dev.56 --repo scottconverse/siftwing --pattern model.safetensors --dir packages/search/vendor/minilm
Get-FileHash packages/search/vendor/xerj.exe -Algorithm SHA256
Get-FileHash packages/search/vendor/minilm/model.safetensors -Algorithm SHA256
```

The XERJ hash must be `69b3fd6b50da7c6dc6b05139c368a966cd866c8264777139fbc37af92d61abd6`; the MiniLM hash must be `53aa51172d142c89d9012cce15ae4d6cc0ca6895895114379cacb4fab128d9db`. The same pins remain in `packages/search/xerj-release.json` and `packages/search/minilm-release.json`. Source use does not require Git LFS. Linux source checkouts do not include a qualified native XERJ build.

## Documentation

- [User manual](docs/USER-MANUAL.md): using every screen, then the technical reference (architecture, HTTP API, MCP, CLI, Python SDK, configuration, installer).
- [Operation reference](docs/reference/OPERATIONS.md): every operation and its arguments, generated from the code.
- [CLI notes](docs/CLI.md) and [Python SDK](sdks/python/README.md).
- [Current acceptance and remaining work](docs/COMPLETION-ACCEPTANCE.md), the [PRD](docs/PRD.md), and milestone acceptance notes in `docs/`.

## Current local Windows build

On Windows x64, Ask now offers **My saved collection — local search**. Choose an existing Library collection and the approved Codex OAuth gateway answer model, then ask a question. The bundled, checksum-pinned XERJ engine searches retained source text and eligible PDF page passages on loopback; no external reranker or new web acquisition is used. Selected passages go through the existing answer service, and citation buttons open the retained quotes. Search starts on demand and stops with Siftwing. Its index can be rebuilt without changing saved evidence.

PDFs can supply embedded text or automatically admitted OCR with exact page citations. Automatic OCR requires exact retained-cell reconstruction, confidence of at least0.90 per cell, qualified reading order and validated page provenance. Accepted machine-read text is labelled as not human-reviewed; uncertain text and manual rejection remain withheld. Ordinary Ask and research-page Write answer apply bounded same-route assessment. Only admitted sentences appear, with citations, withholding reasons and assessed JSON export. Model judgement is not certified truth. The installer includes the app-local native dependencies for OCR and XERJ.

## Project status

Version **0.1.0-dev.56** bundles XERJ, PDF extraction, OCR and the existing research Actors in one Windows installer. Ask and Write answer retain citations, expose withheld claims and report missing evidence. Human OCR review is optional. The original-PDF correction has a real normal-settings installed answer with an exact highlighted page-2 quote. Local hybrid retrieval searches retained text and eligible PDF spans; similarity ranks candidates and does not establish factual support. The follow-up fixes preserve a collection choice during refresh, pack overlapping local PDF contexts within the unchanged source budget, and isolate each Related sources Actor's search runtime. Recorded model configurations include the OAuth gateway, exact DeepSeek1017 at LOW, native Claude, pinned native Codex and one explicit LM Studio instance; this does not qualify other models or prove current sign-in. Gemini setup and API-key routes remain owner-deferred. The installer is unsigned; clean-guest execution used an approved guest-only Smart App Control exception. The [completion record](docs/COMPLETION-ACCEPTANCE.md) distinguishes source checks, installed evidence and reused first-user qualification. This release adds breadth-first, depth-first, sitemap, automatic sitemap fallback, explicit-URL and URL-map collection modes through the existing Actor input. DeepSeek1017 LOW, native Claude, pinned native Codex and the explicit LM Studio profile now have installed dev34 assessed answers with resolved retained citations. The completion record identifies remaining acceptance; this paragraph does not declare whole-plan completion.

The bundled Actors reuse actual Wigolo crawl and structured-research code. Site collection, saved monitoring tasks and repeated observation/diff have installed dev32 evidence; corrected local-semantic crawl ranking has installed dev33 evidence with explicit page/partial-acquisition limits. The Related sources Actor uses local checksum-pinned MiniLM assets without an outside reranker or runtime download. API, CLI and both MCP transports retain the same109 operations. Unaffected required-suite evidence is reused; the former skipped local ledger fixture now passes separately.

Known limits:

- The strict word-for-word quote check runs only with one configured gateway route. Other models get a reference check. The Answer screen says which one ran.
- Recorded configurations have real assessed cited answers through exact DeepSeek1017 with LOW reasoning, native Claude and native Codex. Codex requires the qualified CLI `0.162.0-alpha.2` and explicit `gpt-6.1-sol` at medium; every invocation checks native ChatGPT account sign-in and an empty tool roster. Its CLI does not report a provider-returned model ID, so that field remains unknown. Native cancellation and missing-login checks pass; unsupported models fail before execution. The installed gateway workflow is verified; those additional exact profiles now also have installed dev34 assessed-answer and citation-resolution evidence. Native LM Studio0.4.21 also produced an assessed cited answer using the already-downloaded halo/qwen3.8-27b-q4km model in an explicit16,384-token instance; cancellation, missing configured credentials and unavailable-model gates passed. This does not qualify other local models. Gemini setup is deferred by the owner and its production gate remains closed. API-key routes are explicitly deferred and remain unqualified.
- CPU OCR includes loading the document libraries and remains subject to the job time limits. Uncertain or conflicting text is withheld.
- Discovery now uses more actual Wigolo engines, but coverage remains incomplete. The fixed completion sample still could not establish a council budget decision or acquire the needed Colorado DMV guidance. The corrected installed original-paper answer cites the PDF Introduction on page2; some PDF reads still time out and are reported as omissions. Keyword coverage and exact citations are not semantic verification. Ordinary Ask adds bounded model assessment, but a model judgement is not certified truth and does not establish that discovery found every relevant source.
- Longmont is the only city whose records system Siftwing searches directly.
- The single-file local Windows installer is unsigned. There is no public, signed install download yet.
- Siftwing is for one person on one computer. macOS is not supported.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Run `npm test` before you open a pull request. After you change an operation, run `npm run docs:operations`.

## License

Siftwing is licensed **AGPL-3.0-only**; see [LICENSE](LICENSE). It reuses selected code from Wagalo, Wigolo and Crawlee Cloud, and small parts of RapidOCR and Docling. Each reused file keeps its upstream license and is listed in [third-party/imports.json](third-party/imports.json).

Ask allows 1,800 output tokens by default for the answer, verbatim quotes and citation structure. The cited answer remains limited to 150 words; an explicitly selected token limit is preserved.

Answer drafting divides explicit question parts into a bounded plan and prioritizes passages stating the requested actions before background eligibility lists. Claims still require exact retained quotations and pass the existing fact, name and context checks; the answer remains at most 150 words. Missing support stays visible in the coverage assessment. See the completion record for actual installed acceptance.

Research gives available refined searches their acquisition turn before draining queued navigation. Retained links remain eligible within the remaining fetch and time limits. This improves discovery opportunities; a finished job can still have partly answered or unestablished question parts, which remain visible.

Document deadlines convert remaining seconds to integer milliseconds before starting the worker, avoiding a rounding error that could reject a normal PDF read. The time limit is rounded down; extraction omissions and uncertain OCR remain explicit.
