# Siftwing user manual

Ordinary web Ask uses Wigolo's imported planner through the model route you selected. An initial bounded planning request proposes complementary source searches. After acquiring evidence, Ask may use the same planner once to refine unused search slots. Both calls share the existing research deadline and never increase the search or fetch allowance. The research record retains the plan and model receipt. Suggested URLs remain untrusted acquisition leads. Eligible planned topic URLs keep Wigolo's original priority over discovered navigation pages, within the same authority, jurisdiction and guarded-download checks. Only fetched retained passages can support an answer. The retained-context refinement sees acquired passages, unused original queries and up to16unfetched search leads. It keeps useful query angles and proposed URLs, records reviewed evidence, and targets unresolved requested parts. Lead snippets cannot support answer claims. Eligible discovery leads are ranked using the already bundled local XERJ/MiniLM, inside the same research deadline. Planned intent is excluded from semantic scoring. If local ranking fails, the research record names its lexical fallback. Public-service modifiers prevent unrelated licensing categories from replacing the requested subject. Similarity selects acquisition candidates and does not verify facts. A discovered source gets an acquisition turn before a page's child navigation. Planned searches overlap in pairs without increasing the allowance; interrupted dispatches are recorded and not replayed. Newly refined URLs get an acquisition turn before old navigation. Retained anchor descriptions feed local ranking. If ranking fails, the run retains its named lexical fallback instead of repeatedly starting the engine. Substantive main content delivered over HTTP does not trigger rendering merely because scripts dominate the page bytes. Official-rule discovery includes legacy state government domains. DuckDuckGo source descriptions stay paired with their own organic result; sponsored rows cannot shift descriptions onto other URLs. Planning favors concise complementary topic queries. Alternative site scopes remain alternatives during bounded fallback searches. Ask also reuses up to four relevant saved-source URLs from its existing bounded Related sources recall, then rechecks them through guarded acquisition inside the same fetch budget; old saved text is not silently treated as a new download. Wigolo keyword recovery shares the original search allowance when all proposed queries are site-constrained and no unrestricted query has already run; it does not overwrite a complementary governing-rule query. Search results must respect a requested site scope, and a known different-state government page cannot replace the requested state authority. If planning is unavailable or malformed, Ask records the fallback and continues with Wigolo's keyword plan. Saved-collection Ask remains local and skips web planning. Answers distinguish eligibility restrictions from explicit required actions and retain exact citations and withheld reasons.

Government-policy research now searches for official evidence even when secondary guides match, and prioritizes official-source acquisition; a final bounded rule-citation bridge may fetch one secondary rule page solely to follow its original government source. Secondary policy text cannot support the answer, and explicitly selected source URLs retain acquisition priority. Answer assessment accounts separately for explicit question parts and exposes an omitted part as not established. Exact quote, fact, name and qualification checks remain required. Relevant same-origin links are recovered from retained original HTML, including links omitted from extracted text, and followed through the existing guarded research queue. Topic-specific checklists retain their headings and full steps within the source budget. Missing or blocked official evidence can still prevent an answer.

Siftwing answers questions about public records and shows where each answer came from. It finds sources, reads the PDFs, and writes a short answer. Every sentence in the answer has a number. Press the number to see the passage it came from, with the line marked on the page. Siftwing runs on your own computer and keeps a copy of every source it reads.

This manual is for version 0.1.0-dev.54. It has two parts:

