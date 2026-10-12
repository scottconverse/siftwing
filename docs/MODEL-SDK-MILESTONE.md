# Model and SDK development checkpoint

Published commit: `44350f8e22d2508bdda85dd1b1e017a5442decf6`. [GitHub CI run 38206932344](https://github.com/scottconverse/siftwing/actions/runs/38206932344) completed successfully on Windows and Linux.

Shared operations now expose explicit LM Studio/Ollama connections, native downloaded/resident inventories, exact frozen routes, generation receipts, fresh load admission, owner load/unload and read-only hardware policy inspection. The local console has an explicit model/instance/effort picker. Python clients use the same authenticated service and durable jobs through Wigolo-derived transport code.

The checkpoint retains selected upstream code first: Wigolo text-request validation, concurrency semaphore and Python client/error flow; Wagalo's already imported bounded response reader; existing shared platform storage and operation contracts. Five new origin entries were verified against pinned source bytes, bringing the manifest to 53 entries. New code supplies integration and policy glue, with no root runtime dependency added.

Parent browser verification at 2026-10-12T05:06:16.329Z registered LM Studio local in Siftwing only and read its native inventory: 15 downloaded models, zero resident instances. The requested halo/qwen3.8-27b-q6-fast was visibly downloaded-only, with advertised reasoning values off/low/medium/xhigh/on and native default xhigh. The picker kept provider default, and Freeze/Generate stayed disabled. No provider load/unload/generation occurred. Desktop document width1265 within1280 and mobile360 within375; warning/error logs were empty. Screenshots are local evidence outside the public tree. The normal token-file service was restored and the token preserved.

Larger OCR and the selected 27B load remain deferred during gaming. The separate document-worker draft passed one real CPU scanned page (peak observed824352768 bytes) plus five targeted light worker checks, but its mixed-document corpus and full quality gates remain open. That unfinished worker is excluded from this checkpoint.

Completed-slice regression command:

```powershell
$siftwingLightTests=Get-ChildItem tests/*.test.* | Where-Object Name -NotMatch '^documents' | Select-Object -ExpandProperty FullName; node --test --test-concurrency=1 $siftwingLightTests
```

This is the full candidate checkpoint test set, excluding the untracked unfinished documents test file. Exact output is retained below. Source/argument/authentication/admission tests use fixtures; they do not prove live generation, OCR synthesis or two-machine acceptance.

Known remaining work: hosted/subscription/custom adapter coverage; complete hardware observation on each invocation; durable residency-action receipts; generation UI cancellation; integrated cited synthesis; browser/PDF acquisition; full OCR/adapters/quality; clean installation and host integrations. All original acceptance rows remain open until their complete evidence passes. See component verification reports and REQUIREMENTS-STATUS.md.

```text
✔ broker persists route and receipt in the existing platform DB across a genuine close/reopen (22.5892ms)
✔ provider body cap and credential-safe HTTP failure retain failed receipts without response or token leakage (26.5605ms)
✔ wrong actual route and unexpected tool output are rejected rather than displayed as text (24.8301ms)
✔ overall deadline aborts a noncooperative late provider and records TIMED-OUT rather than success (101.7234ms)
✔ Ollama inventory separates empty residency from downloaded capacity and preserves unknown effort (5.7226ms)
✔ LM Studio inventory retains every exact loaded instance with its actual context and native effort values (0.6346ms)
✔ route freezes exact instance/context/effort and strict atomic mode rejects before inference (1.3249ms)
✔ generation uses exact native instance, bounded text payload and durable measured/unknown receipt (2.1192ms)
✔ vanished resident route fails without generation or fallback and retains failed receipt (0.9616ms)
✔ equivalent native instance config key order does not invalidate a frozen route (0.8238ms)
✔ native adapter refuses malformed text instead of coercing objects into an answer (0.6351ms)
✔ Ollama adapter refuses incomplete nonstreamed output and sends exact advertised boolean effort (1.1519ms)
✔ explicit LM Studio load/unload calls use documented native endpoints and cannot occur through inventory or freeze (1.8489ms)
✔ explicit Ollama load/unload names exact model and keeps residency mutations out of generation (0.8854ms)
✔ explicit load with unknown memory allocation estimates is denied before any residency mutation (0.5102ms)
✔ load preflight reports multiple exact resident instances as an explicit residency conflict (0.3749ms)
✔ broker close cancels its active generation and prevents a late provider answer being successful (0.9016ms)
✔ closed broker rejects load, unload and standalone admission before service calls (2.8524ms)
✔ close aborts and physically awaits active unload without closing caller scheduler or cancelling unrelated work (5.2201ms)
✔ close during queued load admission waits for probe then prevents every mutation (3.1096ms)
(node:47696) ExperimentalWarning: stripTypeScriptTypes is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
✔ public-tree scanner detects provider credentials without printing their values (1.3436ms)
✔ public-tree scanner detects private keys but permits credential references (0.5615ms)
✔ syntax check accepts executable native TypeScript and rejects malformed source (269.478ms)
✔ retained evidence search indexes late text, returns exact windows and survives restart (22.4756ms)
✔ named pinned collections retain immutable evidence identities and export offline after restart (18.8447ms)
✔ retained search locates passages using original Unicode character offsets (12.2526ms)
✔ opening a matched retained source requests its original passage offset (4.7575ms)
✔ HTTP 200 CAPTCHA is a blocked engine outcome rather than empty coverage (30.6391ms)
✔ named engine adapters search sequentially and signed pages survive offline restart (33.6466ms)
✔ explicit engine order is preserved and Wikipedia is an opt-in entity signal (29.4638ms)
✔ one request per host is active and conditional refresh preserves original evidence identity (201.5544ms)
✔ robots named agent rules block acquisition without fetching disallowed source (25.5455ms)
✔ strict source guards reject private normalized IPv6 and redirect credentials before network (21.1377ms)
✔ cancelled source stream is physically cancelled, byte limit is explicit and no evidence is written (78.6501ms)
✔ fetch retains original bytes and full text before excerpts; extraction reads retained source offline (30.8437ms)
✔ discovery uses Wigolo reciprocal rank fusion and deduplicates per engine (1.0766ms)
✔ evidence acquisition persists separate raw and extracted hashes and pages offline after restart (19.411ms)
✔ evidence get and page detect modified extracted text without matching stored hash (11.9241ms)
✔ evidence rejects forged, expired, wrong-scope cursors and detects raw-byte corruption (22.2637ms)
✔ game-safe admission rejects measured file lower bounds that exceed available memory and unknown runtime estimates (1.8085ms)
✔ readonly Windows probe matches active driver memory, preserves conflicts as unknown and does not infer running models (2.4214ms)
✔ hardware profiles use reported usable capacity and never treat model names or system RAM as GPU verification (1.7218ms)
✔ explicit profile override changes effective policy but cannot fabricate detected GPU capacity or verification (0.3299ms)
✔ GPU OCR residency requires the Strix profile, explicit opt-in and estimated fit with measured free memory (0.2012ms)
✔ unknown free memory and invalid settings cannot silently authorize a GPU load (0.3914ms)
✔ one physical GPU serializes different models and connections (65.448ms)
✔ pending cancellation prevents work and active cancellation holds the GPU until the worker settles (30.8357ms)
✔ timeouts forward cancellation and retain receipts; explicit independent devices may run concurrently (31.8256ms)
✔ real acquired Actor source becomes retained evidence and resolves after offline service restart (1021.0589ms)
✔ model picker renders downloaded versus exact resident instances/context and only advertised effort values (4.3699ms)
✔ unloaded, non-generation and unknown loaded context cannot freeze; boolean effort stays native boolean (1.4473ms)
✔ frozen-route generation is explicit and receipts keep requested settings apart from unknown actual attributes (1.8274ms)
✔ connection registration submits only explicit origin/family/label and secret reference, and never probes or loads (1.0887ms)
✔ late frozen route cannot reactivate generation after the operator changes the selected instance (2.8182ms)
✔ explicit unloaded flag and failed inventory keep freeze unavailable instead of trusting stale instances (1.2443ms)
✔ authenticated HTTP model operations retain exact routes and measured invocation receipts (258.3421ms)
✔ model transport rejects unauthenticated/invalid calls and exposes memory admission denial before load (45.7999ms)
✔ real MCP advertises and executes the same model catalog without residency mutations (68.1601ms)
✔ hardware doctor separates detected capacity from an explicit profile override without changing hardware (37.147ms)
✔ model picker script is served with the console without exposing credentials or starting a model request (37.9578ms)
✔ Actor registry is persistent across restart (18.2631ms)
✔ Actor run refuses changed source revision (14.0328ms)
✔ native Actor registration rejects unsupported runtime settings and secrets (10.9869ms)
✔ a pending webhook survives restart and retries the same delivery to a real receiver (2918.4967ms)
✔ forced supervisor death stops live Actor and its child, restart marks interrupted run (1633.2872ms)
✔ abort and timeout stop live Actor and its child without late writes (5590.3558ms)
✔ schedule fires once and webhook outbox retries after restart (782.1702ms)
✔ schedule disables across restart, skips overlapping work and atomically retains pending dispatch (1561.624ms)
✔ real Apify Actor persists dataset, records and task after restart (872.9068ms)
✔ Python SDK unwraps tool data and sends the actual authenticated Siftwing protocol (337.6675ms)
✔ Python SDK refuses redirects, oversized/non-JSON responses and invalid endpoint credentials without exposing tokens (387.2156ms)
✔ Python SDK uses token file references and real shared retained evidence/collections through HTTP (667.5878ms)
✔ Python research creation/status/cancel uses the real durable shared run service and aborts fixture discovery work (369.8989ms)
✔ Python SDK translates socket timeout and HTTP errors with bounded metadata, and rejects invalid local parameters (333.7119ms)
✔ Python SDK rejects malformed nested/nonfinite JSON and incorrect service envelopes without raw-body reflection (316.4015ms)
✔ Python convenience helpers map stable Python parameters to the shared tool contract (425.4682ms)
✔ research collector does not fetch when all remaining fetch budget is reserved for another requirement (34.1235ms)
✔ unexpected restart conservatively expires elapsed deadline without new network work (64.1095ms)
✔ research refuses requirement support referencing absent retained evidence (33.8068ms)
✔ research resumes after shutdown with prior acquired evidence and physical pause/cancel (126.0055ms)
✔ research active deadline budget persists across pause and resume (3040.8773ms)
✔ direct Platform close physically interrupts active research before closing its shared database (45.9834ms)
✔ seed source evidence is retained but failed discovery prevents COMPLETE and preserves engine receipts (55.3027ms)
✔ partial source matching all requirements remains PARTIAL (38.4705ms)
✔ repeated failing discovery does not evade the physical search-call budget (35.1074ms)
✔ explicit seed source is acquired before ranked alternatives consume the fetch budget (34.5914ms)
✔ research passage offsets match retained source after trimming whitespace (2.0349ms)
✔ research uses generic planning unless legal mode is explicitly requested (2.8927ms)
✔ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (146.5492ms)
✔ HTTP research controls share durable runs and return honest partial packets (87.1224ms)
✔ real MCP exposes discovery/research and sends invalid inputs as tool errors (119.2987ms)
✔ named collections retain searchable evidence and export it offline across the same HTTP contract (77.9292ms)
✔ MCP cancellation aborts direct discovery work rather than merely dropping the caller response (81.861ms)
✔ real reused discovery/research services expose full retained evidence through HTTP and MCP offline (250.748ms)
✔ research persists shared runs, captures full evidence and exports exact supported passages without synthesis (99.746ms)
✔ HTTP enforces auth/origin, validates arguments and exposes console without secrets (614.6846ms)
✔ HTTP Actor execution returns persistent dataset and abort controls same run (2230.977ms)
✔ real MCP SDK initialization, tools/list, calls and errors over Streamable HTTP (117.8905ms)
✔ HTTP evidence import preserves raw bytes and signed offline pagination (74.8021ms)
✔ HTTP Actor fetch imports actual source bytes into retained evidence automatically (987.9796ms)
✔ real MCP SDK stdio proxy and CLI access the same authenticated platform (1153.3293ms)
ℹ tests 101
ℹ suites 0
ℹ pass 101
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 36850.7955

```