- **[Part 1: Using Siftwing](#part-1-using-siftwing)** is for everyone. No technical knowledge is needed.
- **[Part 2: Technical reference](#part-2-technical-reference)** is for developers and administrators. It covers the architecture, the HTTP API, MCP, the CLI, the Python SDK, configuration and the installer.

The complete list of operations is in the [operation reference](reference/OPERATIONS.md). That file is generated from the code.

---

## Contents

**Part 1: Using Siftwing**

1. [What Siftwing does](#1-what-siftwing-does)
2. [Install on Windows](#install-on-windows)
3. [Start, stop and connect](#3-start-stop-and-connect)
4. [Choose an answer model](#4-choose-an-answer-model)
5. [Ask a question](#5-ask-a-question)
6. [Read the answer](#6-read-the-answer)
7. [Collected sources](#7-collected-sources)
8. [History](#8-history)
9. [Library](#9-library)
10. [Tools](#10-tools)
11. [Settings](#11-settings)
12. [Upgrade, roll back and uninstall](#12-upgrade-roll-back-and-uninstall)
13. [Troubleshooting](#13-troubleshooting)
14. [Words used in Siftwing](#14-words-used-in-siftwing)

**Part 2: Technical reference**

15. [Architecture](#15-architecture)
16. [Run from source](#16-run-from-source)
17. [Configuration](#17-configuration)
18. [Data folder](#18-data-folder)
19. [Security model](#19-security-model)
20. [HTTP API](#20-http-api)
21. [MCP](#21-mcp)
22. [CLI](#22-cli)
23. [Python SDK](#23-python-sdk)
24. [Answer models and checks](#24-answer-models-and-checks)
25. [How Ask works inside](#25-how-ask-works-inside)
26. [PDF reading](#26-pdf-reading)
27. [Windows installer internals](#27-windows-installer-internals)
28. [Tests and contributing](#28-tests-and-contributing)

---

# Part 1: Using Siftwing

## 1. What Siftwing does

You type a question, for example "How many building permits did Longmont issue in 2025?". Siftwing then works in five steps:

1. **Find sources.** It searches the web, or starts from links you give it. It saves each page and PDF on your computer.
2. **Read PDFs.** It reads the text in each PDF, page by page.
3. **Write the answer.** The model you chose writes a short answer from the saved passages. Each sentence must cite a passage.
4. **Check the answer.** The same selected model assesses each draft claim against its retained passages. Unsupported claims are withheld with reasons. This is model judgement, not certified truth.
5. **Done.** You see the answer, the numbered citations, what was left out, and what Siftwing could not do.

![The Answer screen with a cited answer](../site/assets/screens/answer.png)

Siftwing never loads or swaps a model by itself. You choose the model in Settings, and Ask uses only that model. Every job records which model ran. (One API call is different: `synthesis_create` with no `routeId` uses the fixed gateway model. See section 24.)

## Install on Windows

Version **0.1.0-dev.54** bundles XERJ, PDF extraction, OCR and the existing research Actors in one Windows installer. Ask and Write answer retain citations, expose withheld claims and report missing evidence. Human OCR review is optional. The original-PDF correction has a real normal-settings installed answer with an exact highlighted page-2 quote. Local hybrid retrieval searches retained text and eligible PDF spans; similarity ranks candidates and does not establish factual support. The follow-up fixes preserve a collection choice during refresh, pack overlapping local PDF contexts within the unchanged source budget, and isolate each Related sources Actor's search runtime. Recorded model configurations include the OAuth gateway, exact DeepSeek1017 at LOW, native Claude, pinned native Codex and one explicit LM Studio instance; this does not qualify other models or prove current sign-in. Gemini setup and API-key routes remain owner-deferred. The installer is unsigned; clean-guest execution used an approved guest-only Smart App Control exception. The [completion record](COMPLETION-ACCEPTANCE.md) distinguishes source checks, installed evidence and reused first-user qualification. This release adds breadth-first, depth-first, sitemap, automatic sitemap fallback, explicit-URL and URL-map collection modes through the existing Actor input. DeepSeek1017 LOW, native Claude, pinned native Codex and the explicit LM Studio profile now have installed dev34 assessed answers with resolved retained citations. The completion record identifies remaining acceptance; this paragraph does not declare whole-plan completion.

Follow-up source changes add one-hop same-origin link discovery, local semantic ranking to the existing Related sources Actor, and a bundled structured-research Actor using Wigolo's actual planner. Semantic ranking uses XERJ's in-process MiniLM with bundled, checksum-pinned files; it sends no text to an embedding service or external reranker. Scores rank related sources and do not certify factual support. Structured research accepts a question and schema, returns retained field locators and missing-field reasons, and uses model planning only through an explicit frozen route. These Actors are bundled in installed dev30. Retained-only local semantic ranking and real model-planned structured extraction have passed installed acceptance; separate crawl-rank evidence remains identified in the capability map.

Siftwing installs for your Windows user only. It does not need administrator rights.

**Before you start.** Use the supplied local `Siftwing-Setup-<version>.exe` whose installed acceptance is recorded for that version; a prepared installer is not yet a verified installation. It bundles XERJ, Node, Python, PDF extraction, CPU OCR and their app-local C++ runtime dependencies. Human OCR review is optional; eligible machine-read passages still pass the same admission and assessment checks. There is no public signed download. Smart App Control may block the unsigned installer; the clean-Windows qualification used an owner-approved change only inside its disposable guest, and did not change host security. The answer gateway is separate: the installer does not provide a model or sign you into an account. See [Answer models and checks](#24-answer-models-and-checks).

**To install:**

1. Find `Siftwing-Setup-<version>.exe` in **File Explorer**.
2. Double-click it and follow the setup steps. Windows may warn that this local development installer is unsigned.
3. Wait for setup to finish, then open **Siftwing** from the Start Menu.

> Start the installer from File Explorer. If you start it from inside another app, such as the Codex app, Windows may put Siftwing in that app's private copy of AppData. The Start Menu shortcuts will then not find it.

The installer puts Siftwing in `%LOCALAPPDATA%\Siftwing`. It adds three shortcuts to the Start Menu, in a **Siftwing** folder:

| Shortcut | What it does |
|---|---|
| **Siftwing** | Starts Siftwing and opens it in your web browser, already connected. |
| **Stop Siftwing** | Stops Siftwing. |
| **Uninstall Siftwing** | Removes the program. Your saved sources, settings and logs stay. |

The installer does not start Siftwing, add it to Windows startup, or change your PATH.

## 3. Start, stop and connect

**To start:** open the Start Menu and click **Siftwing**. Your browser opens Siftwing at `http://127.0.0.1:4310`. The top bar shows a green dot and **Connected**.

**To stop:** click **Stop Siftwing** in the Start Menu. Jobs that are running stop too. Siftwing does not restart them by itself.

**The top bar** is always visible. It shows:

- the connection: a green dot means connected, a red dot means not connected;
- what is running now, with a link to each running job;
- the latest error, in plain words.

**If Siftwing does not connect by itself:**

1. Go to **Settings**, then **Connection**.
2. Paste the access key into **Access key**. The key is in the file `api-token` in your Siftwing data folder (`%LOCALAPPDATA%\Siftwing\data\api-token` for an installed copy).
3. Press **Connect**.

Keep the access key private. Anyone with the key can use your Siftwing.

## 4. Choose an answer model

Siftwing needs a model to write answers. You choose it once; Siftwing restores the saved route when you reopen the same browser. The separate OAuth gateway at `http://127.0.0.1:8317/v1`, model alias `codex-oauth-gpt-6.1-sol` (the provider reported `gpt-6.1-sol`), has installed first-user acceptance. Exact DeepSeek1017 at LOW, native Claude, pinned native Codex and one explicit LM Studio instance also have installed dev34 assessed-answer and exact citation-resolution evidence, with profile-specific details in section 24. Gemini setup is deferred by the owner; API-key routes are also explicitly deferred and remain unqualified. A populated model list or successful short model test is not complete answer qualification.

Current source development has additionally demonstrated real assessed answers through native Claude `claude-sonnet-5-5` and Ollama `deepseek-v4.1-flash:1017-cloud`. The latter is remote cloud inference reached through your local Ollama server, not a locally resident model. Its native catalog advertises a1M context window; the actual inference context is not reported. Siftwing requests LOW reasoning and records the returned model separately (`deepseek-v4.1-flash:1017`). When no output limit is supplied, only this exact reasoning model receives a16,384-token default, covering thinking and answer together; explicit limits are preserved. Its maximum request is32,768, while other routes retain8,192. These integrations are bundled; the recorded evidence does not qualify other Ollama tags or providers.

1. Go to **Settings**, then **Answer model**.
2. **1. Choose a connection.** Pick a connection from the list. If the list is empty, open **Add a connection**, fill in the form, and press **Add connection**.
3. **2. Choose the model.** Press **Check available models**, then pick a model.
4. **3. Save it.** Press **Use this model for answers**.

The Ask screen now shows the model name next to **Answer model**.

**Kinds of connection:**

| Provider in the list | Notes |
|---|---|
| Ollama | Local models must already be loaded. Installed dev34 has an assessed cited answer through exact `deepseek-v4.1-flash:1017-cloud` at LOW; that tag uses remote cloud inference through the local server. Other tags are not qualified by this result. |
| OpenAI-compatible gateway | A gateway on this computer or your network that speaks the OpenAI API. Needs the name of a key (see below). |
| LM Studio | Current source has an assessed cited answer through native0.4.21 and the already-downloaded halo/qwen3.8-27b-q4km model, explicit16,384-token resident instance. Cancellation and missing-credential/model gates pass; the same explicit profile now also has installed dev34 assessed-answer/citation-resolution evidence. Other local models remain unqualified. |
| OpenAI API, Anthropic API, Gemini API | Hosted services. The provider bills you. Not yet tested. |
| Claude subscription app | Installed dev34 has a real assessed cited answer; unchanged native failure/cancellation checks are reused. Requires the separately installed native CLI and its account sign-in; qualification uses the recorded native provider checks and packaged-source identity; not every route was rerun from the installed console. |
| Codex subscription app | Current source supports the qualified native CLI `0.162.0-alpha.2`, exact `gpt-6.1-sol` at medium, using ChatGPT account sign-in. Each invocation verifies an empty tool roster. Installed dev34 has a real assessed cited answer with resolved citations. Unchanged cancellation and missing-login checks are reused; qualification uses the recorded native provider checks and packaged-source identity; not every route was rerun from the installed console. The provider-returned model ID is not exposed by this CLI and remains unknown. |
| Gemini subscription app | Setup deferred by the owner. The production capability gate remains closed; native OAuth and a real cited answer have not been demonstrated. |

**Keys.** Siftwing never asks for a key itself. In **Name of the key on this computer**, type the name of an environment variable, for example `OPENAI_API_KEY`. The key must be in an environment variable called `SIFTWING_SECRET_` followed by that name, for example `SIFTWING_SECRET_OPENAI_API_KEY`, when Siftwing starts.

**Strict check or reference check.** How strictly Siftwing checks an answer depends on the model route. See [Read the answer](#6-read-the-answer) and [Answer models and checks](#24-answer-models-and-checks).

The other parts of this page:

- **What the provider reported** shows the raw model list.
- **Test the model** sends one short message. Your provider may charge for it.
- **Usage records** lists every model call with its tokens.
- **Look up an earlier saved model by its ID** finds a saved model route.

## 5. Ask a question

![The Ask screen](../site/assets/screens/ask.png)

1. Click **Ask** in the left menu.
2. Type your question in **What do you want to find out?**
3. Optional: in **Start from these links**, add web addresses, one per line. Siftwing reads these first.
4. Optional: in **The answer must cover**, list points the answer must address, one per line.
5. Choose **How hard to look**: **Quick**, **Normal** or **Thorough**.
6. Press **Find the answer**.

Siftwing opens the Answer screen and shows finding sources, reading PDFs, writing, checking the answer and finishing as they happen. You can leave the page. The job keeps running, and the top bar shows it.

**How hard to look** sets these limits. Each number is the most Siftwing will do, not a target.

| Limit | Quick | Normal | Thorough |
|---|---|---|---|
| Searches | 2 | 4 | 8 |
| Pages to open | 4 | 8 | 16 |
| PDFs to read | 1 | 2 | 4 |
| Pages per PDF | 2 | 3 | 10 |
| Generation tokens, other models | 600 | 800 | 1200 |
| Whole job | 2 minutes | 3 minutes | 5 minutes |
| Finding sources | 40 seconds | 60 seconds | 120 seconds |
| Reading PDFs | 60 seconds | 90 seconds | 150 seconds |
| Writing answer | 45 seconds | 45 seconds | 45 seconds |
| Largest download | 20,000,000 bytes | 20,000,000 bytes | 20,000,000 bytes |

To change one limit, open **Advanced limits**. The note under the choices then says "Custom limits."

For the exact Ollama model `deepseek-v4.1-flash:1017-cloud`, each preset leaves **Generation token limit** blank so the server uses its16,384-token default for reasoning plus answer. Other models keep the preset limits above. Entering a number sets an explicit cap; changing or restoring the model does not replace a cap you edited. The existing cited-draft screen also accepts a blank limit for the server default. A token allowance is a ceiling, not a requested answer length.

These are ceilings within the whole-job deadline, not additive time allowances. PDF reading shares a cutoff that reserves time for both writing and checking the answer: at Normal limits, up to90 seconds is reserved for those two required stages. A slow PDF may therefore stop earlier with a visible omission, while retained web passages can still support an assessed answer. Multiple PDFs share the reading window.

If native layout, table or OCR processing times out after embedded PDF text has been read, Siftwing keeps the completed text-layer passages and their page citations as a partial result. It explicitly reports `DOCUMENT_ENRICHMENT_TIMEOUT`; unfinished OCR and tables are not supplied as evidence. Cancellation still cancels the job rather than accepting that partial result.

When source acquisition reaches its own deadline after retaining usable passages, Ask can still write and assess an answer from those passages within the unchanged whole-job limit. **Write answer** also accepts that settled partial research. The result reports `RESEARCH_DEADLINE_PARTIAL` and preserves the research timeout; this does not mean discovery was complete. Cancelled, paused, interrupted and failed research cannot use this exception.

**Other choices on the Ask screen:**

- **Use sources from: My saved collection — local search.** Choose a Library collection. Bundled XERJ searches its retained web text and eligible PDF page passages on loopback, without outside rerankers or new web acquisition. It starts on demand and stops with Siftwing. A saved-collection question requests a120-second PDF ceiling, further bounded by the shared reading window; Normal leaves up to90 seconds for a cold reader and reserves the rest of the three-minute total for writing and checking. Automatically admitted OCR is labelled machine-read, not human-reviewed; uncertain text remains ineligible. Rebuilding the index does not change evidence, hashes or citation offsets.
- **Read scanned pages too.** Siftwing also reads pages that are pictures of text. This is slow, about 15 seconds per page on a normal computer. Text from scanned pages is kept out of answers until a person checks it in **Tools, Check scanned text**.
- **Only collect sources. Do not write an answer.** The button changes to **Collect sources**. Siftwing finds and saves sources but does not call a model. You then see the [Collected sources](#7-collected-sources) screen.
- **Advanced limits** also has **Pages that need a browser to show** (up to 4 addresses that Siftwing opens in a real browser) and **Use a different model for this job**.
- **Recent questions** lists your last questions. Click one to open its answer.

## 6. Read the answer

The Answer screen shows one question job.

**At the top:**

- **Question** chooses which question to show. **Show** opens it, **Refresh list** reloads the list, **Cancel** stops a running job.
- A status label with the time asked and how long it took. The labels are **Waiting**, **Working**, **Paused**, **Done**, **Done, with gaps**, **Needs attention**, **Cancelled**, **Failed** and **Failed: took too long**.
- Four step boxes: **Find sources**, **Read PDFs**, **Write the answer**, **Done**. A running step shows what it is doing and a clock.

**The answer.** Each sentence ends with a number. Next to the number you see the page and how the text was read: **text layer** (text stored in the PDF), **checked scanned text** for an accepted manual review, or **MACHINE-READ · NOT HUMAN-REVIEWED** for automatically admitted OCR.

**Press a number** to open the source. The window shows the file name, the page, and the passage, with the cited line marked in yellow.

![A citation opened on its PDF page](../site/assets/screens/quote.png)

**Which check ran.** The note under the answer tells you how strictly it was checked:

- **Strict check:** every sentence has a verbatim retained quote, matching facts and names. Ordinary Ask and the research-page **Write answer** then assess draft claims against their retained passages through the same saved model route. Only admitted claims appear; withheld claims include their reasons. This additional model judgement is not certified truth. See [Answer models and checks](#24-answer-models-and-checks).
- **Reference check:** "Siftwing checked that each cited passage exists. It did not check each sentence against a word-for-word quote." The model cited real saved passages, but Siftwing did not compare each sentence with a quote. Read the cited passages before you rely on the answer.

In both cases, Siftwing does not prove that a sentence is true. It shows you the source so you can check it.

**Left out of the answer** lists sentences that failed the strict check, with the reason. With a reference check, this box says "Not available."

**What Siftwing could not do** lists the gaps, in plain words:

| Message | Meaning |
|---|---|
| A PDF was only partly read, because of the page limit. | Some pages were skipped, failed or uncertain. Raise **Pages per PDF** to read more. |
| Scanned pages were not read, because "Read scanned pages too" was off. | The PDF has pages that are pictures. Turn on **Read scanned pages too**. |
| No quote in the sources could support an answer. | The sources did not contain what the question asked. |
| The answer model could not write an answer. | The model call failed. Check the latest error in the top bar. |

Other gaps appear in plain lower-case words, for example "research incomplete" or "document budget omitted".

**Sources** lists every saved source with its address, type, when it was saved, and how much text was kept. **Read** opens the saved text. For a PDF, **Read this PDF** reads it again, with or without **Read scanned pages too**.

**Export Markdown** and **Export JSON** save the answer with its citations. Exports use the saved copy and work offline.

**Details for checking the work** shows the full job record, including the model receipt.

## 7. Collected sources

You see this screen when you press **Collect sources**, or when you open a "Sources only" job from History.

- **Research** chooses the job. **Pause**, **Resume** and **Cancel** control a running job.
- **Write an answer from these sources** writes and assesses an answer later, with your saved answer model. Under **Read PDFs to use (up to four)**, tick PDFs that were already read. Press **Write answer**. Progress includes checking claims against retained passages. Citation buttons open highlighted quotes; the JSON export contains the assessed answer and withheld reasons. Cancel also cancels the assessment child. Refreshing the research page makes no new model call. Older drafts without an assessment cached in this tab are labelled unassessed and hidden; explicitly start a new answer to assess them.
- **Sources** lists what was found. **Export research JSON** and **Export research Markdown** save the list.
- **Save these sources to the Library as** saves them as a named collection. Press **Save sources**.

## 8. History

![The History screen](../site/assets/screens/history.png)

History lists everything Siftwing has done on this computer, newest first: questions, source collections, PDF readings, cited answers and drafts, browser pages and Actor runs.

- **Search history** filters by words.
- **Kind** shows only one kind of job.
- **Show job IDs** shows the ID of each job. You need IDs for the API and some Tools.

Click any row to open its result.

## 9. Library

The Library holds every source Siftwing has saved, with the original file and its text.

- **Collections.** Choose a collection, then **Show**, **Pin or unpin**, **Export Markdown** or **Export JSON**.
- **Search saved text.** Type words, then **Search this collection** or **Search all saved sources**. This search works offline.
- **Add sources.**
  - **Search the web.** Type in **Search for**, choose **Kind of search** (**General web sources** or **Look up an organization or person**), and press **Search**.
  - **Save a page from its address.** Type the **Web address** and press **Save page**. For pages that need a browser, use **Tools, Open a page in a browser**.
- **Pull data out of a saved source** (closed by default). Choose **What to pull out**: **Plain text**, **Page details (title, date, author)**, **Tables**, **Structured data in the page** or **Fill in my form**. For **Fill in my form**, paste a JSON schema. You can let the answer model fill missing fields; your provider may charge. Press **Pull data out**.
- **Open a saved passage by its ID** (closed by default). Type a passage ID, then **Open passage** and **Next passage**.

## 10. Tools

Tools has ten parts. Use the buttons at the top of the Tools page to switch.

| Tool | What it is for |
|---|---|
| **Read a PDF** | Read one saved PDF. Choose the PDF by its passage ID, or press **Use the source I opened last**. Set **Most pages** and **Time limit, seconds**, then press **Read PDF**. |
| **Check scanned text** | Optionally review text read from scanned pages. Open a page, select the text, compare it with the page picture, choose a **Decision**, and press **Save decision**. An exact accepted span can support answers; uncertain or rejected decisions override automatic admission. |
| **Stronger reading** | Read up to 4 hard pages again with a stronger reading engine on another server. Set up engines first in **Settings, Reading engines**. Press **Read pages again**. |
| **Write a cited draft** | Write a longer cited draft from earlier research, with up to 4 PDFs and 4 stronger readings. Press **Write draft**. |
| **Check claims** | Check each claim of a draft against its passages. This makes one model call. **Read checked answer** shows the result without a new call. |
| **Open a page in a browser** | Open a page that needs a real browser to show its content. Press **Check browser setup** first if the browser is not ready. |
| **Actors** | Add and run Actors: small programs that collect data. An Actor runs local code with your user rights; it is not a sandbox. Only add Actors you trust. |
| **Tasks and schedules** | Save Actor settings as a task, run it now, or repeat it on a schedule (cron format, with a time zone). |
| **Webhooks** | Send a message to an address when a run finishes. **See deliveries** shows what was sent. |
| **Actor runs** | See every Actor run. **Data**, **Records** and **Logs** show its results. **Stop run** stops it. |

Most tools also list earlier jobs, with **Show**, **Refresh list** and **Cancel**.

The current source candidate includes `website-monitor.mjs` in the trusted Actor folder. In **Actors**, enter that program file and add it. Use input such as `{"url":"https://example.org/","monitorKey":"my-source","maxPages":5,"maxDepth":1,"expectedIntervalSecs":3600}` and a time limit of75 seconds or more. Save it as a Task to repeat it with the existing schedule controls. The first run saves a baseline; later runs report changed or unchanged text with before/after evidence IDs and a readable diff in **Actor runs → Records**. **Data** lists each acquired page. A failed or partial page preserves its earlier baseline, and missed observation intervals are reported. Set expectedIntervalSecs to your intended schedule interval. Collection respects robots and source protections; page, depth, byte and time limits remain visible. This release adds `strategy`: `bfs` (default), `dfs`, `sitemap`, `auto`, `map` or `urls`. Explicit-URL mode additionally accepts a `urls` array, restricted to the seed origin. Sitemap modes reuse Wigolo parsing and last-modified ordering, including sitemap indexes. `map` returns `discoveredUrls`; leads are not acquired evidence until fetched. Discovery has at most four sitemap/robots reads, shares the collection deadline and20MB byte cap, and reports failed/truncated discovery. Every mode retains the existing page/depth bounds and source protections.

**Find related sources.** Add an Actor with program `related-sources.mjs`. Input accepts `url`, `evidenceId` or `concept`, for example `{"concept":"Node.js command line options","maxSearches":3,"maxFetches":3,"maxResults":5}`. Use a time limit of75 seconds or more. Data lists related retained sources and discovery leads; Records shows searches, limits and omissions. A candidate-only result has no retained evidence and cannot support an answer. Set `includeWeb:false` to search retained evidence only, optionally within `collectionId`. The source Actor combines Wigolo's lexical/web expansion with XERJ's local MiniLM semantic ranking. Retained-only semantic recall examines the latest100 eligible non-PDF records within the selected collection, or across saved evidence if no collection is supplied. Ranking searches the retained text in overlapping1200-character chunks (up to512 model tokens per chunk), with an explicit10000-chunk request limit; it does not verify a claim or establish that the best sources were found. No model download or external inference occurs at runtime; the answer model is unchanged.

The bundled Actor also supports `{"url":"https://nodejs.org/api/documentation.html","mode":"crawl-rank","maxResults":5,"maxFetches":3}` on the same Actor. This follows one hop of same-origin links from a URL or retained `evidenceId`, without a search-engine call. Successfully retained text pages are ranked by the same local MiniLM backend. Unretained candidates remain after scored pages without a semantic score. If local embedding fails, source link order remains and `EMBEDDING_UNAVAILABLE` is explicit; those fallback scores are positions, not semantic similarity. Only successfully retained pages can support answers. `maxFetches` limits linked-page fetches; a URL seed requires one separate fetch. `includeWeb:false` refuses this network mode. This Actor is bundled in dev30; installed retained-only semantic ranking has passed. Installed crawl acquisition and lexical fallback evidence is recorded in the capability map; the Actor runtime-isolation correction is identified separately.

**Find sources and extract fields in one run.** The source-tree program `research-extract.mjs` uses Wigolo's actual planner and Siftwing's existing search and grounded extraction operations. Add it as an Actor through the same Tools screen and allow at least150 seconds for its default120-second budget. Input requires `question` and an object JSON `schema`; optional `urls` supplies starting pages. For example: `{"question":"Find the birth date listed in the author biography.","urls":["https://quotes.toscrape.com/author/Albert-Einstein/"],"schema":{"type":"object","properties":{"born_date":{"type":"string"}},"required":["born_date"]},"maxSearches":0,"maxPages":1}`. Without `routeId`, planning and extraction are deterministic. Supplying an existing frozen `routeId` enables one model planning request and permits model completion of missing fields through that same route, with no repair attempt; provider usage may apply. Set `modelPlanning:false` to skip the planning model call while allowing field completion. No model is automatically selected or loaded.

Data contains separate source records, requested fields, validation results and exact retained-text locators. Values from different sources are not silently merged. Missing fields remain missing, and an empty result explains why; it never substitutes a free-text answer for the schema. Exact value presence is not semantic certification. Records includes the plan, receipt IDs, budgets and omissions. Defaults are three searches and three source pages. With a custom Siftwing port, set `serviceUrl`, for example `http://127.0.0.1:4311`; only loopback HTTP is accepted. Never put credentials in Actor input. This program is bundled in installed dev30; actual model planning and grounded extraction passed installed acceptance.

## 11. Settings

Settings has five parts:

- **Answer model.** See [Choose an answer model](#4-choose-an-answer-model).
- **Reading engines.** Add a stronger reading engine (Paddle or Chandra) that runs on another server. Adding one does not test it, load a model or accept its license. **Record an attempt** saves the result of an engine test run.
- **Connection.** The access key, **Connect**, and **Refresh everything**.
- **Programs and agents.** The addresses that other programs use: Web API (`/v1`), MCP streaming (`/mcp/stream`) and MCP single call (`/mcp/stateless`).
- **Appearance.** **Same as Windows**, **Light** or **Dark**. Siftwing follows your Windows setting unless you pick Light or Dark. The choice is saved in this browser only.

![The Answer screen in the dark look](../site/assets/screens/answer-dark.png)

## 12. Upgrade, roll back and uninstall

**Upgrade to a newer single-file installer:**

1. Click **Stop Siftwing** in the Start Menu. An upgrade does not run while Siftwing runs.
2. Open the newer `Siftwing-Setup-<version>.exe` from File Explorer. Setup detects the existing installation and upgrades it.
3. Start Siftwing from the Start Menu.

Your data and settings stay, including a gateway key file set at install. Siftwing keeps the new version and the one before it. Developer kit upgrades and initial gateway-key configuration use the existing `Manage-Siftwing.ps1` options described in section 27; the single-file installer does not sign you into a gateway or create its credentials.

For a development checkout that depends on an older installed release, explicitly retain that version before upgrading. In the real installation root, `retained-releases.json` accepts `{"owner":"siftwing","schemaVersion":1,"versions":["0.1.0-dev.16"]}`. Listed versions survive upgrade cleanup and uninstall so existing development junctions keep working. Ordinary installations need no retention file. Invalid declarations stop the operation before activation or deactivation; retained versions do not become the active application or change rollback selection.

**Roll back to the version before:** stop Siftwing, open Windows PowerShell and run the installed lifecycle helper:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "$env:LOCALAPPDATA\Siftwing\installer\Manage-Siftwing.ps1" -Mode rollback -InstallRoot "$env:LOCALAPPDATA\Siftwing" -Offline
```

Then reopen Siftwing from the Start Menu. A rollback changes application code; it preserves retained research and settings.

**Uninstall:** click **Uninstall Siftwing** in the Start Menu. This removes the program files and the shortcuts. It keeps your data folder, `config.json`, logs and receipts, so a later install finds your sources again. To remove everything, delete `%LOCALAPPDATA%\Siftwing` and `%LOCALAPPDATA%\SiftwingBootstrap` after the uninstall.

Explicitly retained development releases are an exception to program-file removal. Keep them while a source checkout still uses them; deleting the installation root would also delete those dependencies.

## 13. Troubleshooting

| You see | What to do |
|---|---|
| **Not connected: the access key is missing. Start Siftwing from the Start Menu.** | Start Siftwing from the **Siftwing** shortcut, or paste the key in **Settings, Connection**. |
| **Not connected: the access key does not match. Close this tab and start Siftwing from the Start Menu again.** | Close the tab and start Siftwing from the Start Menu again. |
| **Siftwing is not running. Start it from the Start Menu.** | Click **Siftwing** in the Start Menu. |
| **Choose an answer model first.** | Go to **Settings, Answer model** and save a model. |
| The **Connection** list in Settings is empty | Press **Refresh list**. If it stays empty, add a connection. |
| A PDF takes a long time | Scanned-page reading takes about 15 seconds per page. Lower **Pages per PDF**, or turn off **Read scanned pages too**. |
| **This quote no longer matches its page** | The saved page changed after the answer was written. Read the PDF again and ask again. |
| Install says `ALREADY_INSTALLED` | Use the upgrade command. |
| Upgrade says `INSTALL_SERVICE_RUNNING` | Click **Stop Siftwing**, then try again. |
| Upgrade says `RELEASE_EXISTS` | This version is already installed. Use a kit with a newer version. |

More installer messages are in [Windows installer internals](#27-windows-installer-internals).

## 14. Words used in Siftwing

| Word | Meaning |
|---|---|
| **Source** | A web page or PDF that Siftwing saved, with its original file and text. |
| **Passage** | A part of a source's text. Citations point to passages. |
| **Citation** | The number after a sentence. It opens the passage that supports the sentence. |
| **Text layer** | Text stored inside a PDF. Reading it is fast and exact. |
| **Scanned page** | A page that is a picture of text. Reading it (OCR) is slower and can make mistakes. |
| **Gap** | Something Siftwing could not do in a job, for example a page it did not read. |
| **Answer model** | The model that writes answers. You choose it in Settings. |
| **Route** | A saved answer model: the connection, the exact model and its settings. Forms call its ID the **Saved model ID**. |
| **Model name** | The name the provider uses for a model, for example `gpt-6.1-sol`. Forms that need it say **Exact model name**. |
| **Collection** | A named group of saved sources in the Library. |
| **Actor** | A small program that collects data, run by Siftwing. |
| **Job** | One piece of work: a question, a PDF reading, an Actor run. Every job has an ID. |

---

# Part 2: Technical reference

## 15. Architecture

Siftwing is one Node.js service that listens on `127.0.0.1`. The web screen, the CLI, MCP clients and the Python SDK all call it over HTTP. There is one job store and one evidence store.

```mermaid
flowchart TB
  subgraph Clients
    UI["Web screen<br/>apps/console.html"]
    CLI["CLI<br/>apps/cli.mjs"]
    MCPs["MCP stdio proxy<br/>apps/mcp.mjs"]
    PY["Python SDK<br/>sdks/python"]
    MCPh["MCP HTTP client"]
  end
  subgraph Service["Service: apps/server.mjs (127.0.0.1:4310, access key)"]
    OPS["Operation registry<br/>apps/operations.mjs<br/>109 operations"]
    MCPA["MCP adapter<br/>apps/mcp-adapter.mjs"]
  end
  UI -->|POST /v1/tools/name| OPS
  CLI -->|POST /v1/tools/name| OPS
  PY -->|POST /v1/tools/name| OPS
  MCPs -->|POST /v1/tools/name| OPS
  MCPh -->|/mcp/stream, /mcp/stateless| MCPA --> OPS
  OPS --> Q["questions<br/>Ask orchestrator"]
  OPS --> R["research<br/>bounded research runs"]
  OPS --> D["documents<br/>PDF reading"]
  OPS --> S["synthesis<br/>cited answers, claim checks"]
  OPS --> B["broker<br/>model routes"]
  OPS --> BR["browser<br/>managed renderer"]
  OPS --> P["platform<br/>runs, Actors, schedules, webhooks"]
  Q --> R & D & S
  R --> DI["discovery<br/>search, fetch, robots"]
  DI --> X["extraction<br/>HTML, schema"]
  DI --> E["evidence<br/>saved originals, FTS5"]
  D --> PYW["worker.py<br/>pypdf, Docling, RapidOCR"]
  S --> B
  B --> M["Model provider<br/>local server, gateway, hosted API, CLI app"]
  P --> DB[("platform.sqlite")]
  E --> EDB[("evidence.sqlite + blobs")]
  DI --> DDB[("discovery.sqlite")]
```

**Packages** (`packages/`):

| Package | Purpose |
|---|---|
| `platform` | Durable store (`platform.sqlite`, one `entities` table of JSON rows), Actor runtime, schedules, webhooks and deliveries. |
| `questions` | The Ask orchestrator. Runs research, then document jobs, then synthesis, and records gaps. |
| `research` | Bounded research runs: planning, requirements, passage selection and records routing. |
| `discovery` | Reused Wigolo search coordinator and engine adapters, guarded Wagalo HTTP acquisition, robots and sitemaps, ranking and caches. Automatic engine fan-out is bounded; challenges and acquisition failures remain visible. |
| `extraction` | HTML and Markdown extraction (Readability, JSON-LD, tables) and schema-guided extraction. |
| `evidence` | Saved sources: immutable original bytes, metadata, FTS5 full-text search, collections, signed cursors. |
| `documents` | PDF reading through a Python worker, document jobs, reviews, and optional stronger OCR over HTTP. |
| `synthesis` | Cited answers and drafts, the strict admission rules (named "M4" in the code), and claim-support assessment. |
| `broker` | Model connections, route freezing, generation and invocation receipts. |
| `subscriptions` | Claude and Gemini subscription-app adapters. |
| `browser` | A managed Playwright-core browser in a child process, with guarded network access. |
| `hardware` | Hardware probe, profiles and the per-resource scheduler. |
| `config` | Reads the optional `siftwing.toml`. |
| `diagnostics` | The `doctor` report and status projection. |
| `installer` | The Windows installer, lifecycle and kit builder. |
| `integrations` | Registration helper for one external MCP host. |

**Reuse.** Siftwing reuses selected code from Wagalo, Wigolo and Crawlee Cloud, plus small parts of RapidOCR and Docling. Every reused file is listed with its origin and license in [third-party/imports.json](../third-party/imports.json).

## 16. Run from source

Requirements: Node **24.21 or later within Node 24**, npm and Git, on Windows or Linux. PDF reading also needs the Python document environment (see [PDF reading](#26-pdf-reading)).

```bash
git clone https://github.com/scottconverse/siftwing.git
cd siftwing
npm ci
npm start
```

Open `http://127.0.0.1:4310`. The service creates `.siftwing/api-token` on first start. Paste its value into **Settings, Connection** and press **Connect**.

| Script | What it does |
|---|---|
| `npm start` | Starts the service. |
| `npm test` | Runs the main test suite. |
| `npm run check` | Runs repository checks. |
| `npm run cli -- <command>` | Runs the CLI. |
| `npm run mcp` | Starts the stdio MCP proxy. The service must be running. |
| `npm run docs:operations` | Writes [the operation reference](reference/OPERATIONS.md) from the code. |
| `npm run site:preview` | Serves the landing page in `site/` at `http://127.0.0.1:4321`. |
| `npm run quality:retained` | Runs the offline retained-quality measurement. |

## 17. Configuration

**Environment variables:**

| Variable | Default | Meaning |
|---|---|---|
| `SIFTWING_DATA_DIR` | `.siftwing` in the working folder | Data folder. |
| `SIFTWING_PORT` | `4310` | Service port. |
| `SIFTWING_TOKEN` | the `api-token` file | Access key for the service, CLI and MCP. At least 24 characters. |
| `SIFTWING_URL` | `http://127.0.0.1:4310` | Service address for the CLI and the stdio MCP proxy. Must be HTTP loopback. |
| `SIFTWING_CONFIG` | `<data>/siftwing.toml` | Policy file path. If you set this, the file must exist. |
| `SIFTWING_ACTOR_ROOT` | `fixtures/actors` | The only folder that registered Actors may run from. |
| `SIFTWING_BROWSER_EXECUTABLE` | none | Browser for **Open a page in a browser**. |
| `SIFTWING_SECRET_<name>` | none | A key for a connection whose key name is `<name>`. Only the name is stored. |
| `SIFTWING_DOCUMENT_PYTHON` | `work/documents-venv/Scripts/python.exe` | Python for the PDF worker. |
| `SIFTWING_DOCUMENT_ARTIFACTS` | `work/documents-artifacts/models` | OCR model files. |
| `SIFTWING_DOCUMENT_THREADS` | `8` | PDF worker threads. |
| `SIFTWING_DOCUMENT_MIN_FREE_GB` | `6` | Free disk space that PDF work keeps free. |

**Policy file.** The optional `siftwing.toml` (at most 64 KiB) sets `[hardware]` overrides and `[discovery]` options (`disabled_engines`, `engine_order`). Siftwing reads it at start and never writes it. The `config_read` operation shows the result.

## 18. Data folder

| Path | Contents |
|---|---|
| `api-token` | The access key: 64 hex characters, created on first start, never overwritten. |
| `siftwing.toml` | Optional policy file. |
| `platform.sqlite` | Jobs, Actors, tasks, schedules, webhooks, model connections, routes and receipts. |
| `runs/<runId>/` | Each job's input and output (`INPUT.json`, `OUTPUT.json`), datasets and records. |
| `evidence/evidence.sqlite`, `evidence/blobs/` | Saved sources: metadata, full-text index, collections and original bytes. |
| `discovery/discovery.sqlite` | Search and fetch caches. |
| `documents/<D-id>/` | Each PDF job: the PDF, page pictures, results and model-call log. |

At start, jobs left **Running** by a stop are marked failed with "Service interrupted; rerun explicitly." Siftwing never replays them by itself.

An installed copy keeps its data in `%LOCALAPPDATA%\Siftwing\data`.

## 19. Security model

- The service listens only on `127.0.0.1` or `::1`. Other addresses are refused.
- Every API and MCP call needs `Authorization: Bearer <access key>`. The key is compared in constant time. The service never reads it from a URL. The Start Menu shortcut passes it to the web screen in the address fragment (`#token=...`), which the browser does not send to the server; the web screen reads it once and removes it from the address.
- The `Host` header must be a loopback name, and a browser `Origin` must match it. Web pages from other sites cannot call Siftwing.
- The console pages send a strict Content Security Policy: scripts only from Siftwing itself, no framing.
- Request bodies are limited to 1 MiB.
- Model keys are read from environment variables. Siftwing stores only the variable name.
- Actors run local code with your user rights. They are not sandboxed. Only files under `SIFTWING_ACTOR_ROOT` can be registered.
- Web fetches pass through URL guards that block private network addresses.

## 20. HTTP API

Base address: `http://127.0.0.1:4310`. All routes except the console files need the access key. Responses are JSON: `{"data": ...}` on success, `{"error": "...", "code": "..."}` on failure.

| Method and path | What it does |
|---|---|
| `GET /health` | Version, protocol and the list of operation names. |
| `GET /v1/tools` | Every operation with its description and JSON schema. |
| `POST /v1/tools/<name>` | Runs one operation. The body is its JSON arguments. |
| `GET /v1/actors`, `POST /v1/actors` | List or add Actors. |
| `GET /v1/tasks`, `POST /v1/tasks` | List or save tasks. |
| `POST /v1/actors/<id>/runs`, `POST /v1/tasks/<id>/runs` | Start a run (202). |
| `GET /v1/runs`, `GET /v1/runs/<id>` | List runs, or read one. |
| `GET /v1/runs/<id>/dataset`, `/records`, `/logs` | A run's results. |
| `POST /v1/runs/<id>/abort` | Stop a run. |
| `GET /v1/schedules`, `POST /v1/schedules`, `PATCH /v1/schedules/<id>` | Schedules. |
| `GET /v1/webhooks`, `POST /v1/webhooks`, `GET /v1/webhook-deliveries` | Webhooks. |
| `/mcp/stream`, `/mcp/stateless` | MCP over HTTP. See [MCP](#21-mcp). |

Example:

```bash
curl -s http://127.0.0.1:4310/v1/tools/web_search \
  -H "Authorization: Bearer $SIFTWING_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"query":"Longmont council minutes"}'
```

Errors: unknown routes and operations return 404. Invalid arguments and most operation failures return 400 with a `code`. A missing key returns 401. A wrong `Host` or `Origin` returns 403. The full list of operations and arguments is in [the operation reference](reference/OPERATIONS.md).

## 21. MCP

Siftwing exposes all 109 operations as MCP tools.

**Over HTTP**, inside the service:

- `/mcp/stream`: stateful Streamable HTTP. Start with an `initialize` request. Up to 64 sessions; idle sessions close after 30 minutes.
- `/mcp/stateless`: one call per request, no session.

Both need the access key.

**Over stdio:** `npm run mcp` (or `node apps/mcp.mjs`) starts a small proxy that forwards each call to the running service. It reads `SIFTWING_URL` and `SIFTWING_TOKEN` or the token file. It creates no second job store.

**Tool names.** Each tool is `siftwing_<operation>`, for example `siftwing_config_read`. Six have shorter names:

| MCP tool | Operation |
|---|---|
| `siftwing_ask` | `ask_create` |
| `siftwing_search` | `web_search` |
| `siftwing_extract` | `document_extract` |
| `siftwing_research` | `research_create` |
| `siftwing_job_status` | `run_get` |
| `siftwing_cancel` | `run_abort` |

Tools that run code or cost money (for example `actor_create`, `model_generate`, `model_load`) are exposed too. Give an agent access only if you trust it with them.

## 22. CLI

```bash
npm run cli -- <command> '<JSON arguments>'
```

An installed copy has the same CLI: `%LOCALAPPDATA%\Siftwing\bin\siftwing.ps1 <command> '<JSON>'`.

| Command | Operation |
|---|---|
| `ask` | `ask_create` |
| `search` | `web_search` |
| `research` | `research_create` |
| `extract` | `document_extract` |
| `ocr` | `document_create` |
| `jobs` | `run_get` with `runId`, otherwise `runs_list` |
| `cancel` | `run_abort` |
| `export` | `research_export` with `runId`, or `collection_export` with `collectionId` |
| `models` | `model_inventory` with `connectionId`, otherwise `model_connections_list` |
| `doctor` | `doctor`; add `--profile generic`, `strix-halo-128` or `nvidia-16gb` |
| `serve` | Starts the service. |
| `mcp` | Starts the stdio MCP proxy. |
| `version` | Prints the version. Needs no service. |
| `help` | Prints usage. |

Any operation name also works as a command, for example `npm run cli -- ask_get '{"runId":"..."}'`. Output is the JSON response. Errors go to standard error with exit code 1. More examples are in [CLI.md](CLI.md).

## 23. Python SDK

The SDK has no dependencies. It calls a running service.

```bash
python -m pip install ./sdks/python
```

```python
from siftwing import Client

with Client() as client:                 # reads SIFTWING_BASE_URL and SIFTWING_TOKEN or SIFTWING_TOKEN_FILE
    print(client.health())
    job = client.research(
        "What action did the council take?",
        requirements=["Recorded vote and official disposition"],
        max_searches=2, max_fetches=4, deadline_ms=30000,
    )
    print(client.job_status(job["id"]))
    packet = client.result(job["id"])
    answer = client.call("ask_get", {"runId": "..."})   # any operation
```

Helpers: `search`, `fetch`, `extract`, `research`, `list_jobs`, `job_status`, `cancel`, `pause`, `resume`, `result`, `export`, collections (`create_collection`, `get_collection`, `list_collections`, `add_to_collection`, `pin_collection`, `export_collection`), and evidence (`evidence_page`, `evidence_search`). Errors are `SiftwingAPIError`, `SiftwingConnectionError` and their base `SiftwingError`. Full details are in [the SDK README](../sdks/python/README.md).

## 24. Answer models and checks

**Connection families:**

| Family | Kind | Notes |
|---|---|---|
| `lmstudio`, `ollama` | Local server | The model must already be resident. The route pins the instance, digest and context length. |
| `openai-compatible` | Gateway | Needs a key name (`secretRef`). Uses `/v1/models` and `/v1/chat/completions`. |
| `openai`, `anthropic`, `gemini` | Hosted API | Fixed provider addresses. The provider bills you. |
| `claude-cli`, `gemini-cli` | Subscription app | Needs the app's full path. |
| `codex-cli` | Subscription app | Can be registered but not saved as a route yet. |

**Routes.** "Use this model for answers" freezes a route: the connection, the exact model and its settings. Later calls fail with a clear code (`ROUTE_CHANGED`, `RESIDENT_CHANGED`, `MODEL_ROUTE_MISMATCH`) if the model changes under the route. Siftwing never loads, unloads or swaps a model by itself. Calls to one resource run one at a time.

**Draft checks and final answer assessment.** The synthesis service chooses the draft check from the route. Direct `synthesis_create` remains a draft operation; it does not by itself run the final contextual assessment:

| | Strict check | Reference check |
|---|---|---|
| When | The route is the approved gateway route: family `openai-compatible`, endpoint `http://127.0.0.1:8317`, model `codex-oauth-gpt-6.1-sol`, key name `M4_GATEWAY`. | Every other route. |
| Model output | Claims with a `quote` and a `passageId`. | Claims with `evidenceIds` and `passageIds`. |
| Checks | The quote is an exact substring of the passage. Numbers, dates, times and money in the sentence appear in the quote after normalization. Names appear in the quote, title or question. The whole answer is at most 150 words. | The cited evidence and passages exist and belong together. |
| Failures | Listed as `withheld`, with a reason: `NO_CITATION`, `QUOTE_NOT_FOUND`, `FACTS_NOT_IN_QUOTE`, `NAMES_NOT_IN_CONTEXT`, `ANSWER_WORD_BUDGET`. | Not listed. |
| Claim `support` value | `exact_quote_fact_and_name_checks` | `references_validated_only` |

Ordinary `ask_create` and the console's research-page **Write answer** additionally invoke the existing support assessment and offline admission services. They admit only unchanged draft sentences with validated citations and supported assessment results. Generation and assessment receipts identify the actual model separately. Assessment is limited to 12 draft claims, eight sources, 64 passages and at most 90 seconds within the overall remaining budget. Failures and cancellation do not expose an unassessed draft as an answer. The gateway answer is at most 150 words. Read `ask_result` for the final answer; `synthesis_result` alone is the retained draft. Advanced direct support operations remain available through API, CLI and MCP.

Source and prompt budgets are in `synthesisRequestSchema` in `packages/synthesis/service.ts`. Neither mechanical checks nor model assessment prove truth or complete research coverage. Every result retains `semanticSupportVerified: false` and `certifiedTruth: false`. Withheld claims, model reasons and acquisition omissions remain inspectable.

The gateway route constants are in `packages/synthesis/m4.ts`. If a `synthesis_create` call gives no `routeId`, Siftwing uses this gateway route: it saves the connection and route the first time. `ask_create` and the web screen always send a route. For an installed copy, pass `-GatewayKeyFile <path>` to the installer; the key is read from that file at start and given to the service as `SIFTWING_SECRET_M4_GATEWAY`.

## 25. How Ask works inside

`ask_create` needs an existing route ID (the **Saved model ID**). It makes no model choice.

```mermaid
---
config:
  sequence:
    mirrorActors: false
---
sequenceDiagram
  participant C as Caller (ask_create)
  participant Q as questions
  participant R as research
  participant D as document jobs
  participant S as synthesis
  participant B as broker
  participant P as platform.sqlite
  C->>Q: question, routeId, limits
  Q->>P: save run (kind question, stage research)
  Q-->>C: run ID (the work goes on in the background)
  Q->>R: start research (researchDeadlineMs)
  R-->>Q: packet: evidenceIds, passages, accessGaps
  opt no saved sources
    Q->>P: OUTPUT.json (gaps only), stage finished
  end
  Q->>P: stage documents
  loop each PDF, up to maxDocuments
    Q->>D: read PDF (ocr, maxPages, timeoutSecs)
    D-->>Q: COMPLETE, PARTIAL or FAILED
  end
  Q->>P: stage synthesis
  Q->>S: write answer (researchRunId, routeId, PDFs read)
  S->>B: generate on the frozen route
  B-->>S: text and receipt
  S-->>Q: cited draft or failure
  Q->>S: assess draft claims against retained passages on the same route
  S->>B: bounded support assessment
  B-->>S: assessment and model receipt
  S-->>Q: offline admission: supported claims and withheld reasons
  Q->>P: OUTPUT.json, outcome, stage finished
  C->>Q: ask_get (stage, gaps), then ask_result (answer)
```

**Limits** (`ask_create` arguments):

| Argument | Default | Range |
|---|---|---|
| `maxSearches` | 4 | 1 to 20 |
| `maxFetches` | 8 | 1 to 30 |
| `maxDownloadBytes` | 2,000,000 (the web screen sends 20,000,000) | 1 to 20,000,000 |
| `deadlineMs` | 180,000 | 1,000 to 300,000 |
| `researchDeadlineMs` | 60,000 | 1,000 to 180,000 |
| `maxDocuments` | 2 | 0 to 4 |
| `maxPages` | 3 | 1 to 50 |
| `documentTimeoutSecs` | 90 for web research; 120 for a saved collection when omitted | 1 to 150 |
| `maxTokens` | 800; 16,384 for exact DeepSeek `deepseek-v4.1-flash:1017-cloud` when omitted | 1 to 8,192; exact DeepSeek allows up to 32,768 |
| `synthesisTimeoutMs` | 45,000 | 1 to 45,000 |
| `ocr` | `false` | |

**Outcomes.** A job with any gap ends `PARTIAL`, even when the answer is complete. If research found sources but no passage could support an answer, the job ends `PARTIAL` with `answer: null`. A settled research timeout may still supply retained passages for generation and assessment; its timeout remains visible as a gap. The whole question deadline ends the question as `TIMEDOUT`; cancellation ends it as `CANCELLED`. Neither permits a late answer to replace the terminal result.

**Gap codes:**

| Code | Meaning |
|---|---|
| `RESEARCH_INCOMPLETE` | Research did not finish. |
| `NO_RETAINED_EVIDENCE` | Research saved no sources. |
| `DOCUMENT_BUDGET_OMITTED` | The PDF count or shared reading window was exhausted; this PDF was skipped to preserve time for writing and checking. |
| `DOCUMENT_PARTIAL` | Some pages were skipped, failed or uncertain. |
| `OCR_DISABLED` | `ocr` was off and the PDF has scanned or mixed pages. |
| `DOCUMENT_FAILED` or a child code | A PDF job failed (for example `TIMEOUT`, `MEMORY_PRESSURE`). |
| `SYNTHESIS_FAILED` or a synthesis code | The answer step failed (for example `NO_ELIGIBLE_PASSAGES`, `MALFORMED_MODEL_OUTPUT`). |
| `CHILD_CANCEL_FAILED` | A child job did not stop on cancel. |

## 26. PDF reading

`packages/documents` runs `worker.py` as a child process, one per PDF job. The Python environment is pinned in `packages/documents/requirements-lock.txt` (pypdf, pypdfium2, Docling, RapidOCR on ONNX Runtime, CPU).

- **Text layer** (`embedded`): text stored in the PDF, read with pypdf. It can support answers directly.
- **OCR** (`ocr`): text read from page pictures with Docling and RapidOCR. Human review is optional. Automatic admission requires exact reconstruction from retained OCR cells, native confidence of at least 0.90 for every cell, qualified reading order, and a validated original page image and provenance. Uncertain or conflicting text, missing confidence and ambiguous order are withheld. Accepted automatic text is labelled **MACHINE-READ · NOT HUMAN-REVIEWED**. Confidence is not a guarantee of correctness. **Check scanned text** remains available; a later uncertain or rejected decision overrides automatic admission. Existing exact reviewed spans remain eligible, and eligibility is checked again after generation.
- Each page is `text`, `scanned` or `mixed`, and ends `extracted`, `uncertain`, `failed` or `skipped`.
- Limits: 500 pages and 50 MB per PDF; encrypted PDFs are refused. Pages past `maxPages` are skipped with `PAGE_BUDGET`.
- The direct `document_create` operation reads scanned pages by default. Ask does not, unless `ocr` is true.

**Stronger reading** sends up to 4 pages to a Paddle (PaddleOCR-VL) or Chandra server over HTTP. You set the server up yourself. Its text also needs review before it can support answers.

## 27. Windows installer internals

**Single-file setup.** `Siftwing-Setup-<version>.exe` is an unsigned Inno Setup wrapper around the existing verified archives and lifecycle scripts. `packages/installer/make-windows-setup.mjs` takes an application receipt, baseline document-runtime receipt, pinned Node archive, `ISCC.exe` path and new output directory. It verifies the archives before assembling setup. The older kit below remains a developer workflow, not the normal user installation instruction. Do not infer fresh-Windows qualification from successful upgrades on an existing machine.

**Kit contents:** `Install-Siftwing.cmd`, `Manage-Siftwing.ps1`, `Bootstrap-Siftwing.ps1`, the verified ZIP archives (application, CPU documents runtime, Python 3.12, Node 24.21.0), `manifest.json` with SHA-256 pins, and dependency lists.

**Build a kit** from a checkout that has the document environment (`work/documents-venv`, `work/documents-artifacts`, `work/windows-package/cache`):

```powershell
node packages/installer/make-release-kit.mjs work/m6-kit/<new folder name>
```

The output folder must be a new child of `work\m6-kit`. Each kit version can be installed once; build a new version for each install.

**`Manage-Siftwing.ps1` options:**

| Option | Default | Meaning |
|---|---|---|
| `-Mode` | `plan` | `plan`, `install`, `upgrade`, `rollback` or `uninstall`. `plan` changes nothing. |
| `-Manifest` | `windows-release.json` | The kit manifest. |
| `-InstallRoot` | `%LOCALAPPDATA%\Siftwing` | Where to install. |
| `-CachedNodeArchive` | none | Use this Node ZIP instead of downloading. |
| `-Offline` | off | Use only local archives. |
| `-GatewayKeyFile` | none | Install and upgrade only. Stores the path of the gateway key file in `config.json`; the key is read when Siftwing starts. |
| `-ShortcutFolder` | Start Menu `Siftwing` folder | Where the shortcuts go. |

**Install folder:** `releases\<version>` (the new and previous versions), `current.json`, `config.json` (port 4310), `data\`, `logs\`, `receipts\`, `cache\`, `bin\siftwing.ps1` (`start`, `stop`, `status`, `restart`, or any CLI command).

**Installer messages:**

| Code | Meaning |
|---|---|
| `ALREADY_INSTALLED` | Siftwing is already installed. Use upgrade. |
| `RELEASE_EXISTS` | This version is already installed. Versions are never overwritten. |
| `INSTALL_SERVICE_RUNNING` | Stop Siftwing first. |
| `INSTALL_NOT_FOUND` | No Siftwing install in this folder. |
| `UNOWNED_INSTALL_ROOT` | The folder exists but was not made by Siftwing. |
| `RELEASE_NOT_READY` | The kit is not a reviewed build. |
| `ROLLBACK_UNAVAILABLE` | There is no earlier version to roll back to. |
| `LAUNCHER_MODIFIED` | A launcher file was edited by hand; it is kept for review. |
| `OFFLINE_ASSET_MISSING`, `OFFLINE_ASSET_INVALID` | A local archive is missing or does not match its pin. |
| `INSTALL_PATH_TOO_LONG` | A file path would pass the 260-character Windows limit. Install to a shorter folder. |
| `REPARSE_PATH_DENIED` | The path goes through a link or junction. |
| `OWNED_LOCK_REFUSED` | Another installer run holds the lock. |
| `SIFTWING_START_FAILED` | The **Siftwing** shortcut could not start the service. Look in `%LOCALAPPDATA%Siftwinglogs`. |
| `SIFTWING_TOKEN_INVALID` | The access key file is missing or too short. |
| `SIFTWING_STOP_FAILED` | Siftwing could not be stopped before uninstall. |
| `INSTALLER_SCRIPT_MISSING` | A file is missing from the kit. Use a complete kit. |
| `WINDOWS_POWERSHELL_MISSING` | Windows PowerShell 5.1 was not found. |

## 28. Tests and contributing

- `npm test` runs the main suite, including browser tests of every button on every screen (they need Chrome; set `SIFTWING_TEST_CHROME` if it is not in the default place).
- GitHub Actions runs `npm test` and `npm run check` on Windows and Linux for every push.
- `tests/docs-operations.test.mjs` fails if [the operation reference](reference/OPERATIONS.md) is out of date. Run `npm run docs:operations` after you change an operation.
- Milestone acceptance notes and verification logs are in [docs/](.).

See [CONTRIBUTING.md](../CONTRIBUTING.md). Siftwing is licensed **AGPL-3.0-only**; reused code keeps its own license, listed in `third-party/`.


Saved-collection Ask now combines XERJ lexical retrieval with the bundled local MiniLM semantic path across retained text and eligible PDF page spans. The semantic request allows1000 source/page spans and10000 overlapping text chunks; exceeding that bound or unavailable embeddings leaves lexical results and a named omission. Semantic neighbours are candidates, not proof of support. Existing assessment and exact citations still decide which claims can be shown. The local source budget remains4000 characters per source; overlapping ranked PDF contexts are packed in bounded windows rather than repeatedly consuming that allowance. The completion record identifies final installed acceptance.

Ask allows 1,800 output tokens by default for the answer, verbatim quotes and citation structure. The cited answer remains limited to 150 words; an explicitly selected token limit is preserved.

Answer drafting divides explicit question parts into a bounded plan and prioritizes passages stating the requested actions before background eligibility lists. Claims still require exact retained quotations and pass the existing fact, name and context checks; the answer remains at most 150 words. Missing support stays visible in the coverage assessment. See the completion record for actual installed acceptance.

Research gives available refined searches their acquisition turn before draining queued navigation. Retained links remain eligible within the remaining fetch and time limits. This improves discovery opportunities; a finished job can still have partly answered or unestablished question parts, which remain visible.

Document deadlines convert remaining seconds to integer milliseconds before starting the worker, avoiding a rounding error that could reject a normal PDF read. The time limit is rounded down; extraction omissions and uncertain OCR remain explicit.
